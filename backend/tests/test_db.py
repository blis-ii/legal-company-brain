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
from app.ingestao.modelos import AnexoMeta, Destinatario, MensagemBruta, RefLei, VinculoNovo
from app.ingestao.sanitizacao import ResultadoSanitizacao

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"
AGORA = "2026-12-05T12:00:00-03:00"

TABELAS = {
    "tb_configuracao",
    "tb_escritorios",
    "tb_pastas",
    "tb_sessoes",
    "tb_destinatarios",
    "tb_mensagem_destinatarios",
    "tb_pessoas",
    "tb_pessoa_pasta",
    "tb_clientes",
    "tb_contratos",
    "tb_contrato_versoes",
    "tb_mensagens",
    "tb_anexos_meta",
    "tb_vinculos",
    "tb_normas",
    "tb_referencias_lei",
    "tb_consultas_lei",
    "tb_avaliacoes_risco",
    "tb_justificativas_risco",
}


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def _escritorio(conn, nome="SILVA ADVOGADOS"):
    return conn.execute("SELECT id FROM tb_escritorios WHERE nome = ?", (nome,)).fetchone()[0]


def _mensagem(conn, message_id="<m1@x>"):
    cur = conn.execute(
        "INSERT INTO tb_mensagens (escritorio_id, message_id, thread_id, remetente, data,"
        " assunto, corpo_texto, coletado_em) VALUES (?, ?, ?, 'a@x', ?, 'S', 'corpo', ?)",
        (_escritorio(conn), message_id, message_id, AGORA, AGORA),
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
    assert q("SELECT COUNT(*) FROM tb_contratos").fetchone()[0] == 4
    ctr = q(
        "SELECT c.versao_vigente, c.vigente_desde, cl.nome_normalizado"
        " FROM vw_contratos_vigentes c"
        " JOIN tb_clientes cl ON cl.id = c.cliente_id WHERE c.codigo = 'CTR-0042'"
    ).fetchone()
    assert tuple(ctr) == (3, "2026-11-20", "maria souza")
    assert q("SELECT COUNT(*) FROM tb_contrato_versoes").fetchone()[0] == 9
    lucas = q(
        "SELECT p.nome FROM tb_pessoa_pasta a JOIN tb_pastas p ON p.id = a.pasta_id"
        " JOIN tb_pessoas pe ON pe.id = a.pessoa_id WHERE pe.nome = 'Lucas'"
    ).fetchall()
    assert [r[0] for r in lucas] == ["Empresarial"]
    assert q("SELECT COUNT(*) FROM tb_normas").fetchone()[0] == 2


def test_carregar_seed_duas_vezes_nao_duplica(conn):
    carregar_seed(conn, SEED)
    assert conn.execute("SELECT COUNT(*) FROM tb_contratos").fetchone()[0] == 4


def test_message_id_unico(conn):
    _mensagem(conn)
    with pytest.raises(sqlite3.IntegrityError):
        _mensagem(conn)


def test_natureza_invalida(conn):
    mid = _mensagem(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("UPDATE tb_mensagens SET natureza = 'talvez' WHERE id = ?", (mid,))


def _vinculo(conn, mid, metodo="regra", status="confirmado"):
    if status == "confirmado":
        ctr = conn.execute("SELECT id FROM tb_contratos WHERE codigo = 'CTR-0042'").fetchone()[0]
        return conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, contrato_id, versao_citada, metodo,"
            " confianca, status, criado_em) VALUES (?, ?, 3, ?, 1.0, ?, ?)",
            (mid, ctr, metodo, status, AGORA),
        ).lastrowid
    return conn.execute(
        "INSERT INTO tb_vinculos (mensagem_id, metodo, confianca, status, criado_em)"
        " VALUES (?, ?, 1.0, ?, ?)",
        (mid, metodo, status, AGORA),
    ).lastrowid


def test_ia_nunca_confirma(conn):
    mid = _mensagem(conn)
    _vinculo(conn, mid, metodo="ia", status="sugerido")
    with pytest.raises(sqlite3.IntegrityError):
        _vinculo(conn, mid, metodo="ia", status="confirmado")


def test_confirmado_exige_contrato_e_versao(conn):
    mid = _mensagem(conn)
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, metodo, confianca, status, criado_em)"
            " VALUES (?, 'regra', 1.0, 'confirmado', ?)",
            (mid, AGORA),
        )
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, contrato_id, metodo, confianca, status,"
            " criado_em) VALUES (?, 999, 'regra', 1.0, 'sugerido', ?)",
            (mid, AGORA),
        )


