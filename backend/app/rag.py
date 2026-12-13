"""Embeddings (fastembed, bge-small-en-v1.5) + in-memory FAISS inner-product index on normalized vectors."""
import logging
import threading
from dataclasses import dataclass

import faiss
import numpy as np
from fastembed import TextEmbedding

from . import config

log = logging.getLogger("tutor.rag")

_model: TextEmbedding | None = None
_lock = threading.Lock()


def get_model() -> TextEmbedding:
    """Load once (downloads ~130 MB on first run into backend/.cache/fastembed)."""
    global _model
    with _lock:
        if _model is None:
            log.info("loading embedding model %s", config.EMBED_MODEL)
            _model = TextEmbedding(model_name=config.EMBED_MODEL, cache_dir=config.EMBED_CACHE_DIR)
        return _model


def _normalize(vectors: np.ndarray) -> np.ndarray:
    v = np.ascontiguousarray(vectors, dtype=np.float32)
    faiss.normalize_L2(v)
    return v


@dataclass
class Hit:
    score: float
    text: str


class ChunkIndex:
    def __init__(self, chunks: list[str]):
        self.chunks = chunks
        model = get_model()
        vecs = _normalize(np.array(list(model.passage_embed(chunks))))
        self.index = faiss.IndexFlatIP(vecs.shape[1])
        self.index.add(vecs)

    def search(self, query: str, k: int = config.RAG_TOP_K) -> list[Hit]:
        model = get_model()
        q = _normalize(np.array(list(model.query_embed(query))))
        scores, ids = self.index.search(q, min(k, len(self.chunks)))
        return [Hit(float(s), self.chunks[i]) for s, i in zip(scores[0], ids[0]) if i >= 0]
