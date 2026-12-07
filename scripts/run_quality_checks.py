#!/usr/bin/env python3
"""
Data Quality and Warehouse Integrity Verification Suite.
Asserts all mandatory database invariants and writes results to delivery/evidence/data_quality.json.
"""
import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src")))

from esports_dwh.db import query_all, query_one
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def run_checks(use_test_db: bool = False) -> dict:
    results = {}
    db_label = "test" if use_test_db else "project"
    logger.info(f"Running data quality checks on {db_label} database...")

    # 1. Fact match count >= 6000
    res = query_one("SELECT COUNT(*) AS total FROM fact_match;", use_test_db=use_test_db)
    matches_count = res["total"]
    results["fact_match_count"] = {
        "value": matches_count,
        "pass": matches_count >= 6000,
        "requirement": ">= 6000"
    }

    # 2. Fact player performance count >= 60000
    res = query_one("SELECT COUNT(*) AS total FROM fact_player_performance;", use_test_db=use_test_db)
    perf_count = res["total"]
    results["fact_player_performance_count"] = {
        "value": perf_count,
        "pass": perf_count >= 60000,
        "requirement": ">= 60000"
    }

    # 3. Exactly 10 players per match
    res = query_all(
        """
        SELECT match_id, COUNT(*) AS perf_count, COUNT(DISTINCT player_key) AS distinct_players
        FROM fact_player_performance
        GROUP BY match_id
        HAVING COUNT(*) <> 10 OR COUNT(DISTINCT player_key) <> 10;
        """,
        use_test_db=use_test_db
    )
    results["exactly_10_players_per_match"] = {
        "invalid_matches_count": len(res),
        "pass": len(res) == 0,
        "requirement": "0 violations"
    }

    # 4. Stat invariants: headshots <= kills, nonnegative stats, rating NOT NULL
    res = query_one(
        """
        SELECT COUNT(*) AS invalid_count
        FROM fact_player_performance
        WHERE headshots > kills OR kills < 0 OR deaths < 0 OR rounds_played <= 0 OR rating IS NULL;
        """,
        use_test_db=use_test_db
    )
    results["stat_invariants"] = {
        "invalid_count": res["invalid_count"],
        "pass": res["invalid_count"] == 0,
        "requirement": "0 invalid stats"
    }

    # 5. Default partition rows must be zero
    res_m_def = query_one("SELECT COUNT(*) AS count FROM fact_match_default;", use_test_db=use_test_db)
    res_p_def = query_one("SELECT COUNT(*) AS count FROM fact_player_performance_default;", use_test_db=use_test_db)
    results["default_partitions_empty"] = {
        "match_default_rows": res_m_def["count"],
        "perf_default_rows": res_p_def["count"],
        "pass": (res_m_def["count"] == 0 and res_p_def["count"] == 0),
        "requirement": "0 default partition rows"
    }

    # 6. Dimensions populated
    dims_counts = {}
    for dim in ["dim_time", "dim_player", "dim_team", "dim_game", "dim_map", "dim_tournament"]:
        res_d = query_one(f"SELECT COUNT(*) AS count FROM {dim};", use_test_db=use_test_db)
        dims_counts[dim] = res_d["count"]
    results["dimensions_populated"] = {
        "counts": dims_counts,
        "pass": all(c > 0 for c in dims_counts.values())
    }

    # 7. Materialized views populated
    mvs_counts = {}
    for mv in ["mv_leaderboard", "mv_team_map_winrate", "mv_monthly_player_stats", "mv_tournament_summary"]:
        res_mv = query_one(f"SELECT COUNT(*) AS count FROM {mv};", use_test_db=use_test_db)
        mvs_counts[mv] = res_mv["count"]
    results["materialized_views_populated"] = {
        "counts": mvs_counts,
        "pass": all(c > 0 for c in mvs_counts.values())
    }

    # 8. Active Anti-Cheat trigger generated alerts and flagged players
    res_alerts = query_one("SELECT COUNT(*) AS count FROM suspicious_activity_log;", use_test_db=use_test_db)
    res_flagged = query_one("SELECT COUNT(*) AS count FROM dim_player WHERE is_flagged = TRUE;", use_test_db=use_test_db)
    results["anti_cheat_alerts_detected"] = {
        "alert_rows": res_alerts["count"],
        "flagged_players": res_flagged["count"],
        "pass": (res_alerts["count"] > 0 and res_flagged["count"] > 0),
        "requirement": "Alerts > 0 and flagged players > 0"
    }

    # 9. Temporal Rank History populated with promotions and demotions
    res_rank_h = query_one("SELECT COUNT(*) AS count FROM player_rank_history;", use_test_db=use_test_db)
    res_tiers = query_all("SELECT DISTINCT rank_tier FROM player_rank_history;", use_test_db=use_test_db)
    results["temporal_rank_history"] = {
        "history_rows": res_rank_h["count"],
        "distinct_tiers": [r["rank_tier"] for r in res_tiers],
        "pass": res_rank_h["count"] >= 60000 and len(res_tiers) >= 4,
        "requirement": ">= 60k intervals, multiple tiers"
    }

    # 10. Check zero overlapping rank intervals per (player_key, game_key)
    res_overlap = query_all(
        """
        SELECT h1.player_key, h1.game_key, h1.valid_from, h1.valid_to
        FROM player_rank_history h1
        JOIN player_rank_history h2
          ON h1.player_key = h2.player_key
         AND h1.game_key = h2.game_key
         AND h1.valid_from < h2.valid_from
         AND (h1.valid_to IS NULL OR h1.valid_to > h2.valid_from);
        """,
        use_test_db=use_test_db
    )
    results["zero_rank_interval_overlaps"] = {
        "overlap_count": len(res_overlap),
        "pass": len(res_overlap) == 0,
        "requirement": "0 overlaps"
    }

    all_passed = all(check.get("pass", False) for check in results.values())
    results["overall_status"] = "ALL_CHECKS_PASSED" if all_passed else "FAILURES_DETECTED"
    return results


def main():
    parser = argparse.ArgumentParser(description="Warehouse Quality Checks Runner")
    parser.add_argument("--json", type=str, default="delivery/evidence/data_quality.json", help="Output JSON path")
    parser.add_argument("--test-db", action="store_true", help="Check test database")
    args = parser.parse_args()

    results = run_checks(use_test_db=args.test_db)
    project_root = Path(__file__).parent.parent
    out_file = project_root / args.json
    out_file.parent.mkdir(parents=True, exist_ok=True)

    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    logger.info(f"Quality checks report written to {out_file}.")
    print(f"OVERALL QUALITY STATUS: {results['overall_status']}")
    return 0 if results["overall_status"] == "ALL_CHECKS_PASSED" else 1


if __name__ == "__main__":
    sys.exit(main())
