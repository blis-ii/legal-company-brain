"""Nome do sistema e do escritório vêm do banco, lidos a cada requisição (sem .env, sem restart)."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import db, main
from app.db import carregar_seed, conectar
from tests.conftest import entrar

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def api():
    conn = conectar()
    carregar_seed(conn, main.SEED)
    main.app.dependency_overrides[main.get_conn] = lambda: conn
    main.app.dependency_overrides[main.get_pasta_emails] = lambda: FIXTURES
    yield TestClient(main.app), conn
    main.app.dependency_overrides.clear()


def test_ids_das_pessoas_da_demo_nao_mudam(api):
    _, conn = api
    nomes = [r[0] for r in conn.execute("SELECT nome FROM tb_pessoas ORDER BY id")]
    assert nomes == ["Dra. Ana", "Lucas", "Helena Lins", "Paulo Moraes", "Rafa"]


def test_escritorio_vem_do_dominio_do_email(api):
    _, conn = api
    assert db.escritorio_da_pessoa(conn, 1) == "SILVA ADVOGADOS"
    assert db.escritorio_da_pessoa(conn, 3) == "LINS & MORAES"
    assert db.escritorio_da_pessoa(conn, 99) is None


def test_sistema(api):
    c, conn = api
    assert c.get("/sistema").json() == {"nome": "Spinal"}
    conn.execute("UPDATE tb_configuracao SET valor = 'Spinal Pro' WHERE chave = 'sistema_nome'")
    assert c.get("/sistema").json() == {"nome": "Spinal Pro"}  # sem reiniciar a API


def test_sessao_por_email(api):
    c, _ = api
    r = c.post("/sessao", json={"email": "  Helena.Lins@LinsMoraes.example "})
    assert r.status_code == 200
    corpo = r.json()
    assert len(corpo.pop("token")) >= 32
    assert corpo == {
        "pessoa": 3,
        "nome": "Helena Lins",
        "papel": "advogado",
        "escritorio": "LINS & MORAES",
        "sistema": "Spinal",
        "pastas": ["ALFA", "BETA", "ESCRITORIO", "Empresarial", "GAMA", "Imobiliário"],
    }


def test_sessao_reflete_troca_de_nome_no_banco(api):
    c, conn = api
    conn.execute(
        "UPDATE tb_escritorios SET nome = 'LINS MORAES ADVOGADOS' WHERE nome = 'LINS & MORAES'"
    )
    r = c.post("/sessao", json={"email": "rafa@linsmoraes.example"})
    assert r.json()["escritorio"] == "LINS MORAES ADVOGADOS"
    assert r.json()["pastas"] == ["ALFA", "ESCRITORIO"]  # o login não muda o acesso


def test_sessao_email_desconhecido(api):
    assert api[0].post("/sessao", json={"email": "ninguem@x.example"}).status_code == 401


def test_sincronizar_usa_o_escritorio_de_quem_esta_logado(api):
    c, conn = api
    # Os e-mails das fixtures são "SILVA ADVOGADOS - ...": para a Ana, o assunto é do escritório.
    ana = c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 1)).json()
    assert ana["novas"] == 5 and ana["sem_vinculo"] == 1
    assert _assuntos_lidos(conn) > 0


def test_sincronizar_de_outro_escritorio_nao_le_o_assunto(api):
    c, conn = api
    # Para a Helena (LINS & MORAES), nenhum assunto é do escritório dela.
    helena = c.post("/sincronizar?origem=eml", headers=entrar(c, conn, 3)).json()
    assert helena["novas"] == 5
    assert _assuntos_lidos(conn) == 0


def _assuntos_lidos(conn) -> int:
    return conn.execute(
        "SELECT COUNT(*) FROM tb_mensagens WHERE assunto_cliente IS NOT NULL"
    ).fetchone()[0]


def test_sincronizar_token_desconhecido(api):
    ruim = {"Authorization": "Bearer nao-existe"}
    assert api[0].post("/sincronizar?origem=eml", headers=ruim).status_code == 401


def test_sincronizar_exige_login(api):
    # "pessoa" na query não vale nada sem o token da sessão
    assert api[0].post("/sincronizar?origem=eml&pessoa=1").status_code == 401


def test_sincronizar_pessoa_sem_escritorio(api):
    c, conn = api
    conn.execute(
        "INSERT INTO tb_pessoas (nome, email, papel) VALUES ('Avulso', 'a@b.example', 'admin')"
    )
    pid = conn.execute("SELECT id FROM tb_pessoas WHERE email = 'a@b.example'").fetchone()[0]
    assert c.post("/sincronizar?origem=eml", headers=entrar(c, conn, pid)).status_code == 409
