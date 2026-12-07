import os
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Database Settings
    # When set, DATABASE_URL wins over the DB_* settings (the test database always uses DB_*)
    database_url: str = Field(default="", alias="DATABASE_URL")
    db_host: str = Field(default="127.0.0.1", alias="DB_HOST")
    db_port: int = Field(default=5432, alias="DB_PORT")
    db_user: str = Field(default="postgres", alias="DB_USER")
    db_password: str = Field(default="", alias="DB_PASSWORD")
    db_name: str = Field(default="esports_dwh", alias="DB_NAME")
    db_test_name: str = Field(default="esports_dwh_test", alias="DB_TEST_NAME")

    # Application Settings
    app_env: str = Field(default="development", alias="APP_ENV")
    app_secret_key: str = Field(default="dev-secret-key-change-in-production-min32chars", alias="APP_SECRET_KEY")
    csrf_secret_key: str = Field(default="dev-csrf-secret-change-in-production-min32chars", alias="CSRF_SECRET_KEY")
    port: int = Field(default=8000, alias="PORT")
    streamlit_port: int = Field(default=8501, alias="STREAMLIT_PORT")
    local_admin_demo: bool = Field(default=True, alias="LOCAL_ADMIN_DEMO")

    # Security & CORS
    allowed_origins: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000,http://127.0.0.1:8000",
        alias="ALLOWED_ORIGINS"
    )
    session_expiry_minutes: int = Field(default=1440, alias="SESSION_EXPIRY_MINUTES")
    data_source_origin: str = Field(default="SYNTHETIC_DEMO", alias="DATA_SOURCE_ORIGIN")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def postgres_dsn(self) -> str:
        if self.database_url:
            return self.database_url
        pwd = f":{self.db_password}" if self.db_password else ""
        return f"postgresql://{self.db_user}{pwd}@{self.db_host}:{self.db_port}/{self.db_name}"

    @property
    def postgres_test_dsn(self) -> str:
        pwd = f":{self.db_password}" if self.db_password else ""
        return f"postgresql://{self.db_user}{pwd}@{self.db_host}:{self.db_port}/{self.db_test_name}"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
