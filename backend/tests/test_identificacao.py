from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from app.db import carregar_seed, conectar, salvar_mensagem, salvar_vinculo
from app.ingestao.assunto import parse_assunto
from app.ingestao.identificacao import classificar_natureza, identificar
from app.ingestao.modelos import MensagemBruta
from app.ingestao.sanitizacao import ResultadoSanitizacao

SEED = Path(__file__).resolve().parents[2] / "data" / "seed.json"
E = "SILVA ADVOGADOS"


@pytest.fixture
def conn():
    c = conectar()
    carregar_seed(c, SEED)
    return c


def _escritorio(conn):
    return conn.execute("SELECT id FROM tb_escritorios WHERE nome = ?", (E,)).fetchone()[0]


def _m(corpo, assunto, mid="m1@x", thread=None):
    return MensagemBruta(
        message_id=mid,
        thread_id=thread or mid,
        in_reply_to=thread,
        remetente="ana@silva-adv.example",
        destinatarios=[],
        data=datetime(2026, 12, 4, 10, tzinfo=ZoneInfo("America/Sao_Paulo")),
        assunto=assunto,
        corpo_texto=corpo,
    )


def _id(conn, m):
    v = identificar(conn, m, parse_assunto(m.assunto, E), _escritorio(conn))
    codigo = None
    if v.contrato_id is not None:
        codigo = conn.execute(
            "SELECT codigo FROM tb_contratos WHERE id = ?", (v.contrato_id,)
        ).fetchone()[0]
    return v, (codigo, v.versao_citada, v.metodo, v.status)


def test_regra_cliente_unico_e_versao(conn):
    v, r = _id(conn, _m("Aprovada multa de 5% para a v3", f"{E} - Decisão multa - Maria Souza"))
    assert r == ("CTR-0042", 3, "regra", "confirmado")
    assert v.confianca == 1.0 and "v3" in v.trecho


def test_versao_por_extenso_usa_a_ultima(conn):
    m = _m("Era a versão 1, agora vale a versão 2.", f"{E} - Decisão - Maria Souza")
    assert _id(conn, m)[1] == ("CTR-0042", 2, "regra", "confirmado")


def test_cliente_com_dois_contratos_sem_codigo(conn):
    v, r = _id(conn, _m("aprovado na v1", f"{E} - Decisão - Beta Ltda"))
    assert v.contrato_id is None and r[1] == 1 and r[3] == "sugerido"
    assert v.confianca == 0.5


def test_codigo_desempata(conn):
    _, r = _id(conn, _m("CTR-0061 aprovado v1", f"{E} - Decisão - Beta Ltda"))
    assert r == ("CTR-0061", 1, "regra", "confirmado")


def test_contrato_sem_versao_e_sugerido(conn):
    _, r = _id(conn, _m("Aprovado.", f"{E} - Decisão - Maria Souza"))
    assert r == ("CTR-0042", None, "regra", "sugerido")


def test_thread_completa_a_regra(conn):
    original = _m("CTR-0042 v3 aprovado", f"{E} - Decisão - Maria Souza")
    mid = salvar_mensagem(
        conn,
        original,
        ResultadoSanitizacao(original.corpo_texto, False, False),
        "decisao",
        escritorio_id=_escritorio(conn),
    )
    v, _ = _id(conn, original)
    salvar_vinculo(conn, mid, v)
    resposta = _m("na verdade era da v2", "Assunto qualquer", mid="m2@x", thread="m1@x")
    assert _id(conn, resposta)[1] == ("CTR-0042", 2, "regra+thread", "confirmado")


def test_so_thread(conn):
    original = _m("CTR-0042 v3 aprovado", f"{E} - Decisão - Maria Souza")
    mid = salvar_mensagem(
        conn,
        original,
        ResultadoSanitizacao(original.corpo_texto, False, False),
        "decisao",
        escritorio_id=_escritorio(conn),
    )
    salvar_vinculo(conn, mid, _id(conn, original)[0])
    resposta = _m("ok, obrigado", "Assunto qualquer", mid="m2@x", thread="m1@x")
    assert _id(conn, resposta)[1] == ("CTR-0042", 3, "thread", "confirmado")


def test_sem_vinculo(conn):
    v, r = _id(conn, _m("Prazo prorrogado.", f"{E} - Decisão prazo - Carlos Pereira"))
    assert r == (None, None, "regra", "sem_vinculo") and v.confianca == 0.0


def test_classificar_natureza():
    assert classificar_natureza("Aprovado, de acordo.", None) == "decisao"
    assert classificar_natureza("Podemos reduzir a multa?", None) == "em_discussao"
    assert classificar_natureza("Segue em anexo.", None) == "indefinida"
    assert classificar_natureza("Aprovado? Podemos avaliar", None) == "indefinida"


def test_assunto_decisao_desempata():
    a = parse_assunto(f"{E} - Decisão multa - Maria Souza", E)
    assert classificar_natureza("Aprovado? Podemos avaliar", a) == "decisao"


def test_versao_inexistente_nao_e_confirmada(conn):
    v, r = _id(conn, _m("Aprovado na v9", f"{E} - Decisão - Maria Souza"))
    assert r == ("CTR-0042", None, "regra", "sugerido") and v.confianca == 0.5
    assert "v9" in v.trecho
