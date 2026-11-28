from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.language import AnswerLocale, ConversationLanguage, SafetyLanguage

Source = Literal["ai", "safety"]
QuestionText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1200)]
AnswerText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2400)]


class HistoryTurn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: QuestionText
    answer: AnswerText


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: QuestionText
    conversation_language: ConversationLanguage | None = None
    language: Literal["hi-IN"] | None = Field(default=None, json_schema_extra={"deprecated": True})
    conversation_id: UUID | None = None
    history: list[HistoryTurn] = Field(default_factory=list, max_length=4)

    @model_validator(mode="after")
    def require_supported_language(self) -> "ChatRequest":
        if self.conversation_language is None and self.language is None:
            raise ValueError("A conversation language is required")
        if self.language is not None and self.conversation_language not in (None, "hi"):
            raise ValueError("The conversation and legacy language fields conflict")
        return self

    @property
    def selected_language(self) -> ConversationLanguage:
        return self.conversation_language or "hi"


class ResponseMetadata(BaseModel):
    source: Source
    model: str | None


class ChatResponse(BaseModel):
    question: QuestionText
    answer: AnswerText
    language: AnswerLocale
    conversation_language: ConversationLanguage
    answer_language: ConversationLanguage
    conversation_id: UUID
    safety_notice: str
    safety_notice_language: SafetyLanguage
    metadata: ResponseMetadata


class ErrorDetail(BaseModel):
    code: str
    message: str
    message_en: str


class ErrorResponse(BaseModel):
    detail: ErrorDetail
