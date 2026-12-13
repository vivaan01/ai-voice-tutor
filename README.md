# AI Voice Tutor

Upload an English PDF or paste a docs URL, then talk to a 3D tutor that answers **only about that document**,
in English, Hindi, Hinglish or Tamil. Each answer is spoken aloud by a lip-synced avatar.

![The tutor answering "What does useState return?" about the React useState docs page](docs/screenshot.png)

> **Status: prototype (Phase 1).** It runs on your own computer in desktop Chrome. There is no hosted demo,
> no login and no database; sessions live in memory. See [Roadmap](#roadmap).

## What it does

- **Stays on topic.** A guardrail model works out the document's topic and refuses unrelated questions (in your
  language) without searching or answering. Prompt-injection attempts in a question are treated as plain text.
- **Answers from your document first.** It retrieves the most relevant passages and answers in 2–3 short spoken
  sentences. If the document doesn't cover the question, it searches the web *within the document's topic* and
  says so with a badge: **From your document**, **From the web** or **Off topic**.
- **Speaks four languages.** English, Hindi, Hinglish and Tamil. You can switch language mid-conversation; the
  last 6 turns are remembered.
- **Talks back.** Neural text-to-speech, with mouth movements generated from the audio. Ask by typing or with
  the mic (Web Speech API).

## Stack

