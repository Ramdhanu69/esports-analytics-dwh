"""
Temporal / time-based trend analysis router matching physical schema.
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_query
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.core.errors import ValidationError
from backend.app.models.common import MetaEnvelope, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Time Analysis"])


@router.get("/time-analysis", response_model=ResponseEnvelope[List[dict]])
def get_time_analysis(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Game ID filter"),
    from_date: Optional[str] = Query(default=None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(default=None, alias="to", description="End date YYYY-MM-DD"),
    bucket: str = Query(default="month", description="Temporal bucket: day, week, month, quarter, year"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    valid_buckets = {
        "day": "TO_CHAR(m.match_ts, 'YYYY-MM-DD')",
        "week": "TO_CHAR(DATE_TRUNC('week', m.match_ts), 'IYYY-\"W\"IW')",
        "month": "TO_CHAR(m.match_ts, 'YYYY-MM')",
        "quarter": "TO_CHAR(m.match_ts, 'YYYY-\"Q\"Q')",
        "year": "TO_CHAR(m.match_ts, 'YYYY')",
    }
    
    bucket_lower = bucket.lower().strip()
    if bucket_lower not in valid_buckets:
        raise ValidationError(f"Invalid bucket '{bucket}'. Allowed values: day, week, month, quarter, year.")

    trunc_expr = valid_buckets[bucket_lower]

    conditions = ["1=1"]
    params = []
    if game_id:
        conditions.append("m.game_key = %s")
        params.append(game_id)
    if from_date:
        conditions.append("m.match_ts >= %s::timestamp")
        params.append(from_date)
    if to_date:
        conditions.append("m.match_ts <= %s::timestamp")
        params.append(to_date)

    where_sql = " AND ".join(conditions)

    sql = f"""
        SELECT 
            {trunc_expr} AS time_bucket,
            COUNT(m.match_id) AS total_matches,
            COUNT(DISTINCT m.tournament_key) AS active_tournaments,
            ROUND(AVG(m.duration_min), 1) AS avg_duration_min
        FROM fact_match m
        WHERE {where_sql}
        GROUP BY time_bucket
        ORDER BY time_bucket ASC
    """
    rows = execute_query(sql, tuple(params))

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
