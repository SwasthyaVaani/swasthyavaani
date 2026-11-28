from typing import Literal

from pydantic import BaseModel

from app.schemas.chat import LanguageCode


class ServiceAvailability(BaseModel):
    ai: Literal["configured", "unconfigured"]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
    services: ServiceAvailability


class ImplementedLanguage(BaseModel):
    code: LanguageCode
    name: str


class InfoResponse(BaseModel):
    product: str
    version: str
    languages: list[ImplementedLanguage]
    capabilities: list[str]
    limitations: list[str]
