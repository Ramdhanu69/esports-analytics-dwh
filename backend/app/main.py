"""
MATCH/INTEL Customer Product — FastAPI Backend Application
"""
import uuid
from contextlib import asynccontextmanager
from typing import AsyncGenerator
from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from backend.app.core.config import settings
from backend.app.core.db import execute_scalar
from backend.app.core.errors import (
    APIError,
    api_error_handler,
    unhandled_exception_handler,
    validation_error_handler,
)
from backend.app.api.v1.auth import router as auth_router
from backend.app.api.v1.overview import router as overview_router
from backend.app.api.v1.entities import router as entities_router
from backend.app.api.v1.leaderboard import router as leaderboard_router
from backend.app.api.v1.players import router as players_router
from backend.app.api.v1.teams import router as teams_router
from backend.app.api.v1.tournaments import router as tournaments_router
from backend.app.api.v1.time_analysis import router as time_analysis_router
from backend.app.api.v1.alerts import router as alerts_router
from backend.app.api.v1.exports import router as exports_router
from backend.app.api.v1.admin import router as admin_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    # Verify database connection on startup
    try:
        val = execute_scalar("SELECT 1")
        if val != 1:
            raise RuntimeError("Database connection test returned unexpected value.")
        print("[MATCH/INTEL API] Database connected successfully.")
    except Exception as e:
        print(f"[MATCH/INTEL API] WARNING: Database connection failed during startup: {e}")
    yield
    print("[MATCH/INTEL API] Shutting down.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Operational and analytics REST API for MATCH/INTEL single-org esports warehouse.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)

# Exception handlers
app.add_exception_handler(APIError, api_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(Exception, unhandled_exception_handler)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request ID Middleware
@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = req_id
    response: Response = await call_next(request)
    response.headers["X-Request-ID"] = req_id
    return response


# --- Anonymous Public Health Endpoints ---

@app.get("/health/live", tags=["Health"])
def health_live():
    """Liveness probe: verifies process is alive without secrets."""
    return {"status": "ok"}


@app.get("/health/ready", tags=["Health"])
def health_ready(response: Response):
    """Readiness probe: verifies database connectivity."""
    try:
        val = execute_scalar("SELECT 1")
        if val == 1:
            return {"status": "ready", "database": "connected"}
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "unready", "database": "unexpected_result"}
    except Exception as e:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "unready", "database": "disconnected"}


# --- Include Versioned v1 Routers ---
app.include_router(auth_router, prefix=settings.API_V1_PREFIX)
app.include_router(overview_router, prefix=settings.API_V1_PREFIX)
app.include_router(entities_router, prefix=settings.API_V1_PREFIX)
app.include_router(leaderboard_router, prefix=settings.API_V1_PREFIX)
app.include_router(players_router, prefix=settings.API_V1_PREFIX)
app.include_router(teams_router, prefix=settings.API_V1_PREFIX)
app.include_router(tournaments_router, prefix=settings.API_V1_PREFIX)
app.include_router(time_analysis_router, prefix=settings.API_V1_PREFIX)
app.include_router(alerts_router, prefix=settings.API_V1_PREFIX)
app.include_router(exports_router, prefix=settings.API_V1_PREFIX)
app.include_router(admin_router, prefix=settings.API_V1_PREFIX)
