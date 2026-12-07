"""
Analytics Service: Players & Profiles.
Player profiles, radar aggregates, match history, rating trend, and temporal as-of.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all, query_one


def get_player_profile(player_key: int, game_key: Optional[int] = None, use_test_db: bool = False) -> Optional[Dict[str, Any]]:
    """Returns player dimension details and career totals."""
    query = """
        SELECT
            p.player_key,
            p.gamer_tag,
            p.real_name,
            p.country,
            p.age,
            p.role,
            p.join_date,
            p.is_flagged,
            COALESCE(rc.rating_points, p.initial_rank_points) AS current_rank_points,
            COALESCE(rc.rank_tier, 'Gold') AS current_rank_tier,
            t.team_name,
            t.region AS team_region
        FROM dim_player p
        LEFT JOIN player_rank_current rc ON rc.player_key = p.player_key AND (%s::INTEGER IS NULL OR rc.game_key = %s::INTEGER)
        LEFT JOIN player_roster_history rh ON rh.player_key = p.player_key AND rh.valid_to IS NULL
        LEFT JOIN dim_team t ON t.team_key = rh.team_key
        WHERE p.player_key = %s;
    """
    return query_one(query, (game_key, game_key, player_key), use_test_db=use_test_db)


def get_player_matches(
    player_key: int,
    game_key: Optional[int] = None,
    limit: int = 50,
    offset: int = 0,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns chronological matches for player."""
    query = """
        SELECT
            f.match_id,
            f.match_ts,
            g.game_name,
            m.map_name,
            tr.tournament_name,
            f.kills,
            f.deaths,
            f.assists,
            f.headshots,
            f.damage,
            f.score,
            f.rounds_played,
            f.rating,
            f.is_mvp,
            f.result,
            f.rank_points_delta
        FROM fact_player_performance f
        JOIN dim_game g USING (game_key)
        JOIN dim_map m USING (map_key)
        JOIN dim_tournament tr USING (tournament_key)
        WHERE f.player_key = %s
          AND (%s::INTEGER IS NULL OR f.game_key = %s::INTEGER)
        ORDER BY f.match_ts DESC, f.match_id DESC
        LIMIT %s OFFSET %s;
    """
    return query_all(query, (player_key, game_key, game_key, limit, offset), use_test_db=use_test_db)


def get_player_rating_trend(
    player_key: int,
    game_key: int,
    limit: int = 20,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns last N matches with 10-match moving average rating."""
    query = """
        WITH windowed AS (
            SELECT
                f.match_id,
                f.match_ts,
                f.rating,
                ROUND(AVG(f.rating) OVER (
                    ORDER BY f.match_ts, f.match_id
                    ROWS BETWEEN 9 PRECEDING AND CURRENT ROW
                ), 2) AS moving_avg_10,
                ROW_NUMBER() OVER (ORDER BY f.match_ts DESC, f.match_id DESC) as rn
            FROM fact_player_performance f
            WHERE f.player_key = %s AND f.game_key = %s
        )
        SELECT match_id, match_ts, rating, moving_avg_10
        FROM windowed
        WHERE rn <= %s
        ORDER BY match_ts ASC;
    """
    return query_all(query, (player_key, game_key, limit), use_test_db=use_test_db)


def get_player_rank_as_of(
    player_key: int,
    game_key: int,
    as_of_ts: str,
    use_test_db: bool = False
) -> Optional[Dict[str, Any]]:
    """Calls fn_player_rank_as_of to retrieve historical points and tier."""
    query = "SELECT * FROM fn_player_rank_as_of(%s, %s, %s::TIMESTAMP);"
    return query_one(query, (player_key, game_key, as_of_ts), use_test_db=use_test_db)
