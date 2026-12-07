"""
Analytics Service: Teams & Comparisons.
Head-to-head comparison, map win rate matrix from unfolded fact_match.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all, query_one


def get_teams_by_game(game_key: int, use_test_db: bool = False) -> List[Dict[str, Any]]:
    """Returns teams for a given game."""
    query = """
        SELECT DISTINCT t.team_key, t.team_name, t.country, t.region
        FROM dim_team t
        JOIN fact_match m ON (m.team1_key = t.team_key OR m.team2_key = t.team_key)
        WHERE m.game_key = %s
        ORDER BY t.team_name;
    """
    return query_all(query, (game_key,), use_test_db=use_test_db)


def compare_teams(
    team_a_key: int,
    team_b_key: int,
    game_key: int,
    use_test_db: bool = False
) -> Dict[str, Any]:
    """Compares two teams: head-to-head record and side-by-side stats."""
    # Head to head matches
    h2h_query = """
        SELECT
            COUNT(*) AS h2h_matches,
            SUM(CASE WHEN winner_team_key = %s THEN 1 ELSE 0 END) AS team_a_wins,
            SUM(CASE WHEN winner_team_key = %s THEN 1 ELSE 0 END) AS team_b_wins,
            ROUND(AVG(CASE WHEN team1_key = %s THEN team1_score ELSE team2_score END), 1) AS team_a_avg_score,
            ROUND(AVG(CASE WHEN team1_key = %s THEN team1_score ELSE team2_score END), 1) AS team_b_avg_score
        FROM fact_match
        WHERE game_key = %s
          AND ((team1_key = %s AND team2_key = %s) OR (team1_key = %s AND team2_key = %s));
    """
    h2h_res = query_one(
        h2h_query,
        (team_a_key, team_b_key, team_a_key, team_b_key, game_key, team_a_key, team_b_key, team_b_key, team_a_key),
        use_test_db=use_test_db
    )

    # Map winrates for both teams from mv_team_map_winrate
    map_query = """
        SELECT
            w.team_key,
            m.map_name,
            w.matches,
            w.wins,
            w.win_pct
        FROM mv_team_map_winrate w
        JOIN dim_map m USING (map_key)
        WHERE w.game_key = %s AND w.team_key IN (%s, %s)
        ORDER BY m.map_name, w.team_key;
    """
    map_rows = query_all(map_query, (game_key, team_a_key, team_b_key), use_test_db=use_test_db)

    return {
        "head_to_head": h2h_res,
        "map_comparison": map_rows
    }
