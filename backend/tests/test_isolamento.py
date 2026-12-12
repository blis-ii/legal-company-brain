"""Testes de isolamento por escritório e das correções da revisão final."""

import sqlite3
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app import db, main
from app.db import carregar_seed, conectar
from app.ingestao.modelos import MensagemBruta, VinculoNovo
from app.ingestao.sanitizacao import ResultadoSanitizacao
from tests.conftest import entrar

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"
SP = ZoneInfo("America/Sao_Paulo")
AGORA = "2026-12-05T12:00:00-03:00"


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def _pessoa(conn, nome):
    return conn.execute("SELECT id FROM tb_pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def _silva(conn):
    return conn.execute("SELECT id FROM tb_escritorios WHERE nome = 'SILVA ADVOGADOS'").fetchone()[
        0
    ]


def _lins(conn):
    return conn.execute("SELECT id FROM tb_escritorios WHERE nome = 'LINS & MORAES'").fetchone()[0]


def _mensagem(conn, mid="m@x", assunto="SILVA ADVOGADOS - Decisão - Maria Souza", corpo="v9"):
    m = MensagemBruta(
        message_id=mid,
        thread_id=mid,
        in_reply_to=None,
        remetente="ana@silva-adv.example",
        destinatarios=[],
        data=datetime(2026, 12, 4, 10, tzinfo=SP),
        assunto=assunto,
        corpo_texto=corpo,
    )
    return db.salvar_mensagem(
        conn,
        m,
        ResultadoSanitizacao(corpo, False, False),
        "decisao",
        escritorio_id=_silva(conn),
    )


def test_cliente_homonimo_nao_contamina_seed_de_outro_escritorio(conn):
    lins = _lins(conn)
    conn.execute(
        "INSERT INTO tb_clientes (escritorio_id, nome, nome_normalizado)"
        " VALUES (?, 'Maria Souza', 'maria souza')",
        (lins,),
    )
    carregar_seed(conn, SEED)
    silva = _silva(conn)
    cliente = conn.execute(
        "SELECT cliente_id FROM tb_contratos WHERE codigo = 'CTR-0042' AND escritorio_id = ?",
        (silva,),
    ).fetchone()[0]
    assert (
        conn.execute("SELECT escritorio_id FROM tb_clientes WHERE id = ?", (cliente,)).fetchone()[0]
        == silva
    )


def test_contrato_nao_pode_misturar_cliente_de_outro_escritorio(conn):
    lins = _lins(conn)
    cliente_lins = conn.execute(
        "INSERT INTO tb_clientes (escritorio_id, nome, nome_normalizado)"
        " VALUES (?, 'Outro', 'outro')",
        (lins,),
    ).lastrowid
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_contratos (escritorio_id, pasta_id, cliente_id, codigo)"
            " VALUES (?, 1, ?, 'CTR-9999')",
            (_silva(conn), cliente_lins),
        )


def test_fila_revisao_nao_vaza_outro_escritorio(conn):
    mid = _mensagem(conn)
    db.salvar_vinculo(
        conn,
        mid,
        VinculoNovo(None, None, "regra", 0.0, "v9", "sem_vinculo"),
    )
    assert db.fila_revisao(conn, _pessoa(conn, "Dra. Ana"))
    assert db.fila_revisao(conn, _pessoa(conn, "Helena Lins")) == []


def test_confirmar_nao_grava_em_contrato_de_outro_escritorio(conn):
    mid = _mensagem(conn, mid="m2@x", corpo="v3")
    v = db.VinculoNovo(
        conn.execute("SELECT id FROM tb_contratos WHERE codigo = 'CTR-0042'").fetchone()[0],
        3,
        "regra",
        1.0,
        "v3",
        "confirmado",
    )
    vid = db.salvar_vinculo(conn, mid, v)
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    try:
        client = TestClient(main.app)
        helena = _pessoa(conn, "Helena Lins")
        r = client.post(
            f"/vinculos/{vid}/confirmar",
            json={"versao": 1},
            headers=entrar(client, conn, helena),
        )
        assert r.status_code == 404
    finally:
        main.app.dependency_overrides.clear()


def test_vinculo_direto_entre_escritorios_e_bloqueado(conn):
    lins = _lins(conn)
    pasta = conn.execute("SELECT id FROM tb_pastas WHERE nome = 'ALFA'").fetchone()[0]
    cliente = conn.execute(
        "INSERT INTO tb_clientes (escritorio_id, nome, nome_normalizado)"
        " VALUES (?, 'Cliente Lins', 'cliente lins')",
        (lins,),
    ).lastrowid
    contrato = conn.execute(
        "INSERT INTO tb_contratos (escritorio_id, pasta_id, cliente_id, codigo)"
        " VALUES (?, ?, ?, 'CTR-LINS')",
        (lins, pasta, cliente),
    ).lastrowid
    conn.execute(
        "INSERT INTO tb_contrato_versoes (contrato_id, versao, vigente_desde)"
        " VALUES (?, 1, '2026-01-01')",
        (contrato,),
    )
    mid = _mensagem(conn)
    with pytest.raises(sqlite3.DatabaseError, match="escritorios diferentes"):
        db.salvar_vinculo(
            conn,
            mid,
            VinculoNovo(contrato, 1, "regra", 1.0, "v1", "confirmado"),
        )


@pytest.mark.parametrize("data", ["lixo", "2026-02-30", "2025-02-29", "2026-13-01"])
def test_data_invalida_e_rejeitada(conn, data):
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_contrato_versoes (contrato_id, versao, vigente_desde)"
            " VALUES (1, 99, ?)",
            (data,),
        )
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_mensagens (escritorio_id, message_id, thread_id, remetente,"
            " data, assunto, corpo_texto, coletado_em)"
            " VALUES (?, ?, 't', 'a@x', ?, 'S', 'C', ?)",
            (_silva(conn), f"invalida-{data}", f"{data}T10:00:00-03:00", AGORA),
        )
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, metodo, confianca, status, criado_em)"
            " VALUES (1, 'regra', 0.5, 'sugerido', ?)",
            (f"{data}T10:00:00-03:00",),
        )


def test_versao_inexistente_sem_contrato_vira_sem_vinculo(conn):
    from app.ingestao.assunto import parse_assunto
    from app.ingestao.identificacao import identificar

    m = MensagemBruta(
        message_id="m3@x",
        thread_id="m3@x",
        in_reply_to=None,
        remetente="ana@silva-adv.example",
        destinatarios=[],
        data=datetime(2026, 12, 4, 10, tzinfo=SP),
        assunto="SILVA ADVOGADOS - Decisão - Cliente Inexistente",
        corpo_texto="Aprovado na v9",
    )
    v = identificar(conn, m, parse_assunto(m.assunto, "SILVA ADVOGADOS"), _silva(conn))
    assert v.contrato_id is None
    assert v.versao_citada is None
    assert v.status == "sem_vinculo"
