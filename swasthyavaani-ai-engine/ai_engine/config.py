"""Runtime configuration for the AI engine.

Configuration comes from environment variables (and an optional ``.env``
file).  Every setting has a safe default so the engine starts, and the
application loads, with zero credentials.
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT_DIR / ".env"


class Settings(BaseSettings):
    """Environment backed settings for the AI engine."""

    model_config = SettingsConfigDict(
        env_file=ENV_FILE if ENV_FILE.exists() else None,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Provider configuration -------------------------------------------------
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = Field(
        default="gemini-2.5-flash",
        pattern=r"^gemini-[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$",
    )
    gemini_timeout_seconds: float = Field(default=20.0, gt=0, le=60)
    gemini_max_output_tokens: int = Field(default=900, ge=64, le=4096)

    # --- Speech configuration ---------------------------------------------------
    tts_enabled: bool = True
    tts_timeout_seconds: float = Field(default=15.0, gt=0, le=60)
    tts_output_dir: str | None = None

    # --- Upload limits ----------------------------------------------------------
    max_audio_bytes: int = Field(default=10 * 1024 * 1024, ge=1024, le=100 * 1024 * 1024)
    max_text_length: int = Field(default=4000, ge=16, le=20000)

    # --- HTTP wrapper -----------------------------------------------------------
    api_prefix: str = "/api/v1"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080"
    log_level: str = "INFO"

    @property
    def ai_configured(self) -> bool:
        """True when a non-empty Gemini key is available."""

        return bool(self.gemini_api_key.get_secret_value().strip())

    @property
    def api_key_value(self) -> str:
        """The raw key string, empty when unset."""

        return self.gemini_api_key.get_secret_value().strip()

    @property
    def cors_origin_list(self) -> list[str]:
        """Parsed CORS origins."""

        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def resolved_tts_output_dir(self) -> Path | None:
        """Directory used to persist generated audio, when configured."""

        if not self.tts_output_dir:
            return None
        return Path(self.tts_output_dir).expanduser()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached :class:`Settings` instance.

    The cache is cleared by tests that need a fresh environment.
    """

    return Settings()


def reload_settings() -> Settings:
    """Build a fresh :class:`Settings` instance, bypassing the cache."""

    get_settings.cache_clear()
    return get_settings()


def env_flag(name: str, default: bool = False) -> bool:
    """Read a boolean flag from the process environment.

    Used for small runtime switches that do not warrant a full settings
    field, such as forcing the deterministic demo mode during a demo.
    """

    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}
