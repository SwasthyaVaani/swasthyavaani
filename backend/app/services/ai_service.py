import asyncio
import logging

import httpx

from app.core.config import Settings
from app.core.errors import ServiceError
from app.schemas.chat import ChatRequest
from app.services.prompt import SYSTEM_PROMPT

LOGGER = logging.getLogger(__name__)
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta"


class GeminiService:
    def __init__(self, client: httpx.AsyncClient, settings: Settings) -> None:
        self.client = client
        self.settings = settings

    async def answer(self, request: ChatRequest) -> str:
        if not self.settings.ai_configured:
            raise ServiceError(503, "ai_unconfigured", "AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।")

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
                        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                        "contents": contents,
                        "generationConfig": {"maxOutputTokens": 1200},
                    },
                )
                response.raise_for_status()
        except (TimeoutError, httpx.TimeoutException):
            LOGGER.warning("Gemini request timed out")
            raise ServiceError(
                504, "ai_timeout", "जवाब मिलने में ज़्यादा समय लगा। फिर से कोशिश करें।"
            ) from None
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            LOGGER.warning("Gemini returned HTTP %s", status)
            if status == 429:
                raise ServiceError(
                    429, "ai_rate_limited", "AI सेवा की अनुरोध सीमा पूरी हो गई है। कुछ देर बाद फिर कोशिश करें।"
                ) from None
            if status in (401, 403) or (status == 400 and rejected_key(error.response)):
                raise ServiceError(503, "ai_configuration_error", "AI सेवा की सेटिंग में समस्या है।") from None
            raise unavailable() from None
        except httpx.HTTPError:
            LOGGER.warning("Gemini connection failed")
            raise unavailable() from None

        return parse_answer(response)


def unavailable() -> ServiceError:
    return ServiceError(502, "ai_unavailable", "AI सेवा से अभी जवाब नहीं मिल सका। फिर से कोशिश करें।")


def rejected_key(response: httpx.Response) -> bool:
    try:
        details = response.json()["error"]["details"]
        return any(detail.get("reason") == "API_KEY_INVALID" for detail in details)
    except (AttributeError, KeyError, TypeError, ValueError):
        return False


def parse_answer(response: httpx.Response) -> str:
    try:
        payload = response.json()
        candidates = payload.get("candidates", [])
        candidate = candidates[0] if candidates else {}
        finish_reason = candidate.get("finishReason")
        if payload.get("promptFeedback", {}).get("blockReason") or finish_reason == "SAFETY":
            raise ServiceError(
                422, "ai_question_blocked", "इस सवाल का जवाब नहीं दिया जा सका। सवाल को दूसरे शब्दों में लिखें।"
            )
        if finish_reason not in (None, "STOP"):
            raise ValueError("Generation did not finish normally")
        parts = candidate["content"]["parts"]
        answer = "\n".join(part["text"] for part in parts if "text" in part and not part.get("thought")).strip()
        if not answer or len(answer) > 2400:
            raise ValueError("Answer length out of bounds")
        return answer
    except (AttributeError, IndexError, KeyError, TypeError, ValueError):
        LOGGER.warning("Gemini returned an unusable response")
        raise unavailable() from None
