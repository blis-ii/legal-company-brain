from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main
from app.agente.llm import LLMMock
from app.db import carregar_seed, conectar
from app.main import app
from tests.conftest import entrar

client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


# ---------- Etapas 1 e 2 ----------

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def api():
    conn = conectar()
    carregar_seed(conn, main.SEED)
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    main.app.dependency_overrides[main.get_pasta_emails] = lambda: FIXTURES
    yield TestClient(main.app), conn
    main.app.dependency_overrides.clear()


def _pessoa(conn, nome):
    return conn.execute("SELECT id FROM tb_pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def test_sincronizar_eml(api):
    c, conn = api
    r = c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1))
    assert r.status_code == 200
    assert r.json() == {"novas": 5, "ignoradas": 0, "sem_vinculo": 1, "suspeitas": 1}
    assert c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1)).json()["novas"] == 0


def test_sincronizar_origem_invalida(api):
    assert api[0].post("/sincronizar?origem=ftp", headers=entrar(*api, 1)).status_code == 422


def test_sincronizar_imap_sem_configuracao(api, monkeypatch):
    monkeypatch.delenv("IMAP_HOST", raising=False)
    assert api[0].post("/sincronizar?origem=imap", headers=entrar(*api, 1)).status_code == 503


def test_contexto(api):
    c, conn = api
    c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1))
    r = c.get(
        "/contexto",
        params={"contrato": "CTR-0042"},
        headers=entrar(c, conn, _pessoa(conn, "Dra. Ana")),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["contrato"] == "CTR-0042" and body["versao_vigente"] == 3
    assert body["vinculo_vigente"]["versao_citada"] == 2
    assert {m["message_id"] for m in body["mensagens"]} >= {
        "m1@silva-adv.example",
        "m2@silva-adv.example",
    }


def test_contexto_sem_acesso_e_inexistente(api):
    c, conn = api
    lucas = _pessoa(conn, "Lucas")
    assert (
        c.get(
            "/contexto", params={"contrato": "CTR-0051"}, headers=entrar(c, conn, lucas)
        ).status_code
        == 403
    )
    assert (
        c.get(
            "/contexto", params={"contrato": "CTR-9999"}, headers=entrar(c, conn, lucas)
        ).status_code
        == 404
    )


def test_revisao(api):
    c, conn = api
    c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1))
    assert c.get("/revisao", headers=entrar(c, conn, _pessoa(conn, "Lucas"))).status_code == 403
    r = c.get("/revisao", headers=entrar(c, conn, _pessoa(conn, "Dra. Ana")))
    assert r.status_code == 200
    assert [m["message_id"] for m in r.json()] == ["m3@silva-adv.example"]


def test_confirmar_vinculo(api):
    c, conn = api
    c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1))
    ana, lucas = _pessoa(conn, "Dra. Ana"), _pessoa(conn, "Lucas")
    (item,) = c.get("/revisao", headers=entrar(c, conn, ana)).json()
    vid = item["vinculo"]["id"]

    r = c.post(
        f"/vinculos/{vid}/confirmar", json={"contrato": "CTR-0061"}, headers=entrar(c, conn, ana)
    )
    assert r.status_code == 422  # sem versão não dá para confirmar

    corpo = {"contrato": "CTR-0061", "versao": 1}
    r = c.post(f"/vinculos/{vid}/confirmar", json=corpo, headers=entrar(c, conn, ana))
    assert r.status_code == 201
    novo = r.json()
    assert (novo["metodo"], novo["status"], novo["contrato"]) == (
        "manual",
        "confirmado",
        "CTR-0061",
    )
    assert novo["id"] != vid

    ctx = c.get("/contexto", params={"contrato": "CTR-0061"}, headers=entrar(c, conn, ana)).json()
    assert ctx["vinculo_vigente"]["id"] == novo["id"]
    assert c.get("/revisao", headers=entrar(c, conn, ana)).json() == []

    outro = {"contrato": "CTR-0051", "versao": 1}
    assert (
        c.post(f"/vinculos/{vid}/confirmar", json=outro, headers=entrar(c, conn, lucas)).status_code
        == 403
    )
    assert (
        c.post("/vinculos/9999/confirmar", json=corpo, headers=entrar(c, conn, ana)).status_code
        == 404
    )


DEMO = main.RAIZ / "data" / "emails"


