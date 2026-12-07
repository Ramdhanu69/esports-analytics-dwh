"""
Analytics Service: Leaderboards.
Queries mv_leaderboard and live filtered aggregations.
"""
from typing import List, Dict, Any, Optional
from esports_dwh.db import query_all


def get_leaderboard(
    game_key: Optional[int] = None,
    role: Optional[str] = None,
    min_matches: int = 50,
    top_n: int = 50,
    use_test_db: bool = False
) -> List[Dict[str, Any]]:
    """Fetches ranked leaderboard from mv_leaderboard or filtered view."""
    query = """
        SELECT
            game_key,
            player_key,
            gamer_tag,
            role,
            country,
            matches,
            avg_rating,
            avg_kills,
            kpr,
            hs_pct,
            win_pct,
            rnk
        FROM mv_leaderboard
        WHERE (%s::INTEGER IS NULL OR game_key = %s::INTEGER)
          AND (%s::VARCHAR IS NULL OR role = %s::VARCHAR)
          AND matches >= %s
        ORDER BY game_key, rnk
        LIMIT %s;
    """
    params = (game_key, game_key, role, role, min_matches, top_n)
    return query_all(query, params, use_test_db=use_test_db)
