"""
Configuration settings for MATCH/INTEL Backend API.
"""
import os
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "MATCH/INTEL Customer Analytics API"
    VERSION: str = "3.0.0"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/esports_dwh"
    DB_POOL_MIN_SIZE: int = 0
    DB_POOL_MAX_SIZE: int = 5
    
    # Security & Auth
    # Sessions are random tokens stored hashed in the database, so no signing key is needed.
    LOGIN_MAX_FAILURES: int = 10  # per username, per 15 minutes
    SESSION_COOKIE_NAME: str = "matchintel_session"
    CSRF_COOKIE_NAME: str = "matchintel_csrf"
    SESSION_MAX_AGE_SECONDS: int = 86400  # 24 hours
    COOKIE_SECURE: bool = bool(os.getenv("VERCEL"))  # Vercel is always HTTPS; set True for other HTTPS hosts
    COOKIE_SAMESITE: str = "lax"
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8501",
        "http://127.0.0.1:8501",
    ]
    
    # Ingestion / Files
    UPLOAD_MAX_BYTES: int = 4 * 1024 * 1024  # 4 MB (Vercel rejects request bodies above 4.5 MB)
    DATA_ORIGIN_DEFAULT: str = "SYNTHETIC_DEMO"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
