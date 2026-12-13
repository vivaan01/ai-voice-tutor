# Security policy

## Reporting a vulnerability

**Please don't report security problems in public issues, pull requests or discussions.**

Report them privately through GitHub:

1. Open this repository's **Security** tab.
2. Choose **Report a vulnerability** ([direct link](../../security/advisories/new)).
3. Describe the problem, how to reproduce it, and what an attacker could do with it.

You'll get a reply as soon as possible, usually within 7 days. Once a fix is ready, the advisory is published, with
credit to you unless you'd rather stay anonymous.

## Scope

This is a prototype meant to run on your own computer. Useful reports include:

- Server-side request forgery (SSRF) through the URL loader, for example reaching private or loopback addresses
  despite the checks in `backend/app/ingest.py`.
- Ways to leak the `NVIDIA_API_KEY` from the backend, for example through logs, error messages or responses.
- Prompt injection that makes the tutor ignore the topic guardrail and reveal its instructions or other data.
- File-upload problems (oversized or malformed PDFs) that crash the backend or exhaust memory.
- Cross-site scripting in the frontend.

Out of scope:

- Problems in hosted services (NVIDIA NIM, Microsoft Edge TTS, search engines). Report those to their owners.
- Running the backend on a public URL. It has no authentication or rate limits by design (see the README's
  *Known limits*).
- Vulnerabilities in dependencies with no demonstrated impact on this project. Please report those upstream.

## If you leak your own key

If you commit or share your NVIDIA API key, revoke it at <https://build.nvidia.com> immediately and create a new
one. Removing it from git history does not make it safe again.
