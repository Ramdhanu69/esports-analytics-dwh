"""
Player deep analytics router matching physical schema.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.core.errors import NotFoundError, ValidationError
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Players"])


@router.get("/players/{player_id}", response_model=ResponseEnvelope[dict])
def get_player_profile(
    player_id: int,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    player = execute_one(
        """
        SELECT p.player_key, p.gamer_tag AS handle, p.real_name, p.country, p.age,
               p.role AS primary_role, p.is_flagged,
               COALESCE(rc.rank_tier, 'Silver') AS rank_tier,
               COALESCE(rc.rating_points, p.initial_rank_points) AS rank_points,
               g.game_name
        FROM dim_player p
        LEFT JOIN player_rank_current rc ON p.player_key = rc.player_key
        LEFT JOIN dim_game g ON rc.game_key = g.game_key
        WHERE p.player_key = %s
        LIMIT 1
        """,
        (player_id,)
    )
    if not player:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    perf_sql = """
        SELECT 
            COUNT(f.perf_id) AS total_matches,
            COALESCE(ROUND(AVG(f.rating), 2), 0.0) AS avg_rating,
            COALESCE(SUM(f.kills), 0) AS total_kills,
            COALESCE(SUM(f.deaths), 0) AS total_deaths,
            COALESCE(SUM(f.assists), 0) AS total_assists,
            COALESCE(ROUND(SUM(f.kills)::numeric / GREATEST(SUM(f.deaths), 1), 2), 0.0) AS kd_ratio,
            COALESCE(ROUND(100.0 * SUM(f.headshots) / GREATEST(SUM(f.kills), 1), 2), 0.0) AS avg_headshot_rate,
            COALESCE(SUM(CASE WHEN f.is_mvp THEN 1 ELSE 0 END), 0) AS mvp_count,
            COALESCE(SUM(CASE WHEN f.result = 'W' THEN 1 ELSE 0 END), 0) AS win_count,
            COALESCE(SUM(CASE WHEN f.result = 'L' THEN 1 ELSE 0 END), 0) AS loss_count,
            COALESCE(ROUND(100.0 * SUM(CASE WHEN f.result = 'W' THEN 1 ELSE 0 END) / GREATEST(COUNT(f.perf_id), 1), 1), 0.0) AS win_rate,
            COALESCE(ROUND(SUM(f.damage)::numeric / GREATEST(SUM(f.rounds_played), 1), 1), 0.0) AS avg_damage_per_round,
            COALESCE(ROUND(SUM(f.score)::numeric / GREATEST(SUM(f.rounds_played), 1), 1), 0.0) AS avg_score_per_round,
            COALESCE(SUM(f.rounds_played), 0) AS total_rounds
        FROM fact_player_performance f
        WHERE f.player_key = %s
    """
    params = [player_id]
    if game_id:
        perf_sql += " AND f.game_key = %s"
        params.append(game_id)
        
    stats = execute_one(perf_sql, tuple(params)) or {}

    teams_sql = """
        SELECT DISTINCT t.team_key, t.team_name, rh.valid_from, rh.valid_to
        FROM player_roster_history rh
        JOIN dim_team t ON rh.team_key = t.team_key
        WHERE rh.player_key = %s
        ORDER BY rh.valid_from DESC
    """
    teams = execute_query(teams_sql, (player_id,))
    for tm in teams:
        if tm.get("valid_from"):
            tm["valid_from"] = tm["valid_from"].isoformat()
        if tm.get("valid_to"):
            tm["valid_to"] = tm["valid_to"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={"profile": player, "stats": stats, "teams": teams},
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/players/{player_id}/matches", response_model=ResponseEnvelope[PaginatedData[dict]])
def get_player_matches(
    player_id: int,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    map_id: Optional[int] = Query(default=None),
    from_date: Optional[str] = Query(default=None, alias="from"),
    to_date: Optional[str] = Query(default=None, alias="to"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_player WHERE player_key = %s", (player_id,))
    if not exists:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    conditions = ["f.player_key = %s"]
    params = [player_id]

    if game_id:
        conditions.append("f.game_key = %s")
        params.append(game_id)
    if map_id:
        conditions.append("f.map_key = %s")
        params.append(map_id)
    if from_date:
        conditions.append("f.match_ts >= %s::timestamp")
        params.append(from_date)
    if to_date:
        conditions.append("f.match_ts <= %s::timestamp")
        params.append(to_date)

    where_sql = " AND ".join(conditions)

    count_sql = f"SELECT COUNT(*) FROM fact_player_performance f WHERE {where_sql}"
    total = execute_scalar(count_sql, tuple(params)) or 0

    offset = (page - 1) * page_size
    query_params = list(params) + [page_size, offset]

    sql = f"""
        SELECT 
            f.match_id, f.match_ts, f.game_key, g.game_name,
            mp.map_key, mp.map_name, tr.tournament_name,
            t.team_name,
            CASE 
                WHEN f.team_key = m.team1_key THEN t2.team_name
                ELSE t1.team_name
            END AS opponent_team_name,
            CASE 
                WHEN f.team_key = m.team1_key THEN m.team1_score || ' - ' || m.team2_score
                ELSE m.team2_score || ' - ' || m.team1_score
            END AS score_display,
            f.kills, f.deaths, f.assists,
            f.rounds_played,
            ROUND(f.kills::numeric / GREATEST(f.deaths, 1), 2) AS kd_ratio,
            ROUND(100.0 * f.headshots / GREATEST(f.kills, 1), 2) AS headshot_rate,
            f.damage,
            ROUND(f.damage::numeric / GREATEST(f.rounds_played, 1), 1) AS adr,
            ROUND(f.score::numeric / GREATEST(f.rounds_played, 1), 1) AS score_per_round,
            f.rating AS match_rating,
            f.is_mvp, (f.result = 'W') AS won
        FROM fact_player_performance f
        JOIN dim_game g ON f.game_key = g.game_key
        JOIN dim_map mp ON f.map_key = mp.map_key
        JOIN dim_tournament tr ON f.tournament_key = tr.tournament_key
        JOIN dim_team t ON f.team_key = t.team_key
        JOIN fact_match m ON f.match_id = m.match_id
        LEFT JOIN dim_team t1 ON m.team1_key = t1.team_key
        LEFT JOIN dim_team t2 ON m.team2_key = t2.team_key
        WHERE {where_sql}
        ORDER BY f.match_ts DESC, f.match_id DESC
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


