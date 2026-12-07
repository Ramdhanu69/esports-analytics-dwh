"""
Physical Optimization Benchmark Suite.
Executes fair A/B/C/D benchmarks across 3 analytical workloads with >=2 warmups and >=5 trials.
Captures raw EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON), exports CSV results, and generates charts.
"""
import os
import sys
import json
import time
import hashlib
import platform
import statistics
from typing import List, Dict, Any, Tuple
import psycopg
from esports_dwh.db import get_db_cursor, query_one, query_all
from esports_dwh.config import get_settings
from esports_dwh.logging_config import setup_logging

logger = setup_logging()

RAW_EXPLAIN_DIR = os.path.join("data", "benchmark", "raw_explain")
EVIDENCE_DIR = os.path.join("delivery", "evidence")
CSV_OUTPUT = os.path.join(EVIDENCE_DIR, "benchmark_results.csv")
ENV_OUTPUT = os.path.join(EVIDENCE_DIR, "benchmark_environment.json")
PLOT_OUTPUT = os.path.join(EVIDENCE_DIR, "benchmark_plots.png")


def setup_benchmark_fixtures() -> None:
    """Creates unpartitioned comparison tables for Baseline (A) and Indexed (B)."""
    logger.info("Setting up benchmark fixture tables (A & B)...")
    with get_db_cursor(autocommit=True) as cur:
        # 1. Unpartitioned performance table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS bench_perf_unpartitioned (
                perf_id BIGINT PRIMARY KEY,
                match_id BIGINT NOT NULL,
                match_ts TIMESTAMP NOT NULL,
                time_key BIGINT NOT NULL,
                player_key INTEGER NOT NULL,
                team_key INTEGER NOT NULL,
                game_key INTEGER NOT NULL,
                map_key INTEGER NOT NULL,
                tournament_key INTEGER NOT NULL,
                kills SMALLINT NOT NULL,
                deaths SMALLINT NOT NULL,
                assists SMALLINT NOT NULL,
                headshots SMALLINT NOT NULL,
                damage INTEGER NOT NULL,
                score INTEGER NOT NULL,
                rounds_played SMALLINT NOT NULL,
                rating NUMERIC(4,2) NOT NULL,
                expected_win_prob NUMERIC(5,4),
                rank_points_delta INTEGER,
                is_mvp BOOLEAN NOT NULL DEFAULT FALSE,
                result CHAR(1) NOT NULL,
                load_batch_id UUID
            );
        """)
        # Populate if empty
        cur.execute("SELECT COUNT(*) AS c FROM bench_perf_unpartitioned;")
        if cur.fetchone()["c"] == 0:
            logger.info("Copying 60,000 rows into bench_perf_unpartitioned...")
            cur.execute("""
                INSERT INTO bench_perf_unpartitioned
                SELECT * FROM fact_player_performance;
            """)

        # 2. Unpartitioned match table
        cur.execute("""
            CREATE TABLE IF NOT EXISTS bench_match_unpartitioned (
                match_id BIGINT PRIMARY KEY,
                match_ts TIMESTAMP NOT NULL,
                time_key BIGINT NOT NULL,
                tournament_key INTEGER NOT NULL,
                game_key INTEGER NOT NULL,
                map_key INTEGER NOT NULL,
                team1_key INTEGER NOT NULL,
                team2_key INTEGER NOT NULL,
                winner_team_key INTEGER NOT NULL,
                team1_score SMALLINT NOT NULL,
                team2_score SMALLINT NOT NULL,
                total_rounds SMALLINT NOT NULL,
                duration_min NUMERIC(6,2) NOT NULL,
                stage VARCHAR(15) NOT NULL,
                load_batch_id UUID
            );
        """)
        cur.execute("SELECT COUNT(*) AS c FROM bench_match_unpartitioned;")
        if cur.fetchone()["c"] == 0:
            logger.info("Copying 6,000 rows into bench_match_unpartitioned...")
            cur.execute("""
                INSERT INTO bench_match_unpartitioned
                SELECT * FROM fact_match;
            """)

        # VACUUM ANALYZE to ensure planner has accurate statistics
        cur.execute("VACUUM ANALYZE bench_perf_unpartitioned;")
        cur.execute("VACUUM ANALYZE bench_match_unpartitioned;")
        logger.info("Benchmark fixtures ready.")


def set_indexed_fixtures(enable_indexes: bool = True) -> None:
    """Adds or drops secondary indexes on unpartitioned tables for Config B."""
    with get_db_cursor(autocommit=True) as cur:
        if enable_indexes:
            cur.execute("""
                CREATE INDEX IF NOT EXISTS idx_b_perf_player_ts ON bench_perf_unpartitioned(player_key, game_key, match_ts DESC);
                CREATE INDEX IF NOT EXISTS idx_b_perf_game ON bench_perf_unpartitioned(game_key);
                CREATE INDEX IF NOT EXISTS idx_b_match_map ON bench_match_unpartitioned(game_key, map_key);
            """)
        else:
            cur.execute("""
                DROP INDEX IF EXISTS idx_b_perf_player_ts;
                DROP INDEX IF EXISTS idx_b_perf_game;
                DROP INDEX IF EXISTS idx_b_match_map;
            """)


# ============================================================================
# QUERY WORKLOAD DEFINITIONS
# ============================================================================

# Workload 1: Top 10 Leaderboard for Game 1 (Aether Strike)
SQL_W1 = {
    "A": """
        WITH p_stats AS (
            SELECT player_key, COUNT(*) AS matches, ROUND(AVG(rating), 2) AS avg_rating
            FROM bench_perf_unpartitioned
            WHERE game_key = 1
            GROUP BY player_key
            HAVING COUNT(*) >= 50
        )
        SELECT player_key, matches, avg_rating,
               RANK() OVER (ORDER BY avg_rating DESC) as rnk
        FROM p_stats
        ORDER BY rnk
        LIMIT 10;
    """,
    "B": """
        WITH p_stats AS (
            SELECT player_key, COUNT(*) AS matches, ROUND(AVG(rating), 2) AS avg_rating
            FROM bench_perf_unpartitioned
            WHERE game_key = 1
            GROUP BY player_key
            HAVING COUNT(*) >= 50
        )
        SELECT player_key, matches, avg_rating,
               RANK() OVER (ORDER BY avg_rating DESC) as rnk
        FROM p_stats
        ORDER BY rnk
        LIMIT 10;
    """,
    "C": """
        WITH p_stats AS (
            SELECT player_key, COUNT(*) AS matches, ROUND(AVG(rating), 2) AS avg_rating
            FROM fact_player_performance
            WHERE game_key = 1
            GROUP BY player_key
            HAVING COUNT(*) >= 50
        )
        SELECT player_key, matches, avg_rating,
               RANK() OVER (ORDER BY avg_rating DESC) as rnk
        FROM p_stats
        ORDER BY rnk
        LIMIT 10;
    """,
    "D": """
        SELECT player_key, matches, avg_rating, rnk
        FROM mv_leaderboard
        WHERE game_key = 1 AND rnk <= 10
        ORDER BY rnk;
    """
}

# Workload 2: 10-Match Moving Average Rating for Player 1, Game 1
SQL_W2 = {
    "A": """
        SELECT
            match_id, match_ts, rating,
            ROUND(AVG(rating) OVER (
                ORDER BY match_ts, match_id
                ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
            ), 2) AS moving_avg_10
        FROM bench_perf_unpartitioned
        WHERE player_key = 1 AND game_key = 1
        ORDER BY match_ts DESC
        LIMIT 20;
    """,
    "B": """
        SELECT
            match_id, match_ts, rating,
            ROUND(AVG(rating) OVER (
                ORDER BY match_ts, match_id
                ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
            ), 2) AS moving_avg_10
        FROM bench_perf_unpartitioned
        WHERE player_key = 1 AND game_key = 1
        ORDER BY match_ts DESC
        LIMIT 20;
    """,
    "C": """
        SELECT
            match_id, match_ts, rating,
            ROUND(AVG(rating) OVER (
                ORDER BY match_ts, match_id
                ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
            ), 2) AS moving_avg_10
        FROM fact_player_performance
        WHERE player_key = 1 AND game_key = 1
        ORDER BY match_ts DESC
        LIMIT 20;
    """,
    "D": """
        SELECT
            match_id, match_ts, rating,
            ROUND(AVG(rating) OVER (
                ORDER BY match_ts, match_id
                ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
            ), 2) AS moving_avg_10
        FROM fact_player_performance
        WHERE player_key = 1 AND game_key = 1
        ORDER BY match_ts DESC
        LIMIT 20;
    """
}

# Workload 3: Team Map Win Rate for Game 1
SQL_W3 = {
    "A": """
        WITH sides AS (
            SELECT team1_key AS team_key, map_key, (winner_team_key = team1_key)::INTEGER AS won
            FROM bench_match_unpartitioned WHERE game_key = 1
            UNION ALL
            SELECT team2_key AS team_key, map_key, (winner_team_key = team2_key)::INTEGER AS won
            FROM bench_match_unpartitioned WHERE game_key = 1
        )
        SELECT team_key, map_key, COUNT(*) AS matches, SUM(won) AS wins, ROUND(100.0 * AVG(won), 2) AS win_pct
        FROM sides
        GROUP BY team_key, map_key
        ORDER BY team_key, map_key;
    """,
    "B": """
        WITH sides AS (
            SELECT team1_key AS team_key, map_key, (winner_team_key = team1_key)::INTEGER AS won
            FROM bench_match_unpartitioned WHERE game_key = 1
            UNION ALL
            SELECT team2_key AS team_key, map_key, (winner_team_key = team2_key)::INTEGER AS won
            FROM bench_match_unpartitioned WHERE game_key = 1
        )
        SELECT team_key, map_key, COUNT(*) AS matches, SUM(won) AS wins, ROUND(100.0 * AVG(won), 2) AS win_pct
        FROM sides
        GROUP BY team_key, map_key
        ORDER BY team_key, map_key;
    """,
    "C": """
        WITH sides AS (
            SELECT team1_key AS team_key, map_key, (winner_team_key = team1_key)::INTEGER AS won
            FROM fact_match WHERE game_key = 1
            UNION ALL
            SELECT team2_key AS team_key, map_key, (winner_team_key = team2_key)::INTEGER AS won
            FROM fact_match WHERE game_key = 1
        )
        SELECT team_key, map_key, COUNT(*) AS matches, SUM(won) AS wins, ROUND(100.0 * AVG(won), 2) AS win_pct
        FROM sides
        GROUP BY team_key, map_key
        ORDER BY team_key, map_key;
    """,
    "D": """
        SELECT team_key, map_key, matches, wins, win_pct
        FROM mv_team_map_winrate
        WHERE game_key = 1
        ORDER BY team_key, map_key;
    """
}

WORKLOADS = [
    ("Leaderboard Top 10", SQL_W1),
    ("10-Match Moving Avg", SQL_W2),
    ("Team Map Win Rate", SQL_W3)
]


def run_single_trial(sql: str) -> Dict[str, Any]:
    """Runs EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) and returns timing and buffer details."""
    explain_sql = f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {sql}"
    with get_db_cursor(autocommit=True) as cur:
        cur.execute(explain_sql)
        res = cur.fetchone()["QUERY PLAN"][0]
        plan = res["Plan"]
        exec_ms = res.get("Execution Time", 0.0)
        plan_ms = res.get("Planning Time", 0.0)
        shared_hit = plan.get("Shared Hit Blocks", 0)
        shared_read = plan.get("Shared Read Blocks", 0)
        return {
            "execution_time_ms": exec_ms,
            "planning_time_ms": plan_ms,
            "total_time_ms": exec_ms + plan_ms,
            "shared_hit_blocks": shared_hit,
            "shared_read_blocks": shared_read,
            "raw_plan": res
        }


def get_result_checksum(sql: str) -> str:
    """Executes query and returns SHA256 of result rows."""
    with get_db_cursor(autocommit=True) as cur:
        cur.execute(sql)
        rows = cur.fetchall()
        canon = json.dumps(rows, default=str, sort_keys=True)
        return hashlib.sha256(canon.encode()).hexdigest()[:16]


def run_benchmarks(warmups: int = 2, trials: int = 5) -> List[Dict[str, Any]]:
    """Runs the full A/B/C/D benchmark suite."""
    os.makedirs(RAW_EXPLAIN_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_DIR, exist_ok=True)
    
    setup_benchmark_fixtures()
    results = []

    for workload_name, queries in WORKLOADS:
        logger.info(f"\n======================================================\nBENCHMARKING WORKLOAD: {workload_name}\n======================================================")
        config_medians = {}

        for config in ["A", "B", "C", "D"]:
            sql = queries[config]
            
            # Setup specific configuration state if needed
            if config == "A":
                set_indexed_fixtures(enable_indexes=False)
            elif config == "B":
                set_indexed_fixtures(enable_indexes=True)

            # Checksum
            chk = get_result_checksum(sql)

            # Warmups
            for _ in range(warmups):
                run_single_trial(sql)

            # Trials
            trial_times = []
            last_res = None
            for _ in range(trials):
                t_res = run_single_trial(sql)
                trial_times.append(t_res["execution_time_ms"])
                last_res = t_res

            median_ms = round(statistics.median(trial_times), 3)
            mean_ms = round(statistics.mean(trial_times), 3)
            min_ms = round(min(trial_times), 3)
            max_ms = round(max(trial_times), 3)
            std_ms = round(statistics.stdev(trial_times) if len(trial_times) > 1 else 0.0, 3)

            config_medians[config] = median_ms

            # Save raw explain JSON
            slug = f"{workload_name.lower().replace(' ', '_')}_{config.lower()}"
            raw_path = os.path.join(RAW_EXPLAIN_DIR, f"{slug}.json")
            with open(raw_path, "w") as f:
                json.dump(last_res["raw_plan"], f, indent=2)

            speedup = round(config_medians["A"] / median_ms, 2) if config_medians.get("A") else 1.0

            row = {
                "workload": workload_name,
                "config": config,
                "config_label": {
                    "A": "Baseline (Unpartitioned, No Secondary Index)",
                    "B": "Indexed (Unpartitioned + B-Tree/Composite)",
                    "C": "Partitioned (Monthly Facts + Partition Indexes)",
                    "D": "Materialized View (Precomputed Cached)"
                }[config],
                "median_ms": median_ms,
                "mean_ms": mean_ms,
                "min_ms": min_ms,
                "max_ms": max_ms,
                "stddev_ms": std_ms,
                "speedup_vs_baseline": speedup,
                "shared_hit_blocks": last_res["shared_hit_blocks"],
                "shared_read_blocks": last_res["shared_read_blocks"],
                "result_checksum": chk
            }
            results.append(row)
            logger.info(f"[{config}] {row['config_label'][:35]} | Median: {median_ms:.2f}ms | Speedup: {speedup:.2f}x | Checksum: {chk}")

    # Export CSV
    import pandas as pd
    df = pd.DataFrame(results)
    df.to_csv(CSV_OUTPUT, index=False)
    logger.info(f"Saved benchmark CSV to {CSV_OUTPUT}")

    # Export Environment Metadata
    settings = get_settings()
    env_data = {
        "benchmark_timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "os": platform.platform(),
        "python_version": platform.python_version(),
        "database_engine": query_one("SELECT version();")["version"],
        "warmups": warmups,
        "trials": trials,
        "total_matches": 6000,
        "total_performances": 60000
    }
    with open(ENV_OUTPUT, "w") as f:
        json.dump(env_data, f, indent=2)
    logger.info(f"Saved benchmark environment to {ENV_OUTPUT}")

    # Generate Chart if matplotlib is available
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        import numpy as np

        workloads = [w[0] for w in WORKLOADS]
        x = np.arange(len(workloads))
        width = 0.20

        fig, ax = plt.subplots(figsize=(10, 6))
        configs = ["A", "B", "C", "D"]
        colors = ["#E05A47", "#F5A623", "#4A90E2", "#49C5BE"]
        labels = ["A: Baseline", "B: Indexed", "C: Partitioned", "D: Materialized"]

        for idx, (cfg, col, lbl) in enumerate(zip(configs, colors, labels)):
            vals = [r["median_ms"] for r in results if r["config"] == cfg]
            rects = ax.bar(x + idx * width - 1.5 * width, vals, width, label=lbl, color=col)
            # Label bars
            for rect in rects:
                h = rect.get_height()
                ax.annotate(f"{h:.1f}",
                            xy=(rect.get_x() + rect.get_width() / 2, h),
                            xytext=(0, 3), textcoords="offset points",
                            ha='center', va='bottom', fontsize=8)

        ax.set_ylabel("Execution Time (ms, median of 5 trials)")
        ax.set_title("Esports Warehouse Physical Optimization Benchmark (A/B/C/D)")
        ax.set_xticks(x)
        ax.set_xticklabels(workloads, fontsize=10, fontweight="bold")
        ax.legend()
        ax.grid(axis='y', linestyle='--', alpha=0.5)
        plt.tight_layout()
        plt.savefig(PLOT_OUTPUT, dpi=150)
        plt.close()
        logger.info(f"Saved benchmark plot to {PLOT_OUTPUT}")
    except Exception as e:
        logger.warning(f"Could not generate plot: {e}")

    return results


if __name__ == "__main__":
    run_benchmarks()
