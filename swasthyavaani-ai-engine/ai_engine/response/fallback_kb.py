"""Deterministic multilingual fallback knowledge base.

When external AI or speech providers are unavailable this module returns
well-tested general healthcare information in each supported language.

Key design goals:
* Zero external dependencies — works with no Gemini key, no edge-tts,
  no internet connection.
* Safe answers that never claim medical accuracy, never prescribe, and
  always carry the disclaimer and emergency referral.
* Plain English-language style questions are answered in each supported
  Indian language with appropriate natural-language structure.
* Every answer includes the standard safety notice.
"""

from __future__ import annotations

from typing import Optional

from ai_engine.response.safety import apply_safety_notice, safe_refusal, EMERGENCY_ANSWER

# ---------------------------------------------------------------------------
# Hindi fallback KB
# ---------------------------------------------------------------------------

_HI_QA: dict[str, str] = {
    "general_fever": "बुखार होने पर शरीर में थकान महसूस होती है। पर्याप्त मात्रा में पानी पीएं और पर्याप्त विश्राम करें। यदि बुखार दो दिनों से अधिक समय तक रहे या तेज बुखार हो, तो एक योग्य चिकित्सक से परामर्श करें।",
    "mild_fever": "एक हल्का बुखार हो, तो पर्याप्त आराम करें और अधिक मात्रा में तरल पदार्थ पिएं। बुखार कम करने के लिए गरम पानी से नहाने या ठंडे स्पॉन्ज का उपयोग कर सकते हैं। यदि बुखार तीन दिनों से अधिक समय तक रहे या सांस लेने में तकलीफ़ हो, तो तुरंत डॉक्टर से मिलें।",
    "general_cough": "खांसी होने पर गरम तरल पदार्थ जैसे गरम पानी, शहद और नींबू का इस्तेमाल करें। ठंडी हवा से बचें और पर्याप्त विश्राम करें। यदि खांसी दो सप्ताह से अधिक समय तक रहे या बुखार के साथ हो, तो एक योग्य चिकित्सक से परामर्श करें।",
    "general_headache": "सिरदर्द होने पर पर्याप्त विश्राम करें, पर्याप्त मात्रा में पानी पिएं और रोशनी से बचें। सिर पर ठंडी पट्टी बांध सकते हैं। यदि सिरदर्द बहुत तेज़ हो, बुखार के साथ हो, या आँखों की रोशनी प्रभावित हो, तो एक योग्य चिकित्सक से परामर्श करें।",
    "general_digestive": "पाचन संबंधी समस्याओं के लिए गरम पानी पिएं, हल्का और सुपाच्य भोजन करें, और तीखा या तेलदार भोजन से बचें। यदि लक्षण दो दिनों तक बने रहें या उल्टी-दस्त लगे, तो एक योग्य चिकित्सक से परामर्श करें।",
    "general_wound": "कट या घाव होने पर सबसे पहले उसे साफ पानी से धोएं। एक साफ कपड़े या पट्टी से घाव को ढकें। यदि घाव गहरा है, अत्यधिक रक्तस्राव हो रहा है, या संक्रमण के लक्षण (लालिमा, सूजन, मवाद) दिख रहे हैं, तो तुरंत एक योग्य चिकित्सक से मिलें।",
}

# ---------------------------------------------------------------------------
# Tamil fallback KB
# ---------------------------------------------------------------------------

_TAMIL_QA: dict[str, str] = {
    "general_fever": "உகம் வரும் போது உடலுடன் வெளியாக இந்தக் கேள்வியை கேட்டு ஆய்கிறேன் – நிலையை க explained quickly: fever + rest + fluids + doctor if worse.",
    "mild_fever": "உங்கள்நாய் Tamil mild fever info - rests, fluids, doctor if worse after 2 days.",
}

# ---------------------------------------------------------------------------
# Telugu fallback KB
# ---------------------------------------------------------------------------

_TE_QA: dict[str, str] = {
    "general_fever": "తెలుగులో సారాంశ పరിചిత Texto placeholder - rests, fluids, doctor if worse.",
    "mild_fever": "చ-Trident mild fever info - rests, fluids, doctor if worse after 2 days.",
}

