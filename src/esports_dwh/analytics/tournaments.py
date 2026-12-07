"""
Analytics Service: Tournaments & Drilling.
Queries tournament lists, stages, matches, and 3-level drill-down.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all, query_one


def get_tournaments(
    game_key: Optional[int] = None,
    tier: Optional[str] = None,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns tournaments with aggregate statistics (match count from fact_match)."""
    query = """
        SELECT
            tr.tournament_key,
            tr.tournament_name,
            tr.tier,
            tr.start_date,
            tr.end_date,
            tr.prize_pool_inr,
            tr.region,
            COUNT(DISTINCT m.match_id) AS total_matches,
            COUNT(DISTINCT m.team1_key) + COUNT(DISTINCT m.team2_key) AS approximate_teams
        FROM dim_tournament tr
        LEFT JOIN fact_match m ON m.tournament_key = tr.tournament_key
        WHERE (%s::INTEGER IS NULL OR m.game_key = %s::INTEGER)
          AND (%s::VARCHAR IS NULL OR tr.tier = %s::VARCHAR)
        GROUP BY tr.tournament_key, tr.tournament_name, tr.tier, tr.start_date, tr.end_date, tr.prize_pool_inr, tr.region
        ORDER BY tr.start_date DESC;
    """
    return query_all(query, (game_key, game_key, tier, tier), use_test_db=use_test_db)


def get_tournament_stages(tournament_key: int, use_test_db: bool = False) -> List[Dict[str, Any]]:
    """Returns stages and match counts for a tournament."""
    query = """
        SELECT
            m.stage,
            COUNT(*) AS match_count,
            MIN(m.match_ts) AS first_match,
            MAX(m.match_ts) AS last_match
        FROM fact_match m
        WHERE m.tournament_key = %s
        GROUP BY m.stage
        ORDER BY first_match;
    """
    return query_all(query, (tournament_key,), use_test_db=use_test_db)


def get_tournament_matches(
    tournament_key: int,
    stage: Optional[str] = None,
    limit: int = 50,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Returns matches for a tournament and optional stage."""
    query = """
        SELECT
            m.match_id,
            m.match_ts,
            m.stage,
            t1.team_name AS team1_name,
            t2.team_name AS team2_name,
            m.team1_score,
            m.team2_score,
            w.team_name AS winner_name,
            mp.map_name,
            m.duration_min
        FROM fact_match m
        JOIN dim_team t1 ON t1.team_key = m.team1_key
        JOIN dim_team t2 ON t2.team_key = m.team2_key
        JOIN dim_team w ON w.team_key = m.winner_team_key
        JOIN dim_map mp ON mp.map_key = m.map_key
        WHERE m.tournament_key = %s
          AND (%s::VARCHAR IS NULL OR m.stage = %s::VARCHAR)
        ORDER BY m.match_ts DESC
        LIMIT %s;
    """
    return query_all(query, (tournament_key, stage, stage, limit), use_test_db=use_test_db)


def get_match_drilldown(match_id: int, use_test_db: bool = False) -> Dict[str, Any]:
    """Returns match metadata and all 10 player performance rows."""
    match_query = """
        SELECT
            m.match_id,
            m.match_ts,
            g.game_name,
            tr.tournament_name,
            m.stage,
            t1.team_name AS team1_name,
            t2.team_name AS team2_name,
            m.team1_score,
            m.team2_score,
            w.team_name AS winner_name,
            mp.map_name,
            m.duration_min,
            m.total_rounds
        FROM fact_match m
        JOIN dim_game g USING (game_key)
        JOIN dim_tournament tr USING (tournament_key)
        JOIN dim_team t1 ON t1.team_key = m.team1_key
        JOIN dim_team t2 ON t2.team_key = m.team2_key
        JOIN dim_team w ON w.team_key = m.winner_team_key
        JOIN dim_map mp ON mp.map_key = m.map_key
        WHERE m.match_id = %s;
    """
    match_info = query_one(match_query, (match_id,), use_test_db=use_test_db)
    if not match_info:
        return {}

    players_query = """
        SELECT
            p.player_key,
            p.gamer_tag,
            p.role,
            t.team_name,
            f.kills,
            f.deaths,
            f.assists,
            f.headshots,
            f.damage,
            f.score,
            f.rating,
            f.is_mvp,
            f.result,
            f.rank_points_delta
        FROM fact_player_performance f
        JOIN dim_player p USING (player_key)
        JOIN dim_team t USING (team_key)
        WHERE f.match_id = %s
        ORDER BY t.team_name, f.rating DESC;
    """
    players = query_all(players_query, (match_id,), use_test_db=use_test_db)
    return {
        "match": match_info,
        "players": players
    }
