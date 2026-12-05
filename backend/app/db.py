"""Acesso ao banco. Isola o SQLite para que o schema possa ser trocado sem mexer no resto."""

import json
import sqlite3
from pathlib import Path

from app.ingestao.assunto import normalizar_nome

SCHEMA = Path(__file__).with_name("schema.sql")


def conectar(caminho: str = ":memory:") -> sqlite3.Connection:
    conn = sqlite3.connect(caminho, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))
    return conn


def _id(conn: sqlite3.Connection, tabela: str, coluna: str, valor: str) -> int:
    return conn.execute(f"SELECT id FROM {tabela} WHERE {coluna} = ?", (valor,)).fetchone()[0]


def carregar_seed(conn: sqlite3.Connection, caminho: Path) -> None:
    """Carrega o seed sintético. Idempotente: pode rodar várias vezes."""
    seed = json.loads(Path(caminho).read_text(encoding="utf-8"))
    with conn:
        for nome in seed["pastas"]:
            conn.execute("INSERT OR IGNORE INTO pastas (nome) VALUES (?)", (nome,))
        for p in seed["pessoas"]:
            conn.execute(
                "INSERT OR IGNORE INTO pessoas (nome, email, papel) VALUES (?, ?, ?)",
                (p["nome"], p["email"].lower(), p["papel"]),
            )
            pessoa_id = _id(conn, "pessoas", "email", p["email"].lower())
            for pasta in p["pastas"]:
                conn.execute(
                    "INSERT OR IGNORE INTO acessos (pessoa_id, pasta_id) VALUES (?, ?)",
                    (pessoa_id, _id(conn, "pastas", "nome", pasta)),
                )
        for nome in seed["clientes"]:
            conn.execute(
                "INSERT OR IGNORE INTO clientes (nome, nome_normalizado) VALUES (?, ?)",
                (nome, normalizar_nome(nome)),
            )
        for c in seed["contratos"]:
            versao, desde = max(c["versoes"])
            conn.execute(
                "INSERT OR IGNORE INTO contratos"
                " (pasta_id, cliente_id, codigo, versao_vigente, vigente_desde)"
                " VALUES (?, ?, ?, ?, ?)",
                (
                    _id(conn, "pastas", "nome", c["pasta"]),
                    _id(conn, "clientes", "nome_normalizado", normalizar_nome(c["cliente"])),
                    c["codigo"].upper(),
                    versao,
                    desde,
                ),
            )
            contrato_id = _id(conn, "contratos", "codigo", c["codigo"].upper())
            for v, d in c["versoes"]:
                conn.execute(
                    "INSERT OR IGNORE INTO versoes_contrato (contrato_id, versao, vigente_desde)"
                    " VALUES (?, ?, ?)",
                    (contrato_id, v, d),
                )
        for n in seed.get("normas", []):
            conn.execute(
                "INSERT OR IGNORE INTO normas (nome, url) VALUES (?, ?)", (n["nome"], n.get("url"))
            )
