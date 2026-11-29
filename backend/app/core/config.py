from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

VERSION = "0.1.0"
PRODUCT_NAME = "SwasthyaVaani"
API_PREFIX = "/api/v1"
ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = Field(
        default="gemini-3.5-flash-lite", pattern=r"^gemini-[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$"
    )
    gemini_timeout_seconds: float = Field(default=20, gt=0, le=60)
    api_max_request_bytes: int = Field(default=65536, ge=1024, le=262144)
    api_cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.api_cors_origins.split(",") if origin.strip()]

    @property
    def ai_configured(self) -> bool:
        return bool(self.gemini_api_key.get_secret_value().strip())
