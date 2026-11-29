"""Text-to-Speech adapter for the Swasthya Vaani AI engine.

This module provides server-side TTS using ``edge-tts`` with Indian neural voices.

* Supported voices (BCP‑47 → edge-tts voice ID):
  * ``en-IN`` → ``en-IN-NeerjaNeural``
  * ``hi-IN`` → ``hi-IN-SwaraNeural``
  * ``ta-IN`` → ``ta-IN-PallaviNeural``
  * ``te-IN`` → ``te-IN-ShrutiNeural``

When ``edge-tts`` is unavailable or the process fails the function returns
``audio_base64: null`` and ``audio_url: null`` without crashing, allowing
the frontend to fall back to the browser Web Speech API.

The audio is returned as base64‑encoded MP3 data so the client can play it
immediately without needing shared file volumes.
"""

from __future__ import annotations

import base64
import logging
import io

from ai_engine.config import get_settings
from ai_engine.language.handler import voice_for
from ai_engine.schemas import SpeechResponse

_LOGGER = logging.getLogger(__name__)


async def synthesize_speech(
    text: str,
    language: str,
) -> SpeechResponse:
    """Optional server-side TTS using ``edge-tts``.

    Accepts ``{ "text": "...", "language": "hi-IN" }``.

    Returns ``audio_base64`` (MP3) when synthesis succeeds, or
    ``audio_base64: null, audio_url: null`` when offline so the frontend
    falls back to browser Web Speech API.
    """

    try:
        import edge_tts

        voice = voice_for(language) or "en-IN-NeerjaNeural"

        communicate = edge_tts.Communicate(text, voice)

        mp3_buffer = io.BytesIO()

        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                mp3_buffer.write(chunk["data"])
            elif chunk["type"] == "metadata":
                pass  # ignore metadata

        mp3_buffer.seek(0)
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
        _LOGGER.warning("edge-tts synthesis failed: %s", error)
        # Graceful offline fallback — never crash the service
        return SpeechResponse(
            text=text,
            language=language,
            audio_base64=None,
            audio_url=None,
            voice=None,
            source_mode="demo",
            error=str(error) if _LOGGER.level <= 20 else None,
        ).model_dump(exclude_none=True)
