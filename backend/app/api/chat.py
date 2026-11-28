from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response

from app.schemas.chat import ChatRequest, ChatResponse, ErrorResponse
from app.services.ai_service import GeminiService
from app.services.conversation_service import respond

router = APIRouter(tags=["chat"])


def get_ai(request: Request) -> GeminiService:
    return request.app.state.ai


@router.post(
    "/chat",
    response_model=ChatResponse,
    responses={code: {"model": ErrorResponse} for code in (400, 413, 422, 429, 502, 503, 504)},
)
async def chat(
    request: ChatRequest, response: Response, ai: Annotated[GeminiService, Depends(get_ai)]
) -> ChatResponse:
    response.headers["Cache-Control"] = "no-store"
    return await respond(request, ai)
