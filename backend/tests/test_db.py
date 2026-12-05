import sqlite3
from pathlib import Path

import pytest

from app.db import carregar_seed, conectar

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"
AGORA = "2026-12-05T12:00:00-03:00"

TABELAS = {
    "pastas",
    "pessoas",
    "acessos",
    "clientes",
    "contratos",
    "versoes_contrato",
    "mensagens",
    "anexos_meta",
    "vinculos",
    "normas",
    "referencias_lei",
    "consultas_lei",
    "avaliacoes_risco",
    "justificativas_risco",
}


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def _mensagem(conn, message_id="<m1@x>"):
    cur = conn.execute(
        "INSERT INTO mensagens (message_id, thread_id, remetente, data, assunto, corpo_texto,"
        " coletado_em) VALUES (?, ?, 'a@x', ?, 'S', 'corpo', ?)",
        (message_id, message_id, AGORA, AGORA),
    )
    return cur.lastrowid


def test_cria_todas_as_tabelas():
    nomes = {r[0] for r in conectar().execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert TABELAS <= nomes


def test_conectar_e_idempotente(tmp_path):
    caminho = str(tmp_path / "b.db")
    conectar(caminho).close()
    conectar(caminho).close()


def test_seed(conn):
    q = conn.execute
    assert q("SELECT COUNT(*) FROM contratos").fetchone()[0] == 4
    ctr = q(
        "SELECT c.versao_vigente, c.vigente_desde, cl.nome_normalizado FROM contratos c"
        " JOIN clientes cl ON cl.id = c.cliente_id WHERE c.codigo = 'CTR-0042'"
    ).fetchone()
    assert tuple(ctr) == (3, "2026-11-20", "maria souza")
    assert q("SELECT COUNT(*) FROM versoes_contrato").fetchone()[0] == 9
    lucas = q(
        "SELECT p.nome FROM acessos a JOIN pastas p ON p.id = a.pasta_id"
        " JOIN pessoas pe ON pe.id = a.pessoa_id WHERE pe.nome = 'Lucas'"
    ).fetchall()
    assert [r[0] for r in lucas] == ["Empresarial"]
    assert q("SELECT COUNT(*) FROM normas").fetchone()[0] == 2


def test_carregar_seed_duas_vezes_nao_duplica(conn):
    carregar_seed(conn, SEED)
    assert conn.execute("SELECT COUNT(*) FROM contratos").fetchone()[0] == 4


def test_message_id_unico(conn):
    _mensagem(conn)
    with pytest.raises(sqlite3.IntegrityError):
        _mensagem(conn)


def test_natureza_invalida(conn):
    mid = _mensagem(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE mensagens SET natureza = 'talvez' WHERE id = ?", (mid,))


def _vinculo(conn, mid, metodo="regra", status="confirmado"):
    return conn.execute(
        "INSERT INTO vinculos (mensagem_id, metodo, confianca, status, criado_em)"
        " VALUES (?, ?, 1.0, ?, ?)",
        (mid, metodo, status, AGORA),
    ).lastrowid


def test_ia_nunca_confirma(conn):
    mid = _mensagem(conn)
    _vinculo(conn, mid, metodo="ia", status="sugerido")
    with pytest.raises(sqlite3.IntegrityError):
        _vinculo(conn, mid, metodo="ia", status="confirmado")


def test_vinculos_sao_so_de_acrescimo(conn):
    vid = _vinculo(conn, _mensagem(conn))
    with pytest.raises(sqlite3.DatabaseError, match="so de acrescimo"):
        conn.execute("UPDATE vinculos SET status = 'sugerido' WHERE id = ?", (vid,))
    with pytest.raises(sqlite3.DatabaseError, match="so de acrescimo"):
        conn.execute("DELETE FROM vinculos WHERE id = ?", (vid,))


def test_foreign_keys_ativas(conn):
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("INSERT INTO acessos (pessoa_id, pasta_id) VALUES (999, 999)")
