"""Monitor de normas: alteração oficial depois da revisão da posição gera alerta, por regra."""

import json
import shutil
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from app.agente.contexto import carregar_grade
from app.db import carregar_seed, conectar
from app.normas.monitor import (
    AlteracaoOficial,
    FonteSenado,
    alteracoes_do_documento,
    frases_por_posicao,
    verificar,
)
from tests.conftest import entrar

SPINAL = Path(__file__).resolve().parents[2] / "data" / "spinal"
CC = "urn:lex:br:federal:lei:2002-01-10;10406"
CPC = "urn:lex:br:federal:lei:2015-03-16;13105"

# Recorte no formato real do detalhe de norma do Senado (legis.senado.leg.br/dadosabertos).
DOC_CC = {
    "disps": {
        "disp": [
            {
                "nomeDispositivo": "Art. 389, caput [Lei nº 10.406 de 10/01/2002]",
                "refs": {
                    "ref": {
                        "dispositivo": "Lei nº 14.905 de 28/06/2024",
                        "comentario": "Alteração (Declaração de Alteração Permanente)",
                    }
                },
            },
            {
                "nomeDispositivo": "Art. 3890 [Lei nº 10.406 de 10/01/2002]",
                "refs": {"ref": [{"dispositivo": "Lei nº 1 de 01/01/2025", "comentario": "X"}]},
            },
            {"nomeDispositivo": "Art. 406, caput [Lei nº 10.406 de 10/01/2002]", "refs": None},
        ]
    }
}


class FonteFalsa:
    def __init__(self, tabela: dict[tuple[str, str], list[AlteracaoOficial]], falha=()):
        self.tabela, self.falha = tabela, set(falha)

    def alteracoes(self, urn: str, artigo: str) -> list[AlteracaoOficial]:
        if (urn, artigo) in self.falha:
            raise httpx.ConnectError("fora do ar")
        return self.tabela.get((urn, artigo), [])


def _alt(norma: str, data: str) -> AlteracaoOficial:
    return AlteracaoOficial(norma, data, "Alteração", "Art. x", "https://exemplo")


def _posicao(rel: dict, pid: str) -> dict:
    return next(p for p in rel["posicoes"] if p["id"] == pid)


def test_le_alteracoes_do_artigo_no_formato_do_senado():
    alts = alteracoes_do_documento(DOC_CC, "389", "u")
    assert [(a.norma, a.data, a.tipo, a.dispositivo) for a in alts] == [
        ("Lei nº 14.905 de 28/06/2024", "2024-06-28", "Alteração", "Art. 389, caput")
    ]
    assert alteracoes_do_documento(DOC_CC, "406", "u") == []


def test_alteracao_posterior_a_revisao_gera_alerta_e_anterior_nao():
    fonte = FonteFalsa(
        {
            (CC, "389"): [_alt("Lei nº 14.905 de 28/06/2024", "2024-06-28")],
            (CPC, "63"): [_alt("Lei nº 9.999 de 01/01/2015", "2015-01-01")],
        }
    )
    rel = verificar(SPINAL, fonte, agora="2026-12-05T12:00:00+00:00")
    p2 = _posicao(rel, "P2")
    assert p2["alerta"] is True
    cc389 = next(d for d in p2["dispositivos"] if d["id"] == "CC-389")
    assert cc389["status"] == "alterado_apos_revisao"
    assert cc389["fora_da_base"] == []  # a Lei 14.905/2024 já está em normas.json
    p5 = _posicao(rel, "P5")
    assert p5["alerta"] is False


def test_norma_posterior_fora_da_base_curada_e_sinalizada():
    fonte = FonteFalsa({(CPC, "784"): [_alt("Lei nº 14.711 de 30/10/2023", "2023-10-30")]})
    rel = verificar(SPINAL, fonte)
    p6 = _posicao(rel, "P6")
    cpc784 = next(d for d in p6["dispositivos"] if d["id"] == "CPC-784")
    assert p6["alerta"] is True
    assert cpc784["fora_da_base"] == ["Lei nº 14.711 de 30/10/2023"]


def test_fonte_fora_do_ar_nao_derruba_o_relatorio():
    rel = verificar(SPINAL, FonteFalsa({}, falha=[(CC, "389")]))
    cc389 = next(d for d in _posicao(rel, "P2")["dispositivos"] if d["id"] == "CC-389")
    assert cc389["status"] == "erro"
    assert _posicao(rel, "P2")["alerta"] is False


def test_dispositivo_sem_urn_fica_sem_fonte_oficial():
    rel = verificar(SPINAL, FonteFalsa({}))
    trib = next(d for d in _posicao(rel, "P3")["dispositivos"] if d["id"] == "TRIB-CONSUMO")
    assert trib["status"] == "sem_fonte_oficial"


def test_fonte_senado_resolve_urn_pelo_lexml():
    def tratar(req: httpx.Request) -> httpx.Response:
        if "lexml" in req.url.host:
            return httpx.Response(200, text='<a href="http://legis.senado.leg.br/norma/552282">')
        assert req.url.path.endswith("/legislacao/552282")
        corpo = {"DetalheDocumento": {"documentos": {"documento": [DOC_CC]}}}
        return httpx.Response(200, json=corpo)

    fonte = FonteSenado(httpx.Client(transport=httpx.MockTransport(tratar)))
    alts = fonte.alteracoes(CC, "389")
    assert alts[0].url == "https://legis.senado.leg.br/norma/552282"


def test_frase_citavel_por_posicao():
    fonte = FonteFalsa({(CC, "389"): [_alt("Lei nº 14.905 de 28/06/2024", "2024-06-28")]})
    frases = frases_por_posicao(verificar(SPINAL, fonte, agora="2026-12-05T12:00:00+00:00"))
    assert set(frases) == {"P2"}
    assert "verificado em 2026-12-05" in frases["P2"]
    assert "Código Civil, art. 389 alterado por Lei nº 14.905 de 28/06/2024" in frases["P2"]


def test_relatorio_do_pacote_entra_nos_fatos_da_grade(tmp_path):
    for f in SPINAL.glob("*.json"):
        shutil.copy(f, tmp_path / f.name)
    fonte = FonteFalsa({(CC, "389"): [_alt("Lei nº 14.905 de 28/06/2024", "2024-06-28")]})
    rel = verificar(tmp_path, fonte, agora="2026-12-05T12:00:00+00:00")
    (tmp_path / "monitor_normas.json").write_text(json.dumps(rel), encoding="utf-8")
    grade = carregar_grade(tmp_path / "grade.json")
    assert "Lei nº 14.905" in grade["monitor"]["P2"]


@pytest.fixture
def api():
    conn = conectar()
    carregar_seed(conn, main.SEED)
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    yield TestClient(main.app), conn
    main.app.dependency_overrides.clear()


def test_rota_do_monitor_exige_login_e_devolve_relatorio(api):
    c, conn = api
    assert c.get("/normas/monitor").status_code == 401
    r = c.get("/normas/monitor", headers=entrar(c, conn, 3))
    assert r.status_code == 200, r.text
    corpo = r.json()
    assert corpo["fonte"].startswith("LexML")
    assert {p["id"] for p in corpo["posicoes"]} >= {"P1", "P2", "P6"}
