import re
from pathlib import Path

import pytest

from app import db
from app.agente.busca import Trecho
from app.agente.contexto import carregar_grade, montar_contexto

RAIZ = Path(__file__).resolve().parents[2]
SEED = RAIZ / "data" / "seed.json"
GRADE = RAIZ / "data" / "spinal" / "grade.json"


@pytest.fixture
def conn():
    c = db.conectar()
    db.carregar_seed(c, SEED)
    return c


@pytest.fixture
def grade() -> dict:
    return carregar_grade(GRADE)


def _pessoa(conn, nome: str) -> int:
    return conn.execute("SELECT id FROM tb_pessoas WHERE nome = ?", (nome,)).fetchone()[0]


def _t(doc_id: str, tipo: str, pasta: str, contrato: str = "") -> Trecho:
    return Trecho(
        doc_id, tipo, pasta, f"{doc_id} título", "cl. 1.1", "", "", "texto", 0.9, False, contrato
    )


class Falso:
    def __init__(self, *trechos: Trecho):
        self.trechos = list(trechos)
        self.pastas: list[str] | None = None

    def buscar(self, pergunta, pastas, limite=8):
        self.pastas = pastas
        return list(self.trechos)


def test_pastas_da_pessoa(conn):
    assert set(db.pastas_da_pessoa(conn, _pessoa(conn, "Rafa"))) == {"ALFA", "ESCRITORIO"}
    assert db.pastas_da_pessoa(conn, 999) is None


def test_busca_recebe_as_pastas_da_pessoa(conn, grade):
    b = Falso()
    montar_contexto(conn, b, grade, "x", _pessoa(conn, "Rafa"))
    assert set(b.pastas) == {"ALFA", "ESCRITORIO"}


def test_conferencia_dupla(conn, grade):
    b = Falso(_t("email_04_E4", "email", "BETA"), _t("C3", "contrato", "ALFA", "C3"))
    ctx = montar_contexto(conn, b, grade, "teto da Frio Sul", _pessoa(conn, "Rafa"))
    assert [t.doc_id for t in ctx.trechos] == ["C3"]


def test_fato_da_celula(conn, grade):
    b = Falso(_t("C2", "contrato", "ALFA", "C2"), _t("P2", "playbook", "ESCRITORIO"))
    ctx = montar_contexto(conn, b, grade, "juros Embalix", _pessoa(conn, "Helena Lins"))
    fato = next(f for f in ctx.fatos if f.titulo == "Grade de vigência, C2 × P2")
    assert "Lei 14.905/2024" in fato.texto
    assert "alerta de vigência" in fato.texto
    assert "E3" in fato.texto


def test_fato_de_email_pelo_contrato(conn, grade):
    b = Falso(_t("email_05_E5", "email", "ALFA", "C4"), _t("P4", "playbook", "ESCRITORIO"))
    ctx = montar_contexto(conn, b, grade, "incidente DataGuard", _pessoa(conn, "Helena Lins"))
    fato = next(f for f in ctx.fatos if f.titulo == "Grade de vigência, C4 × P4")
    assert "expirou" in fato.texto


def test_fato_so_com_contrato(conn, grade):
    b = Falso(_t("C4", "contrato", "ALFA", "C4"))
    ctx = montar_contexto(conn, b, grade, "DataGuard", _pessoa(conn, "Helena Lins"))
    celulas = [f for f in ctx.fatos if f.titulo.startswith("Grade de vigência, C4 ×")]
    assert 1 <= len(celulas) <= 3


def test_fato_da_posicao(conn, grade):
    b = Falso(_t("P6", "playbook", "ESCRITORIO"), _t("P2", "playbook", "ESCRITORIO"))
    ctx = montar_contexto(conn, b, grade, "assinatura", _pessoa(conn, "Rafa"))
    p6 = next(f for f in ctx.fatos if f.titulo == "Vigência da posição P6")
    p2 = next(f for f in ctx.fatos if f.titulo == "Vigência da posição P2")
    assert "nenhuma alteração legal" in p6.texto
    assert "Lei 14.905/2024" in p2.texto


def test_fato_de_contrato_proibido_nao_entra(conn, grade):
    conn.execute(
        "INSERT INTO tb_pessoas (nome, email, papel)"
        " VALUES ('Só Beta', 'beta@x.example', 'estagiario')"
    )
    pid = _pessoa(conn, "Só Beta")
    beta = conn.execute("SELECT id FROM tb_pastas WHERE nome = 'BETA'").fetchone()[0]
    conn.execute("INSERT INTO tb_pessoa_pasta (pessoa_id, pasta_id) VALUES (?, ?)", (pid, beta))
    b = Falso(_t("C2", "contrato", "ALFA", "C2"), _t("email_04_E4", "email", "BETA"))
    ctx = montar_contexto(conn, b, grade, "teto", pid)
    assert [t.doc_id for t in ctx.trechos] == ["email_04_E4"]
    assert ctx.fatos == []


