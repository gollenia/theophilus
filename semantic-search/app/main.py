import os
from dataclasses import dataclass
from threading import Lock, RLock

import numpy as np
from fastapi import FastAPI, Header, HTTPException
from fastembed import TextEmbedding
from pydantic import BaseModel, Field

MODEL = "jinaai/jina-embeddings-v2-base-de"
MAX_TOKENS = 512
EMBEDDING_BATCH_SIZE = 16
TOKEN = os.environ.get("SEMANTIC_SEARCH_TOKEN", "")


class Passage(BaseModel):
    id: str
    text: str = Field(min_length=1)


class VectorItem(BaseModel):
    id: str
    article_id: int
    segment_id: int
    vector: list[float]


class SearchRequest(BaseModel):
    query: str = Field(min_length=1)
    limit: int = Field(default=100, ge=1, le=1000)


class DeleteArticleRequest(BaseModel):
    article_id: int


@dataclass(frozen=True)
class Entry:
    article_id: int
    segment_id: int
    vector: np.ndarray


class Engine:
    def __init__(self) -> None:
        self.model: TextEmbedding | None = None
        self.model_lock = Lock()

    def loaded_model(self) -> TextEmbedding:
        with self.model_lock:
            if self.model is None:
                self.model = TextEmbedding(model_name=MODEL)

            return self.model

    def token_count(self, text: str) -> int:
        return self.loaded_model().token_count(text)

    def passages(self, texts: list[str]) -> list[np.ndarray]:
        return [
            self.normalize(vector)
            for vector in self.loaded_model().passage_embed(texts, batch_size=EMBEDDING_BATCH_SIZE)
        ]

    def query(self, text: str) -> np.ndarray:
        return self.normalize(next(self.loaded_model().query_embed(text)))

    @staticmethod
    def normalize(vector: np.ndarray) -> np.ndarray:
        vector = np.asarray(vector, dtype=np.float32)
        length = np.linalg.norm(vector)
        if length == 0:
            raise ValueError("Embedding must not be zero.")

        return vector / length


class Index:
    def __init__(self) -> None:
        self.lock = RLock()
        self.entries: dict[str, Entry] = {}
        self.generation = 0
        self.initialized = False

    def reload(self, items: list[VectorItem]) -> None:
        entries = {
            item.id: Entry(item.article_id, item.segment_id, Engine.normalize(np.array(item.vector)))
            for item in items
        }
        with self.lock:
            self.entries = entries
            self.generation += 1
            self.initialized = True

    def upsert(self, items: list[VectorItem]) -> None:
        entries = {
            item.id: Entry(item.article_id, item.segment_id, Engine.normalize(np.array(item.vector)))
            for item in items
        }
        with self.lock:
            self.entries = {**self.entries, **entries}
            self.generation += 1

    def delete_article(self, article_id: int) -> None:
        with self.lock:
            self.entries = {
                key: entry for key, entry in self.entries.items() if entry.article_id != article_id
            }
            self.generation += 1

    def search(self, query: np.ndarray, limit: int) -> list[dict]:
        with self.lock:
            ranked = sorted(
                (
                    (float(np.dot(query, entry.vector)), key, entry)
                    for key, entry in self.entries.items()
                ),
                reverse=True,
            )[:limit]

        return [
            {
                "id": key,
                "article_id": entry.article_id,
                "segment_id": entry.segment_id,
                "score": score,
            }
            for score, key, entry in ranked
        ]


engine = Engine()
index = Index()
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health_check():
    return {"status": "ok"}


def authorize(token: str | None) -> None:
    if not TOKEN or token != TOKEN:
        raise HTTPException(status_code=401, detail="Unauthorized")


def ensure_limit(text: str) -> None:
    if engine.token_count(text) > MAX_TOKENS:
        raise HTTPException(status_code=422, detail="Input exceeds the model token limit.")


@app.get("/internal/health")
def health(x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)

    return {
        "model": MODEL,
        "dimension": 768,
        "size": len(index.entries),
        "generation": index.generation,
        "initialized": index.initialized,
    }


@app.post("/internal/embed/passages")
def embed_passages(passages: list[Passage], x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)
    for passage in passages:
        ensure_limit("passage: " + passage.text)

    return [
        {"id": passage.id, "vector": vector.tolist()}
        for passage, vector in zip(passages, engine.passages([passage.text for passage in passages]), strict=True)
    ]


@app.post("/internal/search")
def search(request: SearchRequest, x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)
    ensure_limit("query: " + request.query)

    return {"results": index.search(engine.query(request.query), request.limit)}


@app.post("/internal/index/upsert")
def upsert(items: list[VectorItem], x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)
    index.upsert(items)

    return {"size": len(index.entries)}


@app.post("/internal/index/reload")
def reload(items: list[VectorItem], x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)
    index.reload(items)

    return {"size": len(index.entries), "generation": index.generation}


@app.post("/internal/index/delete-article")
def delete_article(request: DeleteArticleRequest, x_internal_token: str | None = Header(default=None)):
    authorize(x_internal_token)
    index.delete_article(request.article_id)

    return {"size": len(index.entries)}
