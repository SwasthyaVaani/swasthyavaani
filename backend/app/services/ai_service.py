import asyncio
import logging
from typing import get_args

import httpx
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.config import Settings
from app.core.errors import ServiceError
from app.schemas.chat import ChatRequest
from app.schemas.language import ConversationLanguage
from app.services.prompt import system_prompt

LOGGER = logging.getLogger(__name__)
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"
ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "answer": {"type": "string"},
        "answer_language": {"type": "string", "enum": list(get_args(ConversationLanguage))},
        "needs_urgent_help": {"type": "boolean"},
    },
    "required": ["answer", "answer_language", "needs_urgent_help"],
}


class ProviderAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)

    answer: str = Field(max_length=2400)
    answer_language: ConversationLanguage
    needs_urgent_help: bool

    @model_validator(mode="after")
    def require_nonurgent_answer(self) -> "ProviderAnswer":
        if not self.needs_urgent_help and not self.answer:
            raise ValueError("An educational answer cannot be empty")
        return self


class GeminiService:
    def __init__(self, client: httpx.AsyncClient, settings: Settings) -> None:
        self.client = client
        self.settings = settings

    async def answer(self, request: ChatRequest) -> ProviderAnswer:
        if not self.settings.ai_configured:
            raise ServiceError(503, "ai_unconfigured")

        # Include this context as conversation data. Only the server sets system instructions.
        contents = []
        for turn in request.history:
            contents.extend([
                {"role": "user", "parts": [{"text": turn.question}]},
                {"role": "model", "parts": [{"text": turn.answer}]},
            ])
        contents.append({"role": "user", "parts": [{"text": request.message}]})

        try:
            async with asyncio.timeout(self.settings.gemini_timeout_seconds):
                response = await self.client.post(
                    f"{GEMINI_BASE_URL}/models/{self.settings.gemini_model}:generateContent",
                    headers={"x-goog-api-key": self.settings.gemini_api_key.get_secret_value().strip()},
                    json={
                        "systemInstruction": {"parts": [{"text": system_prompt(request.selected_language)}]},
                        "contents": contents,
                        "generationConfig": {
                            "maxOutputTokens": 1200,
                            "responseMimeType": "application/json",
                            "responseJsonSchema": ANSWER_SCHEMA,
                        },
                    },
                )
                response.raise_for_status()
        except (TimeoutError, httpx.TimeoutException):
            LOGGER.warning("Gemini request timed out")
            raise ServiceError(504, "ai_timeout") from None
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            LOGGER.warning("Gemini returned HTTP %s", status)
            if status == 429:
                raise ServiceError(429, "ai_rate_limited") from None
            if status in (401, 403) or (status == 400 and rejected_key(error.response)):
                raise ServiceError(503, "ai_configuration_error") from None
            raise ServiceError(502, "ai_unavailable") from None
        except httpx.HTTPError:
            LOGGER.warning("Gemini connection failed")
            raise ServiceError(502, "ai_unavailable") from None

        return parse_answer(response)


def rejected_key(response: httpx.Response) -> bool:
    try:
        details = response.json()["error"]["details"]
        return any(detail.get("reason") == "API_KEY_INVALID" for detail in details)
    except (AttributeError, KeyError, TypeError, ValueError):
        return False


def parse_answer(response: httpx.Response) -> ProviderAnswer:
    try:
        payload = response.json()
        candidates = payload.get("candidates", [])
        candidate = candidates[0] if candidates else {}
        finish_reason = candidate.get("finishReason")
        if payload.get("promptFeedback", {}).get("blockReason") or finish_reason == "SAFETY":
            raise ServiceError(422, "ai_question_blocked")
        if finish_reason not in (None, "STOP"):
            raise ValueError("Generation did not finish normally")
        parts = candidate["content"]["parts"]
        answer_json = "".join(part["text"] for part in parts if "text" in part and not part.get("thought"))
        return ProviderAnswer.model_validate_json(answer_json)
    except (AttributeError, IndexError, KeyError, TypeError, ValueError):
        LOGGER.warning("Gemini returned an unusable response")
        raise ServiceError(502, "ai_unavailable") from None
