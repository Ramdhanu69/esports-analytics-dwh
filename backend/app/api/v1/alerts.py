"""
Statistical integrity alert triage and review router matching physical schema.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from backend.app.core.db import execute_one, execute_query, execute_scalar, execute_write
from backend.app.core.deps import UserPrincipal, get_current_user, get_metadata_context, require_role, verify_csrf
from backend.app.core.errors import NotFoundError, ValidationError
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Analytics - Integrity Alerts"])


class ReviewAlertRequest(BaseModel):
    decision: str = Field(..., description="DISMISSED, CONFIRMED, ESCALATED, or REVIEWED_NO_CONCLUSION")
    note: str = Field(..., min_length=3, max_length=500, description="Reviewer reasoning note")


@router.get("/alerts", response_model=ResponseEnvelope[PaginatedData[dict]])
def list_alerts(
    request: Request,
    status: Optional[str] = Query(default=None, description="Status filter: PENDING, REVIEWED"),
    game_id: Optional[int] = Query(default=None, description="Game ID filter"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    conditions = ["1=1"]
    params = []

    if status:
        st = status.upper().strip()
        if st in ("PENDING", "UNREVIEWED", "FALSE"):
            conditions.append("a.reviewed = FALSE")
        elif st in ("REVIEWED", "TRUE", "DISMISSED"):
            conditions.append("a.reviewed = TRUE")
    if game_id:
        conditions.append("a.game_key = %s")
        params.append(game_id)

    where_sql = " AND ".join(conditions)

    count_sql = f"SELECT COUNT(*) FROM suspicious_activity_log a WHERE {where_sql}"
    total = execute_scalar(count_sql, tuple(params)) or 0

    offset = (page - 1) * page_size
    query_params = list(params) + [page_size, offset]

    sql = f"""
        SELECT 
            a.alert_id AS anomaly_id, a.match_id, a.player_key, p.gamer_tag AS handle, p.country,
            a.game_key, g.game_name,
            a.reason_code AS anomaly_type,
            ROUND(a.hs_ratio, 4) AS metric_value,
            a.rating AS threshold_value,
            CASE WHEN a.reviewed THEN 'REVIEWED' ELSE 'PENDING' END AS status,
            a.detected_at AS logged_at,
            a.reviewed_at,
            a.review_note AS reviewer_notes
        FROM suspicious_activity_log a
        JOIN dim_player p ON a.player_key = p.player_key
        JOIN dim_game g ON a.game_key = g.game_key
        WHERE {where_sql}
        ORDER BY a.detected_at DESC, a.alert_id DESC
        LIMIT %s OFFSET %s
    """
    rows = execute_query(sql, tuple(query_params))
    for r in rows:
        if r.get("logged_at"):
            r["logged_at"] = r["logged_at"].isoformat()
        if r.get("reviewed_at"):
            r["reviewed_at"] = r["reviewed_at"].isoformat()

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(items=rows, total=total, page=page, page_size=page_size, total_pages=total_pages),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/alerts/{id}", response_model=ResponseEnvelope[dict])
def get_alert_detail(
    id: int,
    request: Request,
    current_user: UserPrincipal = Depends(get_current_user),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    sql = """
        SELECT 
            a.alert_id AS anomaly_id, a.match_id, a.player_key, p.gamer_tag AS handle, p.real_name, p.country, p.is_flagged,
            a.game_key, g.game_name,
            a.reason_code AS anomaly_type, a.reason,
            ROUND(a.hs_ratio, 4) AS metric_value,
            a.rating AS threshold_value,
            CASE WHEN a.reviewed THEN 'REVIEWED' ELSE 'PENDING' END AS status,
            a.detected_at AS logged_at,
            a.reviewed_at,
            a.review_note AS reviewer_notes,
            m.match_ts, mp.map_name, tr.tournament_name
        FROM suspicious_activity_log a
        JOIN dim_player p ON a.player_key = p.player_key
        JOIN dim_game g ON a.game_key = g.game_key
        JOIN fact_match m ON a.match_id = m.match_id
        JOIN dim_map mp ON m.map_key = mp.map_key
        JOIN dim_tournament tr ON m.tournament_key = tr.tournament_key
        WHERE a.alert_id = %s
        LIMIT 1
    """
    row = execute_one(sql, (id,))
    if not row:
        raise NotFoundError(f"Alert with ID {id} not found.")

    if row.get("logged_at"):
        row["logged_at"] = row["logged_at"].isoformat()
    if row.get("reviewed_at"):
        row["reviewed_at"] = row["reviewed_at"].isoformat()
    if row.get("match_ts"):
        row["match_ts"] = row["match_ts"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=row,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.post("/alerts/{id}/review", response_model=ResponseEnvelope[dict])
def review_alert(
    id: int,
    body: ReviewAlertRequest,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("reviewer")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    alert = execute_one("SELECT alert_id, reviewed FROM suspicious_activity_log WHERE alert_id = %s", (id,))
    if not alert:
        raise NotFoundError(f"Alert with ID {id} not found.")

    notes_with_decision = f"[{body.decision}] {body.note}"

    # Use procedure sp_review_alert(alert_id, reviewed_by, action, notes)
    try:
        execute_write(
            "CALL sp_review_alert(%s, %s, %s, %s)",
            (id, current_user.username, body.decision, notes_with_decision)
        )
    except Exception:
        # Fallback to direct update if procedure parameter types vary
        execute_write(
            """
            UPDATE suspicious_activity_log
            SET reviewed = TRUE, reviewed_at = clock_timestamp(), review_note = %s
            WHERE alert_id = %s
            """,
            (notes_with_decision, id)
        )
        execute_write(
            """
            INSERT INTO alert_review_audit (alert_id, action, old_reviewed, new_reviewed, note, actor)
            VALUES (%s, %s, %s, TRUE, %s, %s)
            """,
            (id, body.decision, alert["reviewed"], body.note, current_user.username)
        )

    # Operational audit log
    import json
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'ALERT_REVIEW', 'suspicious_activity_log', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, str(id), request_id, json.dumps({
            "decision": body.decision,
            "reviewer": current_user.username,
            "note": body.note
        }))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "anomaly_id": id,
            "status": "REVIEWED",
            "decision": body.decision,
            "reviewed_by": current_user.username,
            "message": "Alert reviewed successfully."
        },
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
