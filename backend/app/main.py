from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware

from app.api import chat, status
from app.core.body_limit import ChatBodyLimit
from app.core.config import API_PREFIX, PRODUCT_NAME, VERSION, Settings
from app.core.errors import ServiceError, http_error, invalid_request, service_error
from app.services.ai_service import GeminiService


def create_app(
    settings: Settings | None = None, *, gemini_transport: httpx.AsyncBaseTransport | None = None
) -> FastAPI:
    config = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        timeout = httpx.Timeout(config.gemini_timeout_seconds, connect=min(5.0, config.gemini_timeout_seconds))
        limits = httpx.Limits(max_connections=16, max_keepalive_connections=8)
        async with httpx.AsyncClient(timeout=timeout, limits=limits, transport=gemini_transport) as client:
            app.state.ai = GeminiService(client, config)
            yield

    app = FastAPI(title=PRODUCT_NAME, version=VERSION, lifespan=lifespan)
    app.state.settings = config
    app.add_exception_handler(ServiceError, service_error)
    app.add_exception_handler(RequestValidationError, invalid_request)
    app.add_exception_handler(HTTPException, http_error)
    app.add_middleware(ChatBodyLimit, max_bytes=config.api_max_request_bytes)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    app.include_router(status.router, prefix=API_PREFIX)
    app.include_router(chat.router, prefix=API_PREFIX)
    return app


app = create_app()
