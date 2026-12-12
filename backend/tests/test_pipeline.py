from pathlib import Path

import pytest

from app.db import carregar_seed, conectar, salvar_vinculo, vinculo_vigente_da_thread
from app.ingestao.leitor_eml import ler_pasta_eml
from app.ingestao.modelos import VinculoNovo
from app.ingestao.pipeline import Resumo, ingerir

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"
F = Path(__file__).parent / "fixtures"
E = "SILVA ADVOGADOS"


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def _escritorio(conn, nome=E):
    return conn.execute("SELECT id FROM tb_escritorios WHERE nome = ?", (nome,)).fetchone()[0]


def _vinculo_de(conn, message_id):
    return conn.execute(
        "SELECT v.*, c.codigo FROM tb_vinculos v"
        " JOIN tb_mensagens m ON m.id = v.mensagem_id"
        " LEFT JOIN tb_contratos c ON c.id = v.contrato_id WHERE m.message_id = ?"
        " ORDER BY v.id DESC LIMIT 1",
        (message_id,),
    ).fetchone()


def test_ingerir_fixtures(conn):
    r = ingerir(conn, ler_pasta_eml(F), E)
    assert r == Resumo(novas=5, ignoradas=0, sem_vinculo=1, suspeitas=1)
    v = _vinculo_de(conn, "m2@silva-adv.example")
    assert (v["codigo"], v["versao_citada"], v["metodo"], v["status"]) == (
        "CTR-0042",
        2,
        "regra",
        "confirmado",
    )
    v = _vinculo_de(conn, "m5@silva-adv.example")
    assert (v["codigo"], v["versao_citada"]) == ("CTR-0051", 1)
    assert conn.execute("SELECT COUNT(*) FROM tb_anexos_meta").fetchone()[0] == 1
    refs = conn.execute("SELECT COUNT(*) FROM tb_referencias_lei").fetchone()[0]
    assert refs == 0


def test_resposta_antes_da_original_na_lista_ainda_usa_a_thread(conn):
    msgs = ler_pasta_eml(F)
    for m in msgs:
        if m.message_id == "m2@silva-adv.example":
            m.assunto = "Re: assunto livre"  # só a thread diz qual é o contrato
    msgs.sort(key=lambda m: m.message_id != "m2@silva-adv.example")  # resposta primeiro
    ingerir(conn, msgs, E)
    assert _vinculo_de(conn, "m2@silva-adv.example")["metodo"] == "regra+thread"


def test_reingerir_e_idempotente_e_mantem_confirmacao_manual(conn):
    ingerir(conn, ler_pasta_eml(F), E)
    m2 = conn.execute("SELECT id FROM tb_mensagens WHERE message_id = 'm2@silva-adv.example'")
    ctr = conn.execute("SELECT id FROM tb_contratos WHERE codigo = 'CTR-0042'").fetchone()[0]
    ana = conn.execute("SELECT id FROM tb_pessoas WHERE nome = 'Dra. Ana'").fetchone()[0]
    manual = salvar_vinculo(
        conn,
        m2.fetchone()[0],
        VinculoNovo(ctr, 3, "manual", 1.0, "corrigido pela Dra. Ana", "confirmado"),
        confirmado_por=ana,
    )
    r = ingerir(conn, ler_pasta_eml(F), E)
    assert r == Resumo(novas=0, ignoradas=5, sem_vinculo=0, suspeitas=0)
    assert conn.execute("SELECT COUNT(*) FROM tb_mensagens").fetchone()[0] == 5
    vigente = vinculo_vigente_da_thread(conn, "m1@silva-adv.example", _escritorio(conn))
    assert vigente["id"] == manual


def test_extrai_referencias_de_lei(conn):
    from app.ingestao.leitor_eml import ler_eml

    m = ler_eml(F / "simples.eml")
    m.corpo_texto += " Com base no art. 413 do Código Civil."
    ingerir(conn, [m], E)
    row = conn.execute("SELECT artigo FROM tb_referencias_lei").fetchone()
    assert row["artigo"] == "413"


def test_natureza_e_assunto_gravados(conn):
    ingerir(conn, ler_pasta_eml(F), E)
    row = conn.execute(
        "SELECT natureza, assunto_tipo, assunto_cliente FROM tb_mensagens"
        " WHERE message_id = 'm1@silva-adv.example'"
    ).fetchone()
    assert tuple(row) == ("decisao", "decisao", "Maria Souza")
