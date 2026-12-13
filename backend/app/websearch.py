"""Web fallback via ddgs (unofficial; may fail or be throttled). Errors degrade to no results."""
import asyncio
import logging
from dataclasses import dataclass

from ddgs import DDGS

from . import config

log = logging.getLogger("tutor.websearch")


@dataclass
class WebResult:
    title: str
    url: str
    snippet: str


def _search_sync(query: str, max_results: int) -> list[WebResult]:
    rows = DDGS(timeout=8).text(query, max_results=max_results)
    return [WebResult(r.get("title", ""), r.get("href", ""), r.get("body", "")) for r in rows][:max_results]


async def search(query: str, max_results: int = config.WEB_MAX_RESULTS) -> list[WebResult]:
    log.info("web search called: query=%r", query)
    for attempt in (1, 2):  # ddgs picks engines at random and is often throttled: one retry helps
        try:
            results = await asyncio.to_thread(_search_sync, query, max_results)
            if results:
                return results
        except Exception as e:  # ddgs raises its own exception types on throttling/timeouts
            log.warning("web search attempt %d failed: %s: %s", attempt, e.__class__.__name__, e)
        if attempt == 1:
            await asyncio.sleep(1.0)
    return []
