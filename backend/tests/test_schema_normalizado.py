from pathlib import Path

import pytest

from app.db import carregar_seed, conectar

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def nomes(conn, tipo):
    return {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type = ?", (tipo,))}


def test_tabelas_e_views_padronizadas(conn):
    assert {
        "tb_configuracao",
        "tb_escritorios",
        "tb_pastas",
        "tb_pessoas",
        "tb_sessoes",
        "tb_pessoa_pasta",
        "tb_clientes",
        "tb_contratos",
        "tb_contrato_versoes",
        "tb_destinatarios",
        "tb_mensagens",
        "tb_mensagem_destinatarios",
        "tb_anexos_meta",
        "tb_vinculos",
        "tb_normas",
        "tb_referencias_lei",
        "tb_consultas_lei",
        "tb_avaliacoes_risco",
        "tb_justificativas_risco",
    } <= nomes(conn, "table")
    assert {
        "vw_contratos_vigentes",
        "vw_avaliacoes_risco",
        "vw_justificativas_risco",
    } <= nomes(conn, "view")
    assert not ({"pessoas", "mensagens", "vinculos", "acessos"} & nomes(conn, "table"))


def test_seed_contagens_ids_e_idempotencia(conn):
    assert conn.execute("SELECT COUNT(*) FROM tb_pessoas").fetchone()[0] == 5
    assert [r[0] for r in conn.execute("SELECT nome FROM tb_pessoas ORDER BY id")] == [
        "Dra. Ana",
        "Lucas",
        "Helena Lins",
        "Paulo Moraes",
        "Rafa",
    ]
    assert conn.execute("SELECT COUNT(*) FROM tb_pessoa_pasta").fetchone()[0] == 21
    assert conn.execute("SELECT COUNT(*) FROM tb_contratos").fetchone()[0] == 4
    assert conn.execute("SELECT COUNT(*) FROM tb_contrato_versoes").fetchone()[0] == 9
    assert conn.execute("SELECT COUNT(*) FROM tb_normas").fetchone()[0] == 2
    carregar_seed(conn, SEED)
    assert conn.execute("SELECT COUNT(*) FROM tb_pessoas").fetchone()[0] == 5


def test_contrato_vigente_vem_das_versoes(conn):
    row = conn.execute(
        "SELECT versao_vigente, vigente_desde FROM vw_contratos_vigentes WHERE codigo = 'CTR-0042'"
    ).fetchone()
    assert tuple(row) == (3, "2026-11-20")


def test_escritorio_por_dominio_e_sem_coluna_em_pessoas(conn):
    colunas = {r[1] for r in conn.execute("PRAGMA table_info(tb_pessoas)")}
    assert "escritorio_id" not in colunas
    assert (
        conn.execute(
            "SELECT e.nome FROM tb_pessoas p"
            " JOIN tb_escritorios e ON e.dominio = lower(substr(p.email, instr(p.email, '@') + 1))"
            " WHERE p.id = 3"
        ).fetchone()[0]
        == "LINS & MORAES"
    )


def test_cadastros_do_seed_pertencem_ao_escritorio(conn):
    esc = conn.execute("SELECT id FROM tb_escritorios WHERE nome = 'SILVA ADVOGADOS'").fetchone()[0]
    for tabela in ("tb_clientes", "tb_contratos", "tb_normas"):
        assert (
            conn.execute(
                f"SELECT COUNT(*) FROM {tabela} WHERE escritorio_id = ?", (esc,)
            ).fetchone()[0]
            > 0
        )
        assert (
            conn.execute(f"SELECT COUNT(*) FROM {tabela} WHERE escritorio_id IS NULL").fetchone()[0]
            == 0
        )
