"""Provider interfaces, so Sarvam (Phase 2+) can slot in next to NVIDIA NIM and edge-tts."""
from dataclasses import dataclass
from typing import Protocol


@dataclass
class LLMReply:
    text: str
    model: str  # the model that actually answered (after any fallback)


class LLMProvider(Protocol):
    async def chat(
        self, messages: list[dict], *, models: list[str], max_tokens: int, temperature: float = 0.2, json_mode: bool = False
    ) -> LLMReply:
        """Try `models` in order. Raise AppError(RATE_LIMITED | PROVIDER_ERROR) if all fail."""
        ...


class TTSProvider(Protocol):
    async def synthesize(self, text: str, voice: str) -> bytes:
        """Return MP3 bytes. Raise any exception on failure (the caller degrades to text only)."""
        ...
