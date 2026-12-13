"""Settings from backend/.env, plus the voice map, languages and thresholds."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()
NVIDIA_BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
# Model routing, chosen by smoke-testing free NIM models for grounding, language quality and latency. Every call has thinking off.
#   NVIDIA_MODEL           answer model for every language; also the guardrail's fallback
#   NVIDIA_FALLBACK_MODEL  answers when the main model is rate-limited, retired, slow or failing
#   NVIDIA_GUARDRAIL_MODEL topic gate (fast, accurate JSON); falls back to NVIDIA_MODEL
# Nemotron was tested for English answers too, but it added facts not in the sources, so all answers go to MiniMax first.
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "minimaxai/minimax-m3.1-flash").strip()
NVIDIA_FALLBACK_MODEL = os.getenv("NVIDIA_FALLBACK_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b").strip()
NVIDIA_GUARDRAIL_MODEL = os.getenv("NVIDIA_GUARDRAIL_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b").strip()
LLM_TIMEOUT_SEC = _float("LLM_TIMEOUT_SEC", 15)  # per model attempt; on timeout the next model in the chain is tried


def _chain(*models: str) -> list[str]:
    """Ordered, de-duplicated, non-empty model list."""
    out: list[str] = []
    for m in models:
        if m and m not in out:
            out.append(m)
    return out


GUARDRAIL_CHAIN = _chain(NVIDIA_GUARDRAIL_MODEL, NVIDIA_MODEL)
TOPIC_CHAIN = _chain(NVIDIA_GUARDRAIL_MODEL, NVIDIA_MODEL)  # allowed_topic: short English phrase


def answer_chain(language: str) -> list[str]:
    return _chain(NVIDIA_MODEL, NVIDIA_FALLBACK_MODEL)

ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]

# Retrieval
EMBED_MODEL = "BAAI/bge-small-en-v1.5"
EMBED_CACHE_DIR = str(BACKEND_DIR / ".cache" / "fastembed")
RAG_TOP_K = 4
RAG_MIN_SCORE = _float("RAG_MIN_SCORE", 0.68)  # below this, fall back to web search. bge-small cosine scores are compressed: unrelated text still scores ~0.45, so a threshold like 0.35 never triggers (tuned on react.dev)
CHUNK_CHARS = 900
CHUNK_OVERLAP = 150
MAX_CHUNKS = 3000

# Ingest limits
MAX_PDF_BYTES = 20 * 1024 * 1024
MAX_URL_BYTES = 5 * 1024 * 1024
URL_TIMEOUT_SEC = 10.0
URL_MAX_REDIRECTS = 5
MIN_TEXT_CHARS = 200

# Sessions
SESSION_TTL_SEC = 2 * 60 * 60
HISTORY_TURNS = 6  # user+assistant pairs kept per session
GUARDRAIL_TURNS = 2

# Answers
ANSWER_MAX_TOKENS = 300
MAX_USER_TEXT_CHARS = 1000
WEB_MAX_RESULTS = 3

LANGUAGES = ("en-IN", "hi-IN", "ta-IN", "hinglish")
VOICES = ("female", "male")

# edge-tts voices
VOICE_MAP = {
    "en-IN": {"female": "en-IN-NeerjaNeural", "male": "en-IN-PrabhatNeural"},
    "hi-IN": {"female": "hi-IN-SwaraNeural", "male": "hi-IN-MadhurNeural"},
    "hinglish": {"female": "hi-IN-SwaraNeural", "male": "hi-IN-MadhurNeural"},
    "ta-IN": {"female": "ta-IN-PallaviNeural", "male": "ta-IN-ValluvarNeural"},
}

# How the answer must be written, per language.
LANGUAGE_INSTRUCTIONS = {
    "en-IN": "Reply in clear, simple English.",
    "hi-IN": (
        "Reply in Hindi written in Devanagari script. Keep technical terms, code names and syntax "
        "in English (Latin script), e.g. 'useState hook component का state याद रखता है।'"
    ),
    "hinglish": (
        "Reply in casual Hinglish: everyday Hindi mixed with plenty of English words, the way Indian "
        "developers talk. Write the Hindi words in Devanagari script and the English words in Latin "
        "script, e.g. 'ये hook basically component का state store करता है।'"
    ),
    "ta-IN": (
        "Reply in Tamil written in Tamil script. Keep technical terms, code names and syntax in "
        "English (Latin script)."
    ),
}

# Fixed refusals: no LLM call, no RAG, no search.
REFUSALS = {
    "en-IN": "Sorry, I can only answer questions about {topic}. Please ask me something from your document.",
    "hi-IN": "माफ़ कीजिए, यहाँ सिर्फ़ {topic} से जुड़े सवालों के जवाब दिए जाते हैं। कृपया अपने document से जुड़ा सवाल पूछिए।",
    "hinglish": "Sorry, यहाँ सिर्फ़ {topic} से जुड़े questions के answers मिलते हैं। Please अपने document से कुछ पूछिए।",
    "ta-IN": "மன்னிக்கவும், {topic} பற்றிய கேள்விகளுக்கு மட்டுமே இங்கே பதில் கிடைக்கும். உங்கள் document பற்றி ஏதாவது கேளுங்கள்.",
}


def llm_configured() -> bool:
    return bool(NVIDIA_API_KEY)

# Repeated at the end of the user message: the smoke test showed models drift to Roman script without it.
LANGUAGE_REMINDERS = {
    "en-IN": "Reply in English.",
    "hi-IN": "Reply in Hindi using Devanagari script; only technical terms in English letters.",
    "ta-IN": "Reply in Tamil using Tamil script; only technical terms in English letters.",
    "hinglish": "Reply in Hinglish: Hindi words in Devanagari script, English words in English letters.",
}

# Spoken when neither the document nor a web search has the answer (NOT_IN_DOCS is never shown or spoken).
NOT_FOUND = {
    "en-IN": "I couldn't find that in your document or on the web. Try asking about another part of {topic}.",
    "hi-IN": "यह जानकारी आपके document में या web पर नहीं मिली। कृपया {topic} के किसी और हिस्से के बारे में पूछिए।",
    "hinglish": "Ye जानकारी आपके document या web पर नहीं मिली। {topic} के बारे में कुछ और पूछिए।",
    "ta-IN": "இந்த தகவல் உங்கள் document-இலோ web-இலோ கிடைக்கவில்லை. {topic} பற்றி வேறு ஏதாவது கேளுங்கள்.",
}
