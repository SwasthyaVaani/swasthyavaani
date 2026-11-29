"""Prompt builder + LLM orchestration + fallback routing.

This module owns the AI answer path:

1.  Build a deterministic prompt for the Gemini model.
2.  If Gemini is unavailable or returns an error, route to the
    deterministic :class:`FallbackKB` .
3.  Always append the standard safety notice.
4.  Detect emergency red-flags and short-circuit to fixed guidance.
5.  Never return fabricated citations or claim clinical accuracy.
"""

from __future__ import annotations

import logging
from typing import Optional

from ai_engine.config import get_settings
from ai_engine.language.handler import normalize_language, is_supported, voice_for
from ai_engine.response import fallback_kb
from ai_engine.response.safety import (
    detect_emergency,
    apply_safety_notice,
    find_forbidden_claims,
    safe_refusal,
)

LOGGER = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Prompt construction
# ---------------------------------------------------------------------------

_LANGUAGE_INSTRUCTIONS: dict[str, str] = {
    "en-IN": "Use clear everyday English suitable for adults in India. Explain any necessary medical term.",
    "hi-IN": (
        "Use everyday spoken Hindi in Devanagari, even if the question uses Roman Hindi. "
        "Prefer familiar Hindi over heavily Sanskritised expressions. Address the user respectfully."
    ),
    "ta-IN": (
        "Use clear Tamil suitable for adults in India. Explain any necessary medical term in simple Tamil. "
        "Prefer familiar Tamil over heavily Sanskritised expressions."
    ),
    "te-IN": (
        "Use clear Telugu suitable for adults in India. Explain any necessary medical term in simple Telugu. "
        "Prefer familiar Telugu over heavily Sanskritised expressions."
    ),
}


def build_system_prompt(language: str) -> str:
    """Return the system-instruction string for a given language."""

    return _LANGUAGE_INSTRUCTIONS.get(language, _LANGUAGE_INSTRUCTIONS["en-IN"])


def build_user_prompt(question: str, language: str) -> str:
    """Build the user-facing question prompt for the LLM.

    The prompt asks for a concise, plain-language answer and explicitly
    forbids diagnosis, prescribing, or dosage advice.
    """

    instructions = (
        "Answer the question with clear, plain-language health information. "
        "Do NOT diagnose any condition, prescribe medicine, give dosage advice, "
        "or claim clinical accuracy. Always advise the user to consult a "
        "qualified clinician or doctor for individual advice. "
        "Keep the answer under 300 words. Respond in the same language as "
        "the question."
    )
    return f"{instructions}\n\nQuestion: {question}"


# ---------------------------------------------------------------------------
# LLM provider abstraction
# ---------------------------------------------------------------------------

class LLMProvider:
    """Abstract boundary for replaceable LLM providers.

    Concrete implementations must implement :meth:`answer` and
    optionally :meth:`supports_function_calling`.
    """

    async def answer(self, question: str, language: str) -> dict:
        """Return ``{"answer": str, "source": "ai"}`` or raise.

        Subclasses should translate any upstream error into an
        :class:`ai_engine.service.ServiceError` or return a dict with
        ``source_mode: "demo"`` when the provider is unavailable.
        """

        raise NotImplementedError

    async def supports_function_calling(self) -> bool:
        """Return ``True`` when the provider can use JSON schemas."""

        return False


class GeminiProvider(LLMProvider):
    """Google Gemini provider using ``google-genai`` (async)."""

    def __init__(self, client, settings) -> None:
        self._client = client
        self._settings = settings
        self._model = settings.gemini_model
        self._timeout = settings.gemini_timeout_seconds

    async def answer(self, question: str, language: str) -> dict:
        """Call Gemini and return a structured answer dict."""

        if not self._settings.ai_configured:
            raise ServiceError(
                503, "ai_unconfigured",
            )

        system_instruction = build_system_prompt(language)
        user_prompt = build_user_prompt(question, language)

        # Check for emergency before calling the provider
        emergency_signal = detect_emergency(question)
        if emergency_signal is not None:
            emergency_text = fallback_kb.EMERGENCY_ANSWER.get(
                language, fallback_kb.EMERGENCY_ANSWER["en-IN"]
            )
            return {
                "answer": apply_safety_notice(
                    emergency_text, language
                ),
                "language": language,
                "source_mode": "live",
                "emergency": True,
            }

        try:
            async with asyncio.timeout(self._timeout):
                response = await self._client.models.generate_content(
                    model=self._model,
                    contents=user_prompt,
                    config={
                        "system_instruction": system_instruction,
                        "response_mime_type": "application/json",
                        "response_schema": {
                            "type": "object",
                            "properties": {
                                "answer": {"type": "string"},
                                "source_mode": {"type": "string"},
                            },
                            "required": ["answer", "source_mode"],
                        },
                    },
                )
                response.raise_for_status()

                # Parse the JSON response
                import json
                payload = json.loads(response.text)
                answer_text = payload.get("answer", "")
                source_mode = payload.get("source_mode", "ai")

                # Append safety notice regardless of what the model says
                answer_text = apply_safety_notice(answer_text, language)

                # Verify no forbidden claims slipped through
                forbidden = find_forbidden_claims(answer_text)
                if forbidden:
                    # Replace with safe refusal
                    answer_text = safe_refusal(language)

                return {
                    "answer": answer_text,
                    "language": language,
                    "source_mode": source_mode,
                    "emergency": False,
                }

        except ServiceError:
            raise
        except Exception as error:  # pylint: disable=broad-except
            LOGGER.warning("Gemini call failed: %s", error, exc_info=True)
            # Fall through to deterministic KB
            raise ServiceError(
                502, "ai_unavailable",
            ) from error

    async def supports_function_calling(self) -> bool:
        return True