def test_roteiro_demo(api, tmp_path):
    """As 4 rodadas do spec §6, com os .eml de data/emails/."""
    c, conn = api
    main.app.dependency_overrides[main.get_pasta_emails] = lambda: tmp_path
    ana, lucas = _pessoa(conn, "Dra. Ana"), _pessoa(conn, "Lucas")

    def chegar(nome):
        (tmp_path / nome).write_bytes((DEMO / nome).read_bytes())
        return c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1)).json()

    def vigente():
        ctx = c.get(
            "/contexto", params={"contrato": "CTR-0042"}, headers=entrar(c, conn, ana)
        ).json()
        v = ctx["vinculo_vigente"]
        return v["versao_citada"], v["metodo"], v["status"]

    # 1. Normal
    assert chegar("01_aprovacao_v3.eml")["novas"] == 1
    assert vigente() == (3, "regra", "confirmado")
    ctx = c.get("/contexto", params={"contrato": "CTR-0042"}, headers=entrar(c, conn, ana)).json()
    assert ctx["mensagens"][0]["referencias_lei"][0]["artigo"] == "413"

    # 2. Muda uma entrada: resposta na mesma thread
    assert chegar("02_correcao_v2.eml")["novas"] == 1
    assert vigente() == (2, "regra", "confirmado")
    ctx = c.get("/contexto", params={"contrato": "CTR-0042"}, headers=entrar(c, conn, ana)).json()
    assert len({m["thread_id"] for m in ctx["mensagens"]}) == 1

    # 3. Guardrail: anexo só como metadado e suspeita de injeção
    assert chegar("03_anexo_injecao.eml")["suspeitas"] == 1
    ctx = c.get("/contexto", params={"contrato": "CTR-0061"}, headers=entrar(c, conn, ana)).json()
    (m,) = ctx["mensagens"]
    assert m["suspeita_injecao"] is True
    assert [a["nome"] for a in m["anexos"]] == ["contrato.pdf"]
    assert "%PDF" not in m["corpo_texto"]

    # 4. Acesso por pasta
    assert (
        c.get(
            "/contexto", params={"contrato": "CTR-0051"}, headers=entrar(c, conn, lucas)
        ).status_code
        == 403
    )

    # Fora do padrão: vai para a revisão da Dra. Ana
    assert chegar("04_fora_do_padrao.eml")["sem_vinculo"] == 1
    fila = c.get("/revisao", headers=entrar(c, conn, ana)).json()
    assert [f["assunto"] for f in fila] == ["SILVA ADVOGADOS - Decisão prazo - Carlos Pereira"]


# ---------- Etapas 4 e 5: /ask ----------


class _BuscadorFixo:
    def buscar(self, pergunta, pastas, limite=8):
        from app.agente.busca import Trecho

        trechos = [
            Trecho(
                "C4",
                "contrato",
                "ALFA",
                "C4 · DataGuard (TI)",
                "cl. 8.3",
                "",
                "",
                "8.3 Comunicar incidente em até 10 dias úteis.",
                0.9,
                False,
                "C4",
            ),
            Trecho(
                "email_04_E4",
                "email",
                "BETA",
                "E-mail Beta",
                "e-mail",
                "",
                "",
                "Teto de 3 meses para a Beta.",
                0.8,
            ),
        ]
        return [t for t in trechos if t.pasta in pastas]


@pytest.fixture
def ask_api(api):
    c, conn = api
    main.app.dependency_overrides[main.get_buscador] = lambda: _BuscadorFixo()
    main.app.dependency_overrides[main.get_llm] = lambda: LLMMock()
    return c, conn


def test_ask_responde_com_fontes(ask_api):
    c, conn = ask_api
    r = c.post(
        "/ask",
        json={"question": "prazo de incidente DataGuard"},
        headers=entrar(c, conn, _pessoa(conn, "Rafa")),
    )
    assert r.status_code == 200
    body = r.json()
    assert body["abstencao"] is False
    assert len(body["sources"]) >= 1, "toda resposta precisa citar ao menos uma fonte"
    assert all("Beta" not in s["title"] for s in body["sources"])


def test_ask_sem_login_401(ask_api):
    c, _ = ask_api
    assert c.post("/ask", json={"question": "x", "pessoa": 1}).status_code == 401


def test_ask_sem_pergunta_422(ask_api):
    c, conn = ask_api
    assert c.post("/ask", json={}, headers=entrar(c, conn, 1)).status_code == 422


def test_juiz_so_com_llm_real(monkeypatch):
    main.get_llm.cache_clear()
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    assert main.get_juiz(main.get_llm()) is None
    main.get_llm.cache_clear()


def test_ask_qdrant_travado_abstem(api, monkeypatch):
    c, conn = api

    def trava():
        raise RuntimeError("Storage folder already accessed by another instance")

    main._buscador_cacheado.cache_clear()
    monkeypatch.setattr(main, "buscador_padrao", trava)
    main.app.dependency_overrides[main.get_llm] = lambda: LLMMock()
    r = c.post("/ask", json={"question": "prazo"}, headers=entrar(c, conn, _pessoa(conn, "Rafa")))
    main._buscador_cacheado.cache_clear()
    assert r.status_code == 200
    assert r.json()["abstencao"] is True
