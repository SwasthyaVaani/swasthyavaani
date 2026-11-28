from uuid import uuid4

from app.schemas.chat import ChatRequest, ChatResponse, ResponseMetadata
from app.services.ai_service import GeminiService
from app.services.safety import EMERGENCY_ANSWER, SAFETY_NOTICE, needs_emergency_message


async def respond(question: ChatRequest, ai: GeminiService) -> ChatResponse:
    if needs_emergency_message(question.message):
        answer = EMERGENCY_ANSWER
        metadata = ResponseMetadata(source="safety", model=None)
    else:
        answer = await ai.answer(question)
        metadata = ResponseMetadata(source="ai", model=ai.settings.gemini_model)

    return ChatResponse(
        question=question.message,
        answer=answer,
        language=question.language,
        conversation_id=question.conversation_id or uuid4(),
        safety_notice=SAFETY_NOTICE,
        metadata=metadata,
    )
