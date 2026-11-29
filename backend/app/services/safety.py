import re
import unicodedata

from app.schemas.language import ConversationLanguage, SafetyLanguage

SAFETY_NOTICES: dict[SafetyLanguage, str] = {
    "en": "This is general health information. Talk to a qualified health professional for individual advice.",
    "hi": "यह सामान्य स्वास्थ्य जानकारी है। व्यक्तिगत सलाह के लिए योग्य स्वास्थ्यकर्मी से बात करें।",
}

# India's Emergency Response Support System: https://www.mha.gov.in/emergency-response-support-system-erss
EMERGENCY_ANSWERS: dict[SafetyLanguage, str] = {
    "en": (
        "This may be an emergency. Call your local emergency number now. "
        "If you are in India, call 112. Do not wait for a reply from this chat."
    ),
    "hi": (
        "यह आपात स्थिति हो सकती है। अभी अपने स्थानीय आपातकालीन नंबर पर कॉल करें। "
        "अगर आप भारत में हैं, तो 112 पर कॉल करें। इस चैट के जवाब का इंतज़ार न करें।"
    ),
}


def safety_language_for(language: ConversationLanguage) -> SafetyLanguage:
    return "en" if language == "en" else "hi"

# Match a limited set of acute reports. These are signals to escalate, not clinical criteria.
URGENT_PATTERNS = (
    re.compile(
        r"स[ाँं]+स\s+(?:ले\s+नहीं?\s+पा(?:\s+रह[ाेी])?|नहीं?\s+(?:आ|ले)(?:\s+रह[ाेी])?|"
        r"लेने\s+में\s+(?:बहुत\s+)?(?:दिक्कत|तकलीफ़?)|रुक\s+(?:गई|गया))"
    ),
    re.compile(
        r"(?:सीने|छाती)\s+में\s+(?:(?:अचानक\s+)?(?:बहुत\s+)?तेज़?\s+दर्द|अचानक\s+दर्द|दर्द\s+(?:बहुत\s+)?तेज़?)"
    ),
    re.compile(r"बेहोश\s+(?:हो\s+ग(?:ई|या|ए|ये)|ह(?:ैं|ै))"),
    re.compile(r"\b(?:can(?:not|'t| barely) breathe|not breathing|severe chest pain|unconscious)\b"),
    re.compile(r"स[ाँं]+स\s+(?:ना|नइ|न)\s+(?:आवत|आ\s+रहल)(?=[\s,]|$)"),
    re.compile(
        r"\bsa+a?ns\s+(?:nahi+n?\s+aa|le\s+nahi+n?\s+pa|lene\s+me(?:in)?\s+(?:dikkat|taklif))(?![a-z])"
    ),
)

HYPOTHETICAL = re.compile(r"^(?:अगर|यदि|मान\s+लो|कल्पना\s+करो|what if\b|if\b|what (?:is|are)\b)")
EDUCATIONAL_CONTEXT = re.compile(
    r"(?:उदाहरण|काल्पनिक|कहानी|(?:क्या|कैसे)\s+होता\s+है|\bfictional\b|\bexample\b)"
)
AFTER_MATCH = re.compile(
    r"^\s*(?:(?:हो|हो\s+रह[ाेी])\s+)?(?:की\s+वजहें|के\s+कारण|नहीं?|खत्म|"
    r"ठीक\s+हो\s+ग|था|थी|थे|in\s+(?:a|this)\s+(?:story|film)|last\s+(?:year|month)|yesterday)"
)
BEFORE_MATCH = re.compile(r"(?:\bnot|\bno|\bwas)\s*$")


def needs_emergency_message(message: str) -> bool:
    normalized = unicodedata.normalize("NFKC", message).lower().replace("’", "'")
    for sentence in re.split(r"[।.!?;\n]+", normalized):
        sentence = sentence.strip()
        if HYPOTHETICAL.search(sentence) or EDUCATIONAL_CONTEXT.search(sentence):
            continue
        for pattern in URGENT_PATTERNS:
            for match in pattern.finditer(sentence):
                preceding = sentence[:match.start()]
                following = sentence[match.end():]
                if not BEFORE_MATCH.search(preceding) and not AFTER_MATCH.search(following):
                    return True
    return False
