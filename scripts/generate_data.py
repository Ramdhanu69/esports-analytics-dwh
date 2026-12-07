#!/usr/bin/env python3
"""
Deterministic Synthetic Esports Data Generator.
Produces 6,000+ matches, 60,000+ performances, conformed dimensions, roster history,
and ground-truth anomaly manifests.
"""
import argparse
import csv
import datetime
import hashlib
import json
import os
import sys
from pathlib import Path
import numpy as np
from faker import Faker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from esports_dwh.data_generator.entities import generate_dim_time, generate_entities
from esports_dwh.data_generator.rosters import generate_roster_history
from esports_dwh.data_generator.matches import generate_matches_and_performances
from esports_dwh.data_generator.events import generate_match_events
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def compute_sha256(filepath: Path) -> str:
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    return hasher.hexdigest()


def write_csv(filepath: Path, rows: list, fieldnames: list):
    with open(filepath, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description="Esports Synthetic Data Generator")
    parser.add_argument("--seed", type=int, default=42, help="Deterministic random seed")
    parser.add_argument("--matches", type=int, default=6000, help="Target match count")
    parser.add_argument("--output-dir", type=str, default="data/generated", help="Output directory")
    args = parser.parse_args()

    project_root = Path(__file__).parent.parent
    out_dir = project_root / args.output_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    logger.info(f"Starting generator with seed={args.seed}, target_matches={args.matches}...")

    rng = np.random.default_rng(args.seed)
    fake = Faker()
    fake.seed_instance(args.seed)

    # 1. Generate Dimensions
    start_date = datetime.date(2024, 11, 1)
    end_date = datetime.date(2026, 10, 31)
    logger.info("Generating dim_time...")
    time_rows = generate_dim_time(start_date, end_date)

    logger.info("Generating entities (games, maps, teams, players, tournaments)...")
    entities = generate_entities(rng, fake)

    logger.info("Generating roster history and transfers...")
    roster_rows, transfer_manifest = generate_roster_history(
        entities["players"], entities["teams"], start_date, rng
    )

    logger.info(f"Generating matches and performances (target={args.matches})...")
    matches, performances, anomaly_manifest = generate_matches_and_performances(
        entities, roster_rows, entities["tournaments"], rng, target_matches=args.matches
    )

    logger.info("Generating JSONB match events...")
    match_events = generate_match_events(matches, performances, rng, sample_size=1000)

    # Invariant Validations
    assert len(matches) >= args.matches, f"Match count {len(matches)} < {args.matches}"
    assert len(performances) >= args.matches * 10, f"Performance count {len(performances)} < {args.matches * 10}"
    assert len(transfer_manifest) >= 5, f"Transfer count {len(transfer_manifest)} < 5"
    assert len(anomaly_manifest) >= 5, f"Anomaly player count {len(anomaly_manifest)} < 5"

    logger.info(f"Generated {len(matches)} matches and {len(performances)} performance records.")

    # Write CSV files
    logger.info(f"Writing CSV outputs to {out_dir}...")

    write_csv(out_dir / "dim_time.csv", time_rows, list(time_rows[0].keys()))
    write_csv(out_dir / "dim_game.csv", entities["games"], ["game_key", "game_name", "genre", "publisher", "mode"])
    write_csv(out_dir / "dim_map.csv", entities["maps"], ["map_key", "map_name", "game_key", "map_type"])
    write_csv(out_dir / "dim_team.csv", entities["teams"], ["team_key", "team_name", "country", "region", "founded_year"])
    
    player_fields = ["player_key", "gamer_tag", "real_name", "country", "age", "role", "join_date", "is_flagged", "initial_rank_points"]
    write_csv(out_dir / "dim_player.csv", entities["players"], player_fields)
    
    tourney_fields = ["tournament_key", "tournament_name", "tier", "prize_pool_inr", "region", "start_date", "end_date"]
    write_csv(out_dir / "dim_tournament.csv", entities["tournaments"], tourney_fields)
    
    write_csv(out_dir / "player_roster_history.csv", roster_rows, ["player_key", "game_key", "team_key", "valid_from", "valid_to"])
    
    match_fields = ["match_id", "match_ts", "time_key", "tournament_key", "game_key", "map_key", "team1_key", "team2_key", "winner_team_key", "team1_score", "team2_score", "total_rounds", "duration_min", "stage", "load_batch_id"]
    write_csv(out_dir / "fact_match.csv", matches, match_fields)
    
    perf_fields = ["perf_id", "match_id", "match_ts", "time_key", "player_key", "team_key", "game_key", "map_key", "tournament_key", "kills", "deaths", "assists", "headshots", "damage", "score", "rounds_played", "rating", "expected_win_prob", "rank_points_delta", "is_mvp", "result", "load_batch_id"]
    write_csv(out_dir / "fact_player_performance.csv", performances, perf_fields)

    # Write JSON files
    with open(out_dir / "match_events.json", "w", encoding="utf-8") as f:
        json.dump(match_events, f, indent=2)

    with open(out_dir / "anomaly_ground_truth.json", "w", encoding="utf-8") as f:
        json.dump(anomaly_manifest, f, indent=2)

    with open(out_dir / "transfer_ground_truth.json", "w", encoding="utf-8") as f:
        json.dump(transfer_manifest, f, indent=2)

    # Generate Manifest with SHA-256
    files_to_hash = [
        "dim_time.csv", "dim_game.csv", "dim_map.csv", "dim_team.csv", "dim_player.csv",
        "dim_tournament.csv", "player_roster_history.csv", "fact_match.csv",
        "fact_player_performance.csv", "match_events.json", "anomaly_ground_truth.json"
    ]
    manifest = {
        "generator_version": "1.0.0",
        "seed": args.seed,
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "date_range": {"start": start_date.isoformat(), "end": end_date.isoformat()},
        "counts": {
            "dim_time": len(time_rows),
            "dim_game": len(entities["games"]),
            "dim_map": len(entities["maps"]),
            "dim_team": len(entities["teams"]),
            "dim_player": len(entities["players"]),
            "dim_tournament": len(entities["tournaments"]),
            "player_roster_history": len(roster_rows),
            "fact_match": len(matches),
            "fact_player_performance": len(performances),
            "match_events": len(match_events),
            "anomalies_injected": len(anomaly_manifest),
            "transfers_injected": len(transfer_manifest)
        },
        "checksums": {fname: compute_sha256(out_dir / fname) for fname in files_to_hash}
    }

    with open(out_dir / "manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    logger.info("Manifest created successfully.")
    print("PHASE 03 DATA GENERATION COMPLETED AND VERIFIED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