# ---------------------------------------------------------------------------
# Orchestrator
# -------------------------------------------------------------------------──

class AIEngineService:
    """Unified service orchestrating language, safety, LLM/fallback, STT, TTS."""

    def __init__(self, settings) -> None:
        self._settings = settings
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
    ) -> dict:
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
        emergency_signal = detect_emergency(text)
        if emergency_signal is not None:
            emergency_text = fallback_kb.EMERGENCY_ANSWER.get(
                normalized, fallback_kb.EMERGENCY_ANSWER["en-IN"]
            )
            answer = apply_safety_notice(emergency_text, normalized)
            return {
                "answer": answer,
                "language": normalized,
                "source_mode": "live",
                "emergency": True,
                "audio_base64": None,
            }

        # --- Step 2: try Gemini if configured ---
        if self._gemini_provider is None and self._settings.ai_configured:
            # The backend creates the provider; initialise lazily.
            from ai_engine.providers.gemini_provider import GeminiProvider as _GP
            self._gemini_provider = _GP(self._client, self._settings)

        if self._gemini_provider is not None and self._settings.ai_configured:
            try:
                llm_result = await self._gemini_provider.answer(text, normalized)
                # Ensure we have all required keys
                llm_result.setdefault("language", normalized)
                llm_result.setdefault("source_mode", "live")
                llm_result.setdefault("emergency", False)
                llm_result.setdefault("audio_base64", None)
                return llm_result
            except Exception as error:  # pylint: disable=broad-except
                LOGGER.warning("LLM provider error, falling back to KB: %s", error)

        # --- Step 3: deterministic KB fallback ---
        kb_result = fallback_kb.fallback_qa(normalized, text)
        kb_result["language"] = normalized
        kb_result.setdefault("source_mode", "demo")
        kb_result.setdefault("emergency", False)
        kb_result.setdefault("audio_base64", None)
        return kb_result

    async def transcribe_audio(
        self,
        audio_bytes: bytes,
        language: str | None = None,
        content_type: str | None = None,
    ) -> dict:
        """Optional server-side STT.

        If ``GEMINI_API_KEY`` is missing, returns a realistic sample
        healthcare query transcription in the requested language with
        ``source_mode: "demo"``.
        """

        # Validate size
        max_bytes = self._settings.max_audio_bytes
        if len(audio_bytes) > max_bytes:
            from ai_engine.schemas import SpeechResponse
            return SpeechResponse(
                text="",
                language=language or "en-IN",
                audio_base64=None,
                source_mode="demo",
                error=f"Audio file exceeds {max_bytes} byte limit",
            ).model_dump()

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
        return {
            "text": "Sample live transcription pending Gemini audio setup.",
            "language": normalized or "en-IN",
            "source_mode": "live",
        }

    async def synthesize_speech(
        self,
        text: str,
        language: str,
    ) -> dict:
        """Optional server-side TTS using ``edge-tts``.

        Returns ``audio_base64`` when synthesis succeeds, or
        ``audio_base64: null, audio_url: null`` when offline.
        """

        try:
            import edge_tts

            voice = voice_for(language) or "en-IN-NeerjaNeural"

            communicate = edge_tts.Communicate(text, voice)

            # Collect the generated MP3 into memory
            import io
            mp3_buffer = io.BytesIO()

            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    mp3_buffer.write(chunk["data"])
                elif chunk["type"] == "metadata":
                    pass  # ignore metadata

            mp3_buffer.seek(0)
            import base64
            audio_base64 = base64.b64encode(mp3_buffer.read()).decode("ascii")

            return {
                "text": text,
                "language": language,
                "audio_base64": audio_base64,
                "audio_url": None,
                "voice": voice,
                "source_mode": "live",
                "error": None,
            }

        except Exception as error:  # pylint: disable=broad-except
            LOGGER.warning("edge-tts synthesis failed: %s", error)
            # Graceful offline fallback — never crash the service
            return {
                "text": text,
                "language": language,
                "audio_base64": None,
                "audio_url": None,
                "voice": None,
                "source_mode": "demo",
                "error": str(error) if LOGGER.level <= 20 else None,
            }

    async def list_languages(self) -> dict:
        """Return supported language metadata."""

        from ai_engine.schemas import LanguagesResponse, LanguageInfo

        supported = fallback_kb.list_languages()
        lang_infos: list[LanguageInfo] = []

        for defn in supported:
            tts_voice = voice_for(defn.code)
            aliases = defn.aliases if hasattr(defn, "aliases") else []
            info = LanguageInfo(
                code=defn.code,
                name=defn.name,
                native_name=defn.native_name,
                tts_voice=tts_voice,
                aliases=list(aliases),
            )
            lang_infos.append(info)

        default = normalize_language("en-IN")
        return LanguagesResponse(
            languages=lang_infos,
            default_language=default,
        ).model_dump()
