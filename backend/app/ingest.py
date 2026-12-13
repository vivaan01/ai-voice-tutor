"""PDF or URL -> title, headings, text and overlapping chunks."""
import asyncio
import io
import ipaddress
import logging
import re
import socket
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup
from pypdf import PdfReader

from . import config
from .schemas import AppError

log = logging.getLogger("tutor.ingest")


@dataclass
class Document:
    title: str
    text: str
    headings: list[str] = field(default_factory=list)
    chunks: list[str] = field(default_factory=list)


# ---------- PDF ----------

def parse_pdf(data: bytes, filename: str = "document.pdf") -> Document:
    if not data.startswith(b"%PDF"):
        raise AppError("BAD_INPUT", "The file is not a PDF.")
    try:
        reader = PdfReader(io.BytesIO(data))
        pages = [(p.extract_text() or "") for p in reader.pages]
        meta_title = (reader.metadata.title if reader.metadata else None) or ""
    except Exception as e:  # pypdf raises many error types on broken files
        log.warning("PDF parse failed: %s", e)
        raise AppError("BAD_INPUT", "Could not read this PDF.") from e

    text = _clean("\n\n".join(pages))
    if len(text) < config.MIN_TEXT_CHARS:
        raise AppError("NO_TEXT_FOUND", "No text found in this PDF. Scanned or image-only PDFs are not supported.")
    title = meta_title.strip() or _first_line(text) or filename.rsplit(".", 1)[0]
    return _finish(Document(title=title[:200], text=text, headings=_guess_headings(text)))


def _guess_headings(text: str) -> list[str]:
    """Short title-like lines near the start of a PDF (PDFs have no heading markup)."""
    out = []
    for line in text[:20000].splitlines():
        s = line.strip()
        if 3 <= len(s) <= 80 and not s.endswith((".", ",", ";", ":")) and len(s.split()) <= 10 and s[0].isupper():
            out.append(s)
        if len(out) >= 30:
            break
    return out


# ---------- URL ----------

def _check_host(host: str) -> None:
    """Block loopback, private, link-local and other non-public addresses."""
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror as e:
        raise AppError("BAD_INPUT", f"Could not resolve host '{host}'.") from e
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            raise AppError("BAD_INPUT", "That URL points to a private or local address, which is not allowed.")


def _validate_url(url: str) -> str:
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise AppError("BAD_INPUT", "Only http and https URLs are supported.")
    return parsed.hostname


async def fetch_url(url: str) -> Document:
    """Fetch one page (no crawling). Redirects are followed by hand so every hop is checked.

    Prototype limitation: the host is checked by DNS lookup before connecting, so a DNS-rebinding
    attacker could still race it. Good enough for localhost; revisit before Phase 2.
    """
    current = url.strip()
    headers = {"User-Agent": "Mozilla/5.0 (compatible; VoiceTutor/0.1)", "Accept": "text/html,application/pdf;q=0.9,*/*;q=0.5"}
    async with httpx.AsyncClient(timeout=config.URL_TIMEOUT_SEC, follow_redirects=False, headers=headers) as client:
        for _ in range(config.URL_MAX_REDIRECTS + 1):
            host = _validate_url(current)
            await asyncio.to_thread(_check_host, host)
            try:
                async with client.stream("GET", current) as resp:
                    if resp.is_redirect:
                        current = urljoin(current, resp.headers.get("location", ""))
                        continue
                    if resp.status_code >= 400:
                        raise AppError("BAD_INPUT", f"The page returned HTTP {resp.status_code}.")
                    ctype = resp.headers.get("content-type", "").lower()
                    body = bytearray()
                    async for chunk in resp.aiter_bytes():
                        body.extend(chunk)
                        if len(body) > config.MAX_URL_BYTES:
                            raise AppError("FILE_TOO_LARGE", "The page is larger than 5 MB.")
            except httpx.TimeoutException as e:
                raise AppError("BAD_INPUT", "The page took longer than 10 seconds to load.") from e
            except httpx.HTTPError as e:
                raise AppError("BAD_INPUT", f"Could not fetch the page: {e.__class__.__name__}.") from e

            if "pdf" in ctype or bytes(body[:4]) == b"%PDF":
                return parse_pdf(bytes(body), urlparse(current).path.rsplit("/", 1)[-1] or "document.pdf")
            if "html" not in ctype and "text" not in ctype:
                raise AppError("BAD_INPUT", f"Unsupported content type: {ctype or 'unknown'}.")
            return parse_html(bytes(body).decode(resp.encoding or "utf-8", errors="replace"), current)
    raise AppError("BAD_INPUT", "Too many redirects.")


def parse_html(html: str, url: str = "") -> Document:
    soup = BeautifulSoup(html, "lxml")
    title = (soup.title.string if soup.title and soup.title.string else "") or ""
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "header", "aside", "form", "iframe"]):
        tag.decompose()
    root = soup.find("main") or soup.find("article") or soup.body or soup
    headings = [h.get_text(" ", strip=True) for h in root.find_all(["h1", "h2", "h3"])]
    headings = [h for h in headings if h][:40]
    # Keep block structure: one line per block element.
    for br in root.find_all("br"):
        br.replace_with("\n")
    blocks = []
    for el in root.find_all(["h1", "h2", "h3", "h4", "p", "li", "pre", "td", "dt", "dd", "blockquote"]):
        if el.find(["p", "li", "pre"]):  # skip containers, their children are visited
            continue
        t = el.get_text(" " if el.name != "pre" else "", strip=el.name != "pre")
        if t.strip():
            blocks.append(t.strip())
    text = _clean("\n\n".join(blocks) if blocks else root.get_text("\n", strip=True))
    if len(text) < config.MIN_TEXT_CHARS:
        raise AppError("NO_TEXT_FOUND", "No readable text on that page. It may need JavaScript to render.")
    title = title.strip() or (headings[0] if headings else urlparse(url).netloc)
    return _finish(Document(title=title[:200], text=text, headings=headings))


# ---------- chunking ----------

def _clean(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"[ \t ]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _first_line(text: str) -> str:
    for line in text.splitlines():
        if len(line.strip()) >= 3:
            return line.strip()[:120]
    return ""


def chunk_text(text: str, size: int = config.CHUNK_CHARS, overlap: int = config.CHUNK_OVERLAP) -> list[str]:
    """Pack paragraphs into ~size-char chunks; split long paragraphs; carry `overlap` chars forward."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    pieces: list[str] = []
    for p in paras:
        while len(p) > size:
            cut = p.rfind(" ", 0, size)
            cut = cut if cut > size // 2 else size
            pieces.append(p[:cut].strip())
            p = p[cut:].strip()
        if p:
            pieces.append(p)

    chunks: list[str] = []
    cur = ""
    for piece in pieces:
        if cur and len(cur) + len(piece) + 2 > size:
            chunks.append(cur)
            tail = cur[-overlap:]
            tail = tail[tail.find(" ") + 1:] if " " in tail else tail
            cur = f"{tail}\n\n{piece}" if overlap else piece
        else:
            cur = f"{cur}\n\n{piece}" if cur else piece
    if cur:
        chunks.append(cur)
    return chunks


def _finish(doc: Document) -> Document:
    doc.chunks = chunk_text(doc.text)[: config.MAX_CHUNKS]
    return doc
