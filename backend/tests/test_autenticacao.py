"""A pessoa vem do token da sessão (POST /sessao), nunca de um parâmetro que o cliente escolhe."""

import pytest
from fastapi.testclient import TestClient

from app import main
from app.agente.busca import Trecho
from app.agente.llm import LLMMock
from app.db import carregar_seed, conectar
from tests.conftest import entrar

ANA, HELENA, RAFA = 1, 3, 5


class _BuscadorEspiao:
    """Guarda as pastas com que foi chamado e devolve um trecho de cada pasta pedida."""

    def __init__(self):
        self.pastas: list[str] = []

    def buscar(self, pergunta, pastas, limite=8):
        self.pastas = sorted(pastas)
        trechos = [
            Trecho(
                "C4", "contrato", "ALFA", "C4 · DataGuard", "cl. 8.3", "", "", "8.3 Dez dias.", 0.9
            ),
            Trecho("email_04_E4", "email", "BETA", "E-mail Beta", "e-mail", "", "", "Beta.", 0.8),
        ]
        return [t for t in trechos if t.pasta in pastas]


@pytest.fixture
def api():
    conn = conectar()
    carregar_seed(conn, main.SEED)
    espiao = _BuscadorEspiao()
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    main.app.dependency_overrides[main.get_buscador] = lambda: espiao
    main.app.dependency_overrides[main.get_llm] = lambda: LLMMock()
    yield TestClient(main.app), conn, espiao
    main.app.dependency_overrides.clear()


def test_sessao_devolve_token_novo_a_cada_login(api):
    c, _, _ = api
    a = c.post("/sessao", json={"email": "rafa@linsmoraes.example"}).json()["token"]
    b = c.post("/sessao", json={"email": "rafa@linsmoraes.example"}).json()["token"]
    assert len(a) >= 32 and a != b


@pytest.mark.parametrize(
    "metodo,rota,corpo",
    [
        ("post", "/ask", {"question": "x"}),
        ("get", "/central/resumo", None),
        ("get", "/central/alertas", None),
        ("get", "/central/excecoes", None),
        ("get", "/central/trilha/A-L14905", None),
        ("post", "/sincronizar?origem=eml", None),
        ("get", "/contexto?contrato=CTR-0042", None),
        ("get", "/revisao", None),
        ("post", "/vinculos/1/confirmar", {}),
    ],
)
def test_sem_token_401(api, metodo, rota, corpo):
    c, _, _ = api
    kw = {"json": corpo} if corpo is not None else {}
    assert getattr(c, metodo)(rota, **kw).status_code == 401
    ruim = {"Authorization": "Bearer nao-existe"}
    assert getattr(c, metodo)(rota, headers=ruim, **kw).status_code == 401


def test_ask_ignora_pessoa_do_corpo(api):
    c, conn, espiao = api
    # O Rafa tenta se passar pela Dra. Ana (que vê tudo) mandando "pessoa": 1 no corpo.
    r = c.post("/ask", json={"question": "prazo", "pessoa": ANA}, headers=entrar(c, conn, RAFA))
    assert r.status_code == 200
    assert espiao.pastas == ["ALFA", "ESCRITORIO"]
    assert all("Beta" not in s["title"] for s in r.json()["sources"])


def test_ask_da_helena_busca_nas_pastas_dela(api):
    c, conn, espiao = api
    c.post("/ask", json={"question": "prazo"}, headers=entrar(c, conn, HELENA))
    assert "BETA" in espiao.pastas


def test_central_ignora_pessoa_da_query(api):
    c, conn, _ = api
    r = c.get("/central/excecoes", params={"pessoa": HELENA}, headers=entrar(c, conn, RAFA))
    assert {e["id"] for e in r.json()} == {"E1", "E2", "E3", "E5"}  # sem E4 (BETA) e E6 (GAMA)
