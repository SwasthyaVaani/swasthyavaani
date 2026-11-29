"""Strict request and response models for the AI engine.

These schemas are the single source of truth for the JSON contract shared
with ``swasthyavaani-backend`` and ``swasthyavaani-frontend``.
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

SourceMode = Literal["live", "demo"]

NonEmptyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
BoundedText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
LanguageCode = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=35)]


class VoiceQueryRequest(BaseModel):
    """Payload accepted by ``POST /api/v1/voice/query``."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    text: NonEmptyText = Field(max_length=4000, description="Recognised user question.")
    language: LanguageCode = Field(
        default="en-IN",
        description="BCP-47 language tag such as en-IN, hi-IN, ta-IN or te-IN.",
    )
    session_id: str | None = Field(
        default=None,
        max_length=128,
        description="Opaque conversation identifier used for request correlation.",
    )

    @field_validator("session_id")
    @classmethod
    def _blank_session_is_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class VoiceQueryResponse(BaseModel):
    """Payload returned by ``POST /api/v1/voice/query``."""

    model_config = ConfigDict(extra="forbid")

    answer: BoundedText = Field(description="Safe healthcare access information.")
    language: LanguageCode = Field(description="Language tag of the answer.")
    audio_url: str | None = Field(
        default=None,
        description="Optional URL of a playable audio file, when one was persisted.",
    )
    audio_base64: str | None = Field(
        default=None,
        description="Optional base64 encoded MP3 payload so the client can play audio immediately.",
    )
    source_mode: SourceMode = Field(description="Whether the answer came from a live provider or the demo fallback.")
    emergency: bool = Field(
        default=False,
        description="True when the answer is fixed emergency guidance for 112 / 108.",
    )


class TranscriptionResponse(BaseModel):
    """Payload returned by ``POST /api/v1/voice/speech-to-text``."""

    model_config = ConfigDict(extra="forbid")

    text: NonEmptyText = Field(description="Transcribed user speech.")
    language: LanguageCode = Field(description="Language tag of the transcript.")
    source_mode: SourceMode = Field(description="Whether the transcript came from a live provider or the demo fallback.")


class SpeechRequest(BaseModel):
    """Payload accepted by ``POST /api/v1/voice/text-to-speech``."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    text: BoundedText = Field(description="Text to synthesise.")
    language: LanguageCode = Field(
        default="en-IN",
        description="BCP-47 language tag such as en-IN, hi-IN, ta-IN or te-IN.",
    )


class SpeechResponse(BaseModel):
    """Payload returned by ``POST /api/v1/voice/text-to-speech``."""

    model_config = ConfigDict(extra="forbid")

    text: NonEmptyText = Field(description="Text that was synthesised.")
    language: LanguageCode = Field(description="Language tag of the synthesised audio.")
    audio_url: str | None = Field(default=None, description="URL of the generated MP3 when persisted.")
    audio_base64: str | None = Field(default=None, description="Base64 encoded MP3 payload, when synthesis succeeded.")
    voice: str | None = Field(default=None, description="Edge TTS voice identifier used for synthesis.")
    source_mode: SourceMode = Field(description="'live' when audio was generated, 'demo' when synthesis was skipped.")
    error: str | None = Field(default=None, description="Short reason when no audio could be produced.")


class LanguageInfo(BaseModel):
    """Description of one supported language."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(description="Canonical BCP-47 tag.")
    name: str = Field(description="English display name.")
    native_name: str = Field(description="Name in the language itself.")
    tts_voice: str | None = Field(default=None, description="Edge TTS voice used for this language.")
    aliases: list[str] = Field(default_factory=list, description="Accepted short codes for this language.")


class LanguagesResponse(BaseModel):
    """Payload returned by ``GET /api/v1/languages``."""

    model_config = ConfigDict(extra="forbid")

    languages: list[LanguageInfo]
    default_language: str


class HealthResponse(BaseModel):
    """Payload returned by ``GET /health``."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["ok"] = "ok"
    service: str = "swasthyavaani-ai-engine"
    version: str
    ai_configured: bool = Field(description="True when a Gemini key is present.")
    source_mode: SourceMode = Field(description="Mode the engine would use for a query right now.")
    tts_enabled: bool = Field(description="True when server-side text to speech is enabled.")
    supported_languages: list[str]
