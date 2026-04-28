from pydantic_settings import BaseSettings
from pydantic import field_validator
from functools import lru_cache


_DEFAULT_SECRET_KEY = "change-this-to-a-random-string"


class Settings(BaseSettings):
    APP_NAME: str = "Odra"
    DEBUG: bool = False
    DATABASE_URL: str = "postgresql+psycopg://battery:changeme@localhost:5432/battery_workshop"
    SECRET_KEY: str = _DEFAULT_SECRET_KEY
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173,http://localhost:5174"

    # Global rate limit (per IP, per minute) for /api/* — login has its own stricter limit.
    RATE_LIMIT_PER_MINUTE: int = 120

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @field_validator("SECRET_KEY")
    @classmethod
    def _validate_secret_key(cls, v: str, info) -> str:
        # In production (DEBUG=False) refuse to boot with the placeholder secret.
        debug = info.data.get("DEBUG", False)
        if not debug and (not v or v == _DEFAULT_SECRET_KEY):
            raise ValueError(
                "SECRET_KEY must be set to a strong, unique value in production "
                "(DEBUG=False). Set the SECRET_KEY env var before starting the app."
            )
        return v

    @field_validator("CORS_ORIGINS")
    @classmethod
    def _validate_cors(cls, v: str, info) -> str:
        debug = info.data.get("DEBUG", False)
        origins = [o.strip() for o in (v or "").split(",") if o.strip()]
        if not debug:
            if "*" in origins:
                raise ValueError(
                    "CORS_ORIGINS must not contain '*' in production (DEBUG=False). "
                    "List explicit origin URLs (e.g. https://app.example.com) instead."
                )
            if not origins:
                raise ValueError(
                    "CORS_ORIGINS must list at least one explicit origin in production."
                )
        return v

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    return Settings()
