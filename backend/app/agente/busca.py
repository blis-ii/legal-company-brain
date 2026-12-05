"""Busca no Qdrant do colega (`context-engine`), sempre filtrada pelas pastas da pessoa.

Contrato do payload: docs/superpowers/specs/2026-12-05-conhecimento-e-agente-design.md §6.
A consulta precisa usar o mesmo modelo de embedding que indexou a coleção.
"""

import hashlib
import math
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

QDRANT_LOCAL = "path:" + str(Path(__file__).resolve().parents[3] / ".data" / "qdrant")
MODELO_PADRAO = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"


@dataclass
class Trecho:
    doc_id: str
    tipo: str
    pasta: str
    titulo: str
    local: str
    data: str
    autor: str
    texto: str
    score: float
    suspeita_injecao: bool = False
    contrato: str = ""


class Buscador(Protocol):
    def buscar(self, pergunta: str, pastas: list[str], limite: int = 8) -> list[Trecho]: ...


class Embedder(Protocol):
    def embed(self, texto: str) -> list[float]: ...


class EmbedderHashing:
    """Cópia fiel do HashingEmbedder(dim=256) do context-engine (busca lexical, modo offline)."""

    dim = 256

    def embed(self, texto: str) -> list[float]:
        vec = [0.0] * self.dim
        for tok in re.findall(r"\w{3,}", texto.lower()):
            h = int.from_bytes(hashlib.sha256(tok.encode()).digest()[:8], "big")
            vec[h % self.dim] += 1.0
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [x / norm for x in vec]


class EmbedderFastEmbed:
    def __init__(self, modelo: str):
        self.modelo = modelo
        self._model: Any = None

    def embed(self, texto: str) -> list[float]:
        if self._model is None:
            from fastembed import TextEmbedding

            self._model = TextEmbedding(model_name=self.modelo)
        return next(iter(self._model.embed([texto]))).tolist()


def _trecho(payload: dict, score: float) -> Trecho | None:
    if not payload.get("texto") or not payload.get("pasta") or not payload.get("doc_id"):
        return None
    return Trecho(
        doc_id=str(payload["doc_id"]),
        tipo=str(payload.get("tipo", "")),
        pasta=str(payload["pasta"]),
        titulo=str(payload.get("titulo", payload["doc_id"])),
        local=str(payload.get("local", "")),
        data=str(payload.get("data", "")),
        autor=str(payload.get("autor", "")),
        texto=str(payload["texto"]),
        score=score,
        suspeita_injecao=bool(payload.get("suspeita_injecao", False)),
        contrato=str(payload.get("contrato", "")),
    )


class BuscadorQdrant:
    def __init__(self, cliente: Any, colecao: str, embedder: Embedder, modelo: str):
        self.cliente = cliente
        self.colecao = colecao
        self.embedder = embedder
        self.modelo = modelo
        self._modelo_conferido = False

    def _conferir_modelo(self) -> None:
        pontos, _ = self.cliente.scroll(self.colecao, limit=1, with_payload=["embedding_model"])
        indexado = (pontos[0].payload or {}).get("embedding_model") if pontos else None
        if indexado and indexado != self.modelo:
            raise RuntimeError(
                f"coleção {self.colecao!r} foi indexada com o modelo {indexado!r}, "
                f"mas a busca usa {self.modelo!r}"
            )
        self._modelo_conferido = True

    def buscar(self, pergunta: str, pastas: list[str], limite: int = 8) -> list[Trecho]:
        from qdrant_client import models

        if not pastas:
            return []
        if not self._modelo_conferido:
            self._conferir_modelo()
        res = self.cliente.query_points(
            self.colecao,
            query=self.embedder.embed(pergunta),
            query_filter=models.Filter(
                must=[models.FieldCondition(key="pasta", match=models.MatchAny(any=list(pastas)))]
            ),
            limit=limite,
            with_payload=True,
        )
        trechos = (_trecho(dict(p.payload or {}), float(p.score)) for p in res.points)
        return [t for t in trechos if t is not None]


def _cliente(url: str, api_key: str = "") -> Any:
    from qdrant_client import QdrantClient

    if url.startswith("path:"):
        return QdrantClient(path=url[len("path:") :])
    if url == ":memory:":
        return QdrantClient(":memory:")
    return QdrantClient(url=url, api_key=api_key or None)


def buscador_padrao() -> BuscadorQdrant:
    """Mesmas variáveis do context-engine: QDRANT_URL, QDRANT_COLLECTION, LCB_EMBEDDER, EMBED_MODEL."""
    if os.environ.get("LCB_EMBEDDER", "fastembed") == "hashing":
        embedder: Embedder = EmbedderHashing()
        modelo = "hashing"
    else:
        modelo = os.environ.get("EMBED_MODEL", MODELO_PADRAO)
        embedder = EmbedderFastEmbed(modelo)
    return BuscadorQdrant(
        _cliente(
            os.environ.get("QDRANT_URL", QDRANT_LOCAL),
            os.environ.get("QDRANT_API_KEY", ""),
        ),
        os.environ.get("QDRANT_COLLECTION", "lcb_conhecimento"),
        embedder,
        modelo,
    )
