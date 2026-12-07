"""
Materialized view refresh.
"""
from typing import Dict
from .db import get_db_cursor

VIEWS = ("mv_leaderboard", "mv_team_map_winrate", "mv_monthly_player_stats", "mv_tournament_summary")


def refresh_all_views() -> Dict[str, str]:
    """Refresh every view concurrently and record each run in app.refresh_run."""
    results: Dict[str, str] = {}
    with get_db_cursor(autocommit=True) as cur:
        for view in VIEWS:
            try:
                cur.execute(f"REFRESH MATERIALIZED VIEW CONCURRENTLY {view}")
                cur.execute(f"SELECT COUNT(*) FROM {view}")
                rows = cur.fetchone()[0]
                cur.execute(
                    "INSERT INTO app.refresh_run (view_name, completed_at, status, rows_refreshed) VALUES (%s, now(), 'SUCCESS', %s)",
                    (view, rows),
                )
                results[view] = "SUCCESS"
            except Exception as exc:
                cur.execute(
                    "INSERT INTO app.refresh_run (view_name, completed_at, status, error_message) VALUES (%s, now(), 'FAILED', %s)",
                    (view, str(exc)),
                )
                results[view] = "FAILED"
    return results
