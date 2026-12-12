"""Central do Ato 4: resumo do dia, alertas, exceções e trilha "por que estou vendo isso?".

Tudo vem da regra determinística (grade.json) e dos dados do pacote Spinal; a IA não decide nada.
Os números esperados são os do roteiro do pitch.
"""

import pytest
from fastapi.testclient import TestClient

from app import main
from app.db import carregar_seed, conectar
from tests.conftest import entrar

HELENA, RAFA = 3, 5


@pytest.fixture
def api():
    conn = conectar()
    carregar_seed(conn, main.SEED)
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    yield TestClient(main.app), conn
    main.app.dependency_overrides.clear()


def _get(api, rota, pessoa=HELENA):
    c, conn = api
    r = c.get(rota, headers=entrar(c, conn, pessoa))
    assert r.status_code == 200, r.text
    return r.json()


def test_resumo_do_dia(api):
    r = _get(api, "/central/resumo")
    assert r["hoje"] == "2026-12-05"
    assert r["pontos"] == {
        "total": 36,
        "conforme": 20,
        "desvio_coberto": 4,
        "desvio_sem_cobertura": 10,
        "nao_localizado": 2,
    }
    assert [p["id"] for p in r["posicoes_desatualizadas"]] == ["P2", "P3", "P4"]
    assert [c["id"] for c in r["contratos_pendentes"]] == ["C2", "C3", "C4", "C5", "C6"]
    assert [e["id"] for e in r["excecoes_vencendo"]] == ["E1", "E2"]
    assert [e["id"] for e in r["excecoes_vencidas"]] == ["E5"]
    assert r["frase"] == (
        "3 posições do playbook desatualizadas, 5 contratos com decisão pendente, "
        "2 exceções vencendo"
    )


def test_excecoes(api):
    exc = {e["id"]: e for e in _get(api, "/central/excecoes")}
    assert exc["E1"]["status"] == "vencendo" and exc["E1"]["dias_para_expirar"] == 26
    assert [c["apelido"] for c in exc["E1"]["sustenta"]] == ["Nuvem Clara", "DataGuard"]
    assert exc["E5"]["status"] == "vencida"
    assert exc["E3"]["status"] == "sem_prazo" and exc["E3"]["reconfirmar"] is True
    assert exc["E1"]["reconfirmar"] is False


def test_excecoes_respeitam_a_pasta(api):
    # Rafa só tem ALFA (+ ESCRITORIO): a E4 é da BETA e a E6 da GAMA.
    ids = {e["id"] for e in _get(api, "/central/excecoes", RAFA)}
    assert ids == {"E1", "E2", "E3", "E5"}
    assert {"E1", "E2", "E3", "E4", "E5", "E6"} == {e["id"] for e in _get(api, "/central/excecoes")}


def test_alertas_ordenados_por_severidade(api):
    alertas = _get(api, "/central/alertas")
    ordem = {"critico": 0, "alto": 1, "medio": 2}
    assert [ordem[a["severidade"]] for a in alertas] == sorted(
        ordem[a["severidade"]] for a in alertas
    )
    primeiro = alertas[0]
    assert primeiro["tipo"] == "excecao_vencida" and primeiro["excecao"] == "E5"
    assert primeiro["contratos"] == ["C4"]
    assert "desatualizada" in primeiro["detalhe"]  # a posição P4 também ficou para trás
    tipos = {a["tipo"] for a in alertas}
    assert {"excecao_vencida", "excecao_vencendo", "lei_alterada", "decisao_pendente"} <= tipos
    assert len({a["id"] for a in alertas}) == len(alertas)  # id estável e único por alerta


def test_alerta_de_lei_aponta_a_trilha(api):
    juros = next(a for a in _get(api, "/central/alertas") if a["id"] == "lei-P2")
    assert juros["alteracoes"] == ["A-L14905"]
    assert juros["trilha"] == "/central/trilha/A-L14905"
    assert len(juros["contratos"]) == 6


def test_trilha_da_lei_de_juros(api):
    t = _get(api, "/central/trilha/A-L14905")
    assert t["alteracao"]["rotulo"] == "Lei 14.905/2024"
    assert "Código Civil, art. 406" in t["dispositivos"]
    assert [p["id"] for p in t["posicoes"]] == ["P2"] and t["posicoes"][0]["superada"] is True
    assert [m["id"] for m in t["modelos"]] == ["M2"]
    assert [e["id"] for e in t["excecoes"]] == ["E3"]
    assert len(t["contratos"]) == 6
    assert t["responsavel_sugerido"] == "Paulo Moraes"


def test_trilha_inexistente(api):
    assert api[0].get("/central/trilha/A-NADA", headers=entrar(*api, HELENA)).status_code == 404


def test_sem_login(api):
    for rota in ("/central/resumo", "/central/alertas", "/central/excecoes"):
        assert api[0].get(rota, params={"pessoa": HELENA}).status_code == 401


def test_sem_pasta_nao_ve_nada(api):
    c, conn = api
    conn.execute(
        "INSERT INTO tb_pessoas (nome, email, papel) VALUES ('Nova', 'n@x.example', 'admin')"
    )
    pid = conn.execute("SELECT id FROM tb_pessoas WHERE email = 'n@x.example'").fetchone()[0]
    r = _get(api, "/central/resumo", pid)
    assert r["pontos"]["total"] == 0 and r["posicoes_desatualizadas"] == []
    assert _get(api, "/central/alertas", pid) == []
    assert _get(api, "/central/excecoes", pid) == []
