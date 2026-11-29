"""Language support for the AI engine."""

from ai_engine.language.handler import (
    SUPPORTED_LANGUAGES,
    LanguageDefinition,
    list_languages,
    normalize_language,
    supported_language_codes,
    voice_for,
)

__all__ = [
    "SUPPORTED_LANGUAGES",
    "LanguageDefinition",
    "list_languages",
    "normalize_language",
    "supported_language_codes",
    "voice_for",
]
