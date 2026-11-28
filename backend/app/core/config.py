"""Application configuration using pydantic-settings."""

from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Application
    APP_NAME: str = "Finselor API"
    APP_VERSION: str = "1.1.0"
    DEBUG: bool = False

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://finselor:finselor_secret@localhost:5432/finselor_db"

    # JWT
    JWT_SECRET_KEY: str = "finselor-dev-secret-key-change-in-production-2024"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Google Gemini AI
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-flash-lite-latest"

    # CORS
    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = ""
    CORS_ORIGIN_REGEX: str = ""

    @property
    def allowed_origins(self) -> list[str]:
        """Return deduplicated list of allowed CORS origins."""
        origins = [self.FRONTEND_URL, "http://localhost:3000"]
        if self.CORS_ORIGINS:
            origins.extend(
                origin.strip().rstrip("/")
                for origin in self.CORS_ORIGINS.split(",")
                if origin.strip()
            )
        return list(dict.fromkeys(o.rstrip("/") for o in origins if o))

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "case_sensitive": True,
    }


@lru_cache
def get_settings() -> Settings:
    """Cache and return application settings."""
    return Settings()
