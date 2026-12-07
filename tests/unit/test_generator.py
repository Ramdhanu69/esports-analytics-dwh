"""
Unit tests for deterministic synthetic data generator.
"""
import json
import pytest
from pathlib import Path
import pandas as pd

PROJECT_ROOT = Path(__file__).parent.parent.parent
GEN_DIR = PROJECT_ROOT / "data" / "generated"


def test_manifest_exists():
    manifest_path = GEN_DIR / "manifest.json"
    assert manifest_path.exists(), "Manifest file missing"
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    assert data["counts"]["fact_match"] >= 6000
    assert data["counts"]["fact_player_performance"] >= 60000
    assert data["counts"]["anomalies_injected"] >= 5
    assert data["counts"]["transfers_injected"] >= 5


def test_fact_match_integrity():
    df_matches = pd.read_csv(GEN_DIR / "fact_match.csv")
    assert len(df_matches) >= 6000
    assert df_matches["match_id"].nunique() == len(df_matches)

    # Check score coherence
    assert (df_matches["team1_score"] >= 0).all()
    assert (df_matches["team2_score"] >= 0).all()
    assert (df_matches["team1_score"] != df_matches["team2_score"]).all()
    assert (df_matches["total_rounds"] == df_matches["team1_score"] + df_matches["team2_score"]).all()
    assert (df_matches["duration_min"] > 0).all()
    assert (df_matches["team1_key"] != df_matches["team2_key"]).all()

    # Check winner key matches highest score
    w_team1 = (df_matches["winner_team_key"] == df_matches["team1_key"]) & (df_matches["team1_score"] > df_matches["team2_score"])
    w_team2 = (df_matches["winner_team_key"] == df_matches["team2_key"]) & (df_matches["team2_score"] > df_matches["team1_score"])
    assert (w_team1 | w_team2).all()


def test_fact_performance_integrity():
    df_perf = pd.read_csv(GEN_DIR / "fact_player_performance.csv")
    assert len(df_perf) >= 60000

    # Exactly 10 players per match
    perf_per_match = df_perf.groupby("match_id").size()
    assert (perf_per_match == 10).all(), "Found matches without exactly 10 performances"

    unique_players_per_match = df_perf.groupby("match_id")["player_key"].nunique()
    assert (unique_players_per_match == 10).all(), "Found duplicate players in a match"

    # Stat invariants
    assert (df_perf["kills"] >= 0).all()
    assert (df_perf["deaths"] >= 0).all()
    assert (df_perf["assists"] >= 0).all()
    assert (df_perf["headshots"] >= 0).all()
    assert (df_perf["headshots"] <= df_perf["kills"]).all()
    assert (df_perf["damage"] >= 0).all()
    assert (df_perf["score"] >= 0).all()
    assert (df_perf["rounds_played"] > 0).all()
    assert df_perf["result"].isin(["W", "L"]).all()


def test_anomaly_ground_truth():
    anomaly_path = GEN_DIR / "anomaly_ground_truth.json"
    assert anomaly_path.exists()
    with open(anomaly_path, "r", encoding="utf-8") as f:
        anomalies = json.load(f)
    assert len(anomalies) >= 5


def test_transfer_ground_truth():
    transfer_path = GEN_DIR / "transfer_ground_truth.json"
    assert transfer_path.exists()
    with open(transfer_path, "r", encoding="utf-8") as f:
        transfers = json.load(f)
    assert len(transfers) >= 5
