"""
Analytics Service: Time Series & Temporal Analysis.
ROLLUP hierarchies, weekend/weekday and evening/daytime comparisons, monthly trends.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all


def get_monthly_rollup(
    game_key: Optional[int] = None,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns Year -> Quarter -> Month rollup with grouping levels."""
    query = """
        SELECT
            t.year,
            t.quarter,
            t.month,
            GROUPING(t.year, t.quarter, t.month) AS grouping_code,
            CASE
                WHEN GROUPING(t.year, t.quarter, t.month) = 0 THEN 'Month'
                WHEN GROUPING(t.year, t.quarter, t.month) = 1 THEN 'Quarter Subtotal'
                WHEN GROUPING(t.year, t.quarter, t.month) = 3 THEN 'Year Subtotal'
                ELSE 'Grand Total'
            END AS aggregation_level,
            COUNT(*) AS player_performances,
            COUNT(DISTINCT f.match_id) AS distinct_matches,
            ROUND(AVG(f.rating), 2) AS avg_rating,
            ROUND(AVG(f.kills), 2) AS avg_kills
        FROM fact_player_performance f
        JOIN dim_time t USING (time_key)
        WHERE (%s::INTEGER IS NULL OR f.game_key = %s::INTEGER)
        GROUP BY ROLLUP (t.year, t.quarter, t.month)
        ORDER BY t.year NULLS LAST, t.quarter NULLS LAST, t.month NULLS LAST;
    """
    return query_all(query, (game_key, game_key), use_test_db=use_test_db)


def get_temporal_distribution(
    game_key: Optional[int] = None,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns matches and rating across weekend vs weekday and evening vs daytime."""
    query = """
        SELECT
            t.is_weekend,
            CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END AS time_of_day,
            COUNT(DISTINCT m.match_id) AS total_matches,
            COUNT(*) AS total_performances,
            ROUND(AVG(f.rating), 2) AS avg_rating,
            ROUND(AVG(f.kills), 2) AS avg_kills
        FROM fact_player_performance f
        JOIN fact_match m ON f.match_id = m.match_id AND f.match_ts = m.match_ts
        JOIN dim_time t ON t.time_key = f.time_key
        WHERE (%s::INTEGER IS NULL OR f.game_key = %s::INTEGER)
        GROUP BY t.is_weekend, CASE WHEN t.hour BETWEEN 17 AND 23 THEN 'Evening (17-23)' ELSE 'Day/Morning (0-16)' END
        ORDER BY t.is_weekend, time_of_day;
    """
    return query_all(query, (game_key, game_key), use_test_db=use_test_db)


def get_hourly_activity(
    game_key: Optional[int] = None,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns match counts grouped by hour of day (0-23)."""
    query = """
        SELECT
            t.hour,
            COUNT(DISTINCT m.match_id) AS match_count,
            ROUND(AVG(m.team1_score + m.team2_score), 1) AS avg_total_score
        FROM fact_match m
        JOIN dim_time t ON t.time_key = m.time_key
        WHERE (%s::INTEGER IS NULL OR m.game_key = %s::INTEGER)
        GROUP BY t.hour
        ORDER BY t.hour;
    """
    return query_all(query, (game_key, game_key), use_test_db=use_test_db)
