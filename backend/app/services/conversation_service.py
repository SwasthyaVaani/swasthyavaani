from uuid import uuid4

from app.schemas.chat import ChatRequest, ChatResponse, ResponseMetadata
from app.services.ai_service import GeminiService
from app.services.languages import LANGUAGES
from app.services.safety import EMERGENCY_ANSWERS, SAFETY_NOTICES, needs_emergency_message, safety_language_for


async def respond(question: ChatRequest, ai: GeminiService) -> ChatResponse:
    selected = question.selected_language
    generated = None if needs_emergency_message(question.message) else await ai.answer(question)

    if generated is None or generated.needs_urgent_help:
        answer_language = safety_language_for(selected)
        answer = EMERGENCY_ANSWERS[answer_language]
        metadata = ResponseMetadata(source="safety", model=None)
    else:
        answer_language = generated.answer_language
        answer = generated.answer
        metadata = ResponseMetadata(source="ai", model=ai.settings.gemini_model)

    notice_language = safety_language_for(answer_language)
    return ChatResponse(
        question=question.message,
        answer=answer,
        language=LANGUAGES[answer_language].locale,
        conversation_language=selected,
        answer_language=answer_language,
        conversation_id=question.conversation_id or uuid4(),
        safety_notice=SAFETY_NOTICES[notice_language],
        safety_notice_language=notice_language,
        metadata=metadata,
    )