def test_vinculos_sao_so_de_acrescimo(conn):
    mid = _mensagem(conn)
    vid = _vinculo(conn, mid)
    with pytest.raises(sqlite3.DatabaseError, match="so de acrescimo"):
        conn.execute("UPDATE tb_vinculos SET status = 'sugerido' WHERE id = ?", (vid,))
    with pytest.raises(sqlite3.DatabaseError, match="so de acrescimo"):
        conn.execute("DELETE FROM tb_vinculos WHERE id = ?", (vid,))


def test_foreign_keys_ativas(conn):
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute("INSERT INTO tb_pessoa_pasta (pessoa_id, pasta_id) VALUES (999, 999)")


def test_versao_citada_exige_versao_existente(conn):
    mid = _mensagem(conn)
    contrato_id = conn.execute("SELECT id FROM tb_contratos WHERE codigo = 'CTR-0042'").fetchone()[
        0
    ]
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, contrato_id, versao_citada, metodo,"
            " confianca, status, criado_em) VALUES (?, ?, 99, 'regra', 0.5, 'sugerido', ?)",
            (mid, contrato_id, AGORA),
        )
    conn.execute(
        "INSERT INTO tb_vinculos (mensagem_id, contrato_id, versao_citada, metodo,"
        " confianca, status, criado_em) VALUES (?, ?, NULL, 'regra', 0.5, 'sugerido', ?)",
        (mid, contrato_id, AGORA),
    )


def test_replace_em_vinculo_e_bloqueado(conn):
    mid = _mensagem(conn)
    vid = _vinculo(conn, mid)
    with pytest.raises(sqlite3.DatabaseError, match="so de acrescimo"):
        conn.execute(
            "INSERT OR REPLACE INTO tb_vinculos"
            " (id, mensagem_id, metodo, confianca, status, criado_em)"
            " VALUES (?, ?, 'regra', 1, 'confirmado', ?)",
            (vid, mid, AGORA),
        )


def test_justificativa_exige_uma_fonte(conn):
    cid = conn.execute("SELECT id FROM tb_contratos WHERE codigo = 'CTR-0042'").fetchone()[0]
    av = conn.execute(
        "INSERT INTO tb_avaliacoes_risco (contrato_id, calculado_em, probabilidade,"
        " passo1_resultado, versao_vigente, pesos_versao)"
        " VALUES (?, '2026-12-05T12:00:00-03:00', 0.5, 'igual', 3, '{}')",
        (cid,),
    ).lastrowid
    base = (
        "INSERT INTO tb_justificativas_risco (avaliacao_id, sinal, valor, peso,"
        " mensagem_id, consulta_lei_id, contrato_id, vinculo_id, acao_sugerida)"
        " VALUES (?, 'lei_alterada', 1, 1, ?, NULL, ?, NULL, 'revisar')"
    )
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(base, (av, None, None))
    with pytest.raises(sqlite3.IntegrityError):
        conn.execute(base, (av, 1, cid))
    conn.execute(base, (av, None, cid))


def test_banco_antigo_e_recusado(tmp_path):
    caminho = str(tmp_path / "antigo.db")
    antigo = sqlite3.connect(caminho)
    antigo.execute("CREATE TABLE pessoas (id INTEGER PRIMARY KEY)")
    antigo.commit()
    antigo.close()
    with pytest.raises(RuntimeError, match="formato antigo"):
        conectar(caminho)


# ---------- Consultas ----------

SP = ZoneInfo("America/Sao_Paulo")


