"""
Tournament and match exploration router matching physical schema.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.core.errors import NotFoundError
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Tournaments & Matches"])


@router.get("/tournaments/{id}/stages", response_model=ResponseEnvelope[List[dict]])
def get_tournament_stages(
    id: int,
    request: Request,
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_tournament WHERE tournament_key = %s", (id,))
    if not exists:
        raise NotFoundError(f"Tournament with ID {id} not found.")

    sql = """
        SELECT 
            m.stage,
            COUNT(m.match_id) AS total_matches,
            MIN(m.match_ts) AS stage_start,
            MAX(m.match_ts) AS stage_end
        FROM fact_match m
        WHERE m.tournament_key = %s
        GROUP BY m.stage
        ORDER BY stage_start ASC
    """
    rows = execute_query(sql, (id,))
    for r in rows:
        if r.get("stage_start"):
            r["stage_start"] = r["stage_start"].isoformat()
        if r.get("stage_end"):
            r["stage_end"] = r["stage_end"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/tournaments/{id}/matches", response_model=ResponseEnvelope[PaginatedData[dict]])
def get_tournament_matches(
    id: int,
    request: Request,
    stage: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_tournament WHERE tournament_key = %s", (id,))
    if not exists:
        raise NotFoundError(f"Tournament with ID {id} not found.")

    conditions = ["m.tournament_key = %s"]
    params = [id]
    if stage:
        conditions.append("m.stage ILIKE %s")
        params.append(stage)

    where_sql = " AND ".join(conditions)

    count_sql = f"SELECT COUNT(*) FROM fact_match m WHERE {where_sql}"
    total = execute_scalar(count_sql, tuple(params)) or 0

    offset = (page - 1) * page_size
    query_params = list(params) + [page_size, offset]

    sql = f"""
        SELECT 
            m.match_id, m.match_ts, m.stage,
            mp.map_name,
            ta.team_key AS team_a_key, ta.team_name AS team_a_name,
            tb.team_key AS team_b_key, tb.team_name AS team_b_name,
            m.team1_score AS team_a_score, m.team2_score AS team_b_score,
            tw.team_name AS winning_team_name,
            m.duration_min
        FROM fact_match m
        JOIN dim_map mp ON m.map_key = mp.map_key
        JOIN dim_team ta ON m.team1_key = ta.team_key
        JOIN dim_team tb ON m.team2_key = tb.team_key
        LEFT JOIN dim_team tw ON m.winner_team_key = tw.team_key
        WHERE {where_sql}
        ORDER BY m.match_ts DESC, m.match_id DESC
        LIMIT %s OFFSET %s
    """
    rows = execute_query(sql, tuple(query_params))
    for r in rows:
        if r.get("match_ts"):
            r["match_ts"] = r["match_ts"].isoformat()

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(items=rows, total=total, page=page, page_size=page_size, total_pages=total_pages),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/matches/{id}", response_model=ResponseEnvelope[dict])
def get_match_detail(
    id: int,
    request: Request,
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    match_sql = """
        SELECT 
            m.match_id, m.match_ts, m.stage, m.duration_min,
            g.game_key, g.game_name,
            mp.map_key, mp.map_name,
            tr.tournament_key, tr.tournament_name,
            ta.team_key AS team_a_key, ta.team_name AS team_a_name,
            tb.team_key AS team_b_key, tb.team_name AS team_b_name,
            m.team1_score AS team_a_score, m.team2_score AS team_b_score,
            tw.team_key AS winning_team_key, tw.team_name AS winning_team_name
        FROM fact_match m
        JOIN dim_game g ON m.game_key = g.game_key
        JOIN dim_map mp ON m.map_key = mp.map_key
        JOIN dim_tournament tr ON m.tournament_key = tr.tournament_key
        JOIN dim_team ta ON m.team1_key = ta.team_key
        JOIN dim_team tb ON m.team2_key = tb.team_key
        LEFT JOIN dim_team tw ON m.winner_team_key = tw.team_key
        WHERE m.match_id = %s
        LIMIT 1
    """
    match_row = execute_one(match_sql, (id,))
    if not match_row:
        raise NotFoundError(f"Match with ID {id} not found.")

    if match_row.get("match_ts"):
        match_row["match_ts"] = match_row["match_ts"].isoformat()

    perf_sql = """
        SELECT 
            f.perf_id AS performance_id, f.player_key, p.gamer_tag AS handle, p.real_name,
            f.team_key, t.team_name,
            f.kills, f.deaths, f.assists,
            ROUND(f.kills::numeric / GREATEST(f.deaths, 1), 2) AS kd_ratio,
            ROUND(100.0 * f.headshots / GREATEST(f.kills, 1), 2) AS headshot_rate,
            f.damage, f.rating AS match_rating,
            f.is_mvp
        FROM fact_player_performance f
        JOIN dim_player p ON f.player_key = p.player_key
        JOIN dim_team t ON f.team_key = t.team_key
        WHERE f.match_id = %s
        ORDER BY f.team_key ASC, f.kills DESC
    """
    perfs = execute_query(perf_sql, (id,))

    events_row = execute_one("SELECT events FROM match_events WHERE match_id = %s", (id,))
    events = events_row["events"] if events_row and events_row.get("events") else []

    data = {
        "match": match_row,
        "performances": perfs,
        "events": events
    }

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=data,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
