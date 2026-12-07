"""
FastAPI dependencies for authentication, role authorization, and CSRF protection.
"""
from datetime import datetime, timezone
from typing import Callable, List, Optional
from fastapi import Cookie, Depends, Header, Request, status
from pydantic import BaseModel
from backend.app.core.config import settings
from backend.app.core.db import execute_one, execute_query, execute_scalar
from backend.app.core.errors import ForbiddenError, UnauthorizedError
from backend.app.core.security import hash_session_token


class UserPrincipal(BaseModel):
    user_id: str
    username: str
    email: Optional[str] = None
    role: str
    is_active: bool
    session_token_hash: str


# Role Hierarchy: admin > reviewer > analyst > viewer
ROLE_HIERARCHY = {
    "viewer": 1,
    "analyst": 2,
    "reviewer": 3,
    "admin": 4,
}


def get_current_user(
    request: Request,
    session_cookie: Optional[str] = Cookie(default=None, alias=settings.SESSION_COOKIE_NAME),
    authorization: Optional[str] = Header(default=None),
) -> UserPrincipal:
    """Extract and validate the session token from cookie or Authorization header."""
    token = None
    if session_cookie:
        token = session_cookie
    elif authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()

    if not token:
        raise UnauthorizedError("Authentication required. No session credentials provided.")

    token_hash = hash_session_token(token)
    
    # Query database for valid, active, non-expired, non-revoked session
    sql = """
        SELECT s.session_token_hash, s.expires_at, s.revoked_at,
               u.user_id, u.username, u.email, u.role, u.is_active
        FROM app.session s
        JOIN app.user_account u ON s.user_id = u.user_id
        WHERE s.session_token_hash = %s
    """
    row = execute_one(sql, (token_hash,))
    if not row:
        raise UnauthorizedError("Invalid session credentials.")

    now = datetime.now(timezone.utc)
    if row["revoked_at"] is not None:
        raise UnauthorizedError("Session has been revoked.")
    if row["expires_at"] < now:
        raise UnauthorizedError("Session has expired. Please log in again.")
    if not row["is_active"]:
        raise UnauthorizedError("Account has been deactivated.")

    # Update last_seen_at periodically (best effort)
    try:
        from backend.app.core.db import execute_write
        execute_write(
            "UPDATE app.session SET last_seen_at = now() WHERE session_token_hash = %s",
            (token_hash,)
        )
    except Exception:
        pass

    return UserPrincipal(
        user_id=str(row["user_id"]),
        username=row["username"],
        email=row.get("email"),
        role=row["role"],
        is_active=row["is_active"],
        session_token_hash=row["session_token_hash"]
    )


def get_optional_user(
    request: Request,
    session_cookie: Optional[str] = Cookie(default=None, alias=settings.SESSION_COOKIE_NAME),
    authorization: Optional[str] = Header(default=None),
) -> Optional[UserPrincipal]:
    """Return user principal if authenticated, otherwise None without raising."""
    try:
        return get_current_user(request, session_cookie, authorization)
    except UnauthorizedError:
        return None


def require_role(min_role: str) -> Callable[[UserPrincipal], UserPrincipal]:
    """Dependency factory enforcing minimum required role in the hierarchy."""
    def role_checker(user: UserPrincipal = Depends(get_current_user)) -> UserPrincipal:
        user_level = ROLE_HIERARCHY.get(user.role.lower(), 0)
        required_level = ROLE_HIERARCHY.get(min_role.lower(), 0)
        if user_level < required_level:
            raise ForbiddenError(f"Insufficient privileges. Required role level: {min_role}.")
        return user
    return role_checker


def verify_csrf(
    request: Request,
    x_csrf_token: Optional[str] = Header(default=None, alias="X-CSRF-Token"),
    csrf_cookie: Optional[str] = Cookie(default=None, alias=settings.CSRF_COOKIE_NAME),
) -> None:
    """Verify double-submit CSRF token for mutating requests."""
    # Skip CSRF check for safe HTTP methods (GET, HEAD, OPTIONS)
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    # If auth is bearer token (non-browser API client), CSRF is not required
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return

    if not x_csrf_token or not csrf_cookie or x_csrf_token != csrf_cookie:
        raise ForbiddenError("CSRF validation failed. Missing or mismatched anti-forgery token.")


def get_metadata_context() -> dict:
    """Retrieve data provenance origin and latest materialized view refresh timestamp."""
    refreshed_at = execute_scalar("""
        SELECT MAX(completed_at) FROM app.refresh_run WHERE status = 'SUCCESS'
    """)
    if not refreshed_at:
        refreshed_at = datetime.now(timezone.utc).isoformat()
    else:
        refreshed_at = refreshed_at.isoformat()

    origin = execute_scalar("""
        SELECT source_type FROM app.source_catalog WHERE status = 'ACTIVE' ORDER BY created_at DESC LIMIT 1
    """) or settings.DATA_ORIGIN_DEFAULT

    return {
        "data_origin": origin,
        "refreshed_at": refreshed_at
    }