def _pessoa(conn, nome):
    return conn.execute("SELECT id FROM tb_pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def _msg(mid, thread=None, anexos=None, hora=10):
    return MensagemBruta(
        message_id=mid,
        thread_id=thread or mid,
        in_reply_to=thread,
        remetente="ana@silva-adv.example",
        destinatarios=[Destinatario("equipe@silva-adv.example", "", "to", 0)],
        data=datetime(2026, 12, 4, hora, tzinfo=SP),
        assunto="SILVA ADVOGADOS - Decisão multa - Maria Souza",
        corpo_texto="Aprovado na v3",
        anexos=anexos or [],
    )


def _salvar(conn, mid, thread=None, versao=3, status="confirmado", codigo="CTR-0042", **kw):
    m = _msg(mid, thread, **kw)
    s = ResultadoSanitizacao(m.corpo_texto, False, False)
    msg_id = salvar_mensagem(conn, m, s, "decisao", escritorio_id=_escritorio(conn))
    ctr = contrato_por_codigo(conn, codigo, _escritorio(conn))["id"] if codigo else None
    v = VinculoNovo(ctr, versao, "regra", 1.0 if status == "confirmado" else 0.5, "v", status)
    return msg_id, salvar_vinculo(conn, msg_id, v)


def test_contratos_do_cliente(conn):
    esc = _escritorio(conn)
    assert [r["codigo"] for r in contratos_do_cliente(conn, "maria souza", esc)] == ["CTR-0042"]
    assert len(contratos_do_cliente(conn, "beta ltda", esc)) == 2
    assert contratos_do_cliente(conn, "ninguem", esc) == []
    assert contratos_do_cliente(conn, "maria souza", None) == []


def test_contrato_por_codigo(conn):
    esc = _escritorio(conn)
    assert contrato_por_codigo(conn, "ctr-0051", esc)["versao_vigente"] == 2
    assert contrato_por_codigo(conn, "CTR-9999", esc) is None
    outro = conn.execute(
        "INSERT INTO tb_escritorios (nome, dominio) VALUES ('OUTRO', 'outro.example')"
    ).lastrowid
    assert contrato_por_codigo(conn, "CTR-0042", outro) is None


def test_salvar_mensagem_idempotente_e_anexos(conn):
    m = _msg(
        "a@x",
        anexos=[AnexoMeta("c.pdf", "application/pdf", 10)],
    )
    s = ResultadoSanitizacao("t", True, False)
    mid = salvar_mensagem(conn, m, s, "decisao", escritorio_id=_escritorio(conn))
    assert mid is not None
    assert salvar_mensagem(conn, m, s, "decisao") is None
    row = conn.execute("SELECT * FROM tb_mensagens WHERE id = ?", (mid,)).fetchone()
    assert row["suspeita_injecao"] == 1 and row["data"] == "2026-12-04T10:00:00-03:00"
    assert conn.execute("SELECT COUNT(*) FROM tb_anexos_meta").fetchone()[0] == 1


def test_salvar_destinatarios_preserva_tipo_nome_ordem(conn):
    m = _msg("dest@x")
    m.destinatarios = [
        Destinatario("ana@x", "Ana", "to", 0),
        Destinatario("b@x", "B", "to", 1),
        Destinatario("c@x", "C", "cc", 2),
    ]
    mid = salvar_mensagem(
        conn,
        m,
        ResultadoSanitizacao("t", False, False),
        "decisao",
        escritorio_id=_escritorio(conn),
    )
    rows = conn.execute(
        "SELECT d.email, d.nome_exibicao, md.tipo, md.ordem"
        " FROM tb_mensagem_destinatarios md"
        " JOIN tb_destinatarios d ON d.id = md.destinatario_id"
        " WHERE md.mensagem_id = ? ORDER BY md.tipo, md.ordem",
        (mid,),
    ).fetchall()
    assert [tuple(r) for r in rows] == [
        ("c@x", "C", "cc", 2),
        ("ana@x", "Ana", "to", 0),
        ("b@x", "B", "to", 1),
    ]


def test_salvar_referencias_cria_norma_se_preciso(conn):
    mid, _ = _salvar(conn, "a@x")
    salvar_referencias(
        conn,
        mid,
        [RefLei("Código Civil", "413", "art. 413"), RefLei("CLT", "1", "art. 1")],
        _escritorio(conn),
    )
    assert conn.execute("SELECT COUNT(*) FROM tb_referencias_lei").fetchone()[0] == 2
    assert conn.execute("SELECT COUNT(*) FROM tb_normas").fetchone()[0] == 3


def test_acesso_por_pasta(conn):
    lucas, ana = _pessoa(conn, "Lucas"), _pessoa(conn, "Dra. Ana")
    esc = _escritorio(conn)
    c51, c42 = (
        contrato_por_codigo(conn, "CTR-0051", esc)["id"],
        contrato_por_codigo(conn, "CTR-0042", esc)["id"],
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
    esc = _escritorio(conn)
    _salvar(conn, "a@x", versao=3)
    _, v2 = _salvar(conn, "b@x", thread="a@x", versao=2, hora=11)
    _salvar(conn, "c@x", thread="a@x", versao=1, status="sugerido", hora=12)
    vig = vinculo_vigente_da_thread(conn, "a@x", esc)
    assert vig["id"] == v2 and vig["versao_citada"] == 2
    assert vinculo_vigente_da_thread(conn, "nada", esc) is None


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
            "SELECT pa.nome FROM tb_pessoa_pasta a JOIN tb_pastas pa ON pa.id = a.pasta_id"
            " JOIN tb_pessoas pe ON pe.id = a.pessoa_id WHERE pe.nome = ?",
            (nome,),
        )
    }


def test_pessoas_spinal(conn):
    assert _pastas(conn, "Rafa") == {"ALFA", "ESCRITORIO"}
    assert {"ALFA", "BETA", "GAMA", "ESCRITORIO"} <= _pastas(conn, "Helena Lins")
    assert ve_todas_as_pastas(conn, _pessoa(conn, "Dra. Ana"))
    assert not ve_todas_as_pastas(conn, _pessoa(conn, "Rafa"))
