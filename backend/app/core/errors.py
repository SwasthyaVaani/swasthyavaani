from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

# Keep the original Hindi message alongside an English message for independent website localization.
MESSAGES = {
    "invalid_request": ("The question or conversation format is invalid.", "सवाल या बातचीत का प्रारूप सही नहीं है।"),
    "request_too_large": ("This request is too large.", "इस अनुरोध का आकार बहुत बड़ा है।"),
    "http_error": ("This request could not be completed.", "यह अनुरोध पूरा नहीं हो सका।"),
    "ai_unconfigured": (
        "Add an API key on the server to use AI answers.", "AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।",
    ),
    "ai_configuration_error": ("The AI service settings need attention.", "AI सेवा की सेटिंग में समस्या है।"),
    "ai_timeout": (
        "The answer took too long. Please try again.", "जवाब मिलने में ज़्यादा समय लगा। फिर से कोशिश करें।",
    ),
    "ai_rate_limited": (
        "The AI service has reached its request limit. Try again in a little while.",
        "AI सेवा की अनुरोध सीमा पूरी हो गई है। कुछ देर बाद फिर कोशिश करें।",
    ),
    "ai_unavailable": (
        "The AI service could not answer right now. Please try again.",
        "AI सेवा से अभी जवाब नहीं मिल सका। फिर से कोशिश करें।",
    ),
    "ai_question_blocked": (
        "The AI service could not answer this question.", "इस सवाल का जवाब नहीं दिया जा सका।",
    ),
}


class ServiceError(Exception):
    def __init__(self, status: int, code: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code


def error_response(status: int, code: str) -> JSONResponse:
    english, hindi = MESSAGES[code]
    return JSONResponse(status_code=status, content={"detail": {"code": code, "message": hindi, "message_en": english}})


async def service_error(_request: Request, error: ServiceError) -> JSONResponse:
    return error_response(error.status, error.code)


async def invalid_request(_request: Request, _error: RequestValidationError) -> JSONResponse:
    # FastAPI's standard validation response echoes invalid input values.
    return error_response(422, "invalid_request")


async def http_error(_request: Request, error: HTTPException) -> JSONResponse:
    response = error_response(error.status_code, "http_error")
    if error.headers:
        response.headers.update(error.headers)
    return response
