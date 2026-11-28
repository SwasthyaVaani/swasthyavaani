from dataclasses import dataclass

from app.schemas.language import AnswerLocale, ConversationLanguage


@dataclass(frozen=True)
class LanguageDefinition:
    name: str
    locale: AnswerLocale
    instructions: str


LANGUAGES: dict[ConversationLanguage, LanguageDefinition] = {
    "en": LanguageDefinition(
        name="English",
        locale="en-IN",
        instructions="Use clear everyday English suitable for adults in India. Explain any necessary medical term.",
    ),
    "hi": LanguageDefinition(
        name="हिन्दी",
        locale="hi-IN",
        instructions=(
            "Use everyday spoken Hindi in Devanagari, even if the question uses Roman Hindi. "
            "Prefer familiar Hindi over heavily Sanskritised expressions. Address the user respectfully."
        ),
    ),
    "bho": LanguageDefinition(
        name="भोजपुरी",
        locale="bho",
        instructions=(
            "Use conversational Bhojpuri in Devanagari, familiar in the Bhojpuri-speaking parts of Bihar and "
            "eastern Uttar Pradesh. Use Bhojpuri sentence structure and verb forms, such as बा, and respectful "
            "address such as रउआ where natural. Interpret both Devanagari and Roman Bhojpuri. Avoid translating "
            "Hindi word for word, overusing Sanskritised terms, or using Hindi or Magahi grammar as a substitute."
        ),
    ),
    "mag": LanguageDefinition(
        name="मगही",
        locale="mag",
        instructions=(
            "Use conversational Magahi (Magadhi) in Devanagari, familiar to speakers in the Magadh region. "
            "Interpret both Devanagari and Roman Magahi. Use natural Magahi word order, agreement, and respectful "
            "forms of address. Use familiar Magahi forms such as हइ, रहऽ हइ, आवऽ हइ, and होवऽ हइ where they fit. "
            "For example, ordinary speech can read: 'ई रस्ता गाँव तक जा हइ। बरखा होवऽ हइ त माटी गीला हो जा हइ।' "
            "Do not substitute Bhojpuri रउआ, बा, or verb forms such as रहेला, आवेला, होखेला, or होला for Magahi, "
            "unless quoting another language. Avoid word-for-word Hindi translation. "
            "Prefer familiar expressions shared across Magahi varieties."
        ),
    ),
}
