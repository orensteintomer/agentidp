from __future__ import annotations

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    DATABASE_URL: str = "sqlite:///./agentidp.db"
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]
    API_PREFIX: str = "/api/v1"

    # Snowflake integration (optional)
    SNOWFLAKE_ACCOUNT: str | None = None
    SNOWFLAKE_USER: str | None = None
    SNOWFLAKE_PASSWORD: str | None = None
    SNOWFLAKE_WAREHOUSE: str | None = None

    model_config = {"env_prefix": "AGENTIDP_", "env_file": ".env"}


settings = Settings()
