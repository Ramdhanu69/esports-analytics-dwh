"""
Leaderboard analytics router matching physical materialized view schema.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Leaderboard"])


class LeaderboardEntry(BaseModel):
    rank: int
    player_key: int
    handle: str
    role: Optional[str] = None
    country: Optional[str] = None
    rank_tier: Optional[str] = None
    rank_points: int
    total_matches: int
    avg_rating: float
    total_kills: int
    total_deaths: int
    total_assists: int
    kd_ratio: float
    avg_headshot_rate: float


@router.get("/leaderboard", response_model=ResponseEnvelope[PaginatedData[LeaderboardEntry]])
def get_leaderboard(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Game ID filter"),
    role: Optional[str] = Query(default=None, description="Player role filter"),
    tier: Optional[str] = Query(default=None, description="Rank tier filter"),
    region: Optional[str] = Query(default=None, description="Country/region filter"),
    from_date: Optional[str] = Query(default=None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(default=None, alias="to", description="End date YYYY-MM-DD"),
    min_matches: int = Query(default=1, ge=1, description="Minimum matches played threshold"),
    sort: str = Query(default="rank_points", description="Sort by rank_points, avg_rating, total_kills, kd_ratio"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[PaginatedData[LeaderboardEntry]]:
    request_id = getattr(request.state, "request_id", None)
    
    conditions = ["1=1"]
    params = []
    if game_id:
        conditions.append("f.game_key = %s")
        params.append(game_id)
    if from_date:
        conditions.append("f.match_ts >= %s::timestamp")
        params.append(from_date)
    if to_date:
        conditions.append("f.match_ts <= %s::timestamp")
        params.append(to_date)
    if role:
        conditions.append("p.role ILIKE %s")
        params.append(role)
    if tier:
        conditions.append("rc.rank_tier ILIKE %s")
        params.append(tier)
    if region:
        conditions.append("p.country ILIKE %s")
        params.append(region)

    where_sql = " AND ".join(conditions)
    having_clause = f"HAVING COUNT(f.perf_id) >= {min_matches}"

    sort_column_map = {
        "rank_points": "rank_points DESC",
        "avg_rating": "avg_rating DESC",
        "total_kills": "total_kills DESC",
        "kd_ratio": "kd_ratio DESC",
        "total_matches": "total_matches DESC"
    }
    order_clause = sort_column_map.get(sort, "rank_points DESC")

    base_cte = f"""
        WITH player_aggs AS (
            SELECT 
                p.player_key,
                p.gamer_tag AS handle,
                p.role,
                p.country,
                COALESCE(rc.rank_tier, 'Silver') AS rank_tier,
                COALESCE(rc.rating_points, p.initial_rank_points) AS rank_points,
                COUNT(f.perf_id) AS total_matches,
                ROUND(AVG(f.rating), 2) AS avg_rating,
                SUM(f.kills) AS total_kills,
                SUM(f.deaths) AS total_deaths,
                SUM(f.assists) AS total_assists,
                ROUND(SUM(f.kills)::numeric / GREATEST(SUM(f.deaths), 1), 2) AS kd_ratio,
                ROUND(100.0 * SUM(f.headshots) / GREATEST(SUM(f.kills), 1), 2) AS avg_headshot_rate
            FROM fact_player_performance f
            JOIN dim_player p ON f.player_key = p.player_key
            LEFT JOIN player_rank_current rc ON f.player_key = rc.player_key AND f.game_key = rc.game_key
            WHERE {where_sql}
            GROUP BY p.player_key, p.gamer_tag, p.role, p.country, rc.rank_tier, rc.rating_points, p.initial_rank_points
            {having_clause}
        )
    """

    count_sql = base_cte + " SELECT COUNT(*) FROM player_aggs"
    total = execute_scalar(count_sql, tuple(params)) or 0

    offset = (page - 1) * page_size
    query_params = list(params) + [page_size, offset]
    data_sql = base_cte + f"""
        SELECT 
            ROW_NUMBER() OVER (ORDER BY {order_clause}, player_key ASC) AS rank,
            player_key, handle, role, country, rank_tier, rank_points,
            total_matches, avg_rating, total_kills, total_deaths, total_assists, kd_ratio, avg_headshot_rate
        FROM player_aggs
        ORDER BY {order_clause}, player_key ASC
        LIMIT %s OFFSET %s
    """
    rows = execute_query(data_sql, tuple(query_params))
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    items = [LeaderboardEntry(**r) for r in rows]

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages
        ),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
