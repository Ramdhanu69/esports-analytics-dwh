"""
Admin operations router: user management, data import pipeline, view refresh, and audit log.
"""
import csv
import hashlib
import io
import json
import secrets
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Query, Request, UploadFile, status
from pydantic import BaseModel, Field
from ...core.config import settings
from ...core.db import execute_one, execute_query, execute_scalar, execute_write, get_db_cursor, get_dict_cursor
from ...core.deps import UserPrincipal, get_metadata_context, require_role, verify_csrf
from ...core.errors import APIError, ConflictError, NotFoundError, ValidationError
from ...core.security import hash_password
from ...core.views import refresh_all_views
from ...models.common import MetaEnvelope, PaginatedData, ResponseEnvelope

router = APIRouter(prefix="", tags=["Admin Operations"])

IMPORT_TOURNAMENT = "Customer Imports"
REQUIRED_COLUMNS = {"match_date", "game_key", "map_key", "team_a_key", "team_b_key", "team_a_score", "team_b_score"}
JOB_COLUMNS = """job_id, requested_by, origin, state, file_digest, schema_version, file_name,
    submitted_utc, updated_utc, total_rows, valid_rows, rejected_rows, error_summary"""


def _parse_import_csv(content: bytes) -> tuple:
    """
    Parse and validate an uploaded match CSV.
    Returns (total_rows, valid_matches, errors); errors are (row_number, field, rule, snippet).
    """
    try:
        reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
        missing = REQUIRED_COLUMNS - set(reader.fieldnames or [])
        raw_rows = list(reader)
    except (UnicodeDecodeError, csv.Error) as exc:
        raise ValidationError("File is not a readable UTF-8 CSV.") from exc
    if missing:
        raise ValidationError(f"CSV missing mandatory headers: {', '.join(sorted(missing))}")

    maps = {(m["game_key"], m["map_key"]) for m in execute_query("SELECT game_key, map_key FROM dim_map")}
    teams = {t["team_key"] for t in execute_query("SELECT team_key FROM dim_team")}
    span = execute_one("SELECT MIN(full_date) AS first, MAX(full_date) AS last FROM dim_time")

    valid, errors = [], []
    seen = set()
    for row_number, row in enumerate(raw_rows, start=2):
        row_errors = []
        ints = {}
        for field in ("game_key", "map_key", "team_a_key", "team_b_key", "team_a_score", "team_b_score"):
            try:
                ints[field] = int(row[field])
            except (TypeError, ValueError):
                row_errors.append((row_number, field, "INVALID_INTEGER", f"'{row[field]}' is not a whole number"))
        try:
            match_ts = datetime.fromisoformat((row["match_date"] or "").strip()).replace(tzinfo=None)
            if not span["first"] or not span["first"] <= match_ts.date() <= span["last"]:
                row_errors.append((row_number, "match_date", "DATE_OUT_OF_RANGE", f"Must be between {span['first']} and {span['last']}"))
        except ValueError:
            row_errors.append((row_number, "match_date", "INVALID_DATE", f"'{row['match_date']}' is not YYYY-MM-DD"))
        try:
            duration = float(row.get("duration_min") or 40)
            if not 0 < duration < 1000:
                raise ValueError
        except ValueError:
            row_errors.append((row_number, "duration_min", "INVALID_DURATION", f"'{row.get('duration_min')}' is not a valid duration"))

        if len(ints) == 6:
            if ints["team_a_key"] == ints["team_b_key"]:
                row_errors.append((row_number, "team_b_key", "NO_SELF_PLAY", f"Team {ints['team_a_key']} cannot play against itself"))
            for field in ("team_a_key", "team_b_key"):
                if ints[field] not in teams:
                    row_errors.append((row_number, field, "UNKNOWN_TEAM", f"Team {ints[field]} does not exist"))
            if (ints["game_key"], ints["map_key"]) not in maps:
                row_errors.append((row_number, "map_key", "UNKNOWN_MAP", f"Map {ints['map_key']} does not belong to game {ints['game_key']}"))
            if ints["team_a_score"] == ints["team_b_score"]:
                row_errors.append((row_number, "team_b_score", "NO_TIED_SCORES", f"Score tied at {ints['team_a_score']}-{ints['team_b_score']}"))
            if not (0 <= ints["team_a_score"] <= 999 and 0 <= ints["team_b_score"] <= 999):
                row_errors.append((row_number, "team_a_score", "INVALID_SCORE", "Scores must be between 0 and 999"))

        if not row_errors:
            match = {**ints, "match_ts": match_ts, "duration_min": duration}
            identity = tuple(match.values())
            if identity in seen:
                row_errors.append((row_number, "match_date", "DUPLICATE_ROW", "Same match appears earlier in this file"))
            else:
                seen.add(identity)
                valid.append(match)
        errors.extend((n, field, rule, snippet[:255]) for n, field, rule, snippet in row_errors)
    return len(raw_rows), valid, errors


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

    if id == current_user.user_id and (body.is_active is False or (body.role and body.role != "admin")):
        raise ConflictError("You cannot deactivate or demote your own account.")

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
    
    if not (file.filename or "").lower().endswith(".csv"):
        raise ValidationError("Only CSV files are supported for import.")

    # Read and check size limit (25 MB)
    content = await file.read()
    if len(content) > settings.UPLOAD_MAX_BYTES:
        raise APIError(code="PAYLOAD_TOO_LARGE", message=f"File exceeds maximum allowed size ({settings.UPLOAD_MAX_BYTES // (1024 * 1024)}MB)", status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE)

    # Compute SHA-256 digest
    digest = hashlib.sha256(content).hexdigest()

    # Create import job entry
    job_id = execute_scalar(
        """
        INSERT INTO app.import_job (requested_by, origin, state, file_digest, file_name, file_content)
        VALUES (%s, 'CUSTOMER_IMPORT', 'PENDING', %s, %s, %s)
        RETURNING job_id
        """,
        (current_user.user_id, digest, file.filename[:255], content)
    )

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
    
    job = execute_one(f"SELECT {JOB_COLUMNS} FROM app.import_job WHERE job_id = %s", (id,))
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
    
    job = execute_one("SELECT state, file_content FROM app.import_job WHERE job_id = %s", (id,))
    if not job:
        raise NotFoundError(f"Import job with ID {id} not found.")
    if job["state"] not in ("PENDING", "VALIDATED", "FAILED") or job["file_content"] is None:
        raise ConflictError(f"Cannot validate job in state '{job['state']}'.")

    try:
        total_rows, valid, errors = _parse_import_csv(job["file_content"])
    except ValidationError as exc:
        execute_write(
            "UPDATE app.import_job SET state = 'FAILED', error_summary = %s, updated_utc = now() WHERE job_id = %s",
            (exc.message, id)
        )
        raise

    valid_rows = len(valid)
    rejected_rows = total_rows - valid_rows
    final_state = "VALIDATED" if valid_rows else "FAILED"
    if not total_rows:
        err_summary = "The file has no data rows."
    elif rejected_rows:
        err_summary = f"{rejected_rows} rows rejected out of {total_rows}"
    else:
        err_summary = "All rows passed validation."

    with get_db_cursor() as cur:
        cur.execute("DELETE FROM app.import_error WHERE job_id = %s", (id,))
        cur.executemany(
            "INSERT INTO app.import_error (job_id, row_number, field, rule, snippet) VALUES (%s, %s, %s, %s, %s)",
            [(id, *error) for error in errors]
        )
        cur.execute(
            """
            UPDATE app.import_job
            SET state = %s, total_rows = %s, valid_rows = %s, rejected_rows = %s, error_summary = %s, updated_utc = now()
            WHERE job_id = %s
            """,
            (final_state, total_rows, valid_rows, rejected_rows, err_summary, id)
        )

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
    
    source_id = f"IMPORT_JOB_{id}"

    # One transaction: either every valid row is loaded and the job is COMMITTED, or nothing changes
    with get_dict_cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(hashtext('matchintel_import'))")
        cur.execute("SELECT state, file_digest, file_content FROM app.import_job WHERE job_id = %s FOR UPDATE", (id,))
        job = cur.fetchone()
        if not job:
            raise NotFoundError(f"Import job with ID {id} not found.")
        if job["state"] != "VALIDATED":
            raise ConflictError(f"Cannot commit job in state '{job['state']}'. Must be VALIDATED.")
        cur.execute(
            "SELECT 1 FROM app.import_job WHERE file_digest = %s AND state = 'COMMITTED' AND job_id <> %s LIMIT 1",
            (job["file_digest"], id)
        )
        if cur.fetchone():
            raise ConflictError("This exact file has already been imported.")

        _, matches, _ = _parse_import_csv(job["file_content"])
        if not matches:
            raise ConflictError("No valid rows left to import. Validate the job again.")
        first_day = min(m["match_ts"] for m in matches).date()
        last_day = max(m["match_ts"] for m in matches).date()
        cur.execute(
            """
            INSERT INTO dim_tournament (tournament_key, tournament_name, tier, prize_pool_inr, region, start_date, end_date)
            SELECT COALESCE(MAX(tournament_key), 0) + 1, %s, 'B', 0, 'Global', %s, %s FROM dim_tournament
            ON CONFLICT (tournament_name) DO UPDATE
                SET start_date = LEAST(dim_tournament.start_date, EXCLUDED.start_date),
                    end_date = GREATEST(dim_tournament.end_date, EXCLUDED.end_date)
            RETURNING tournament_key
            """,
            (IMPORT_TOURNAMENT, first_day, last_day)
        )
        tournament_key = cur.fetchone()["tournament_key"]
        cur.execute("SELECT COALESCE(MAX(match_id), 0) AS last_id FROM fact_match")
        first_id = cur.fetchone()["last_id"] + 1
        cur.executemany(
            """
            INSERT INTO fact_match (
                match_id, match_ts, time_key, tournament_key, game_key, map_key, team1_key, team2_key,
                winner_team_key, team1_score, team2_score, total_rounds, duration_min, stage, load_batch_id
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'Group', %s)
            """,
            [
                (
                    match_id, m["match_ts"], int(m["match_ts"].strftime("%Y%m%d%H")), tournament_key,
                    m["game_key"], m["map_key"], m["team_a_key"], m["team_b_key"],
                    m["team_a_key"] if m["team_a_score"] > m["team_b_score"] else m["team_b_key"],
                    m["team_a_score"], m["team_b_score"], m["team_a_score"] + m["team_b_score"], m["duration_min"], id
                )
                for match_id, m in enumerate(matches, start=first_id)
            ]
        )
        cur.execute(
            """
            INSERT INTO app.source_catalog (source_id, source_type, license_assertion, importer, date_coverage, status)
            VALUES (%s, 'CUSTOMER_IMPORT', 'Customer supplied match results', %s, %s, 'ACTIVE')
            """,
            (source_id, current_user.username, f"{first_day} to {last_day}")
        )
        cur.execute(
            "UPDATE app.import_job SET state = 'COMMITTED', valid_rows = %s, file_content = NULL, updated_utc = now() WHERE job_id = %s",
            (len(matches), id)
        )

    refresh_results = refresh_all_views()

    # Record in audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'COMMIT_IMPORT', 'app.import_job', %s, 'SUCCESS', %s, %s::jsonb)
        """,
        (current_user.user_id, id, request_id, json.dumps({"source_id": source_id, "valid_rows": len(matches)}))
    )

    meta = get_metadata_context()
    return ResponseEnvelope(
        data={
            "job_id": id,
            "state": "COMMITTED",
            "source_id": source_id,
            "rows_committed": len(matches),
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

    execute_write("UPDATE app.import_job SET state = 'CANCELLED', file_content = NULL, updated_utc = now() WHERE job_id = %s", (id,))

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
    
    results = refresh_all_views()
    failed = [view for view, outcome in results.items() if outcome != "SUCCESS"]

    # Record in audit log
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, 'REFRESH_VIEWS', 'materialized_views', 'all', %s, %s, %s::jsonb)
        """,
        (current_user.user_id, "FAILED" if failed else "SUCCESS", request_id, json.dumps(results))
    )

    if failed:
        raise APIError(code="REFRESH_FAILED", message=f"Refresh failed for: {', '.join(failed)}", status_code=500)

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

    alerts_by_status = execute_query("SELECT CASE WHEN reviewed THEN 'REVIEWED' ELSE 'PENDING' END AS status, COUNT(*) AS cnt FROM suspicious_activity_log GROUP BY 1")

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
