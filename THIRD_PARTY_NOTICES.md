# Third-party notices

This project's own source code is MIT-licensed (see [LICENSE](LICENSE)). That licence covers the code in this
repository only. It does **not** cover the avatar files, the AI models, the hosted services, or the third-party
packages listed below, which keep their own licences and terms.

Each entry was checked against the package's own metadata and LICENSE file (as installed from the pinned
versions), or against the upstream repository or model card. Versions are the ones pinned in
`backend/requirements.txt` and `frontend/package-lock.json`. If you change a version, check its licence again.

> [!IMPORTANT]
> Items that are **not** permissive open-source licences are marked ⚠️. Read them before you deploy or use this
> project commercially.

## Assets in this repository

| File | Source | Licence |
|---|---|---|
| `frontend/public/avatars/female.glb` | `avatars/brunette.glb` from [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead), created with Ready Player Me | ⚠️ [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): **non-commercial use only**, attribution required (TalkingHead README) |
| `frontend/public/avatars/male.glb` | **Not in this repository.** Optional local file; see [CREDITS.md](frontend/public/avatars/CREDITS.md) | The app hides the Male option when this file is missing |

## Bundled at install time (frontend)

`frontend/scripts/vendor.mjs` copies these from `node_modules` into `frontend/public/vendor/` (git-ignored), together with
each package's LICENSE file, so the browser can load them.

| Package | Version | Licence | Source |
|---|---|---|---|
| @met4citizen/talkinghead | 1.8.2 | MIT | <https://github.com/met4citizen/TalkingHead> |
| @met4citizen/headaudio (incl. `model-en-mixed.bin` viseme model) | 1.1.0 | MIT | <https://github.com/met4citizen/HeadAudio> |
| three | 0.186.1 | MIT | <https://github.com/mrdoob/three.js> |

## Frontend direct dependencies

| Package | Version | Licence |
|---|---|---|
| next | 16.5.1 | MIT |
| react, react-dom | 19.3.1 | MIT |
| tailwindcss, @tailwindcss/turbopack | 4.3.3 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| eslint | 10.17.0 | MIT |
| eslint-config-next | 16.5.1 | MIT |
| @types/node, @types/react, @types/react-dom | 20.19.43, 19.3.3, 19.3.0 | MIT |

### Notable transitive frontend packages

All other transitive packages (about 350) are MIT, ISC, BSD, Apache-2.0 or similar, except:

| Package | Pulled in by | Licence | Note |
|---|---|---|---|
| `@img/sharp-libvips-*` 1.3.5, `@img/sharp-wasm32` 0.35.6 | next → sharp 0.35.6 (an *optional* dependency of Next.js, used for `next/image`) | ⚠️ LGPL-3.0-or-later (libvips) | This app does not use `next/image`. libvips is a separately installed shared library, not compiled into this project's code. |
| caniuse-lite 1.0.30001833 | Browserslist (build tooling) | CC-BY-4.0 | Data; attribution to caniuse.com |
| lightningcss 1.32.0 | Tailwind CSS (build tooling) | MPL-2.0 | File-level copyleft; applies only if you modify its files |
| axe-core 4.14.1 | eslint-config-next (lint only) | MPL-2.0 | Development only |

## Backend direct dependencies

| Package | Version | Licence |
|---|---|---|
| fastapi | 0.168.0 | MIT |
| uvicorn | 0.56.0 | BSD-3-Clause |
| python-multipart | 0.0.34 | Apache-2.0 |
| pypdf | 7.3.1 | BSD-3-Clause |
| httpx | 0.29.0 | BSD-3-Clause |
| beautifulsoup4 | 4.15.0 | MIT |
| lxml | 6.2.1 | BSD-3-Clause |
| fastembed | 0.9.1 | Apache-2.0 (with NOTICE file) |
| faiss-cpu | 1.16.1 | MIT |
| numpy | 2.5.5 | BSD-3-Clause, with bundled parts under 0BSD, MIT, Zlib and CC0 |
| openai | 3.68.0 | Apache-2.0 |
| **edge-tts** | 7.4.2 | ⚠️ **LGPL-3.0-only** (one file, `srt.py`, is MIT) |
| ddgs | 9.16.1 | MIT |
| python-dotenv | 1.2.4 | BSD-3-Clause |
| pytest | 9.2.0 | MIT (tests only) |

Transitive backend packages are all permissive. `py_rust_stemmers` (via fastembed) ships no licence metadata; its
repository, <https://github.com/qdrant/py-rust-stemmers>, is MIT.

**About edge-tts (LGPL-3.0):** this project imports edge-tts as an unmodified library installed from PyPI by
`pip`; it is not copied into this repository. LGPL permits that use from MIT code. If you redistribute a bundle
that includes edge-tts (for example a container image), you must also meet the LGPL's terms for it, such as
providing its source and letting users replace it.

## AI models

| Model | Where it runs | Licence / terms |
|---|---|---|
| `BAAI/bge-small-en-v1.5` (ONNX build `Qdrant/bge-small-en-v1.5-onnx-Q`) | Locally, downloaded by fastembed on first run | MIT ([model card](https://huggingface.co/BAAI/bge-small-en-v1.5), [ONNX build](https://huggingface.co/Qdrant/bge-small-en-v1.5-onnx-Q)) |
| `minimaxai/minimax-m3.1-flash` | ⚠️ Hosted by NVIDIA (build.nvidia.com) | Use of the API is governed by the **NVIDIA API Trial Terms of Service**; the model by the **NVIDIA Software and Model Evaluation License**; the base model by the **MiniMax Community License** (per its build.nvidia.com page). Trial and evaluation use. |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | ⚠️ Hosted by NVIDIA (build.nvidia.com) | **NVIDIA API Trial Terms of Service**; model under the **OpenMDW License Agreement 1.1** (per its build.nvidia.com page) |

No model weights for the hosted models are included in or downloaded by this project.

## Hosted services (not open source)

This project calls third-party services over the network. They are **not** open source and are not covered by any
licence in this repository. Each user is responsible for following their terms.

- **NVIDIA NIM API** (`integrate.api.nvidia.com`): needs your own free API key from build.nvidia.com; trial terms
  and rate limits apply.
- **Microsoft Edge text-to-speech**, reached through the unofficial `edge-tts` library. This is not a documented
  public API; Microsoft may change or block it, and its terms of use may not permit your use case. The generated
  speech audio is Microsoft TTS output, so this repository does not include any generated audio.
- **Web search via `ddgs`**, which queries public search engines. Their terms may restrict automated queries.

## Browser APIs

Speech recognition uses the browser's Web Speech API. In Chrome, audio is sent to Google's speech service.
