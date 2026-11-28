from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

LanguageCode = Literal["hi-IN"]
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
    language: LanguageCode
    conversation_id: UUID | None = None
    history: list[HistoryTurn] = Field(default_factory=list, max_length=4)


class ResponseMetadata(BaseModel):
    source: Source
    model: str | None


class ChatResponse(BaseModel):
    question: QuestionText
    answer: AnswerText
    language: LanguageCode
    conversation_id: UUID
    safety_notice: str
    metadata: ResponseMetadata


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    detail: ErrorDetail
