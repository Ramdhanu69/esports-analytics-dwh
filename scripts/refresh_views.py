"""
Script: Refresh Materialized Views.
Provides both sequential stored procedure invocation and concurrent refresh for production views.
"""
import sys
import time
from esports_dwh.db import get_db_cursor, query_one
from esports_dwh.logging_config import setup_logging

logger = setup_logging()

VIEWS = [
    ("mv_leaderboard", "uidx_mv_leaderboard"),
    ("mv_team_map_winrate", "uidx_mv_team_map"),
    ("mv_monthly_player_stats", "uidx_mv_monthly"),
    ("mv_tournament_summary", "uidx_mv_tournament")
]


def refresh_all_concurrently(use_test_db: bool = False) -> None:
    """Refreshes all 4 materialized views using REFRESH MATERIALIZED VIEW CONCURRENTLY."""
    logger.info("Starting concurrent refresh of all 4 materialized views...")
    # CONCURRENTLY requires autocommit=True (cannot run in multi-statement transaction)
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        for view_name, _ in VIEWS:
            t0 = time.perf_counter()
            cur.execute(f"REFRESH MATERIALIZED VIEW CONCURRENTLY {view_name};")
            elapsed = (time.perf_counter() - t0) * 1000.0
            
            # Count rows
            cur.execute(f"SELECT COUNT(*) AS c FROM {view_name};")
            count = cur.fetchone()["c"]
            logger.info(f"Refreshed {view_name} CONCURRENTLY in {elapsed:.2f}ms — Row count: {count}")


def refresh_all_views(use_test_db: bool = False) -> dict:
    """Refreshes all 4 materialized views and logs status to app.refresh_run."""
    results = {}
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        for view_name, _ in VIEWS:
            t0 = time.perf_counter()
            try:
                cur.execute(f"REFRESH MATERIALIZED VIEW CONCURRENTLY {view_name};")
                elapsed = (time.perf_counter() - t0) * 1000.0
                cur.execute(f"SELECT COUNT(*) AS c FROM {view_name};")
                count = cur.fetchone()["c"]
                results[view_name] = "SUCCESS"
                cur.execute(
                    """
                    INSERT INTO app.refresh_run (view_name, completed_at, status, rows_refreshed)
                    VALUES (%s, now(), 'SUCCESS', %s)
                    """,
                    (view_name, count)
                )
            except Exception as e:
                results[view_name] = f"ERROR: {str(e)}"
                cur.execute(
                    """
                    INSERT INTO app.refresh_run (view_name, completed_at, status, error_message)
                    VALUES (%s, now(), 'FAILED', %s)
                    """,
                    (view_name, str(e))
                )
    return results


def refresh_via_stored_proc(use_test_db: bool = False) -> None:
    """Refreshes all views via sp_refresh_all_views()."""
    logger.info("Calling stored procedure sp_refresh_all_views()...")
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        t0 = time.perf_counter()
        cur.execute("CALL sp_refresh_all_views();")
        elapsed = (time.perf_counter() - t0) * 1000.0
        logger.info(f"Procedure sp_refresh_all_views() completed in {elapsed:.2f}ms")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "concurrent"
    if mode == "proc":
        refresh_via_stored_proc()
    else:
        refresh_all_concurrently()
