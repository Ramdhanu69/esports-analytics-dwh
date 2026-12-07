"""
Entities lookup router matching physical schema.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Entities"])


@router.get("/games", response_model=ResponseEnvelope[List[dict]])
def list_games(
    request: Request,
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    rows = execute_query("SELECT game_key, game_name, genre, publisher, mode FROM dim_game ORDER BY game_key")
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/maps", response_model=ResponseEnvelope[List[dict]])
def list_maps(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Filter by game_key"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    sql = "SELECT map_key, map_name, game_key, map_type FROM dim_map"
    params = ()
    if game_id:
        sql += " WHERE game_key = %s"
        params = (game_id,)
    sql += " ORDER BY map_key"
    rows = execute_query(sql, params)
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/teams", response_model=ResponseEnvelope[List[dict]])
def list_teams(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Filter by game_key"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    sql = "SELECT team_key, team_name, country, region, founded_year FROM dim_team"
    params = ()
    if game_id:
        sql = """
            SELECT DISTINCT t.team_key, t.team_name, t.country, t.region, t.founded_year
            FROM dim_team t
            JOIN fact_match m ON t.team_key = m.team1_key OR t.team_key = m.team2_key
            WHERE m.game_key = %s
            ORDER BY t.team_name
        """
        params = (game_id,)
    else:
        sql += " ORDER BY team_name"
    rows = execute_query(sql, params)
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/tournaments", response_model=ResponseEnvelope[List[dict]])
def list_tournaments(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Filter by game_key"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    sql = "SELECT tournament_key, tournament_name, tier, prize_pool_inr, region, start_date, end_date FROM dim_tournament"
    params = ()
    if game_id:
        sql = """
            SELECT DISTINCT tr.tournament_key, tr.tournament_name, tr.tier, tr.prize_pool_inr, tr.region, tr.start_date, tr.end_date
            FROM dim_tournament tr
            JOIN fact_match m ON tr.tournament_key = m.tournament_key
            WHERE m.game_key = %s
            ORDER BY tr.tournament_name
        """
        params = (game_id,)
    else:
        sql += " ORDER BY tournament_name"
    rows = execute_query(sql, params)
    for r in rows:
        if r.get("start_date"):
            r["start_date"] = r["start_date"].isoformat()
        if r.get("end_date"):
            r["end_date"] = r["end_date"].isoformat()
        if r.get("prize_pool_inr") is not None:
            r["prize_pool_inr"] = float(r["prize_pool_inr"])

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/players", response_model=ResponseEnvelope[PaginatedData[dict]])
def list_players(
    request: Request,
    search: Optional[str] = Query(default=None, description="Search handle or real name"),
    game_id: Optional[int] = Query(default=None, description="Filter by game"),
    role: Optional[str] = Query(default=None, description="Filter by primary role"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    conditions = ["1=1"]
    params = []
    
    if search:
        conditions.append("(p.gamer_tag ILIKE %s OR p.real_name ILIKE %s)")
        term = f"%{search.strip()}%"
        params.extend([term, term])
    if game_id:
        conditions.append("rc.game_key = %s")
        params.append(game_id)
    if role:
        conditions.append("p.role ILIKE %s")
        params.append(role)
        
    where_str = " AND ".join(conditions)
    
    count_sql = f"""
        SELECT COUNT(DISTINCT p.player_key) 
        FROM dim_player p
        LEFT JOIN player_rank_current rc ON p.player_key = rc.player_key
        WHERE {where_str}
    """
    total = execute_scalar(count_sql, tuple(params)) or 0
    
    offset = (page - 1) * page_size
    query_params = list(params) + [page_size, offset]
    sql = f"""
        SELECT DISTINCT ON (COALESCE(rc.rating_points, p.initial_rank_points), p.player_key)
            p.player_key,
            p.gamer_tag AS handle,
            p.real_name,
            p.country,
            p.role AS primary_role,
            COALESCE(rc.rank_tier, 'Silver') AS rank_tier,
            COALESCE(rc.rating_points, p.initial_rank_points) AS rank_points,
            p.is_flagged
        FROM dim_player p
        LEFT JOIN player_rank_current rc ON p.player_key = rc.player_key
        WHERE {where_str}
        ORDER BY COALESCE(rc.rating_points, p.initial_rank_points) DESC, p.player_key ASC
        LIMIT %s OFFSET %s
    """
    rows = execute_query(sql, tuple(query_params))
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(
            items=rows,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages
        ),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
