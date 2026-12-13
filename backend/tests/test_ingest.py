"""URL safety and chunking (offline)."""
import asyncio

import httpx
import pytest

from app import ingest
from app.schemas import AppError

PAGE = "<html><head><title>Docs</title></head><body><main><h1>Intro</h1><p>" + ("Hooks let you use state. " * 20) + "</p></main></body></html>"


@pytest.fixture
def fake_web(monkeypatch):
    """docs.example.com is 'public'; every other host goes through the real address check."""
    real_check = ingest._check_host

    def check(host):
        if host != "docs.example.com":
            real_check(host)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/to-loopback":
            return httpx.Response(302, headers={"location": "http://127.0.0.1:8000/api/health"})
        if request.url.path == "/to-metadata":
            return httpx.Response(301, headers={"location": "http://169.254.169.254/latest/meta-data/"})
        if request.url.path == "/to-page":
            return httpx.Response(302, headers={"location": "/page"})
        return httpx.Response(200, headers={"content-type": "text/html"}, text=PAGE)

    real_client = httpx.AsyncClient
    monkeypatch.setattr(ingest, "_check_host", check)
    monkeypatch.setattr(ingest.httpx, "AsyncClient", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw))


@pytest.mark.parametrize("path", ["/to-loopback", "/to-metadata"])
def test_redirect_to_private_address_is_blocked(fake_web, path):
    with pytest.raises(AppError) as e:
        asyncio.run(ingest.fetch_url(f"https://docs.example.com{path}"))
    assert e.value.code == "BAD_INPUT" and "private or local" in e.value.message


def test_redirect_to_public_page_is_followed(fake_web):
    doc = asyncio.run(ingest.fetch_url("https://docs.example.com/to-page"))
    assert doc.title == "Docs" and doc.chunks


@pytest.mark.parametrize("url", ["ftp://example.com/x", "file:///etc/passwd", "http://localhost:8000", "http://10.0.0.5/"])
def test_bad_urls_rejected(url):
    with pytest.raises(AppError):
        asyncio.run(ingest.fetch_url(url))


def test_chunks_respect_size_and_overlap():
    text = "\n\n".join(f"Paragraph {i}. " + "word " * 60 for i in range(30))
    chunks = ingest.chunk_text(text, size=900, overlap=150)
    assert len(chunks) > 5
    assert all(len(c) <= 900 + 150 + 2 for c in chunks)
    assert chunks[1].split()[0] in chunks[0], "consecutive chunks overlap"
