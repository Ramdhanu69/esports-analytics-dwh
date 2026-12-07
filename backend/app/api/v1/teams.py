"""
Team analytics router matching physical schema.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.core.errors import NotFoundError, ValidationError
from backend.app.models.common import MetaEnvelope, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Teams"])


@router.get("/teams/compare", response_model=ResponseEnvelope[dict])
def compare_teams(
    team_a: int = Query(..., description="Team A key"),
    team_b: int = Query(..., description="Team B key"),
    request: Request = None,
    game_id: Optional[int] = Query(default=None, description="Game ID filter"),
    from_date: Optional[str] = Query(default=None, alias="from"),
    to_date: Optional[str] = Query(default=None, alias="to"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None) if request else None

    if team_a == team_b:
        raise ValidationError("team_a and team_b must be distinct teams.")

    team_a_info = execute_one("SELECT team_key, team_name, country, region, founded_year FROM dim_team WHERE team_key = %s", (team_a,))
    team_b_info = execute_one("SELECT team_key, team_name, country, region, founded_year FROM dim_team WHERE team_key = %s", (team_b,))

    if not team_a_info:
        raise NotFoundError(f"Team A with ID {team_a} not found.")
    if not team_b_info:
        raise NotFoundError(f"Team B with ID {team_b} not found.")

    def get_team_stats(team_key: int):
        conds = ["(m.team1_key = %s OR m.team2_key = %s)"]
        params = [team_key, team_key]
        if game_id:
            conds.append("m.game_key = %s")
            params.append(game_id)
        if from_date:
            conds.append("m.match_ts >= %s::timestamp")
            params.append(from_date)
        if to_date:
            conds.append("m.match_ts <= %s::timestamp")
            params.append(to_date)
        where_sql = " AND ".join(conds)

        sql = f"""
            SELECT 
                COUNT(*) AS total_matches,
                COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END) AS wins,
                COUNT(CASE WHEN m.winner_team_key IS NOT NULL AND m.winner_team_key != %s THEN 1 END) AS losses,
                ROUND(COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END)::numeric / GREATEST(COUNT(*), 1) * 100.0, 1) AS win_rate,
                COALESCE(ROUND(AVG(m.duration_min), 1), 0.0) AS avg_duration_min
            FROM fact_match m
            WHERE {where_sql}
        """
        full_params = [team_key, team_key, team_key] + params
        return execute_one(sql, tuple(full_params)) or {}

    stats_a = get_team_stats(team_a)
    stats_b = get_team_stats(team_b)

    # Head-to-head match history between team A and team B
    h2h_conds = [
        "((m.team1_key = %s AND m.team2_key = %s) OR (m.team1_key = %s AND m.team2_key = %s))"
    ]
    h2h_params = [team_a, team_b, team_b, team_a]
    if game_id:
        h2h_conds.append("m.game_key = %s")
        h2h_params.append(game_id)
    if from_date:
        h2h_conds.append("m.match_ts >= %s::timestamp")
        h2h_params.append(from_date)
    if to_date:
        h2h_conds.append("m.match_ts <= %s::timestamp")
        h2h_params.append(to_date)

    h2h_sql = f"""
        SELECT 
            COUNT(*) AS total_h2h_matches,
            COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END) AS team_a_wins,
            COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END) AS team_b_wins
        FROM fact_match m
        WHERE {' AND '.join(h2h_conds)}
    """
    h2h_res = execute_one(h2h_sql, tuple([team_a, team_b] + h2h_params)) or {}

    data = {
        "team_a": {"info": team_a_info, "stats": stats_a},
        "team_b": {"info": team_b_info, "stats": stats_b},
        "head_to_head": h2h_res
    }

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=data,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/teams/{team_id}/map-winrates", response_model=ResponseEnvelope[List[dict]])
def get_team_map_winrates(
    team_id: int,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    from_date: Optional[str] = Query(default=None, alias="from"),
    to_date: Optional[str] = Query(default=None, alias="to"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_team WHERE team_key = %s", (team_id,))
    if not exists:
        raise NotFoundError(f"Team with ID {team_id} not found.")

    use_mv = (from_date is None and to_date is None)

    if use_mv:
        sql = """
            SELECT 
                mv.map_key, mp.map_name, g.game_name,
                mv.matches AS matches_played, mv.wins,
                (mv.matches - mv.wins) AS losses,
                mv.win_pct AS win_percentage
            FROM mv_team_map_winrate mv
            JOIN dim_map mp ON mv.map_key = mp.map_key
            JOIN dim_game g ON mv.game_key = g.game_key
            WHERE mv.team_key = %s
        """
        params = [team_id]
        if game_id:
            sql += " AND mv.game_key = %s"
            params.append(game_id)
        sql += " ORDER BY mv.matches DESC, mv.win_pct DESC"
        rows = execute_query(sql, tuple(params))
    else:
        conds = ["(m.team1_key = %s OR m.team2_key = %s)"]
        params = [team_id, team_id]
        if game_id:
            conds.append("m.game_key = %s")
            params.append(game_id)
        if from_date:
            conds.append("m.match_ts >= %s::timestamp")
            params.append(from_date)
        if to_date:
            conds.append("m.match_ts <= %s::timestamp")
            params.append(to_date)

        sql = f"""
            SELECT 
                mp.map_key, mp.map_name, g.game_name,
                COUNT(m.match_id) AS matches_played,
                COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END) AS wins,
                COUNT(CASE WHEN m.winner_team_key != %s THEN 1 END) AS losses,
                ROUND(COUNT(CASE WHEN m.winner_team_key = %s THEN 1 END)::numeric / GREATEST(COUNT(m.match_id), 1) * 100.0, 1) AS win_percentage
            FROM fact_match m
            JOIN dim_map mp ON m.map_key = mp.map_key
            JOIN dim_game g ON m.game_key = g.game_key
            WHERE {' AND '.join(conds)}
            GROUP BY mp.map_key, mp.map_name, g.game_name
            ORDER BY matches_played DESC, win_percentage DESC
        """
        full_params = [team_id, team_id, team_id] + params
        rows = execute_query(sql, tuple(full_params))

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
