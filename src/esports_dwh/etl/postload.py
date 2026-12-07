"""
Post-load Maintenance: Materialized View Refresh, Batch Finalization, and ANALYZE.
"""
import uuid
import datetime
from esports_dwh.db import get_db_cursor
from esports_dwh.logging_config import setup_logging

logger = setup_logging()


def refresh_materialized_views(use_test_db: bool = False) -> None:
    """Refreshes all 4 materialized views."""
    logger.info("Refreshing all 4 materialized views...")
    mvs = [
        "mv_leaderboard",
        "mv_team_map_winrate",
        "mv_monthly_player_stats",
        "mv_tournament_summary"
    ]
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        for mv in mvs:
            t0 = datetime.datetime.now(datetime.timezone.utc)
            cur.execute(f"REFRESH MATERIALIZED VIEW {mv};")
            t1 = datetime.datetime.now(datetime.timezone.utc)
            # Log refresh in app.refresh_run
            cur.execute(
                """
                INSERT INTO app.refresh_run (view_name, started_at, completed_at, status, rows_refreshed)
                SELECT %s, %s, %s, 'SUCCESS', COUNT(*) FROM {}
                """.format(mv),
                (mv, t0, t1)
            )
    logger.info("All 4 materialized views refreshed successfully.")


def finalize_batch(
    batch_id: uuid.UUID,
    inserted_matches: int,
    inserted_perf: int,
    rejected: int,
    use_test_db: bool = False
) -> None:
    """Updates batch status to COMPLETED and runs ANALYZE."""
    logger.info(f"Finalizing batch {batch_id}...")
    with get_db_cursor(use_test_db=use_test_db, autocommit=True) as cur:
        cur.execute(
            """
            UPDATE etl_load_batches
            SET status = 'COMPLETED',
                inserted_matches = %s,
                inserted_perf = %s,
                rejected = %s,
                finished_at = now()
            WHERE batch_id = %s;
            """,
            (inserted_matches, inserted_perf, rejected, batch_id)
        )
        cur.execute("ANALYZE;")
    logger.info(f"Batch {batch_id} marked COMPLETED. Database statistics updated.")
