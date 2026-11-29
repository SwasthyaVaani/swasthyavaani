"""Language validation and BCP-47 normalisation.

The prototype supports four Indian languages.  Short codes such as ``hi`` or
``en`` are accepted and normalised to the canonical regional tag so that the
backend and frontend can pass whichever form they already hold.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

DEFAULT_LANGUAGE = "en-IN"


class UnsupportedLanguageError(ValueError):
    """Raised when a language code cannot be mapped to a supported language."""

    def __init__(self, value: str) -> None:
        super().__init__(f"Unsupported language: {value!r}")
        self.value = value


@dataclass(frozen=True)
class LanguageDefinition:
    """Static description of one supported language."""

    code: str
    name: str
    native_name: str
    tts_voice: str | None
    aliases: tuple[str, ...] = field(default_factory=tuple)
    #: Extra spellings used when matching against free text.
    keywords: tuple[str, ...] = field(default_factory=tuple)


SUPPORTED_LANGUAGES: dict[str, LanguageDefinition] = {
    "en-IN": LanguageDefinition(
        code="en-IN",
        name="English (India)",
        native_name="English",
        tts_voice="en-IN-NeerjaNeural",
        aliases=("en", "en-in", "en_ind", "en-in", "english", "eng", "en_us", "en-gb"),
        keywords=("english",),
    ),
    "hi-IN": LanguageDefinition(
        code="hi-IN",
        name="Hindi",
        native_name="हिन्दी",
        tts_voice="hi-IN-SwaraNeural",
        aliases=("hi", "hi-in", "hi_in", "hindi", "hin", "hi-in-u-nu-latn"),
        keywords=("hindi", "हिंदी", "हिन्दी"),
    ),
    "ta-IN": LanguageDefinition(
        code="ta-IN",
        name="Tamil",
        native_name="தமிழ்",
        tts_voice="ta-IN-PallaviNeural",
        aliases=("ta", "ta-in", "ta_in", "tamil", "tam"),
        keywords=("tamil", "தமிழ்", "தமிழ"),
    ),
    "te-IN": LanguageDefinition(
        code="te-IN",
        name="Telugu",
        native_name="తెలుగు",
        tts_voice="te-IN-ShrutiNeural",
        aliases=("te", "te-in", "te_in", "telugu", "tel"),
        keywords=("telugu", "తెలుగు", "తెలుగు"),
    ),
}

_ALIAS_INDEX: dict[str, str] = {}
for _canonical, _definition in SUPPORTED_LANGUAGES.items():
    _ALIAS_INDEX[_canonical.lower()] = _canonical
    _ALIAS_INDEX[_canonical.lower().replace("_", "-")] = _canonical
    for _alias in _definition.aliases:
        _ALIAS_INDEX[_alias.lower()] = _canonical

#: Map of the primary sub tag to the canonical tag, used for regional variants
#: such as ``en-US`` which still map onto the Indian English voice.
_PRIMARY_INDEX: dict[str, str] = {
    "en": "en-IN",
    "hi": "hi-IN",
    "ta": "ta-IN",
    "te": "te-IN",
}

_SEPARATORS = re.compile(r"[_\s]+")


def supported_language_codes() -> list[str]:
    """Return the canonical BCP-47 tags in a stable order."""

    return list(SUPPORTED_LANGUAGES)


def list_languages() -> list[LanguageDefinition]:
    """Return every supported language definition."""

    return list(SUPPORTED_LANGUAGES.values())


def normalize_language(value: str | None) -> str:
    """Normalise a user supplied language tag to a supported BCP-47 tag.

    ``hi``, ``HI``, ``hi_IN`` and ``hi-in`` all resolve to ``hi-IN``.
    Unknown languages raise :class:`UnsupportedLanguageError`.
    """

    if value is None:
        return DEFAULT_LANGUAGE

    candidate = _SEPARATORS.sub("-", str(value).strip().lower())
    if not candidate:
        return DEFAULT_LANGUAGE

    if candidate in _ALIAS_INDEX:
        return _ALIAS_INDEX[candidate]

    # Strip trailing Unicode extension subtags such as ``-u-nu-latn``.
    parts = candidate.split("-")
    trimmed = [part for part in parts if part != "u"]
    for index in range(len(trimmed), 0, -1):
        prefix = "-".join(trimmed[:index])
        if prefix in _ALIAS_INDEX:
            return _ALIAS_INDEX[prefix]

    primary = trimmed[0] if trimmed else ""
    if primary in _PRIMARY_INDEX:
        return _PRIMARY_INDEX[primary]

    raise UnsupportedLanguageError(str(value))


def voice_for(language: str) -> str | None:
    """Return the Edge TTS voice for a language, or ``None`` when unknown."""

    try:
        canonical = normalize_language(language)
    except UnsupportedLanguageError:
        return None
    return SUPPORTED_LANGUAGES[canonical].tts_voice


def is_supported(language: str | None) -> bool:
    """Return ``True`` when the language maps onto a supported language."""

    try:
        normalize_language(language)
    except UnsupportedLanguageError:
        return False
    return True


def detect_language(text: str) -> str | None:
    """Best effort language detection for a short piece of text.

    The detection is intentionally simple and script based.  It is only used
    to enrich demo transcriptions; it never overrides an explicit request.
    """

    if not text:
        return None

    counts = {"en-IN": 0, "hi-IN": 0, "ta-IN": 0, "te-IN": 0}
    for character in text:
        code = ord(character)
        if 0x0900 <= code <= 0x097F:
            counts["hi-IN"] += 1
        elif 0x0B80 <= code <= 0x0BFF:
            counts["ta-IN"] += 1
        elif 0x0C00 <= code <= 0x0C7F:
            counts["te-IN"] += 1
        elif character.isalpha() and code < 0x0250:
            counts["en-IN"] += 1

    best = max(counts, key=lambda key: counts[key])
    if counts[best] == 0:
        return None
    if counts[best] == counts["en-IN"] and counts["en-IN"] == 0:
        return None
    return best
