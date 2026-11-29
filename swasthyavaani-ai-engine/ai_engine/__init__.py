"""Swasthya Vaani AI engine.

A small, replaceable speech and response-generation boundary for the
Swasthya Vaani healthcare access prototype.

The package is import-safe: no environment variable, credential, or network
call is required at import time.  Every external dependency (Gemini, edge-tts)
is optional and degrades to a deterministic local fallback.
"""

from ai_engine.config import Settings, get_settings
from ai_engine.schemas import (
    SpeechRequest,
    SpeechResponse,
    TranscriptionResponse,
    VoiceQueryRequest,
    VoiceQueryResponse,
)
from ai_engine.service import AIEngineService

__all__ = [
    "AIEngineService",
    "Settings",
    "SpeechRequest",
    "SpeechResponse",
    "TranscriptionResponse",
    "VoiceQueryRequest",
    "VoiceQueryResponse",
    "get_settings",
]

__version__ = "0.1.0"
