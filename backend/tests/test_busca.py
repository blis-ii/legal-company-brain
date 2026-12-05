import pytest
from qdrant_client import QdrantClient, models

from app.agente.busca import BuscadorQdrant, EmbedderHashing

COLECAO = "teste"


def _payload(doc_id: str, pasta: str | None, **extra) -> dict:
    p = {
        "doc_id": doc_id,
        "tipo": "contrato",
        "titulo": f"{doc_id} · teste",
        "local": "cl. 8.3",
        "data": "",
        "autor": "",
        "contrato": doc_id,
        "suspeita_injecao": False,
        "texto": "Prazo de comunicação de incidente de 10 dias úteis.",
        "embedding_model": "hashing",
    }
    if pasta is not None:
        p["pasta"] = pasta
    p.update(extra)
    return p


@pytest.fixture
def cliente() -> QdrantClient:
    c = QdrantClient(":memory:")
    c.create_collection(
        COLECAO, vectors_config=models.VectorParams(size=256, distance=models.Distance.COSINE)
    )
    return c


def _inserir(cliente: QdrantClient, *payloads: dict) -> None:
    emb = EmbedderHashing()
    cliente.upsert(
        COLECAO,
        points=[
            models.PointStruct(id=i + 1, vector=emb.embed(p.get("texto", "x")), payload=p)
            for i, p in enumerate(payloads)
        ],
    )


def _buscador(cliente: QdrantClient, modelo: str = "hashing") -> BuscadorQdrant:
    return BuscadorQdrant(cliente, COLECAO, EmbedderHashing(), modelo)


def test_hashing_igual_ao_do_colega():
    v = EmbedderHashing().embed("multa rescisória")
    assert len(v) == 256
    assert {i: round(x, 6) for i, x in enumerate(v) if x} == {41: 0.707107, 247: 0.707107}


def test_filtra_pasta(cliente):
    _inserir(cliente, _payload("C4", "ALFA"), _payload("E4", "BETA"))
    trechos = _buscador(cliente).buscar("prazo de incidente", ["ALFA"])
    assert [t.pasta for t in trechos] == ["ALFA"]
    assert trechos[0].local == "cl. 8.3"
    assert trechos[0].contrato == "C4"
    assert _buscador(cliente).buscar("prazo de incidente", []) == []


def test_ponto_malformado_ignorado(cliente):
    _inserir(cliente, _payload("C4", "ALFA"), _payload("X", "ALFA", texto=""), _payload("Y", None))
    trechos = _buscador(cliente).buscar("prazo de incidente", ["ALFA"])
    assert [t.doc_id for t in trechos] == ["C4"]


def test_modelo_diferente_recusa(cliente):
    _inserir(cliente, _payload("C4", "ALFA"))
    with pytest.raises(RuntimeError, match="modelo"):
        _buscador(cliente, modelo="outro-modelo").buscar("prazo", ["ALFA"])
