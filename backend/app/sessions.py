"""In-memory sessions with a TTL. A backend restart loses them (the client re-uploads on 404)."""
import threading
import time
import uuid
from collections import deque
from dataclasses import dataclass, field

from . import config
from .rag import ChunkIndex
from .schemas import AppError


@dataclass
class Turn:
    user: str
    assistant: str
    language: str


@dataclass
class Session:
    id: str
    title: str
    allowed_topic: str
    index: ChunkIndex
    history: deque = field(default_factory=lambda: deque(maxlen=config.HISTORY_TURNS))
    last_used: float = field(default_factory=time.monotonic)
    lock: threading.Lock = field(default_factory=threading.Lock)


_sessions: dict[str, Session] = {}
_guard = threading.Lock()


def _expire() -> None:
    now = time.monotonic()
    for sid in [s.id for s in _sessions.values() if now - s.last_used > config.SESSION_TTL_SEC]:
        _sessions.pop(sid, None)


def create(title: str, allowed_topic: str, index: ChunkIndex) -> Session:
    s = Session(id=str(uuid.uuid4()), title=title, allowed_topic=allowed_topic, index=index)
    with _guard:
        _expire()
        _sessions[s.id] = s
    return s


def get(session_id: str) -> Session:
    with _guard:
        _expire()
        s = _sessions.get(session_id)
        if not s:
            raise AppError("SESSION_NOT_FOUND", "Session not found. The server may have restarted; please upload your document again.")
        s.last_used = time.monotonic()
        return s


def delete(session_id: str) -> None:
    with _guard:
        _sessions.pop(session_id, None)
