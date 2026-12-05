"""Nome do sistema e do escritório vêm do banco, lidos a cada requisição (sem .env, sem restart)."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import db, main
from app.db import carregar_seed, conectar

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
    nomes = [r[0] for r in conn.execute("SELECT nome FROM pessoas ORDER BY id")]
    assert nomes == ["Dra. Ana", "Lucas", "Helena Lins", "Paulo Moraes", "Rafa"]


def test_escritorio_vem_do_dominio_do_email(api):
    _, conn = api
    assert db.escritorio_da_pessoa(conn, 1) == "SILVA ADVOGADOS"
    assert db.escritorio_da_pessoa(conn, 3) == "LINS & MORAES"
    assert db.escritorio_da_pessoa(conn, 99) is None


def test_sistema(api):
    c, conn = api
    assert c.get("/sistema").json() == {"nome": "Spinal"}
    conn.execute("UPDATE configuracao SET valor = 'Spinal Pro' WHERE chave = 'sistema_nome'")
    assert c.get("/sistema").json() == {"nome": "Spinal Pro"}  # sem reiniciar a API


def test_sessao_por_email(api):
    c, _ = api
    r = c.post("/sessao", json={"email": "  Helena.Lins@LinsMoraes.example "})
    assert r.status_code == 200
    assert r.json() == {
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
        "UPDATE escritorios SET nome = 'LINS MORAES ADVOGADOS' WHERE nome = 'LINS & MORAES'"
    )
    r = c.post("/sessao", json={"email": "rafa@linsmoraes.example"})
    assert r.json()["escritorio"] == "LINS MORAES ADVOGADOS"
    assert r.json()["pastas"] == ["ALFA", "ESCRITORIO"]  # o login não muda o acesso


def test_sessao_email_desconhecido(api):
    assert api[0].post("/sessao", json={"email": "ninguem@x.example"}).status_code == 401


def test_sincronizar_usa_o_escritorio_de_quem_esta_logado(api):
    c, conn = api
    # Os e-mails das fixtures são "SILVA ADVOGADOS - ...": para a Ana, o assunto é do escritório.
    ana = c.post("/sincronizar", params={"origem": "eml", "pessoa": 1}).json()
    assert ana["novas"] == 5 and ana["sem_vinculo"] == 1
    assert _assuntos_lidos(conn) > 0


def test_sincronizar_de_outro_escritorio_nao_le_o_assunto(api):
    c, conn = api
    # Para a Helena (LINS & MORAES), nenhum assunto é do escritório dela.
    helena = c.post("/sincronizar", params={"origem": "eml", "pessoa": 3}).json()
    assert helena["novas"] == 5
    assert _assuntos_lidos(conn) == 0


def _assuntos_lidos(conn) -> int:
    return conn.execute(
        "SELECT COUNT(*) FROM mensagens WHERE assunto_cliente IS NOT NULL"
    ).fetchone()[0]


def test_sincronizar_pessoa_desconhecida(api):
    assert api[0].post("/sincronizar", params={"origem": "eml", "pessoa": 99}).status_code == 403


def test_sincronizar_exige_pessoa(api):
    assert api[0].post("/sincronizar", params={"origem": "eml"}).status_code == 422


def test_sincronizar_pessoa_sem_escritorio(api):
    c, conn = api
    conn.execute(
        "INSERT INTO pessoas (nome, email, papel) VALUES ('Avulso', 'a@b.example', 'admin')"
    )
    pid = conn.execute("SELECT id FROM pessoas WHERE email = 'a@b.example'").fetchone()[0]
    assert c.post("/sincronizar", params={"origem": "eml", "pessoa": pid}).status_code == 409
