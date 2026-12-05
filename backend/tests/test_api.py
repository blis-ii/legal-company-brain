from fastapi.testclient import TestClient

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
