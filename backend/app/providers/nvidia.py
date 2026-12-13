"""NVIDIA NIM through the OpenAI SDK, with an ordered model fallback chain. Never logs the API key.

Every call turns thinking off (chat_template_kwargs.enable_thinking=false): with it on, the free
models took 7-90 s and reasoning tokens counted against max_tokens.
"""
import asyncio
import logging

import openai
from openai import AsyncOpenAI

from .. import config
from ..schemas import AppError
from .base import LLMReply

log = logging.getLogger("tutor.llm")

NO_THINKING = {"chat_template_kwargs": {"enable_thinking": False}}


class _Retryable(Exception):
    """This model failed in a way the next model in the chain might not (rate limit, retired, timeout, 5xx)."""

    def __init__(self, reason: str, rate_limited: bool = False):
        super().__init__(reason)
        self.reason = reason
        self.rate_limited = rate_limited


class NvidiaLLM:
    # On a 429 from the first model, wait and retry it once before falling back: MiniMax's limits are
    # short bursts, and the fallback (Nemotron) is less well grounded in the sources.
    RATE_LIMIT_RETRY_SEC = 2.0

    def __init__(self, api_key: str = config.NVIDIA_API_KEY):
        self._configured = bool(api_key)
        self._client = AsyncOpenAI(
            api_key=api_key or "missing", base_url=config.NVIDIA_BASE_URL, timeout=config.LLM_TIMEOUT_SEC, max_retries=0
        )

    async def _once(self, model: str, messages: list[dict], max_tokens: int, temperature: float, json_mode: bool) -> str:
        kwargs: dict = {"extra_body": NO_THINKING}
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        try:
            resp = await self._client.chat.completions.create(
                model=model, messages=messages, max_tokens=max_tokens, temperature=temperature, **kwargs
            )
        except openai.RateLimitError as e:
            raise _Retryable("rate limited (429)", rate_limited=True) from e
        except openai.AuthenticationError as e:
            raise AppError("PROVIDER_ERROR", "NVIDIA rejected the API key. Check NVIDIA_API_KEY in backend/.env.") from e
        except openai.BadRequestError as e:
            if json_mode:  # some models reject response_format; the prompt still asks for JSON
                log.info("model=%s rejected response_format, retrying without it", model)
                return await self._once(model, messages, max_tokens, temperature, json_mode=False)
            raise _Retryable(f"bad request ({e.status_code})") from e
        except openai.NotFoundError as e:
            raise _Retryable("model not found or retired (404)") from e
        except openai.APIStatusError as e:
            raise _Retryable(f"HTTP {e.status_code}") from e
        except openai.APITimeoutError as e:
            raise _Retryable(f"timeout after {config.LLM_TIMEOUT_SEC:.0f}s") from e
        except openai.APIConnectionError as e:
            raise _Retryable("connection error") from e
        choice = resp.choices[0] if resp.choices else None
        content = (choice.message.content or "").strip() if choice else ""
        if not content:
            raise _Retryable(f"empty reply (finish={choice.finish_reason if choice else 'none'})")
        return content

    async def chat(
        self, messages: list[dict], *, models: list[str], max_tokens: int, temperature: float = 0.2, json_mode: bool = False
    ) -> LLMReply:
        if not self._configured:
            raise AppError("PROVIDER_ERROR", "NVIDIA_API_KEY is not set in backend/.env.")
        failures: list[_Retryable] = []
        attempts = [models[0], models[0], *models[1:]] if models else []
        for i, model in enumerate(attempts):
            if i == 1:  # the retry of the first model: only after a 429, and only after a pause
                if not failures[-1].rate_limited:
                    continue
                await asyncio.sleep(self.RATE_LIMIT_RETRY_SEC)
            try:
                text = await self._once(model, messages, max_tokens, temperature, json_mode)
                if failures:
                    log.info("model=%s answered after %d failed attempt(s)", model, len(failures))
                return LLMReply(text=text, model=model)
            except _Retryable as e:
                log.warning("model=%s failed: %s", model, e.reason)
                failures.append(e)
        if failures and all(f.rate_limited for f in failures):
            raise AppError("RATE_LIMITED", "The language models are rate-limited. Wait a few seconds and try again.")
        raise AppError("PROVIDER_ERROR", "The language model is unavailable right now. Please try again.")
