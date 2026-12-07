"""
Overview analytics summary router matching physical schema.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context
from backend.app.models.common import MetaEnvelope, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Overview"])


class OverviewData(BaseModel):
    total_matches: int
    total_players: int
    total_teams: int
    total_tournaments: int
    open_alerts: int
    total_duration_hours: float
    top_winning_team: Optional[dict] = None
    matches_by_game: list = Field(default_factory=list)


@router.get("/overview", response_model=ResponseEnvelope[OverviewData])
def get_overview(
    request: Request,
    game_id: Optional[int] = Query(default=None, description="Filter by game_key"),
    from_date: Optional[str] = Query(default=None, alias="from", description="Start date YYYY-MM-DD"),
    to_date: Optional[str] = Query(default=None, alias="to", description="End date YYYY-MM-DD"),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[OverviewData]:
    request_id = getattr(request.state, "request_id", None)
    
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
    where_clause = " AND ".join(conditions)

    sql = f"""
        SELECT 
            COUNT(DISTINCT m.match_id) AS total_matches,
            COUNT(DISTINCT m.tournament_key) AS total_tournaments,
            ROUND(COALESCE(SUM(m.duration_min), 0) / 60.0, 1) AS total_duration_hours
        FROM fact_match m
        WHERE {where_clause}
    """
    row = execute_one(sql, tuple(params)) or {}
    total_matches = row.get("total_matches", 0)
    total_tournaments = row.get("total_tournaments", 0)
    total_duration_hours = float(row.get("total_duration_hours", 0.0))

    perf_sql = f"""
        SELECT 
            COUNT(DISTINCT p.player_key) AS total_players,
            COUNT(DISTINCT p.team_key) AS total_teams
        FROM fact_player_performance p
        WHERE {where_clause.replace('m.', 'p.')}
    """
    perf_row = execute_one(perf_sql, tuple(params)) or {}
    total_players = perf_row.get("total_players", 0)
    total_teams = perf_row.get("total_teams", 0)

    # Open alerts (reviewed = FALSE) from suspicious_activity_log
    alert_conds = ["reviewed = FALSE"]
    alert_params = []
    if game_id:
        alert_conds.append("game_key = %s")
        alert_params.append(game_id)
    open_alerts = execute_one(
        f"SELECT COUNT(*) as cnt FROM suspicious_activity_log WHERE {' AND '.join(alert_conds)}",
        tuple(alert_params)
    )
    open_alert_count = open_alerts.get("cnt", 0) if open_alerts else 0

    # Top winning team
    top_team_sql = f"""
        SELECT t.team_name, COUNT(*) as wins
        FROM fact_match m
        JOIN dim_team t ON m.winner_team_key = t.team_key
        WHERE {where_clause} AND m.winner_team_key IS NOT NULL
        GROUP BY t.team_name
        ORDER BY wins DESC
        LIMIT 1
    """
    top_team_row = execute_one(top_team_sql, tuple(params))

    # Matches by game
    game_sql = f"""
        SELECT g.game_name, COUNT(m.match_id) as match_count
        FROM fact_match m
        JOIN dim_game g ON m.game_key = g.game_key
        WHERE {where_clause}
        GROUP BY g.game_name
        ORDER BY match_count DESC
    """
    game_rows = execute_query(game_sql, tuple(params))

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=OverviewData(
            total_matches=total_matches,
            total_players=total_players,
            total_teams=total_teams,
            total_tournaments=total_tournaments,
            open_alerts=open_alert_count,
            total_duration_hours=total_duration_hours,
            top_winning_team=top_team_row,
            matches_by_game=game_rows
        ),
        meta=MetaEnvelope(
            data_origin=meta["data_origin"],
            refreshed_at=meta["refreshed_at"],
            request_id=request_id
        )
    )
