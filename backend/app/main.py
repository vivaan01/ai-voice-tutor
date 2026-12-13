"""FastAPI routes. Run: uvicorn app.main:app --reload --port 8000 (from backend/)."""
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import config, ingest, rag, sessions
from .providers.edge import EdgeTTS
from .providers.nvidia import NvidiaLLM
from .schemas import AppError, ChatRequest, ChatResponse, HealthResponse, SessionResponse
from .tutor import Timer, Tutor, make_allowed_topic

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
for noisy in ("httpx", "httpcore", "huggingface_hub", "faiss.loader", "primp"):
    logging.getLogger(noisy).setLevel(logging.WARNING)
log = logging.getLogger("tutor")

llm = NvidiaLLM()
tutor = Tutor(llm, EdgeTTS())


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Load the embedding model in the background so the first upload is not slow.
    asyncio.get_running_loop().run_in_executor(None, rag.get_model)
    log.info("LLM model=%s configured=%s", config.NVIDIA_MODEL, config.llm_configured())
    yield


app = FastAPI(title="AI Voice Tutor", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)


def _error(code: str, message: str, status: int) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


@app.exception_handler(AppError)
async def app_error_handler(_: Request, e: AppError):
    log.info("error %s: %s", e.code, e.message)
    return _error(e.code, e.message, e.status)


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, e: RequestValidationError):
    first = e.errors()[0] if e.errors() else {}
    where = ".".join(str(x) for x in first.get("loc", []) if x != "body")
    return _error("BAD_INPUT", f"{where}: {first.get('msg', 'invalid input')}".strip(": "), 400)


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_: Request, e: StarletteHTTPException):
    code = {404: "SESSION_NOT_FOUND", 413: "FILE_TOO_LARGE", 429: "RATE_LIMITED"}.get(e.status_code, "BAD_INPUT")
    return _error(code, str(e.detail), e.status_code)


@app.exception_handler(Exception)
async def unhandled_handler(_: Request, e: Exception):
    log.exception("unhandled error")
    return _error("PROVIDER_ERROR", "Unexpected server error.", 502)


@app.get("/api/health", response_model=HealthResponse)
async def health():
    return HealthResponse(ok=True, llm_configured=config.llm_configured())


@app.post("/api/sessions", response_model=SessionResponse)
async def create_session(file: UploadFile | None = File(None), url: str | None = Form(None)):
    if (file is None) == (not url):
        raise AppError("BAD_INPUT", "Send exactly one of 'file' (a PDF) or 'url'.")
    timer = Timer("ingest")
    with timer.stage("parse"):
        if file is not None:
            data = await file.read(config.MAX_PDF_BYTES + 1)
            if len(data) > config.MAX_PDF_BYTES:
                raise AppError("FILE_TOO_LARGE", "The PDF is larger than 20 MB.")
            doc = await asyncio.to_thread(ingest.parse_pdf, data, file.filename or "document.pdf")
        else:
            doc = await ingest.fetch_url(url)
    with timer.stage("embed"):
        index = await asyncio.to_thread(rag.ChunkIndex, doc.chunks)
    with timer.stage("topic"):
        topic = await make_allowed_topic(llm, doc)
    session = sessions.create(doc.title, topic, index)
    timer.log(session=session.id[:8], chunks=len(doc.chunks), topic=repr(topic))
    return SessionResponse(session_id=session.id, title=doc.title, allowed_topic=topic, chunk_count=len(doc.chunks))


@app.post("/api/sessions/{session_id}/chat", response_model=ChatResponse)
async def chat(session_id: str, req: ChatRequest):
    session = sessions.get(session_id)
    return await tutor.answer(session, req)


@app.delete("/api/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str):
    sessions.delete(session_id)
    return Response(status_code=204)

