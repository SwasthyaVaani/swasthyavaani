"""Google Gemini provider implementation.

Uses the ``google-genai`` SDK (``google.genai.Client``) and is designed
to be swapped out for another provider without touching the service
orchestrator.

The provider:

* Honours the ``GEMINI_API_KEY`` / ``GEMINI_MODEL`` / ``GEMINI_TIMEOUT``
  settings.
* Returns deterministic structured output via JSON schema when possible.
* Falls back to raising ``ServiceError`` when the key is missing or the
  call fails, allowing the orchestrator to route to the deterministic KB.
"""

from __future__ import annotations

import asyncio
import json
import logging

from google import genai as _genai
from google.genai import types as _types

from ai_engine.config import get_settings
from ai_engine.response.generator import LLMProvider, build_system_prompt, build_user_prompt

LOGGER = logging.getLogger(__name__)


class GeminiProvider(LLMProvider):
    """Google Gemini provider using ``google-genai`` (async)."""

    def __init__(self, client, settings) -> None:
        self._client = client
        self._settings = settings
        self._model = settings.gemini_model
        self._timeout = settings.gemini_timeout_seconds

    async def answer(self, question: str, language: str) -> dict:
        """Call Gemini and return a structured answer dict.

        Returns a dict with keys: ``answer``, ``language``,
        ``source_mode``, ``emergency``.
        """

        if not self._settings.ai_configured:
            raise _RuntimeError("ai_unconfigured") from None

        system_instruction = build_system_prompt(language)
        user_prompt = build_user_prompt(question, language)

        # Check for emergency before calling the provider
        from ai_engine.response.safety import detect_emergency

        emergency_signal = detect_emergency(question)
        if emergency_signal is not None:
            from ai_engine.response import fallback_kb

            emergency_text = fallback_kb.EMERGENCY_ANSWER.get(
                language, fallback_kb.EMERGENCY_ANSWER["en-IN"]
            )
            return {
                "answer": fallback_kb.apply_safety_notice(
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
                    config=_types.GenerateContentConfig(
                        system_instruction=_types.Content(
                            parts=[
                                _types.Part(text=system_instruction)
                            ],
                            role="user",
                        ),
                        # Request JSON output so the orchestrator can trust the shape.
                        response_mime_type="application/json",
                        # A minimal JSON schema the model should honour.
                        response_schema=_types.GenerateContentConfig.ResponseSchema(
                            type="OBJECT",
                            properties={
                                "answer": _types.Schema(
                                    type="STRING",
                                ),
                                "source_mode": _types.Schema(
                                    type="STRING",
                                ),
                            },
                            required=["answer", "source_mode"],
                        ),
                    ),
                )
                response.raise_for_status()

                # The SDK may return parsed content when a schema is set.
                raw = response.parsed
                if raw is not None and hasattr(raw, "answer"):
                    answer_text = str(raw.answer)
                    source_mode = getattr(raw, "source_mode", "ai")
                else:
                    # Fallback: try to extract from response text.
                    text = response.text or "{}"
                    try:
                        parsed = json.loads(text)
                        answer_text = parsed.get("answer", "")
                        source_mode = parsed.get("source_mode", "ai")
                    except (json.JSONDecodeError, AttributeError):
                        answer_text = text
                        source_mode = "ai"

                # Append safety notice regardless of what the model says.
                answer_text = fallback_kb.apply_safety_notice(answer_text, language)

                # Verify no forbidden claims slipped through.
                from ai_engine.response.safety import find_forbidden_claims

                forbidden = find_forbidden_claims(answer_text)
                if forbidden:
                    # Replace with safe refusal.
                    answer_text = (
                        "I cannot give a diagnosis, a prescription, or dosage advice. "
                        "I can share general healthcare information and help you prepare "
                        "questions for a qualified doctor."
                    )

                return {
                    "answer": answer_text,
                    "language": language,
                    "source_mode": source_mode,
                    "emergency": False,
                    "audio_base64": None,
                }

        except _RuntimeError:
            raise
        except Exception as error:  # pylint: disable=broad-except
            LOGGER.warning("Gemini call failed: %s", error, exc_info=True)
            # Let the orchestrator route to the deterministic KB.
            raise RuntimeError("ai_unavailable") from error

    async def supports_function_calling(self) -> bool:
        return True
