"""
Analytics Service: Statistical Integrity & Anti-Cheat Alerts.
Queries suspicious activity log, review states, and review actions.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all, query_one, execute_sql


def get_alerts(
    reviewed: Optional[bool] = None,
    game_key: Optional[int] = None,
    severity: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Fetches suspicious activity log entries with player details."""
    query = """
        SELECT
            a.alert_id,
            a.player_key,
            p.gamer_tag,
            p.role,
            g.game_name,
            a.match_id,
            a.match_ts,
            a.reason,
            a.severity,
            a.metric_value,
            a.threshold_value,
            a.reviewed,
            a.reviewed_by,
            a.reviewed_at,
            a.notes,
            a.created_at
        FROM suspicious_activity_log a
        JOIN dim_player p USING (player_key)
        JOIN dim_game g USING (game_key)
        WHERE (%s::BOOLEAN IS NULL OR a.reviewed = %s::BOOLEAN)
          AND (%s::INTEGER IS NULL OR a.game_key = %s::INTEGER)
          AND (%s::VARCHAR IS NULL OR a.severity = %s::VARCHAR)
        ORDER BY a.created_at DESC
        LIMIT %s OFFSET %s;
    """
    return query_all(
        query,
        (reviewed, reviewed, game_key, game_key, severity, severity, limit, offset),
        use_test_db=use_test_db
    )


def get_alert_summary(use_test_db: bool = False) -> Dict[str, Any]:
    """Returns count of total alerts, open alerts, reviewed alerts, and flagged players."""
    query = """
        SELECT
            COUNT(*) AS total_alerts,
            COUNT(*) FILTER (WHERE NOT reviewed) AS open_alerts,
            COUNT(*) FILTER (WHERE reviewed) AS reviewed_alerts,
            COUNT(DISTINCT player_key) AS unique_players_alerted,
            (SELECT COUNT(*) FROM dim_player WHERE is_flagged = TRUE) AS flagged_players_count
        FROM suspicious_activity_log;
    """
    return query_one(query, use_test_db=use_test_db) or {}


def review_alert(
    alert_id: int,
    reviewed_by: str,
    action: str = "CONFIRMED",
    notes: Optional[str] = None,
    use_test_db: bool = False
) -> Dict[str, Any]:
    """Applies review action via audit procedure and returns updated record."""
    call_proc = "CALL sp_review_alert(%s, %s, %s, %s);"
    execute_statement(call_proc, (alert_id, reviewed_by, action, notes), use_test_db=use_test_db)
    fetch_query = "SELECT * FROM suspicious_activity_log WHERE alert_id = %s;"
    return query_one(fetch_query, (alert_id,), use_test_db=use_test_db) or {}