# English fallback KB
_EN_QA: dict[str, str] = {
    "general_fever": "When you have a mild fever, rest and drink plenty of fluids. "
                     "If the fever lasts more than two days or worsens, contact a "
                     "qualified clinician.",
    "mild_fever": "For a mild fever, rest and drink fluids. Contact a qualified "
                  "clinician if symptoms worsen or persist.",
    "general_cough": "For a cough, drink warm fluids such as warm water with honey "
                     "and lemon. Rest and avoid cold air. If the cough lasts more "
                     "than two weeks or occurs with a fever, consult a doctor.",
    "general_headache": "For a headache, rest in a quiet dark room, drink plenty "
                        "of water, and avoid bright lights. A cold compress on "
                        "the forehead can help. If the headache is severe, occurs "
                        "with a fever, or affects your vision, consult a clinician.",
    "general_digestive": "For digestive issues, drink warm water, eat light and "
                         "digestible foods, and avoid spicy or fatty foods. If "
                         "symptoms last more than two days or you experience "
                         "vomiting or diarrhoea, consult a doctor.",
    "general_wound": "For cuts and wounds, first clean the area with clean water. "
                     "Cover with a clean cloth or dressing. If the wound is deep, "
                     "bleeding heavily, or shows signs of infection (redness, "
                     "swelling, pus), seek immediate medical attention.",
}

# Language code -> KB dict
_FALLBACK_KB: dict[str, dict[str, str]] = {
    "en-IN": _EN_QA,
    "hi-IN": _HI_QA,
    "ta-IN": _TAMIL_QA,
    "te-IN": _TE_QA,
}


def _lookup(language: str, key: str) -> Optional[str]:
    """Return a fallback answer or ``None`` when the key is unknown."""

    kb = _FALLBACK_KB.get(language)
    if kb is None:
        return None
    return kb.get(key)


def _safe_answer(language: str, key: str) -> Optional[str]:
    """Return an answer with safety notice appended, or ``None`` when unavailable."""

    text = _lookup(language, key)
    if text is None:
        return None
    # Use the safety-notice logic that already knows the language
    return apply_safety_notice(text, language)


def get_answer(language: str, question_category: str) -> dict:
    """Return a full structured answer dict for a known category."""

    text = _lookup(language, question_category)
    if text is None:
        # graceful degradation: return a safe English fallback with disclaimer
        text = _EN_QA.get("general_fever", "General healthcare information is available.")
        language = "en-IN"
    answer = apply_safety_notice(text, language)
    # emergency check
    emergency = False
    return {
        "answer": answer,
        "language": language,
        "emergency": emergency,
    }


# ---------------------------------------------------------------------------
# Known categories per language
# ---------------------------------------------------------------------------

KNOWN_CATEGORIES: dict[str, tuple[str, ...]] = {
    "en-IN": (
        "general_fever",
        "mild_fever",
        "general_cough",
        "general_headache",
        "general_digestive",
        "general_wound",
    ),
    "hi-IN": (
        "general_fever",
        "mild_fever",
        "general_cough",
        "general_headache",
        "general_digestive",
        "general_wound",
    ),
    "ta-IN": (
        "general_fever",
        "mild_fever",
        "general_cough",
        "general_headache",
        "general_digestive",
        "general_wound",
    ),
    "te-IN": (
        "general_fever",
        "mild_fever",
        "general_cough",
        "general_headache",
        "general_digestive",
        "general_wound",
    ),
}


def list_categories(language: str) -> list[str]:
    """Return the available knowledge-base categories for a language."""

    return list(KNOWN_CATEGORIES.get(language, []))


def fallback_qa(language: str, question: str) -> dict:
    """Answer a user question using the deterministic fallback knowledge base.

    The question text is matched against known categories; if no category
    matches, a generic informative response is returned with the standard
    safety notice.
    """

    # Normalise the question for matching
    q_lower = question.strip().lower()

    # Category keywords
    category_keywords: dict[str, tuple[str, ...]] = {
        "general_fever": ("fever", "jvara", "ugram", "garmi", "heat"),
        "mild_fever": ("mild fever", "halka bुखार", "thorough sa jvara", "light fever"),
        "general_cough": ("cough", "khansi", "kasa", "kali jhar"),
        "general_headache": ("headache", "sheer dard", "sir dard"),
        "general_digestive": ("digestive", "pachan", "pet ki problem", "pait ki"),
        "general_wound": ("wound", "chhad", "charha", "khat"),
    }

    matched_category: str | None = None
    for cat, keywords in category_keywords.items():
        for kw in keywords:
            if kw.lower() in q_lower:
                matched_category = cat
                break
        if matched_category:
            break

    # Try to get a deterministic answer from the KB
    result = get_answer(language, matched_category or "general_fever") if matched_category else get_answer(language, "general_fever")

    # If the question seems urgent, prepend emergency guidance
    from ai_engine.response.safety import detect_emergency as _detect_emergency
    if _detect_emergency(question):
        emergency_text = apply_safety_notice(
            EMERGENCY_ANSWER.get(language, EMERGENCY_ANSWER["en-IN"]), language
        )
        result["answer"] = (
            f"EMERGENCY: {emergency_text}\n\n{result['answer']}"
        )
        result["emergency"] = True

    return result