def test_pessoa_inexistente_erro(conn, grade):
    with pytest.raises(PermissionError):
        montar_contexto(conn, Falso(), grade, "x", 999)


PROIBIDOS = ("BETA", "GAMA", "E4", "E6")


def test_notas_nao_vazam_excecao_de_outra_pasta(conn, grade):
    b = Falso(
        _t("P1", "playbook", "ESCRITORIO"),
        _t("C6", "contrato", "ALFA", "C6"),
        _t("C3", "contrato", "ALFA", "C3"),
    )
    ctx = montar_contexto(conn, b, grade, "teto Pixel", _pessoa(conn, "Rafa"))
    assert ctx.fatos, "precisa haver fato de C6 × P1 para o teste valer"
    for f in ctx.fatos:
        assert not any(re.search(rf"\b{p}\b", f.texto) for p in PROIBIDOS), f.texto


def test_helena_ve_as_notas_completas(conn, grade):
    b = Falso(_t("P1", "playbook", "ESCRITORIO"), _t("C6", "contrato", "ALFA", "C6"))
    ctx = montar_contexto(conn, b, grade, "teto Pixel", _pessoa(conn, "Helena Lins"))
    assert any("BETA" in f.texto for f in ctx.fatos)


def test_pergunta_escolhe_a_celula_certa(conn, grade):
    # A busca trouxe juros (C2), mas a pergunta é sobre incidente da Embalix: vale C2 × P4.
    b = Falso(_t("C2", "contrato", "ALFA", "C2"), _t("email_03_E3", "email", "ALFA", "C2"))
    pergunta = "Qual o prazo de comunicação de incidente no contrato da Embalix?"
    ctx = montar_contexto(conn, b, grade, pergunta, _pessoa(conn, "Helena Lins"))
    titulos = [f.titulo for f in ctx.fatos]
    assert "Grade de vigência, C2 × P4" in titulos
    assert "Grade de vigência, C2 × P2" not in titulos
    assert ctx.abster  # a regra diz que não há cláusula: abstenção


def test_pergunta_com_clausula_nao_abstem(conn, grade):
    b = Falso(_t("C4", "contrato", "ALFA", "C4"))
    pergunta = "O prazo de incidente da DataGuard está coberto por exceção?"
    ctx = montar_contexto(conn, b, grade, pergunta, _pessoa(conn, "Helena Lins"))
    fato = next(f for f in ctx.fatos if f.titulo == "Grade de vigência, C4 × P4")
    assert "expirou" in fato.texto
    assert not ctx.abster
    assert all("× P1" not in f.titulo for f in ctx.fatos)


def test_contrato_nomeado_de_outra_pasta_nao_vaza(conn, grade):
    pid = _pessoa(conn, "Rafa")  # só ALFA e ESCRITORIO
    grade = {
        **grade,
        "pasta_do_contrato": {**grade["pasta_do_contrato"], "C9": "BETA"},
        "apelidos": {**grade["apelidos"], "C9": "Fornecedora X"},
        "celulas": grade["celulas"]
        + [{"contrato": "C9", "posicao": "P4", "status": "nao_localizado"}],
    }
    ctx = montar_contexto(conn, Falso(), grade, "incidente da Fornecedora X", pid)
    assert all("C9" not in f.titulo for f in ctx.fatos)


def _tx(doc_id, contrato, local, texto, score):
    return Trecho(
        doc_id, "contrato", "ALFA", f"{doc_id} título", local, "", "", texto, score, False, contrato
    )


def test_busca_reordena_por_palavras_e_contrato_citado(conn, grade):
    ruido = [
        _tx("C3", "C3", f"cl. 1.{i}", "Disposições gerais do contrato.", 0.9) for i in range(12)
    ]
    certo = _tx("C5", "C5", "cl. 5.1", "Correção monetária pelo índice IPCA.", 0.3)
    b = Falso(*ruido, certo)
    ctx = montar_contexto(
        conn,
        b,
        grade,
        "Qual índice de correção o contrato da Grão Bom usa?",
        _pessoa(conn, "Helena Lins"),
    )
    assert ctx.trechos[0] == certo
    assert len(ctx.trechos) <= 8


def test_busca_pede_mais_candidatos(conn, grade):
    class Conta(Falso):
        def buscar(self, pergunta, pastas, limite=8):
            self.limite = limite
            return []

    b = Conta()
    montar_contexto(conn, b, grade, "x", _pessoa(conn, "Rafa"))
    assert b.limite > 8


def test_pergunta_de_excecao_puxa_os_emails(conn, grade):
    ruido = [_tx("C3", "C3", f"cl. 1.{i}", "Vencimento das faturas.", 0.5) for i in range(10)]
    email = Trecho(
        "email_01_E1", "email", "ALFA", "E-mail", "e-mail", "", "", "Aprovo por 12 meses.", 0.3
    )
    ctx = montar_contexto(
        conn,
        Falso(*ruido, email),
        grade,
        "Qual exceção vence nos próximos 60 dias?",
        _pessoa(conn, "Helena Lins"),
    )
    assert email in ctx.trechos
