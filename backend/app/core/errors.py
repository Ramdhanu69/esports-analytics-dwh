"""
Standard exception hierarchy and FastAPI error handling.
"""
from typing import Optional
from fastapi import Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from ..models.common import ErrorEnvelope, ErrorDetail


class APIError(Exception):
    def __init__(self, code: str, message: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class NotFoundError(APIError):
    def __init__(self, message: str = "Resource not found"):
        super().__init__(code="NOT_FOUND", message=message, status_code=status.HTTP_404_NOT_FOUND)


class UnauthorizedError(APIError):
    def __init__(self, message: str = "Authentication required"):
        super().__init__(code="UNAUTHORIZED", message=message, status_code=status.HTTP_401_UNAUTHORIZED)


class ForbiddenError(APIError):
    def __init__(self, message: str = "Permission denied"):
        super().__init__(code="FORBIDDEN", message=message, status_code=status.HTTP_403_FORBIDDEN)


class ConflictError(APIError):
    def __init__(self, message: str = "Resource conflict or duplicate"):
        super().__init__(code="CONFLICT", message=message, status_code=status.HTTP_409_CONFLICT)


class ValidationError(APIError):
    def __init__(self, message: str = "Invalid request"):
        super().__init__(code="VALIDATION_ERROR", message=message, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY)


class RateLimitedError(APIError):
    def __init__(self, message: str = "Too many requests. Please slow down."):
        super().__init__(code="RATE_LIMITED", message=message, status_code=status.HTTP_429_TOO_MANY_REQUESTS)


async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorEnvelope(
            error=ErrorDetail(code=exc.code, message=exc.message, request_id=request_id)
        ).model_dump()
    )


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    # Simplify error message to avoid leaking internals
    first_error = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(loc) for loc in first_error.get("loc", []))
    msg = first_error.get("msg", "Invalid request parameters")
    user_msg = f"Validation error on {field}: {msg}" if field else msg
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content=ErrorEnvelope(
            error=ErrorDetail(code="VALIDATION_ERROR", message=user_msg, request_id=request_id)
        ).model_dump()
    )


async def data_error_handler(request: Request, exc: Exception) -> JSONResponse:
    """Malformed dates, UUIDs or out-of-range numbers reported by PostgreSQL are client errors."""
    return await api_error_handler(request, ValidationError("Invalid value in request parameters."))


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    # Never leak raw database/traceback to client
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=ErrorEnvelope(
            error=ErrorDetail(
                code="INTERNAL_ERROR",
                message="An unexpected server error occurred. Please contact an administrator.",
                request_id=request_id
            )
        ).model_dump()
    )
