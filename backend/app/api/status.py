from fastapi import APIRouter, Request

from app.core.config import PRODUCT_NAME, VERSION, Settings
from app.schemas.status import HealthResponse, ImplementedLanguage, InfoResponse, ServiceAvailability
from app.services.languages import LANGUAGES

router = APIRouter(tags=["service"])


@router.get("/health")
async def health(request: Request) -> HealthResponse:
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        version=VERSION,
        services=ServiceAvailability(ai="configured" if settings.ai_configured else "unconfigured"),
    )


@router.get("/info")
async def info() -> InfoResponse:
    return InfoResponse(
        product=PRODUCT_NAME,
        version=VERSION,
        languages=[
            ImplementedLanguage(code=entry.locale, name=entry.name, conversation_language=language)
            for language, entry in LANGUAGES.items()
        ],
        capabilities=[
            "hindi_chat", "multilingual_chat", "session_context", "emergency_guidance", "browser_voice", "typed_input",
        ],
        limitations=[
            "general_information_only", "browser_voice_support_varies", "ai_requires_configuration",
            "trusted_safety_languages_en_hi",
        ],
    )
