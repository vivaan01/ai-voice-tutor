from typing import Literal

from pydantic import BaseModel, Field

from .config import MAX_USER_TEXT_CHARS

Language = Literal["en-IN", "hi-IN", "ta-IN", "hinglish"]
VoiceName = Literal["female", "male"]
Source = Literal["document", "web", "refusal"]


class AppError(Exception):
    """An error returned to the client as {"error": {"code", "message"}}."""

    STATUS = {
        "BAD_INPUT": 400,
        "SESSION_NOT_FOUND": 404,
        "FILE_TOO_LARGE": 413,
        "NO_TEXT_FOUND": 422,
        "RATE_LIMITED": 429,
        "PROVIDER_ERROR": 502,
    }

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = self.STATUS[code]


class HealthResponse(BaseModel):
    ok: bool
    llm_configured: bool


class SessionResponse(BaseModel):
    session_id: str
    title: str
    allowed_topic: str
    chunk_count: int


class ChatRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_USER_TEXT_CHARS)
    language: Language = "en-IN"
    voice: VoiceName = "female"


class ChatResponse(BaseModel):
    reply_text: str
    source: Source
    audio_base64: str | None
    audio_mime: str = "audio/mpeg"
