from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import main
from app.db import carregar_seed, conectar
from app.main import app

client = TestClient(app)


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_ask_always_cites_sources():
    r = client.post("/ask", json={"question": "Posso rescindir o contrato?"})
    assert r.status_code == 200
    body = r.json()
    assert body["answer"]
    assert len(body["sources"]) >= 1, "toda resposta precisa citar ao menos uma fonte"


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
    return conn.execute("SELECT id FROM pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def test_sincronizar_eml(api):
    c, _ = api
    r = c.post("/sincronizar?origem=eml")
    assert r.status_code == 200
    assert r.json() == {"novas": 5, "ignoradas": 0, "sem_vinculo": 1, "suspeitas": 1}
    assert c.post("/sincronizar?origem=eml").json()["novas"] == 0


def test_sincronizar_origem_invalida(api):
    assert api[0].post("/sincronizar?origem=ftp").status_code == 422


def test_sincronizar_imap_sem_configuracao(api, monkeypatch):
    monkeypatch.delenv("IMAP_HOST", raising=False)
    assert api[0].post("/sincronizar?origem=imap").status_code == 503


def test_contexto(api):
    c, conn = api
    c.post("/sincronizar?origem=eml")
    r = c.get("/contexto", params={"contrato": "CTR-0042", "pessoa": _pessoa(conn, "Dra. Ana")})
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
    assert c.get("/contexto", params={"contrato": "CTR-0051", "pessoa": lucas}).status_code == 403
    assert c.get("/contexto", params={"contrato": "CTR-9999", "pessoa": lucas}).status_code == 404


def test_revisao(api):
    c, conn = api
    c.post("/sincronizar?origem=eml")
    assert c.get("/revisao", params={"pessoa": _pessoa(conn, "Lucas")}).status_code == 403
    r = c.get("/revisao", params={"pessoa": _pessoa(conn, "Dra. Ana")})
    assert r.status_code == 200
    assert [m["message_id"] for m in r.json()] == ["m3@silva-adv.example"]


def test_confirmar_vinculo(api):
    c, conn = api
    c.post("/sincronizar?origem=eml")
    ana, lucas = _pessoa(conn, "Dra. Ana"), _pessoa(conn, "Lucas")
    (item,) = c.get("/revisao", params={"pessoa": ana}).json()
    vid = item["vinculo"]["id"]

    r = c.post(f"/vinculos/{vid}/confirmar", json={"pessoa": ana, "contrato": "CTR-0061"})
    assert r.status_code == 422  # sem versão não dá para confirmar

    corpo = {"pessoa": ana, "contrato": "CTR-0061", "versao": 1}
    r = c.post(f"/vinculos/{vid}/confirmar", json=corpo)
    assert r.status_code == 201
    novo = r.json()
    assert (novo["metodo"], novo["status"], novo["contrato"]) == (
        "manual",
        "confirmado",
        "CTR-0061",
    )
    assert novo["id"] != vid

    ctx = c.get("/contexto", params={"contrato": "CTR-0061", "pessoa": ana}).json()
    assert ctx["vinculo_vigente"]["id"] == novo["id"]
    assert c.get("/revisao", params={"pessoa": ana}).json() == []

    outro = {"pessoa": lucas, "contrato": "CTR-0051", "versao": 1}
    assert c.post(f"/vinculos/{vid}/confirmar", json=outro).status_code == 403
    assert c.post("/vinculos/9999/confirmar", json=corpo).status_code == 404