| Part | What it uses |
|---|---|
| Frontend | [Next.js](https://nextjs.org) 16, React 19, Tailwind CSS 4, TypeScript |
| Avatar | [TalkingHead](https://github.com/met4citizen/TalkingHead) (3D avatar on [three.js](https://threejs.org)) and [HeadAudio](https://github.com/met4citizen/HeadAudio) (audio-driven lip-sync) |
| Speech input | Browser Web Speech API (desktop Chrome) |
| Backend | [FastAPI](https://fastapi.tiangolo.com), Python 3.12 |
| Document parsing | `pypdf` for PDFs, `httpx` + BeautifulSoup for web pages (with SSRF protection) |
| Retrieval | [fastembed](https://github.com/qdrant/fastembed) with `BAAI/bge-small-en-v1.5` (runs locally) and FAISS |
| Language models | **NVIDIA NIM** hosted API: `minimaxai/minimax-m3.1-flash` for answers, `nvidia/nemotron-3.5-lightning-30b-a3b` for the guardrail; each falls back to the other |
| Text-to-speech | **Microsoft Edge neural voices** through the [`edge-tts`](https://github.com/rany2/edge-tts) library |
| Web search fallback | [`ddgs`](https://github.com/deedy5/ddgs) |

> [!NOTE]
> **NVIDIA NIM and Edge TTS are hosted services, not open source.** The code in this repo is MIT-licensed, but the
> app sends your questions and document passages to NVIDIA's API, and the answer text to Microsoft's speech
> service. Each person running the app uses their own free NVIDIA API key and is bound by NVIDIA's trial terms.
> `edge-tts` uses an unofficial Microsoft endpoint that may change or be blocked. Details:
> [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Setup from a fresh clone

You need:

- **Python 3.12** and **Node.js 20 or newer**
- **Desktop Chrome** (the mic needs it; typing works in any modern browser with WebGL)
- **Your own NVIDIA API key** (free):
  1. Sign in at <https://build.nvidia.com>.
  2. Open any model page and choose **Get API Key**. The key starts with `nvapi-`.
  3. Keep it private. It goes only in `backend/.env`, which git ignores.

### 1. Backend

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env
# Open backend/.env in an editor and paste your key after NVIDIA_API_KEY=
.venv/bin/uvicorn app.main:app --reload --port 8000
```

On first start it downloads the embedding model (about 130 MB) into `backend/.cache/`.
Check <http://localhost:8000/api/health>: it should show `"ok":true,"llm_configured":true`.

On Windows, use `.venv\Scripts\pip` and `.venv\Scripts\uvicorn` instead.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install        # also copies TalkingHead, HeadAudio and three.js into public/vendor/
npm run dev
```

Open <http://localhost:3000> in desktop Chrome.

- The backend URL defaults to `http://localhost:8000`. To change it, copy `frontend/.env.example` to
  `frontend/.env.local` and edit it.
- Only the female avatar is included. To offer a male tutor too, add your own avatar as
  `frontend/public/avatars/male.glb` (see [CREDITS.md](frontend/public/avatars/CREDITS.md) for the format and
  licence rules). Without it, the Male option is hidden.

## Using it

1. Upload a PDF (up to 20 MB, must contain selectable text) or paste a docs URL (one page; no crawling).
2. The tutor shows the document's title and the topic it will stick to.
3. Type a question, or press 🎤 and speak. Pressing the mic again stops the current answer.
4. Switch language at any time.

### How a question is answered

1. **Guardrail:** is the question on topic? It also rewrites the question as an English search query, resolving
   follow-ups like "and what about its second value?". Off-topic questions get a fixed refusal.
2. **Retrieve** the 4 closest passages. If the best match scores at least `RAG_MIN_SCORE` (0.68), answer from them.
3. If the score is low, or the model replies that the passages don't contain the answer, **search the web** scoped
   to the document's topic and answer from the results.
4. Remove Markdown and code formatting, then **speak** the answer.

Every stage is timed in the backend log, for example:

```
chat session=783e8032 lang=hi-IN voice=hi-IN-MadhurNeural guardrail=1042ms guardrail_model=nvidia/nemotron-3.5-lightning-30b-a3b retrieve=155ms best_score=0.814 answer=2713ms answer_model=minimaxai/minimax-m3.1-flash tts=9200ms total=13112ms source=document search=skipped audio=yes
```

### Configuration (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `NVIDIA_API_KEY` | (required) | Your NIM key. Never commit it. |
| `NVIDIA_MODEL` | `minimaxai/minimax-m3.1-flash` | Answers in all languages; guardrail fallback |
| `NVIDIA_FALLBACK_MODEL` | `nvidia/nemotron-3.5-lightning-30b-a3b` | Answers when the main model fails |
| `NVIDIA_GUARDRAIL_MODEL` | `nvidia/nemotron-3.5-lightning-30b-a3b` | Topic guardrail |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS origins, comma-separated |
| `LLM_TIMEOUT_SEC` | `15` | Seconds to wait for one model before trying the next |
| `RAG_MIN_SCORE` | `0.68` | Below this, skip the document and search the web |

NIM's free models change over time. Before switching, check that a model's page on build.nvidia.com shows
**Free Endpoint**.

## Tests

```bash
cd backend
.venv/bin/python -m pytest -m "not live"   # offline, no key needed: parsing, SSRF checks, retries, refusal path, fallbacks
.venv/bin/python -m pytest -m live         # 22 real guardrail cases against NVIDIA (needs your key; about 1 minute)
```

```bash
cd frontend
npm run lint
npm run typecheck                           # generates Next.js route types, then runs tsc
npm run build
```

GitHub Actions runs the offline tests, lint, build and type-check on every push and pull request. It needs no secrets.

**Lip-sync check without the backend:** generate the sample clips once, then open <http://localhost:3000/spike>.

```bash
cd backend && .venv/bin/python scripts/make_spike_audio.py
```

## Known limits

- **Slow replies.** A turn takes about 3–15 seconds (guardrail, answer and speech run one after another). Answers
  are not streamed yet.
- **Free-tier rate limits.** NVIDIA's free endpoint allows about 40 requests a minute, and MiniMax often limits
  sooner. When it does, the fallback model answers, and its answers can stick less closely to your document.
- **Approximate lip-sync for Hindi and Tamil.** The lip-sync model was trained on English audio.
- **Unofficial services.** Web search (`ddgs`) and speech (`edge-tts`) can be throttled or blocked. Without audio,
  the answer is shown as text only.
- **Sessions are in memory.** Restarting the backend loses them; the app asks you to load the document again.
- **No text, no answers.** Scanned PDFs and pages that need JavaScript to render have no extractable text.
- **Mic needs desktop Chrome.** The text box works everywhere. In Chrome, speech recognition audio goes to Google.
- **One user, one machine.** There are no per-user limits, so do not expose the backend on a public URL as is.

## Roadmap

- **Faster replies:** stream the answer and speak it sentence by sentence.
- **Licence-clean avatars:** CC0 male and female avatars (for example made with MPFB) to replace the
  non-commercial sample.
- **Free live demo:** Vercel + Render, with per-IP rate limits and a session cap.
- **Bring your own key in the browser:** a settings panel that stores the visitor's NVIDIA key locally.
- **Optional Indian-language provider:** Sarvam AI for speech recognition and voices.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and look for issues labelled
**good first issue**. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a security problem, see
[SECURITY.md](SECURITY.md); do not open a public issue.

## Licence

- **Code:** MIT, see [LICENSE](LICENSE). This covers the code in this repository only.
- **`female.glb` avatar:** ⚠️ **CC BY-NC 4.0, non-commercial only.** It is a sample from the TalkingHead
  project, created with Ready Player Me. Replace it before any commercial use. See
  [CREDITS.md](frontend/public/avatars/CREDITS.md).
- **Dependencies, models and services:** each has its own licence or terms. Notable ones are `edge-tts`
  (LGPL-3.0, installed from PyPI, not bundled), the NVIDIA API Trial Terms of Service, and NVIDIA's evaluation
  licence for the MiniMax model. The full list is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Credits

[TalkingHead](https://github.com/met4citizen/TalkingHead) and [HeadAudio](https://github.com/met4citizen/HeadAudio)
by Mika Suominen, [three.js](https://threejs.org), [fastembed](https://github.com/qdrant/fastembed),
[BAAI bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5), [edge-tts](https://github.com/rany2/edge-tts)
and [ddgs](https://github.com/deedy5/ddgs).