@router.get("/players/{player_id}/rating-trend", response_model=ResponseEnvelope[List[dict]])
def get_player_rating_trend(
    player_id: int,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    from_date: Optional[str] = Query(default=None, alias="from"),
    to_date: Optional[str] = Query(default=None, alias="to"),
    window: int = Query(default=10, ge=2, le=50, description="Moving average window size"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_player WHERE player_key = %s", (player_id,))
    if not exists:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    conditions = ["f.player_key = %s"]
    params = [player_id]
    if game_id:
        conditions.append("f.game_key = %s")
        params.append(game_id)
    if from_date:
        conditions.append("f.match_ts >= %s::timestamp")
        params.append(from_date)
    if to_date:
        conditions.append("f.match_ts <= %s::timestamp")
        params.append(to_date)

    where_sql = " AND ".join(conditions)

    sql = f"""
        SELECT 
            f.match_id,
            f.match_ts,
            f.rating AS match_rating,
            f.kills,
            f.deaths,
            ROUND(AVG(f.rating) OVER (
                ORDER BY f.match_ts ASC, f.match_id ASC
                ROWS BETWEEN %s PRECEDING AND CURRENT ROW
            ), 2) AS moving_avg_rating
        FROM fact_player_performance f
        WHERE {where_sql}
        ORDER BY f.match_ts ASC, f.match_id ASC
    """
    query_params = [window - 1] + params
    rows = execute_query(sql, tuple(query_params))
    for r in rows:
        if r.get("match_ts"):
            r["match_ts"] = r["match_ts"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/players/{player_id}/rank-as-of", response_model=ResponseEnvelope[dict])
def get_player_rank_as_of(
    player_id: int,
    request: Request,
    at: str = Query(..., description="Timestamp YYYY-MM-DD HH:MI:SS or YYYY-MM-DD"),
    game_id: Optional[int] = Query(default=None),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_player WHERE player_key = %s", (player_id,))
    if not exists:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    # Determine game_id if not supplied
    if not game_id:
        game_id = execute_scalar("SELECT game_key FROM player_rank_current WHERE player_key = %s LIMIT 1", (player_id,)) or 1

    sql = "SELECT rank_tier, rating_points AS rank_points FROM fn_player_rank_as_of(%s, %s, %s::timestamp)"
    try:
        row = execute_one(sql, (player_id, game_id, at))
    except Exception as e:
        raise ValidationError(f"Invalid timestamp or execution error: {str(e)}")

    if not row or row["rank_points"] is None:
        raise NotFoundError(f"No rank history recorded for player {player_id} as of {at}.")

    data = {
        "player_id": player_id,
        "game_id": game_id,
        "as_of": at,
        "rank_tier": row["rank_tier"],
        "rank_points": row["rank_points"]
    }

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=data,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/players/{player_id}/maps", response_model=ResponseEnvelope[List[dict]])
def get_player_maps(
    player_id: int,
    request: Request,
    game_id: Optional[int] = Query(default=None),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_player WHERE player_key = %s", (player_id,))
    if not exists:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    conditions = ["f.player_key = %s"]
    params = [player_id]
    if game_id:
        conditions.append("f.game_key = %s")
        params.append(game_id)

    sql = f"""
        SELECT 
            f.map_key,
            mp.map_name,
            COUNT(f.perf_id) AS total_matches,
            COUNT(CASE WHEN f.result = 'WIN' THEN 1 END) AS wins,
            COUNT(CASE WHEN f.result = 'LOSS' THEN 1 END) AS losses,
            ROUND(COUNT(CASE WHEN f.result = 'WIN' THEN 1 END)::numeric / GREATEST(COUNT(f.perf_id), 1) * 100.0, 1) AS win_rate,
            ROUND(AVG(f.rating), 2) AS avg_rating
        FROM fact_player_performance f
        JOIN dim_map mp ON f.map_key = mp.map_key
        WHERE {' AND '.join(conditions)}
        GROUP BY f.map_key, mp.map_name
        ORDER BY total_matches DESC, win_rate DESC
    """
    rows = execute_query(sql, tuple(params))
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/players/{player_id}/rank-history", response_model=ResponseEnvelope[List[dict]])
def get_player_rank_history(
    player_id: int,
    request: Request,
    limit: int = Query(default=50, ge=1, le=200),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    exists = execute_scalar("SELECT 1 FROM dim_player WHERE player_key = %s", (player_id,))
    if not exists:
        raise NotFoundError(f"Player with ID {player_id} not found.")

    sql = """
        SELECT 
            rank_tier,
            rating_points AS rank_points,
            valid_from,
            valid_to
        FROM player_rank_history
        WHERE player_key = %s
        ORDER BY valid_from ASC
        LIMIT %s
    """
    rows = execute_query(sql, (player_id, limit))
    for r in rows:
        if r.get("valid_from"):
            r["valid_from"] = r["valid_from"].isoformat()
        if r.get("valid_to"):
            r["valid_to"] = r["valid_to"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )

