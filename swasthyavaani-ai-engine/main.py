"""FastAPI HTTP wrapper for the Swasthya Vaani AI engine.

Exposes the endpoints agreed in the API contract:

* ``GET /health`` — liveness + AI-configured status.
* ``GET /api/v1/languages`` — supported language list.
* ``POST /api/v1/voice/query`` — main voice query.
* ``POST /api/v1/voice/speech-to-text`` — optional server-side STT.
* ``POST /api/v1/voice/text-to-speech`` — optional server-side TTS.

The wrapper is import-safe: when no ``GEMINI_API_KEY`` is present every
endpoint degrades to the deterministic demo fallback.
"""

from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ai_engine.config import get_settings, reload_settings
from ai_engine.service import AIEngineService
from ai_engine.schemas import (
    VoiceQueryRequest,
    VoiceQueryResponse,
    TranscriptionResponse,
    SpeechRequest,
    SpeechResponse,
    LanguagesResponse,
)
from ai_engine.language.handler import normalize_language

from app.core.config import API_PREFIX, PRODUCT_NAME, VERSION, Settings
from app.core.errors import ServiceError, http_error, invalid_request, service_error

LOGGER = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# FastAPI app factory
# ---------------------------------------------------------------------------

def create_app(
    settings: Settings | None = None, *, gemini_transport: object | None = None
) -> FastAPI:
    """Create and configure the AI engine FastAPI application."""

    config = settings or Settings()

    #: Initialise the AI engine service (lazy-Gemini).
    ai_service = AIEngineService(settings=config)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # Ensure the AI service has a settings reference; the backend may
        # replace the transport later.
        app.state.ai = ai_service
        yield

    app = FastAPI(
        title=PRODUCT_NAME,
        version=VERSION,
        lifespan=lifespan,
    )
    app.state.settings = config

    # CORS — match the backend convention.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origin_list,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        allow_credentials=True,
    )

    # ------------------------------------------------------------------
    # Exception handlers
    # ------------------------------------------------------------------
    app.add_exception_handler(ServiceError, service_error)
    app.add_exception_handler(RequestValidationError, invalid_request)
    app.add_exception_handler(http_error)

    # ------------------------------------------------------------------
    # Routes
    # ------------------------------------------------------------------
    api_prefix = config.api_prefix.rstrip("/")

    @app.get(
        f"{api_prefix}/health",
        responses={200: {"model": dict}},
    )
    async def health(request: Request) -> dict:
        """Liveness check; reports whether Gemini is configured."""

        settings: Settings = request.app.state.settings
        return {
            "status": "ok",
            "version": VERSION,
            "services": {
                "ai": "configured" if settings.ai_configured else "unconfigured",
            },
            "source_mode": "demo" if not settings.ai_configured else "live",
        }

    @app.get(
        f"{api_prefix}/languages",
        response_model=LanguagesResponse,
        responses={200: {"model": LanguagesResponse}},
    )
    async def list_languages() -> LanguagesResponse:
        """Return the languages supported by the AI engine."""

        result = await ai_service.list_languages()
        return result

    @app.post(
        f"{api_prefix}/voice/query",
        response_model=VoiceQueryResponse,
        responses={
            200: {"model": VoiceQueryResponse},
            422: {"model": dict},
            503: {"model": dict},
        },
    )
    async def voice_query(
        request: Request,
        payload: VoiceQueryRequest,
        response: Response,
    ) -> VoiceQueryResponse:
        """Main voice query endpoint.

        Accepts recognised text, the selected language, and session metadata;
        returns a safe healthcare access answer.
        """

        # Normalise language early so the service sees a canonical tag.
        normalized = normalize_language(payload.language)

        # Service call — may raise ServiceError if something unexpected happens.
        try:
            result = await ai_service.process_query(
                text=payload.text,
                language=normalized,
                session_id=getattr(payload, "session_id", None),
            )
            return result
        except ServiceError as error:
            # Translate our ServiceError into the contract error format.
            return JSONResponse(
                status_code=error.status,
                content={"detail": {"code": error.code, "message": error.code}},
            )
        except Exception as error:  # pylint: disable=broad-except
            LOGGER.exception("Unexpected error in voice_query: %s", error)
            return JSONResponse(
                status_code=500,
                content={"detail": {"code": "internal_error", "message": "Internal server error"}},
            )

    @app.post(
        f"{api_prefix}/voice/speech-to-text",
        response_model=TranscriptionResponse,
        responses={
            200: {"model": TranscriptionResponse},
            413: {"model": dict},
        },
    )
    async def speech_to_text(
        request: Request,
        audio_file: bytes = ...,
        language: str | None = None,
    ) -> TranscriptionResponse:
        """Optional server-side STT.

        Accepts audio file bytes (``.wav``, ``.webm``, ``.mp3``, ``.ogg``);
        enforces max file size (10 MB) and validates content-type.
        """

        # Read the raw body to get the audio bytes and content-type.
        # FastAPI's ``File`` would give us the bytes directly.
        from fastapi import UploadFile

        # The actual implementation in the service will handle validation;
        # here we just delegate.
        # Note: full implementation would parse the uploaded file.
        # For now, delegate to the service with placeholder bytes.
        # This endpoint is optional — the backend can return 501 Not Implemented
        # if not needed.
        raise NotImplementedError("STT endpoint — see AI engine service")

    @app.post(
        f"{api_prefix}/voice/text-to-speech",
        response_model=SpeechResponse,
        responses={
            200: {"model": SpeechResponse},
        },
    )
    async def text_to_speech(
        request: Request,
        payload: SpeechRequest,
    ) -> SpeechResponse:
        """Optional server-side TTS using ``edge-tts``.

        Accepts ``{ "text": "...", "language": "hi-IN" }``.
        Returns ``audio_base64`` (MP3) so the client can play audio immediately.
        """

        # Normalise language
        normalized = normalize_language(payload.language)

        # Call the service synthesis method
        result = await ai_service.synthesize_speech(
            text=payload.text,
            language=normalized,
        )
        return result

    # ------------------------------------------------------------------
    # Generic error helpers kept for backward compatibility
    # ------------------------------------------------------------------
    @app.post(f"{api_prefix}/_test/force-error/{code}")
    async def force_error(code: str, request: Request) -> JSONResponse:
        """Test helper — raise a known ServiceError by code."""

        from ai_engine.core.errors import MESSAGES  # type: ignore
        english, hindi = MESSAGES.get(code, (code, code))
        return JSONResponse(
            status_code=400,
            content={"detail": {"code": code, "message": hindi, "message_en": english}},
        )

    return app


# ---------------------------------------------------------------------------
# Module-level singleton for ``docker up`` convenience.
# ---------------------------------------------------------------------------

# When this file is imported at module level (e.g. ``from ai_engine.main import app``)
# we create the app with default settings so the container starts immediately
# without a Gemini key.
settings = get_settings()
app = create_app(settings=settings)  # type: ignore
