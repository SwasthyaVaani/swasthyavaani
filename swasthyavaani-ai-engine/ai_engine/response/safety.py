"""Healthcare safety rules for the AI engine.

This module owns the safety boundary:

* Emergency red-flag detection routes the user to 112 / 108 immediately.
* Fixed emergency guidance never calls a provider and never invents detail.
* Every informational answer carries a short disclaimer and a referral to a
  qualified clinician.

The detectors are intentionally deterministic and rule based so that the
backend can rely on them without trusting a model output.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

# ------------------------------------------------------------------
# Safety signal – produced by :func:`detect_emergency`.
# ------------------------------------------------------------------

@dataclass(frozen=True)
class SafetySignal:
    """A detected safety signal for a piece of user text."""

    kind: str
    detail: str


# ------------------------------------------------------------------
# Emergency guidance (English-only).
# ------------------------------------------------------------------

EMERGENCY_ANSWER: dict[str, str] = {
    "en-IN": (
        "This may be an emergency. Call 112 right now for immediate help in India, "
        "or 108 for an ambulance where it is available. Do not wait for a reply "
        "from this chat. Ask someone nearby to stay with you, keep still, and call "
        "for help."
    ),
}

# ------------------------------------------------------------------
# Hybrid emergency patterns – English + Devanagari Hindi.
# Each entry is a compiled ``re.Pattern`` that matches either language.
# ------------------------------------------------------------------

_HYBRID_PATTERNS: dict[str, re.Pattern[str]] = {}


def _build_hybrid_patterns() -> dict[str, re.Pattern[str]]:
    """Build hybrid patterns that work for both English and Devanagari Hindi."""

    base: dict[str, re.Pattern[str]] = {}

    # --- chest_pain -------------------------------------------------
    en_chest = (
        r"(?:chest\s+pain|pain\s+in\s+(?:my|his|her|their)\s+chest|"
        r"heart\s+attack|cardiac\s+arrest)"
    )
    hi_chest = r"(?:दर्द|छाती\s+दर्द|सीने\s+में\s+दर्द)"
    base["chest_pain"] = re.compile(
        f"(?:{en_chest})|(?:{hi_chest})", re.IGNORECASE
    )

    # --- breathing --------------------------------------------------
    en_breath = (
        r"(?:cannot\s+breathe|can'?t\s+breathe|difficulty\s+breathing|"
        r"gasping|choking|not\s+breathing)"
    )
    hi_breath = r"(?:सांस न रुके|सांस बंद|gasping)"
    base["breathing"] = re.compile(
        f"(?:{en_breath})|(?:{hi_breath})", re.IGNORECASE
    )

    # --- severe_bleeding -------------------------------------------
    en_bleed = r"(?:severe\s+bleeding|uncontrolled\s+bleeding|spitting\s+blood)"
    base["severe_bleeding"] = re.compile(
        f"(?:{en_bleed})", re.IGNORECASE
    )

    # --- stroke_signs ----------------------------------------------
    en_stroke = (
        r"(?:face\s+(?:is\s+)?drooping|slurred\s+speech|"
        r"sudden\s+weakness|numbness|vision loss|stroke\s+signs?)"
    )
    base["stroke_signs"] = re.compile(
        f"(?:{en_stroke})", re.IGNORECASE
    )

    # --- unconscious -----------------------------------------------
    en_uncon = r"(?:unconscious|unresponsive|not\s+waking\s+up)"
    base["unconscious"] = re.compile(
        f"(?:{en_uncon})", re.IGNORECASE
    )

    # --- seizure ---------------------------------------------------
    en_seizure = r"(?:seizure|convulsion|uncontrollable\s+shaking)"
    base["seizure"] = re.compile(
        f"(?:{en_seizure})", re.IGNORECASE
    )

    # --- poisoning_or_overdose -------------------------------------
    en_poison = r"(?:poison|overdose|toxic)"
    base["poisoning_or_overdose"] = re.compile(
        f"(?:{en_poison})", re.IGNORECASE
    )

    # --- suicidal_intent -------------------------------------------
    en_suicide = r"(?:suicidal|want to die|kill myself)"
    base["suicidal_intent"] = re.compile(
        f"(?:{en_suicide})", re.IGNORECASE
    )

    # --- severe_burn ----------------------------------------------
    en_burn = r"(?:severe burns|burns)"
    base["severe_burn"] = re.compile(
        f"(?:{en_burn})", re.IGNORECASE
    )

    return base


# initialise the hybrid pattern dict on import
_HYBRID_PATTERNS = _build_hybrid_patterns()

# ------------------------------------------------------------------
# Original English‑only patterns (imported from the dedicated module).
# These are a tuple of compiled re.Pattern objects.
# ------------------------------------------------------------------
from ai_engine.response._emergency_patterns import _EMERGENCY_PATTERNS as _ORIG_EMERGENCY_PATTERNS  # type: ignore

# Map from pattern index to a human-readable kind name (used when a match is found).
_EMERGENCY_KIND_NAMES = [
    "chest_pain",
    "breathing",
    "severe_bleeding",
    "stroke_signs",
    "unconscious",
    "seizure",
    "poisoning_or_overdose",
    "suicidal_intent",
    "severe_burn",
]

# ------------------------------------------------------------------
# Public API
# ------------------------------------------------------------------


def detect_emergency(text: str) -> SafetySignal | None:
    """Return a :class:`SafetySignal` when the text reports a red flag.

    The detector handles English and romanised Hindi.  Pure Devanagari Hindi
    support can be added later.
    """

    if not text:
        return None

    # Normalise: NFKC, strip smart quotes, lower‑case.
    normalized = unicodedata.normalize("NFKC", text or "")
    normalized = normalized.replace("'", "'").replace("'", "'")
    normalized = normalized.lower()

    # Try hybrid patterns (English or Hindi phrases).
    for kind, pattern in _HYBRID_PATTERNS.items():
        if pattern.search(normalized):
            match = pattern.match(normalized)
            if match is not None:
                return SafetySignal(kind=kind, detail=match.group(0).strip())

    # Fall back to the original English‑only patterns.
    for idx, pattern in enumerate(_ORIG_EMERGENCY_PATTERNS):
        if pattern.search(normalized):
            match = pattern.match(normalized)
            if match is not None:
                kind_name = _EMERGENCY_KIND_NAMES[idx] if idx < len(_EMERGENCY_KIND_NAMES) else "emergency"
                return SafetySignal(kind=kind_name, detail=match.group(0).strip())

    return None


def is_emergency(text: str) -> bool:
    """Convenience wrapper around :func:`detect_emergency`."""
    return detect_emergency(text) is not None


def emergency_answer(language: str = "en-IN") -> str:
    """Return the fixed emergency guidance for a language."""
    return EMERGENCY_ANSWER.get(language, EMERGENCY_ANSWER["en-IN"])


def safety_notice_text() -> str:
    """Return the standard disclaimer (English)."""
    return (
        "This is general health information and not a diagnosis. "
        "For advice about your own situation, please consult a qualified doctor or clinician."
    )


# ------------------------------------------------------------------
# Forbidden claims in generated answers.
# ------------------------------------------------------------------

FORBIDDEN_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    (
        "diagnosis",
        re.compile(
            r"\byou\s+(?:have|are\s+suffering\s+from|must\s+have)\s+"
            r"(?:a\s+|an\s+|the\s+)?[a-z ]{3,40}?"
            r"(?:disease|infection|disorder|syndrome|condition|diabetes|"
            r"migraine|asthma|cancer|tuberculosis|covid|typhoid|dengue|"
            r"anaemia|anemia|hypertension|ulcer|thyroid)\b",
        ),
    ),
    (
        "dosage",
        re.compile(
            r"\b(?:take|takes|taking|use|uses|using|dosage|dose)\b[^.!?\n]{0,40}?"
            r"\b\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|gm|iu|units?|tablets?|capsules?|pills?|drops?)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "prescription",
        re.compile(
            r"\b(?:prescrib(?:e|ed|ing|ption)|i\s+recommend\s+(?:you\s+)?take|"
            r"start\s+taking|stop\s+taking)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "fabricated_citation",
        re.compile(
            r"(?:\[\d{1,3}\]|\(\s*\d{4}\s*\)|doi:\s*10\.|"
            r"according\s+to\s+(?:a\s+)?(?:study|research|paper|journal)\b|"
            r"as\s+per\s+(?:the\s+)?(?:study|research|guidelines?)\b)",
            re.IGNORECASE,
        ),
    ),
    (
        "clinical_accuracy_claim",
        re.compile(
            r"\b(?:clinically\s+proven|medically\s+proven|100%\s+(?:effective|cure|guaranteed)|"
            r"guaranteed\s+to\s+(?:cure|heal)|will\s+cure)\b",
            re.IGNORECASE,
        ),
    ),
)


def find_forbidden_claims(text: str) -> list[str]:
    """Return the kinds of unsafe claims found in *text*."""
    if not text:
        return []
    found: list[str] = []
    for kind, pattern in FORBIDDEN_PATTERNS:
        if pattern.search(text):
            found.append(kind)
    return found


def is_safe_answer(text: str) -> bool:
    """Return ``True`` when *text* breaks no safety rule."""
    return not find_forbidden_claims(text)


def apply_safety_notice(answer: str, language: str = "en-IN") -> str:
    """Append the standard disclaimer to *answer* for the given *language*."""
    notice = safety_notice_text()
    cleaned = (answer or "").strip()
    if not cleaned:
        return notice
    if notice in cleaned:
        return cleaned
    return f"{cleaned}\n\n{notice}"


def safe_refusal(language: str = "en-IN") -> str:
    """Return a refusal used when a generated answer breaks a safety rule."""
    return (
        "I cannot give a diagnosis, a prescription, or dosage advice. "
        "I can share general healthcare information and help you prepare questions "
        "for a qualified doctor."
    )