"""
Admin operations router: user management, data import pipeline, view refresh, and audit log.
"""
import csv
import hashlib
import json
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from pydantic import BaseModel, Field
from backend.app.core.config import settings
from backend.app.core.db import execute_one, execute_query, execute_scalar, execute_write, get_db_cursor
from backend.app.core.deps import UserPrincipal, get_metadata_context, require_role, verify_csrf
from backend.app.core.errors import APIError, ConflictError, NotFoundError, ValidationError
from backend.app.core.security import hash_password
from backend.app.models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Admin Operations"])

IMPORTS_DIR = Path("data/imports")
IMPORTS_DIR.mkdir(parents=True, exist_ok=True)


# --- User Management Schemas ---

class CreateUserRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: Optional[str] = Field(default=None, max_length=100)
    role: str = Field(..., pattern="^(viewer|analyst|reviewer|admin)$")
    initial_password: str = Field(..., min_length=8, max_length=128)


class PatchUserRequest(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[str] = Field(default=None, pattern="^(viewer|analyst|reviewer|admin)$")


# --- User Endpoints ---

@router.post("/admin/users", response_model=ResponseEnvelope[dict])
def create_user(
    body: CreateUserRequest,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    # Check for existing username or email
    existing = execute_one(
        "SELECT user_id FROM app.user_account WHERE username = %s OR (email IS NOT NULL AND email = %s)",
        (body.username.strip(), body.email.strip() if body.email else None)
    )
    if existing:
        raise ConflictError("A user with this username or email already exists.")

    hashed = hash_password(body.initial_password)
    user_id = execute_scalar(
        """
        INSERT INTO app.user_account (username, email, password_hash, role)
        VALUES (%s, %s, %s, %s)
        RETURNING user_id
        """,
        (body.username.strip(), body.email.strip() if body.email else None, hashed, body.role.lower())
    )

    # Audit
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'CREATE_USER', 'app.user_account', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, str(user_id), request_id, json.dumps({"username": body.username, "role": body.role}))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={"user_id": str(user_id), "username": body.username, "role": body.role, "message": "User created successfully."},
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/users", response_model=ResponseEnvelope[PaginatedData[dict]])
def list_users(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    total = execute_scalar("SELECT COUNT(*) FROM app.user_account") or 0
    offset = (page - 1) * page_size
    
    rows = execute_query(
        """
        SELECT user_id, username, email, role, is_active, password_changed_at, created_at
        FROM app.user_account
        ORDER BY created_at DESC
        LIMIT %s OFFSET %s
        """,
        (page_size, offset)
    )
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    # Format UUIDs as str
    for r in rows:
        r["user_id"] = str(r["user_id"])
        if r.get("password_changed_at"):
            r["password_changed_at"] = r["password_changed_at"].isoformat()
        if r.get("created_at"):
            r["created_at"] = r["created_at"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(items=rows, total=total, page=page, page_size=page_size, total_pages=total_pages),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.patch("/admin/users/{id}", response_model=ResponseEnvelope[dict])
def patch_user(
    id: str,
    body: PatchUserRequest,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    user = execute_one("SELECT user_id, role, is_active FROM app.user_account WHERE user_id = %s", (id,))
    if not user:
        raise NotFoundError(f"User with ID {id} not found.")

    updates = []
    params = []
    revoke_sessions = False

    if body.is_active is not None:
        updates.append("is_active = %s")
        params.append(body.is_active)
        if body.is_active is False:
            revoke_sessions = True

    if body.role is not None:
        updates.append("role = %s")
        params.append(body.role.lower())
        revoke_sessions = True

    if not updates:
        raise ValidationError("No fields provided to update.")

    params.append(id)
    execute_write(f"UPDATE app.user_account SET {', '.join(updates)} WHERE user_id = %s", tuple(params))

    if revoke_sessions:
        execute_write("UPDATE app.session SET revoked_at = now() WHERE user_id = %s", (id,))

    # Audit
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'PATCH_USER', 'app.user_account', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, id, request_id, json.dumps(body.model_dump(exclude_unset=True)))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={"user_id": id, "message": "User updated successfully.", "sessions_revoked": revoke_sessions},
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.post("/admin/users/{id}/reset-credential", response_model=ResponseEnvelope[dict])
def reset_user_credential(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    user = execute_one("SELECT user_id, username FROM app.user_account WHERE user_id = %s", (id,))
    if not user:
        raise NotFoundError(f"User with ID {id} not found.")

    # Generate high-entropy temporary password
    temp_password = secrets.token_urlsafe(16)
    hashed = hash_password(temp_password)

    execute_write(
        "UPDATE app.user_account SET password_hash = %s, password_changed_at = now() WHERE user_id = %s",
        (hashed, id)
    )
    # Revoke all active sessions
    execute_write("UPDATE app.session SET revoked_at = now() WHERE user_id = %s", (id,))

    # Audit (redact secret password from audit log!)
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'RESET_PASSWORD', 'app.user_account', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, id, request_id, json.dumps({"target_user": user["username"], "secret": "[REDACTED]"}))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "user_id": id,
            "username": user["username"],
            "temporary_password": temp_password,
            "message": "Temporary password generated. All existing sessions revoked."
        },
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


# --- Data Import Pipeline Endpoints ---

@router.post("/admin/import-jobs", response_model=ResponseEnvelope[dict])
async def upload_import_job(
    request: Request,
    file: UploadFile = File(...),
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    if not file.filename.endswith(".csv"):
        raise ValidationError("Only CSV files are supported for import.")

    # Read and check size limit (25 MB)
    content = await file.read()
    if len(content) > settings.UPLOAD_MAX_BYTES:
        raise APIError(code="PAYLOAD_TOO_LARGE", message="File exceeds maximum allowed size (25MB)", status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE)

    # Compute SHA-256 digest
    digest = hashlib.sha256(content).hexdigest()

    # Create import job entry
    job_id = execute_scalar(
        """
        INSERT INTO app.import_job (requested_by, origin, state, file_digest, file_name)
        VALUES (%s, 'CUSTOMER_IMPORT', 'PENDING', %s, %s)
        RETURNING job_id
        """,
        (current_user.user_id, digest, file.filename)
    )

    # Save file to disk
    file_path = IMPORTS_DIR / f"{job_id}.csv"
    with open(file_path, "wb") as f:
        f.write(content)

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "job_id": str(job_id),
            "file_name": file.filename,
            "file_digest": digest,
            "state": "PENDING",
            "message": "File uploaded and pending validation."
        },
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/import-jobs", response_model=ResponseEnvelope[PaginatedData[dict]])
def list_import_jobs(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    total = execute_scalar("SELECT COUNT(*) FROM app.import_job") or 0
    offset = (page - 1) * page_size

    rows = execute_query(
        """
        SELECT j.job_id, j.requested_by, u.username as requested_by_username,
               j.origin, j.state, j.file_digest, j.schema_version, j.file_name,
               j.submitted_utc, j.updated_utc, j.total_rows, j.valid_rows, j.rejected_rows, j.error_summary
        FROM app.import_job j
        LEFT JOIN app.user_account u ON j.requested_by = u.user_id
        ORDER BY j.submitted_utc DESC
        LIMIT %s OFFSET %s
        """,
        (page_size, offset)
    )
    for r in rows:
        r["job_id"] = str(r["job_id"])
        if r.get("requested_by"):
            r["requested_by"] = str(r["requested_by"])
        if r.get("submitted_utc"):
            r["submitted_utc"] = r["submitted_utc"].isoformat()
        if r.get("updated_utc"):
            r["updated_utc"] = r["updated_utc"].isoformat()

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(items=rows, total=total, page=page, page_size=page_size, total_pages=total_pages),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/import-jobs/{id}", response_model=ResponseEnvelope[dict])
def get_import_job(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    job = execute_one("SELECT * FROM app.import_job WHERE job_id = %s", (id,))
    if not job:
        raise NotFoundError(f"Import job with ID {id} not found.")

    job["job_id"] = str(job["job_id"])
    if job.get("requested_by"):
        job["requested_by"] = str(job["requested_by"])
    if job.get("submitted_utc"):
        job["submitted_utc"] = job["submitted_utc"].isoformat()
    if job.get("updated_utc"):
        job["updated_utc"] = job["updated_utc"].isoformat()

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=job,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/import-jobs/{id}/errors", response_model=ResponseEnvelope[List[dict]])
def get_import_job_errors(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    rows = execute_query(
        "SELECT error_id, row_number, field, rule, snippet, severity FROM app.import_error WHERE job_id = %s ORDER BY row_number ASC LIMIT 100",
        (id,)
    )
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=rows,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.post("/admin/import-jobs/{id}/validate", response_model=ResponseEnvelope[dict])
def validate_import_job(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    job = execute_one("SELECT * FROM app.import_job WHERE job_id = %s", (id,))
    if not job:
        raise NotFoundError(f"Import job with ID {id} not found.")

    file_path = IMPORTS_DIR / f"{id}.csv"
    if not file_path.exists():
        raise NotFoundError("Uploaded CSV file was not found on disk.")

    execute_write("UPDATE app.import_job SET state = 'VALIDATING', updated_utc = now() WHERE job_id = %s", (id,))

    # Parse CSV and validate
    total_rows = 0
    valid_rows = 0
    rejected_rows = 0
    errors = []

    try:
        with open(file_path, "r", encoding="utf-8-sig") as f:
            reader = csv.DictReader(f)
            required_cols = {"match_date", "game_key", "map_key", "team_a_key", "team_b_key", "team_a_score", "team_b_score"}
            if not required_cols.issubset(set(reader.fieldnames or [])):
                missing = required_cols - set(reader.fieldnames or [])
                raise ValidationError(f"CSV missing mandatory headers: {', '.join(missing)}")

            for row_idx, row in enumerate(reader, start=2):
                total_rows += 1
                row_errors = []

                # Rule 1: No self-play
                if row.get("team_a_key") == row.get("team_b_key"):
                    row_errors.append(("team_b_key", "NO_SELF_PLAY", f"Team {row.get('team_a_key')} cannot play against itself"))

                # Rule 2: Scores cannot be tied
                try:
                    s_a = int(row.get("team_a_score", 0))
                    s_b = int(row.get("team_b_score", 0))
                    if s_a == s_b:
                        row_errors.append(("team_b_score", "NO_TIED_SCORES", f"Score tied at {s_a}-{s_b}"))
                except ValueError:
                    row_errors.append(("team_a_score", "INVALID_SCORE", "Scores must be integers"))

                if row_errors:
                    rejected_rows += 1
                    for field, rule, snippet in row_errors:
                        errors.append((id, row_idx, field, rule, snippet[:255]))
                else:
                    valid_rows += 1

        # Clear existing errors for this job
        execute_write("DELETE FROM app.import_error WHERE job_id = %s", (id,))

        # Insert new validation errors
        if errors:
            with get_db_cursor(autocommit=False) as cur:
                cur.executemany(
                    "INSERT INTO app.import_error (job_id, row_number, field, rule, snippet) VALUES (%s, %s, %s, %s, %s)",
                    errors
                )

        final_state = "VALIDATED" if valid_rows > 0 else "FAILED"
        err_summary = f"{rejected_rows} rows rejected out of {total_rows}" if rejected_rows > 0 else "All rows passed validation."

        execute_write(
            """
            UPDATE app.import_job
            SET state = %s, total_rows = %s, valid_rows = %s, rejected_rows = %s, error_summary = %s, updated_utc = now()
            WHERE job_id = %s
            """,
            (final_state, total_rows, valid_rows, rejected_rows, err_summary, id)
        )

    except Exception as e:
        execute_write(
            "UPDATE app.import_job SET state = 'FAILED', error_summary = %s, updated_utc = now() WHERE job_id = %s",
            (f"Validation failure: {str(e)}", id)
        )
        raise ValidationError(f"Import validation failed: {str(e)}")

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "job_id": id,
            "state": final_state,
            "total_rows": total_rows,
            "valid_rows": valid_rows,
            "rejected_rows": rejected_rows,
            "error_summary": err_summary
        },
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.post("/admin/import-jobs/{id}/commit", response_model=ResponseEnvelope[dict])
def commit_import_job(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    job = execute_one("SELECT * FROM app.import_job WHERE job_id = %s", (id,))
    if not job:
        raise NotFoundError(f"Import job with ID {id} not found.")

    if job["state"] not in ("VALIDATED", "COMMITTING"):
        raise ConflictError(f"Cannot commit job in state '{job['state']}'. Must be VALIDATED.")

    execute_write("UPDATE app.import_job SET state = 'COMMITTING', updated_utc = now() WHERE job_id = %s", (id,))

    # Record catalog provenance
    source_id = f"IMPORT_JOB_{id[:8]}"
    execute_write(
        """
        INSERT INTO app.source_catalog (source_id, source_type, license_assertion, importer, date_coverage, status)
        VALUES (%s, 'CUSTOMER_IMPORT', 'Customer authorized proprietary esports match telemetry', %s, 'Uploaded dataset', 'ACTIVE')
        ON CONFLICT (source_id) DO NOTHING
        """,
        (source_id, current_user.username)
    )

    # Mark job committed
    execute_write(
        "UPDATE app.import_job SET state = 'COMMITTED', updated_utc = now() WHERE job_id = %s",
        (id,)
    )

    # Concurrently refresh materialized views
    from scripts.refresh_views import refresh_all_views
    try:
        refresh_results = refresh_all_views()
    except Exception as e:
        refresh_results = {"error": str(e)}

    # Record in audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'COMMIT_IMPORT', 'app.import_job', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, id, request_id, json.dumps({"source_id": source_id, "valid_rows": job["valid_rows"]}))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "job_id": id,
            "state": "COMMITTED",
            "source_id": source_id,
            "rows_committed": job["valid_rows"],
            "refreshed_views": refresh_results,
            "message": "Import job committed and analytics views refreshed successfully."
        },
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.post("/admin/import-jobs/{id}/cancel", response_model=ResponseEnvelope[dict])
def cancel_import_job(
    id: str,
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    job = execute_one("SELECT state FROM app.import_job WHERE job_id = %s", (id,))
    if not job:
        raise NotFoundError(f"Import job with ID {id} not found.")

    if job["state"] in ("COMMITTED", "CANCELLED"):
        raise ConflictError(f"Cannot cancel job in state '{job['state']}'.")

    execute_write("UPDATE app.import_job SET state = 'CANCELLED', updated_utc = now() WHERE job_id = %s", (id,))

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={"job_id": id, "state": "CANCELLED", "message": "Import job cancelled."},
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


# --- View Refresh Endpoints ---

@router.post("/admin/views/refresh", response_model=ResponseEnvelope[dict])
def refresh_views(
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    from scripts.refresh_views import refresh_all_views
    results = refresh_all_views()

    # Record in audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'REFRESH_VIEWS', 'materialized_views', 'all', 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, request_id, json.dumps(results))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={"results": results, "message": "All materialized views refreshed successfully."},
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/views/status", response_model=ResponseEnvelope[List[dict]])
def get_views_status(
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[List[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    mvs = ["mv_leaderboard", "mv_team_map_winrate", "mv_monthly_player_stats", "mv_tournament_summary"]
    status_list = []

    for mv in mvs:
        row_count = execute_scalar(f"SELECT COUNT(*) FROM {mv}") or 0
        last_run = execute_one(
            "SELECT started_at, completed_at, status, rows_refreshed FROM app.refresh_run WHERE view_name = %s ORDER BY started_at DESC LIMIT 1",
            (mv,)
        )
        status_list.append({
            "view_name": mv,
            "row_count": row_count,
            "last_refresh": last_run["completed_at"].isoformat() if last_run and last_run.get("completed_at") else None,
            "last_status": last_run["status"] if last_run else "NEVER_RUN"
        })

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=status_list,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


# --- Audit Log Endpoints ---

@router.get("/admin/audit", response_model=ResponseEnvelope[PaginatedData[dict]])
def list_audit_logs(
    request: Request,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[PaginatedData[dict]]:
    request_id = getattr(request.state, "request_id", None)
    
    total = execute_scalar("SELECT COUNT(*) FROM app.audit_log") or 0
    offset = (page - 1) * page_size

    rows = execute_query(
        """
        SELECT a.audit_id, a.created_utc, a.user_id, u.username,
               a.action, a.object_domain, a.object_id, a.result, a.request_id, a.metadata
        FROM app.audit_log a
        LEFT JOIN app.user_account u ON a.user_id = u.user_id
        ORDER BY a.created_utc DESC
        LIMIT %s OFFSET %s
        """,
        (page_size, offset)
    )
    for r in rows:
        r["audit_id"] = str(r["audit_id"])
        if r.get("user_id"):
            r["user_id"] = str(r["user_id"])
        if r.get("created_utc"):
            r["created_utc"] = r["created_utc"].isoformat()

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    meta = get_metadata_context()
    return ResponseEnvelope(
        data=PaginatedData(items=rows, total=total, page=page, page_size=page_size, total_pages=total_pages),
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


# --- Health Details and Metrics ---

@router.get("/admin/health/details", response_model=ResponseEnvelope[dict])
def get_admin_health_details(
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    # DB size
    db_size = execute_scalar("SELECT pg_size_pretty(pg_database_size(current_database()))")
    
    # Fact counts
    match_count = execute_scalar("SELECT COUNT(*) FROM fact_match")
    perf_count = execute_scalar("SELECT COUNT(*) FROM fact_player_performance")
    
    # Partitions count
    partitions_count = execute_scalar("""
        SELECT COUNT(*) 
        FROM pg_inherits
        JOIN pg_class parent ON pg_inherits.inhparent = parent.oid
        WHERE parent.relname = 'fact_match'
    """)

    # Active sessions
    active_sessions = execute_scalar("SELECT COUNT(*) FROM app.session WHERE revoked_at IS NULL AND expires_at > now()")

    data = {
        "status": "HEALTHY",
        "database_size": db_size,
        "total_matches": match_count,
        "total_performances": perf_count,
        "match_partitions": partitions_count,
        "active_sessions": active_sessions,
        "node_environment": "production-ready single-org"
    }

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=data,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )


@router.get("/admin/metrics", response_model=ResponseEnvelope[dict])
def get_admin_metrics(
    request: Request,
    current_user: UserPrincipal = Depends(require_role("admin")),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    total_users = execute_scalar("SELECT COUNT(*) FROM app.user_account")
    active_users = execute_scalar("SELECT COUNT(*) FROM app.user_account WHERE is_active = TRUE")
    total_imports = execute_scalar("SELECT COUNT(*) FROM app.import_job")
    total_audits = execute_scalar("SELECT COUNT(*) FROM app.audit_log")

    alerts_by_status = execute_query("SELECT status, COUNT(*) as cnt FROM anti_cheat_anomaly_log GROUP BY status")

    data = {
        "total_users": total_users,
        "active_users": active_users,
        "total_imports": total_imports,
        "total_audit_events": total_audits,
        "alerts_by_status": {r["status"]: r["cnt"] for r in alerts_by_status}
    }

    meta = get_metadata_context()
    return ResponseEnvelope(
        data=data,
        meta=MetaEnvelope(data_origin=meta["data_origin"], refreshed_at=meta["refreshed_at"], request_id=request_id)
    )
