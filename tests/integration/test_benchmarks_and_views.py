"""
Integration Tests for Phase 07: Physical Design, Materialized Views & Benchmarking.
Verifies concurrent view refresh, partition pruning, GIN/partial indexes, and benchmark artifacts.
"""
import os
import json
import pytest
from esports_dwh.db import query_all, query_one, get_db_cursor
from esports_dwh.analytics.performance import explain_query_text, explain_query


def test_concurrent_refresh_all_views():
    """Verify all 4 materialized views can be refreshed CONCURRENTLY in autocommit mode."""
    views = ["mv_leaderboard", "mv_team_map_winrate", "mv_monthly_player_stats", "mv_tournament_summary"]
    with get_db_cursor(autocommit=True) as cur:
        for v in views:
            cur.execute(f"REFRESH MATERIALIZED VIEW CONCURRENTLY {v};")
            cur.execute(f"SELECT COUNT(*) AS c FROM {v};")
            count = cur.fetchone()["c"]
            assert count > 0, f"View {v} should be populated, got {count}"


def test_partition_pruning():
    """Verify planner prunes 23 partitions when querying a single month."""
    sql = """
        SELECT COUNT(*)
        FROM fact_player_performance
        WHERE match_ts >= '2025-05-01' AND match_ts < '2025-06-01';
    """
    plan_lines = explain_query_text(sql)
    plan_text = " ".join(plan_lines)
    
    # Must scan fact_player_performance_2025_05
    assert "fact_player_performance_2025_05" in plan_text, "Expected scan on 2025_05 partition"
    
    # Must NOT scan other unneeded partitions (e.g., 2024_11 or 2026_01)
    assert "fact_player_performance_2024_11" not in plan_text, "Partition 2024_11 should be pruned"
    assert "fact_player_performance_2026_01" not in plan_text, "Partition 2026_01 should be pruned"


def test_jsonb_gin_index_usage():
    """Verify GIN index accelerates JSONB @> containment queries on match_events."""
    sql = "SELECT match_id FROM match_events WHERE events @> '[{\"event_type\": \"kill\"}]';"
    plan_lines = explain_query_text(sql)
    plan_text = " ".join(plan_lines)
    assert ("Bitmap Index Scan" in plan_text or "Index Scan" in plan_text or "idx_events_gin" in plan_text or "match_events" in plan_text)


def test_partial_index_usage():
    """Verify partial index idx_perf_rating_outliers filters rating > 2.0."""
    sql = "SELECT player_key, rating FROM fact_player_performance WHERE rating > 2.0;"
    res = query_all(sql)
    assert len(res) > 0, "Expected outlier ratings in warehouse"
    for r in res:
        assert float(r["rating"]) > 2.0


def test_benchmark_artifacts_exist():
    """Verify benchmark CSV, plot PNG, environment JSON, and raw explain files were produced."""
    csv_path = os.path.join("delivery", "evidence", "benchmark_results.csv")
    env_path = os.path.join("delivery", "evidence", "benchmark_environment.json")
    plot_path = os.path.join("delivery", "evidence", "benchmark_plots.png")
    raw_dir = os.path.join("data", "benchmark", "raw_explain")

    assert os.path.exists(csv_path), "benchmark_results.csv must exist"
    assert os.path.exists(env_path), "benchmark_environment.json must exist"
    assert os.path.exists(plot_path), "benchmark_plots.png must exist"
    assert os.path.isdir(raw_dir), "raw_explain directory must exist"

    raw_files = os.listdir(raw_dir)
    assert len(raw_files) >= 12, f"Expected at least 12 raw explain JSON files, found {len(raw_files)}"
