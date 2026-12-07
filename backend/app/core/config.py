"""
Configuration settings for MATCH/INTEL Backend API.
"""
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "MATCH/INTEL Customer Analytics API"
    VERSION: str = "3.0.0"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/esports_dwh"
    DB_POOL_MIN_SIZE: int = 2
    DB_POOL_MAX_SIZE: int = 10
    
    # Security & Auth
    SECRET_KEY: str = "matchintel_development_secret_key_change_in_production_min32chars"
    SESSION_COOKIE_NAME: str = "matchintel_session"
    CSRF_COOKIE_NAME: str = "matchintel_csrf"
    SESSION_MAX_AGE_SECONDS: int = 86400  # 24 hours
    COOKIE_SECURE: bool = False  # Set True in production HTTPS
    COOKIE_SAMESITE: str = "lax"
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8501",
        "http://127.0.0.1:8501",
    ]
    
    # Ingestion / Files
    UPLOAD_MAX_BYTES: int = 25 * 1024 * 1024  # 25 MB
    DATA_ORIGIN_DEFAULT: str = "SYNTHETIC_DEMO"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
