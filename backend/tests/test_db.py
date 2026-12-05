import sqlite3
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from app.db import (
    carregar_seed,
    conectar,
    contexto,
    contrato_por_codigo,
    contratos_do_cliente,
    fila_revisao,
    pode_ver_contrato,
    salvar_mensagem,
    salvar_referencias,
    salvar_vinculo,
    ve_todas_as_pastas,
    vinculo_vigente_da_thread,
)
from app.ingestao.modelos import AnexoMeta, MensagemBruta, RefLei, VinculoNovo
from app.ingestao.sanitizacao import ResultadoSanitizacao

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


# ---------- Consultas (Task 5) ----------

SP = ZoneInfo("America/Sao_Paulo")


def _pessoa(conn, nome):
    return conn.execute("SELECT id FROM pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def _msg(mid, thread=None, anexos=None, hora=10):
    return MensagemBruta(
        message_id=mid,
        thread_id=thread or mid,
        in_reply_to=thread,
        remetente="ana@silva-adv.example",
        destinatarios=["equipe@silva-adv.example"],
        data=datetime(2026, 12, 4, hora, tzinfo=SP),
        assunto="SILVA ADVOGADOS - Decisão multa - Maria Souza",
        corpo_texto="Aprovado na v3",
        anexos=anexos or [],
    )


def _salvar(conn, mid, thread=None, versao=3, status="confirmado", codigo="CTR-0042", **kw):
    m = _msg(mid, thread, **kw)
    s = ResultadoSanitizacao(m.corpo_texto, False, False)
    msg_id = salvar_mensagem(conn, m, s, "decisao")
    ctr = contrato_por_codigo(conn, codigo)["id"] if codigo else None
    v = VinculoNovo(ctr, versao, "regra", 1.0 if status == "confirmado" else 0.5, "v", status)
    return msg_id, salvar_vinculo(conn, msg_id, v)


def test_contratos_do_cliente(conn):
    assert [r["codigo"] for r in contratos_do_cliente(conn, "maria souza")] == ["CTR-0042"]
    assert len(contratos_do_cliente(conn, "beta ltda")) == 2
    assert contratos_do_cliente(conn, "ninguem") == []


def test_contrato_por_codigo(conn):
    assert contrato_por_codigo(conn, "ctr-0051")["versao_vigente"] == 2
    assert contrato_por_codigo(conn, "CTR-9999") is None


def test_salvar_mensagem_idempotente_e_anexos(conn):
    m = _msg("a@x", anexos=[AnexoMeta("c.pdf", "application/pdf", 10)])
    s = ResultadoSanitizacao("t", True, False)
    mid = salvar_mensagem(conn, m, s, "decisao")
    assert mid is not None
    assert salvar_mensagem(conn, m, s, "decisao") is None
    row = conn.execute("SELECT * FROM mensagens WHERE id = ?", (mid,)).fetchone()
    assert row["suspeita_injecao"] == 1 and row["data"] == "2026-12-04T10:00:00-03:00"
    assert conn.execute("SELECT COUNT(*) FROM anexos_meta").fetchone()[0] == 1


def test_salvar_referencias_cria_norma_se_preciso(conn):
    mid, _ = _salvar(conn, "a@x")
    salvar_referencias(
        conn, mid, [RefLei("Código Civil", "413", "art. 413"), RefLei("CLT", "1", "art. 1")]
    )
    assert conn.execute("SELECT COUNT(*) FROM referencias_lei").fetchone()[0] == 2
    assert conn.execute("SELECT COUNT(*) FROM normas").fetchone()[0] == 3


def test_acesso_por_pasta(conn):
    lucas, ana = _pessoa(conn, "Lucas"), _pessoa(conn, "Dra. Ana")
    c51, c42 = (
        contrato_por_codigo(conn, "CTR-0051")["id"],
        contrato_por_codigo(conn, "CTR-0042")["id"],
    )
    assert pode_ver_contrato(conn, lucas, c51) is False
    assert pode_ver_contrato(conn, lucas, c42) is True
    assert ve_todas_as_pastas(conn, ana) and not ve_todas_as_pastas(conn, lucas)
    with pytest.raises(PermissionError):
        contexto(conn, "CTR-0051", lucas)
    with pytest.raises(LookupError):
        contexto(conn, "CTR-9999", ana)
    with pytest.raises(PermissionError):
        fila_revisao(conn, lucas)


def test_vinculo_vigente_da_thread_e_o_confirmado_mais_recente(conn):
    _salvar(conn, "a@x", versao=3)
    _, v2 = _salvar(conn, "b@x", thread="a@x", versao=2, hora=11)
    _salvar(conn, "c@x", thread="a@x", versao=1, status="sugerido", hora=12)
    vig = vinculo_vigente_da_thread(conn, "a@x")
    assert vig["id"] == v2 and vig["versao_citada"] == 2
    assert vinculo_vigente_da_thread(conn, "nada") is None


def test_contexto(conn):
    _salvar(conn, "a@x", versao=3)
    _salvar(conn, "b@x", thread="a@x", versao=2, hora=11)
    _salvar(conn, "z@x", codigo="CTR-0060")
    ctx = contexto(conn, "CTR-0042", _pessoa(conn, "Lucas"))
    assert ctx["contrato"] == "CTR-0042" and ctx["versao_vigente"] == 3
    assert [m["vinculo"]["versao_citada"] for m in ctx["mensagens"]] == [3, 2]
    assert ctx["vinculo_vigente"]["versao_citada"] == 2


def test_fila_revisao(conn):
    _salvar(conn, "a@x")
    _salvar(conn, "b@x", status="sugerido")
    _salvar(conn, "c@x", status="sem_vinculo", codigo=None, versao=None)
    fila = fila_revisao(conn, _pessoa(conn, "Dra. Ana"))
    assert sorted(f["vinculo"]["status"] for f in fila) == ["sem_vinculo", "sugerido"]


def _pastas(conn, nome: str) -> set[str]:
    return {
        r[0]
        for r in conn.execute(
            "SELECT pa.nome FROM acessos a JOIN pastas pa ON pa.id = a.pasta_id"
            " JOIN pessoas pe ON pe.id = a.pessoa_id WHERE pe.nome = ?",
            (nome,),
        )
    }


def test_pessoas_spinal(conn):
    assert _pastas(conn, "Rafa") == {"ALFA", "ESCRITORIO"}
    assert {"ALFA", "BETA", "GAMA", "ESCRITORIO"} <= _pastas(conn, "Helena Lins")
    assert ve_todas_as_pastas(conn, _pessoa(conn, "Dra. Ana"))
    assert not ve_todas_as_pastas(conn, _pessoa(conn, "Rafa"))
