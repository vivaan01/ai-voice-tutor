# Contributing

Thanks for helping. This is a small prototype, so small, focused changes are the easiest to review and merge.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to help

- **Try it and tell us how it went.** Open a **Test feedback** issue: which document, which language, what you
  asked, what you heard and how long it took. Feedback from Hindi, Tamil and Hinglish speakers is especially useful.
- **Report a bug** or **suggest a feature** with the issue forms.
- **Pick up an issue.** Issues labelled **good first issue** are scoped for a first contribution. Comment on one
  before you start so two people don't do the same work.
- **Security problems:** don't open an issue. Follow [SECURITY.md](SECURITY.md).

## Development setup

Follow [Setup from a fresh clone](README.md#setup-from-a-fresh-clone) in the README. You need your own free
NVIDIA API key to run the app, but **not** to run the offline tests or the frontend checks.

## Before you open a pull request

Run the same checks as CI:

```bash
# Backend
cd backend
.venv/bin/python -m pytest -m "not live"

# Frontend
cd frontend
npm run lint
npm run typecheck
npm run build
```

If you change the guardrail prompt, the model chain or anything that changes what the models see, also run the live
guardrail tests with your own key (about 1 minute, paced to stay under the free rate limit):

```bash
cd backend
.venv/bin/python -m pytest -m live
```

Then say in your pull request which live tests you ran and whether they passed.

## Guidelines

- **One change per pull request.** Explain *why*, not only *what*.
- **Add or update tests** for backend behaviour changes. Offline tests use fake LLM, TTS and index classes (see
  `backend/tests/test_guardrail.py`), so they need no network or key.
- **Keep it minimal.** The prototype deliberately has no auth, database or Docker. Bigger changes (streaming, new
  providers, deployment) are on the [roadmap](README.md#roadmap): open an issue to agree the approach first.
- **Keep the tutor on topic.** Changes must not weaken the guardrail: off-topic questions are refused without
  retrieval, search or a second model call, and the internal `NOT_IN_DOCS` marker must never be shown or spoken.
- **Spoken output stays short.** Answers are 2–3 sentences, with Markdown and code formatting removed before speech.
- **Log timings, never secrets.** Don't log API keys, full documents or full user questions beyond what the existing
  log line already records.
- **Frontend:** this project uses Next.js 16. Its APIs differ from older versions, so check the docs bundled in
  `frontend/node_modules/next/dist/docs/` before relying on what you remember.

## Secrets and third-party files

- **Never commit a `.env` file or an API key.** Only `.env.example` files belong in git. If you commit a key by
  mistake, revoke it at build.nvidia.com straight away. Deleting the commit is not enough.
- **Never commit an asset without a licence that allows redistribution.** Avatars, audio, images and models
  must have a clear licence, recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) (and, for avatars,
  [CREDITS.md](frontend/public/avatars/CREDITS.md)). CC0 is preferred. `frontend/public/avatars/male.glb` is
  git-ignored on purpose.
- **Don't commit generated speech.** Audio made with edge-tts is Microsoft TTS output; generate it locally with
  `backend/scripts/make_spike_audio.py`.
- **New dependencies:** say why you need one, pin its version, and add its licence to THIRD_PARTY_NOTICES.md.
  Avoid GPL, AGPL or non-commercial licences.

## Licence

By contributing, you agree that your contributions are licensed under the project's [MIT licence](LICENSE).
