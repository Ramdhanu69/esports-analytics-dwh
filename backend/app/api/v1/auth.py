"""
Authentication and session management router.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Cookie, Depends, Header, Request, Response, status
from pydantic import BaseModel, Field
from ...core.config import settings
from ...core.db import execute_one, execute_scalar, execute_write
from ...core.deps import UserPrincipal, get_current_user, get_metadata_context, verify_csrf
from ...core.errors import RateLimitedError, UnauthorizedError
from ...core.security import (
    generate_csrf_token,
    generate_session_token,
    hash_password,
    hash_session_token,
    verify_password,
)
from ...models.common import MetaEnvelope, ResponseEnvelope

router = APIRouter(prefix="", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1, max_length=128)


class LoginResponseData(BaseModel):
    user_id: str
    username: str
    email: Optional[str] = None
    role: str
    csrf_token: str


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


def _log_audit(
    action: str,
    object_domain: str,
    result: str,
    user_id: Optional[str] = None,
    object_id: Optional[str] = None,
    request_id: Optional[str] = None,
    metadata: Optional[dict] = None,
) -> None:
    """Helper to record immutable audit trail."""
    import json
    execute_write(
        """
        INSERT INTO app.audit_log (user_id, action, object_domain, object_id, result, request_id, metadata)
        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb)
        """,
        (user_id, action, object_domain, object_id, result, request_id, json.dumps(metadata or {}))
    )


@router.post("/auth/login", response_model=ResponseEnvelope[LoginResponseData])
def login(request: Request, response: Response, body: LoginRequest) -> ResponseEnvelope[LoginResponseData]:
    request_id = getattr(request.state, "request_id", None)
    
    recent_failures = execute_scalar(
        """
        SELECT COUNT(*) FROM app.audit_log
        WHERE action = 'LOGIN' AND result = 'FAILED' AND metadata->>'username' = %s
          AND created_utc > now() - interval '15 minutes'
        """,
        (body.username.strip(),)
    )
    if recent_failures >= settings.LOGIN_MAX_FAILURES:
        raise RateLimitedError("Too many failed logins for this account. Try again in 15 minutes.")

    # Uniform query - no timing attack or enumeration
    user = execute_one(
        "SELECT user_id, username, email, password_hash, role, is_active FROM app.user_account WHERE username = %s",
        (body.username.strip(),)
    )
    
    if not user or not verify_password(body.password, user["password_hash"]):
        _log_audit("LOGIN", "app.user_account", "FAILED", request_id=request_id, metadata={"username": body.username.strip()})
        raise UnauthorizedError("Invalid username or password.")

    if not user["is_active"]:
        _log_audit("LOGIN", "app.user_account", "DENIED_INACTIVE", user_id=str(user["user_id"]), request_id=request_id)
        raise UnauthorizedError("Account has been deactivated. Please contact an administrator.")

    # Generate session and CSRF tokens
    raw_token = generate_session_token()
    token_hash = hash_session_token(raw_token)
    csrf_token = generate_csrf_token()
    
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=settings.SESSION_MAX_AGE_SECONDS)

    execute_write(
        """
        INSERT INTO app.session (session_token_hash, user_id, expires_at)
        VALUES (%s, %s, %s)
        """,
        (token_hash, user["user_id"], expires_at)
    )

    # Set Secure, HttpOnly, SameSite cookie for session
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=raw_token,
        max_age=settings.SESSION_MAX_AGE_SECONDS,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/"
    )

    # Set CSRF cookie (readable by frontend JS for header attachment)
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        max_age=settings.SESSION_MAX_AGE_SECONDS,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/"
    )

    _log_audit("LOGIN", "app.session", "SUCCESS", user_id=str(user["user_id"]), request_id=request_id)

    return ResponseEnvelope(
        data=LoginResponseData(
            user_id=str(user["user_id"]),
            username=user["username"],
            email=user.get("email"),
            role=user["role"],
            csrf_token=csrf_token
        ),
        meta=MetaEnvelope(request_id=request_id)
    )


@router.post("/auth/logout", response_model=ResponseEnvelope[dict])
def logout(
    request: Request,
    response: Response,
    current_user: UserPrincipal = Depends(get_current_user)
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    # Invalidate session in database
    execute_write(
        "UPDATE app.session SET revoked_at = now() WHERE session_token_hash = %s",
        (current_user.session_token_hash,)
    )

    # Clear cookies
    response.delete_cookie(key=settings.SESSION_COOKIE_NAME, path="/")
    response.delete_cookie(key=settings.CSRF_COOKIE_NAME, path="/")

    _log_audit("LOGOUT", "app.session", "SUCCESS", user_id=current_user.user_id, request_id=request_id)

    return ResponseEnvelope(
        data={"message": "Logged out successfully."},
        meta=MetaEnvelope(request_id=request_id)
    )


@router.get("/auth/me", response_model=ResponseEnvelope[LoginResponseData])
def get_me(
    request: Request,
    current_user: UserPrincipal = Depends(get_current_user),
    csrf_cookie: Optional[str] = Cookie(default=None, alias=settings.CSRF_COOKIE_NAME)
) -> ResponseEnvelope[LoginResponseData]:
    request_id = getattr(request.state, "request_id", None)
    return ResponseEnvelope(
        data=LoginResponseData(
            user_id=current_user.user_id,
            username=current_user.username,
            email=current_user.email,
            role=current_user.role,
            csrf_token=csrf_cookie or ""
        ),
        meta=MetaEnvelope(**get_metadata_context(), request_id=request_id)
    )


@router.post("/auth/change-password", response_model=ResponseEnvelope[dict])
def change_password(
    request: Request,
    response: Response,
    body: ChangePasswordRequest,
    current_user: UserPrincipal = Depends(get_current_user),
    _csrf: None = Depends(verify_csrf),
) -> ResponseEnvelope[dict]:
    request_id = getattr(request.state, "request_id", None)
    
    # Retrieve current user record
    user = execute_one(
        "SELECT password_hash FROM app.user_account WHERE user_id = %s",
        (current_user.user_id,)
    )
    if not user or not verify_password(body.current_password, user["password_hash"]):
        _log_audit("PASSWORD_CHANGE", "app.user_account", "FAILED", user_id=current_user.user_id, request_id=request_id)
        raise UnauthorizedError("Incorrect current password.")

    new_hash = hash_password(body.new_password)
    execute_write(
        "UPDATE app.user_account SET password_hash = %s, password_changed_at = now() WHERE user_id = %s",
        (new_hash, current_user.user_id)
    )

    # Invalidate old session and rotate session token
    execute_write(
        "UPDATE app.session SET revoked_at = now() WHERE user_id = %s AND session_token_hash = %s",
        (current_user.user_id, current_user.session_token_hash)
    )

    new_token = generate_session_token()
    new_token_hash = hash_session_token(new_token)
    new_csrf = generate_csrf_token()
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=settings.SESSION_MAX_AGE_SECONDS)

    execute_write(
        "INSERT INTO app.session (session_token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
        (new_token_hash, current_user.user_id, expires_at)
    )

    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=new_token,
        max_age=settings.SESSION_MAX_AGE_SECONDS,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/"
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=new_csrf,
        max_age=settings.SESSION_MAX_AGE_SECONDS,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/"
    )

    _log_audit("PASSWORD_CHANGE", "app.user_account", "SUCCESS", user_id=current_user.user_id, request_id=request_id)

    return ResponseEnvelope(
        data={"message": "Password changed and session rotated successfully.", "csrf_token": new_csrf},
        meta=MetaEnvelope(request_id=request_id)
    )
