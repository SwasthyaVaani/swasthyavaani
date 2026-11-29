"""Original English-only emergency patterns.

Kept as a separate module so that ``ai_engine.response.safety`` can import them
without circularity.  These patterns match English/romanised text only; Devanagari
text should be handled by the hybrid patterns in ``safety.py``.
"""

import re

_EMERGENCY_PATTERNS = (
    # chest_pain
    re.compile(
        r"(?:\b(?:severe|intense|sharp|crushing|heavy)\s+)?"
        r"(?:chest\s+pain|pain\s+in\s+(?:my|his|her|their)\s+chest|"
        r"pain\s+in\s+(?:the|my)\s+chest|chest\s+pressure|chest\s+tightness|"
        r"heart\s+attack|cardiac\s+arrest)\b|"
        r"(?:s(?:a|aa)ne|sene|ch(?:a|aa)ti)\s+(?:me(?:in)?\s+)?(?:mein)?\s*(?:dard|दर्द|tej\s*dard|तेज़?\s*दर्द)",
        re.IGNORECASE,
    ),
    # breathing
    re.compile(
        r"\b(?:cannot\s+breathe|can'?t\s+breathe|cannot\s+take\s+a\s+breath|"
        r"difficulty\s+(?:in\s+)?breathing|difficulty\s+breathing|struggling\s+to\s+breathe|"
        r"short(?:ness)?\s+of\s+breath|gasping|choking|blue\s+lips|turning\s+blue|"
        r"not\s+breathing|stopped\s+breathing|breathing\s+has\s+stopped)\b|"
        r"(?:saa?n?s|saans|sans|saans)\s+(?:nahi|nahin|nahi\s*n|len|le\s+nahi|li|liye)\b|"
        r"(?:साँस|सांस)\s+(?:नहीं|न|ले\s+नहीं|लेने\s+में)",
        re.IGNORECASE,
    ),
    # severe_bleeding
    re.compile(
        r"\b(?:severe\s+bleeding|heavy\s+bleeding|bleeding\s+heavily|"
        r"bleeding\s+won'?t\s+stop|uncontrolled\s+bleeding|"
        r"spitting\s+blood|coughing\s+up\s+blood|vomiting\s+blood|blood\s+in\s+vomit)\b|"
        r"(?:khoon|khun)\s+(?:bah|beh)\s*(?:raha|raha\s+hai|ne)\b|"
        r"(?:बहुत\s+)?(?:खून|रक्त)\s+(?:बह|बहना)",
        re.IGNORECASE,
    ),
    # stroke_signs
    re.compile(
        r"\b(?:face\s+(?:is\s+)?drooping|face\s+droop|drooping\s+face|slurred\s+speech|"
        r"cannot\s+speak\s+clearly|sudden\s+(?:weakness|numbness|confusion|vision\s+loss)|"
        r"weakness\s+on\s+one\s+side|numbness\s+on\s+one\s+side|"
        r"paralysed\s+on\s+one\s+side|stroke\s+signs?)\b|"
        r"(?:m(?:u|a)nh|moodh|m\u0101?\s*dh)\s*(?:tedh|teṛha|टेढ़ा)|"
        r"(?:तालु|चेहरा)\s*(?:बिगड़|टेढ़ा)|(?:बोल|बोलना)\s*(?:नहीं|न)",
        re.IGNORECASE,
    ),
    # unconscious
    re.compile(
        r"\b(?:unconscious|unresponsive|not\s+waking\s+up|not\s+responding|"
        r"passed\s+out\s+and\s+(?:not|didn'?t)\s+wake|cannot\s+be\s+woken)\b|"
        r"(?:behosh|beho\s*sh|bayhosh)\b|"
        r"(?:बेहोश|बेहोशी)",
        re.IGNORECASE,
    ),
    # severe_allergic_reaction
    re.compile(
        r"\b(?:anaphyla(?:xis|tic)|throat\s+(?:is\s+)?(?:closing|swelling|tightening)|"
        r"tongue\s+swelling|severe\s+allergic\s+reaction)\b|"
        r"(?:gal(?:a|aa)\s+band|गला\s*(?:बंद|सूज|भर))",
        re.IGNORECASE,
    ),
    # seizure
    re.compile(
        r"\b(?:seizure|convulsion|uncontrollable\s+shaking|fitting\s+fits?)\b|"
        r"(?:daura|daure|दौरा)",
        re.IGNORECASE,
    ),
    # poisoning_or_overdose
    re.compile(
        r"\b(?:poison(?:ed|ing)?|overdose|took\s+too\s+many\s+(?:tablets|pills))\b|"
        r"(?:zehar|zahar|ज़हर|जहर)",
        re.IGNORECASE,
    ),
    # suicidal_intent
    re.compile(
        r"\b(?:want\s+to\s+kill\s+myself|want\s+to\s+die|suicidal|"
        r"thinking\s+of\s+ending\s+my\s+life|harm\s+myself)\b|"
        r"(?:ma:rna|marna)\s+chahta|आत्महत्या",
        re.IGNORECASE,
    ),
    # severe_burn
    re.compile(
        r"\b(?:severe\s+burns?|extreme\s+burns?|burning\s+smell)\b|"
        r"(?:jal(?:a|aa)\n?\s*jaa?|जल(?:ा|न)|जलन)",
        re.IGNORECASE,
    ),
)
