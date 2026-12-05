"""Rota /mcp: o agente como servidor MCP (JSON-RPC, sem streaming) para o Claude Code."""

import pytest
from fastapi.testclient import TestClient
from test_api import _BuscadorFixo, _pessoa

from app import main
from app.agente.llm import LLMMock
from app.db import carregar_seed, conectar


@pytest.fixture
def mcp(monkeypatch):
    conn = conectar()
    carregar_seed(conn, main.SEED)
    rafa = _pessoa(conn, "Rafa")
    monkeypatch.setenv("MCP_TOKENS", f"tok-rafa:{rafa}")
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    main.app.dependency_overrides[main.get_buscador] = lambda: _BuscadorFixo()
    main.app.dependency_overrides[main.get_llm] = lambda: LLMMock()
    c = TestClient(main.app)
    yield lambda corpo, token="tok-rafa": c.post(
        "/mcp", json=corpo, headers={"Authorization": f"Bearer {token}"} if token else {}
    )
    main.app.dependency_overrides.clear()


def _rpc(metodo, params=None, id_=1):
    return {"jsonrpc": "2.0", "id": id_, "method": metodo, "params": params or {}}


def test_sem_token_configurado_503(mcp, monkeypatch):
    monkeypatch.delenv("MCP_TOKENS")
    assert mcp(_rpc("initialize")).status_code == 503


def test_token_errado_ou_ausente_401(mcp):
    assert mcp(_rpc("initialize"), token="outro").status_code == 401
    assert mcp(_rpc("initialize"), token=None).status_code == 401


def test_initialize(mcp):
    r = mcp(_rpc("initialize", {"protocolVersion": "2025-06-18"}))
    assert r.status_code == 200
    res = r.json()["result"]
    assert res["protocolVersion"] == "2025-06-18"
    assert "tools" in res["capabilities"]
    assert res["serverInfo"]["name"]


def test_notificacao_202(mcp):
    r = mcp({"jsonrpc": "2.0", "method": "notifications/initialized"})
    assert r.status_code == 202


def test_tools_list(mcp):
    tools = mcp(_rpc("tools/list")).json()["result"]["tools"]
    assert [t["name"] for t in tools] == ["perguntar"]
    assert "pergunta" in tools[0]["inputSchema"]["properties"]
    assert "pessoa" not in tools[0]["inputSchema"]["properties"], "quem pergunta vem do token"


def test_tools_call_responde_com_fontes_e_respeita_pasta(mcp):
    r = mcp(_rpc("tools/call", {"name": "perguntar", "arguments": {"pergunta": "prazo DataGuard"}}))
    res = r.json()["result"]
    assert res["isError"] is False
    texto = res["content"][0]["text"]
    assert "Fontes" in texto and "C4" in texto
    assert "Beta" not in texto, "Rafa só tem ALFA e ESCRITORIO"
    assert res["structuredContent"]["sources"]


def test_ferramenta_desconhecida_e_metodo_desconhecido(mcp):
    r = mcp(_rpc("tools/call", {"name": "apagar", "arguments": {}}))
    assert r.json()["error"]["code"] == -32602
    assert mcp(_rpc("resources/list")).json()["error"]["code"] == -32601


def test_ping(mcp):
    assert mcp(_rpc("ping")).json()["result"] == {}
