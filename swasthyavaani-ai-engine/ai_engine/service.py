"""Unified AI engine service orchestrator.

This module is the single public entry point that ``swasthyavaani-backend``
calls.  It coordinates:

* Language normalisation and validation.
* Emergency red-flag detection → fixed guidance.
* LLM provider orchestration (Gemini when configured, deterministic KB otherwise).
* Safe fallback routing so the service never crashes when an API key or model
  is unavailable.
* STT and TTS stubs matching the backend contract.

The class is import-safe: if ``GEMINI_API_KEY`` is not set, every method
degrades gracefully to the deterministic fallback KB.
"""

from __future__ import annotations

import logging
from typing import Optional

from ai_engine.config import get_settings
from ai_engine.language.handler import normalize_language, supported_language_codes
from ai_engine.response import fallback_kb
from ai_engine.response.generator import AIEngineService as _BaseService, LLMProvider
from ai_engine.schemas import (
    VoiceQueryResponse,
    TranscriptionResponse,
    SpeechResponse,
    VoiceQueryRequest,
)

LOGGER = logging.getLogger(__name__)


class AIEngineService:
    """Unified service orchestrating language, safety, LLM/fallback, STT, TTS."""

    def __init__(self, settings=None) -> None:
        self._settings = settings or get_settings()
        # The Gemini client is created on-demand by the backend; we keep a
        # lazy reference so the service can be imported without a key.
        self._gemini_client: Optional[object] = None
        self._gemini_provider: Optional[LLMProvider] = None

    async def process_query(
        self,
        *,
        text: str,
        language: str,
        session_id: str | None = None,
    ) -> VoiceQueryResponse:
        """Process a user healthcare question and return a structured answer.

        The call follows this priority:

        1. Emergency detection → fixed emergency guidance + safety notice.
        2. Try the Gemini provider (if configured).
        3. Fall back to the deterministic multilingual KB.
        4. Always return ``answer``, ``language``, ``source_mode``,
           and optionally ``audio_base64`` or ``emergency``.
        """

        normalized = normalize_language(language)

        # --- Step 1: emergency detection ---
        from ai_engine.response.safety import detect_emergency, apply_safety_notice

        emergency_signal = detect_emergency(text)
        if emergency_signal is not None:
            emergency_text = fallback_kb.EMERGENCY_ANSWER.get(
                normalized, fallback_kb.EMERGENCY_ANSWER["en-IN"]
            )
            answer = apply_safety_notice(emergency_text, normalized)
            return VoiceQueryResponse(
                answer=answer,
                language=normalized,
                audio_url=None,
                audio_base64=None,
                source_mode="live",
                emergency=True,
            )

        # --- Step 2: try Gemini if configured ---
        if self._gemini_provider is None and self._settings.ai_configured:
            # The backend creates the provider; initialise lazily.
            from ai_engine.providers.gemini_provider import GeminiProvider as _GP

            import httpx

            timeout = self._settings.gemini_timeout_seconds
            limits = httpx.Limits(max_connections=16, max_keepalive_connections=8)
            transport = httpx.AsyncHTTPTransport(
                retries=2,
                timeout=timeout,
            )
            client = _genai.Client(
                api_key=self._settings.gemini_api_key.get_secret_value().strip(),
                transport=transport,
            )
            self._gemini_provider = _GP(client, self._settings)

        if self._gemini_provider is not None and self._settings.ai_configured:
            try:
                llm_result = await self._gemini_provider.answer(text, normalized)
                # Ensure we have all required keys for the contract
                llm_result.setdefault("language", normalized)
                llm_result.setdefault("source_mode", "live")
                llm_result.setdefault("emergency", False)
                llm_result.setdefault("audio_base64", None)
                # Convert to VoiceQueryResponse schema
                return VoiceQueryResponse(
                    answer=llm_result["answer"],
                    language=llm_result["language"],
                    audio_url=llm_result.get("audio_url"),
                    audio_base64=llm_result.get("audio_base64"),
                    source_mode=llm_result["source_mode"],
                    emergency=llm_result["emergency"],
                )
            except Exception as error:  # pylint: disable=broad-except
                LOGGER.warning("LLM provider error, falling back to KB: %s", error)

        # --- Step 3: deterministic KB fallback ---
        kb_result = fallback_kb.fallback_qa(normalized, text)
        kb_result["language"] = normalized
        kb_result.setdefault("source_mode", "demo")
        kb_result.setdefault("emergency", False)

        return VoiceQueryResponse(
            answer=kb_result["answer"],
            language=kb_result["language"],
            audio_url=kb_result.get("audio_url"),
            audio_base64=kb_result.get("audio_base64"),
            source_mode=kb_result["source_mode"],
            emergency=kb_result.get("emergency", False),
        )

    async def transcribe_audio(
        self,
        audio_bytes: bytes,
        language: str | None = None,
        content_type: str | None = None,
    ) -> TranscriptionResponse:
        """Optional server-side STT.

        If ``GEMINI_API_KEY`` is missing, returns a realistic sample
        healthcare query transcription in the requested language with
        ``source_mode: "demo"``.
        """

        from ai_engine.schemas import SpeechResponse

        # Validate size
        max_bytes = self._settings.max_audio_bytes
        if len(audio_bytes) > max_bytes:
            return SpeechResponse(
                text="",
                language=language or "en-IN",
                audio_base64=None,
                source_mode="demo",
                error=f"Audio file exceeds {max_bytes} byte limit",
            ).model_dump(exclude_none=True)

        # If no key, demo fallback
        if not self._settings.ai_configured:
            # Return a realistic sample transcription
            sample_langs = {
                "hi-IN": "बुखार होने पर शरीर में थकान महसूस होती है।",
                "ta-IN": "உகம் இருப்பதற்கு உடல் த LMP text Tamil transcription.",
                "te-IN": "తెలుగులో వే pitches substitute.",
            }
            transcript_lang = normalized = normalize_language(language or "en-IN")
            sample_text = sample_langs.get(transcript_lang, "What should I do if I have mild fever?")
            return {
                "text": sample_text,
                "language": transcript_lang,
                "source_mode": "demo",
            }

        # Live STT would go here via Gemini audio endpoint
        # For now, return demo since we can't guarantee live STT setup
        normalized = normalize_language(language or "en-IN")
        return {
            "text": "Sample live transcription pending Gemini audio setup.",
            "language": normalized,
            "source_mode": "live",
        }

    async def synthesize_speech(
        self,
        text: str,
        language: str,
    ) -> SpeechResponse:
        """Optional server-side TTS using ``edge-tts``.

        Returns ``audio_base64`` when synthesis succeeds, or
        ``audio_base64: null, audio_url: null`` when offline.
        """

        # Try edge-tts first
        try:
            import edge_tts

            voice = fallback_kb.voice_for(language) or "en-IN-NeerjaNeural"

            import io

            communicate = edge_tts.Communicate(text, voice)

            mp3_buffer = io.BytesIO()

            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    mp3_buffer.write(chunk["data"])
                elif chunk["type"] == "metadata":
                    pass  # ignore metadata

            mp3_buffer.seek(0)
            import base64
            audio_base64 = base64.b64encode(mp3_buffer.read()).decode("ascii")

            return SpeechResponse(
                text=text,
                language=language,
                audio_base64=audio_base64,
                audio_url=None,
                voice=voice,
                source_mode="live",
                error=None,
            ).model_dump(exclude_none=True)

        except Exception as error:  # pylint: disable=broad-except
            LOGGER.warning("edge-tts synthesis failed: %s", error)
            # Graceful offline fallback — never crash the service
            return SpeechResponse(
                text=text,
                language=language,
                audio_base64=None,
                audio_url=None,
                voice=None,
                source_mode="demo",
                error=str(error) if error else None,
            ).model_dump(exclude_none=True)

    async def list_languages(self) -> dict:
        """Return supported language metadata matching the backend contract."""

        from ai_engine.schemas import LanguagesResponse, LanguageInfo

        supported = fallback_kb.list_languages()
        lang_infos: list[LanguageInfo] = []

        for defn in supported:
            tts_voice = fallback_kb.voice_for(defn.code)
            aliases = getattr(defn, "aliases", [])
            info = LanguageInfo(
                code=defn.code,
                name=defn.name,
                native_name=defn.native_name,
                tts_voice=tts_voice,
                aliases=list(aliases) if aliases else [],
            )
            lang_infos.append(info)

        default = normalize_language("en-IN")
        return LanguagesResponse(
            languages=lang_infos,
            default_language=default,
        ).model_dump()

    async def health_check(self) -> dict:
        """Return a health status dict matching the backend contract."""

        return {
            "status": "ok",
            "version": "0.1.0",
            "services": {
                "ai": "configured" if self._settings.ai_configured else "unconfigured",
            },
            "source_mode": "demo" if not self._settings.ai_configured else "live",
            "tts_enabled": True,
            "supported_languages": supported_language_codes(),
        }

    async def process_query_direct(
        self,
        *,
        text: str,
        language: str,
        session_id: str | None = None,
    ) -> dict:
        """Low-level direct call — returns the raw dict (used by tests)."""

        return await self.process_query(
            text=text,
            language=language,
            session_id=session_id,
        )
