"""Acesso ao banco. Isola o SQLite para que o schema possa ser trocado sem mexer no resto."""

import json
import secrets
import sqlite3
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from app.ingestao.assunto import normalizar_nome
from app.ingestao.modelos import AssuntoParseado, MensagemBruta, RefLei, VinculoNovo
from app.ingestao.sanitizacao import ResultadoSanitizacao

FUSO = ZoneInfo("America/Sao_Paulo")

SCHEMA = Path(__file__).with_name("schema.sql")


def conectar(caminho: str = ":memory:") -> sqlite3.Connection:
    conn = sqlite3.connect(caminho, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))
    return conn


def _id(conn: sqlite3.Connection, tabela: str, coluna: str, valor: str) -> int:
    return conn.execute(f"SELECT id FROM {tabela} WHERE {coluna} = ?", (valor,)).fetchone()[0]


def _dominio(email: str) -> str:
    return email.strip().lower().rpartition("@")[2]


def carregar_seed(conn: sqlite3.Connection, caminho: Path) -> None:
    """Carrega o seed sintético. Idempotente: pode rodar várias vezes."""
    seed = json.loads(Path(caminho).read_text(encoding="utf-8"))
    with conn:
        for chave, valor in seed.get("configuracao", {}).items():
            conn.execute(
                "INSERT OR IGNORE INTO configuracao (chave, valor) VALUES (?, ?)", (chave, valor)
            )
        for e in seed.get("escritorios", []):
            conn.execute(
                "INSERT OR IGNORE INTO escritorios (nome, dominio) VALUES (?, ?)",
                (e["nome"], e["dominio"].lower()),
            )
        for nome in seed["pastas"]:
            conn.execute("INSERT OR IGNORE INTO pastas (nome) VALUES (?)", (nome,))
        for p in seed["pessoas"]:
            conn.execute(
                "INSERT OR IGNORE INTO pessoas (nome, email, papel) VALUES (?, ?, ?)",
                (p["nome"], p["email"].lower(), p["papel"]),
            )
            pessoa_id = _id(conn, "pessoas", "email", p["email"].lower())
            conn.execute(
                "UPDATE pessoas SET escritorio_id ="
                " (SELECT id FROM escritorios WHERE dominio = ?) WHERE id = ?",
                (_dominio(p["email"]), pessoa_id),
            )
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


def _agora() -> str:
    return datetime.now(FUSO).isoformat(timespec="microseconds")


# ---------- Contratos ----------


def contratos_do_cliente(conn: sqlite3.Connection, nome_normalizado: str) -> list[sqlite3.Row]:
    return conn.execute(
        "SELECT c.* FROM contratos c JOIN clientes cl ON cl.id = c.cliente_id"
        " WHERE cl.nome_normalizado = ? ORDER BY c.codigo",
        (nome_normalizado,),
    ).fetchall()


def contrato_por_codigo(conn: sqlite3.Connection, codigo: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT * FROM contratos WHERE codigo = ?", (codigo.strip().upper(),)
    ).fetchone()


def versao_existe(conn: sqlite3.Connection, contrato_id: int, versao: int) -> bool:
    return (
        conn.execute(
            "SELECT 1 FROM versoes_contrato WHERE contrato_id = ? AND versao = ?",
            (contrato_id, versao),
        ).fetchone()
        is not None
    )


# ---------- Escrita (vínculos são só de acréscimo) ----------


def salvar_mensagem(
    conn: sqlite3.Connection,
    m: MensagemBruta,
    s: ResultadoSanitizacao,
    natureza: str,
    assunto: AssuntoParseado | None = None,
) -> int | None:
    """Grava a mensagem e os metadados dos anexos. `None` se o message_id já existe."""
    with conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO mensagens (fonte, message_id, thread_id, in_reply_to,"
            " remetente, destinatarios, data, assunto, assunto_tipo, assunto_cliente,"
            " corpo_texto, natureza, truncado, suspeita_injecao, coletado_em)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                m.fonte,
                m.message_id,
                m.thread_id,
                m.in_reply_to,
                m.remetente.lower(),
                json.dumps(m.destinatarios),
                m.data.astimezone(FUSO).isoformat(),
                m.assunto,
                assunto.tipo if assunto else None,
                assunto.cliente if assunto else None,
                s.texto,
                natureza,
                int(s.truncado),
                int(s.suspeita_injecao),
                _agora(),
            ),
        )
        if cur.rowcount == 0:
            return None
        for a in m.anexos:
            conn.execute(
                "INSERT INTO anexos_meta (mensagem_id, nome, tipo_mime, tamanho_bytes)"
                " VALUES (?, ?, ?, ?)",
                (cur.lastrowid, a.nome, a.tipo_mime, a.tamanho_bytes),
            )
    return cur.lastrowid


def salvar_vinculo(
    conn: sqlite3.Connection,
    mensagem_id: int,
    v: VinculoNovo,
    confirmado_por: int | None = None,
) -> int:
    with conn:
        return conn.execute(
            "INSERT INTO vinculos (mensagem_id, contrato_id, versao_citada, metodo, confianca,"
            " trecho, status, confirmado_por, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                mensagem_id,
                v.contrato_id,
                v.versao_citada,
                v.metodo,
                v.confianca,
                v.trecho,
                v.status,
                confirmado_por,
                _agora(),
            ),
        ).lastrowid


def salvar_referencias(conn: sqlite3.Connection, mensagem_id: int, refs: list[RefLei]) -> None:
    with conn:
        for r in refs:
            conn.execute("INSERT OR IGNORE INTO normas (nome) VALUES (?)", (r.norma,))
            conn.execute(
                "INSERT INTO referencias_lei (mensagem_id, norma_id, artigo, trecho)"
                " VALUES (?, ?, ?, ?)",
                (mensagem_id, _id(conn, "normas", "nome", r.norma), r.artigo, r.trecho),
            )


# ---------- Leitura ----------

_VINCULO = (
    "SELECT v.*, c.codigo AS contrato FROM vinculos v LEFT JOIN contratos c ON c.id = v.contrato_id"
)


def vinculo_vigente_da_thread(conn: sqlite3.Connection, thread_id: str) -> sqlite3.Row | None:
    """O vínculo confirmado mais recente da thread prevalece."""
    return conn.execute(
        _VINCULO + " JOIN mensagens m ON m.id = v.mensagem_id"
        " WHERE m.thread_id = ? AND v.status = 'confirmado'"
        " ORDER BY v.criado_em DESC, v.id DESC LIMIT 1",
        (thread_id,),
    ).fetchone()


def vinculo_por_id(conn: sqlite3.Connection, vinculo_id: int) -> dict | None:
    return _vinculo_dict(conn.execute(_VINCULO + " WHERE v.id = ?", (vinculo_id,)).fetchone())


def _vinculo_atual(conn: sqlite3.Connection, mensagem_id: int) -> sqlite3.Row | None:
    return conn.execute(
        _VINCULO + " WHERE v.mensagem_id = ? ORDER BY v.id DESC LIMIT 1", (mensagem_id,)
    ).fetchone()


def _vinculo_dict(v: sqlite3.Row | None) -> dict | None:
    if v is None:
        return None
    campos = ("id", "contrato", "versao_citada", "metodo", "confianca", "trecho", "status")
    return {k: v[k] for k in (*campos, "criado_em")}


def _mensagem_dict(conn: sqlite3.Connection, m: sqlite3.Row) -> dict:
    anexos = conn.execute(
        "SELECT nome, tipo_mime, tamanho_bytes FROM anexos_meta WHERE mensagem_id = ?", (m["id"],)
    ).fetchall()
    refs = conn.execute(
        "SELECT n.nome AS norma, r.artigo, r.trecho FROM referencias_lei r"
        " JOIN normas n ON n.id = r.norma_id WHERE r.mensagem_id = ?",
        (m["id"],),
    ).fetchall()
    return {
        "id": m["id"],
        "message_id": m["message_id"],
        "thread_id": m["thread_id"],
        "data": m["data"],
        "remetente": m["remetente"],
        "assunto": m["assunto"],
        "corpo_texto": m["corpo_texto"],
        "natureza": m["natureza"],
        "anexos": [dict(a) for a in anexos],
        "suspeita_injecao": bool(m["suspeita_injecao"]),
        "truncado": bool(m["truncado"]),
        "vinculo": _vinculo_dict(_vinculo_atual(conn, m["id"])),
        "referencias_lei": [dict(r) for r in refs],
    }


def pode_ver_contrato(conn: sqlite3.Connection, pessoa_id: int, contrato_id: int) -> bool:
    return (
        conn.execute(
            "SELECT 1 FROM contratos c JOIN acessos a ON a.pasta_id = c.pasta_id"
            " WHERE c.id = ? AND a.pessoa_id = ?",
            (contrato_id, pessoa_id),
        ).fetchone()
        is not None
    )


def pastas_da_pessoa(conn: sqlite3.Connection, pessoa_id: int) -> list[str] | None:
    """Nomes das pastas da pessoa; None se a pessoa não existe."""
    if conn.execute("SELECT 1 FROM pessoas WHERE id = ?", (pessoa_id,)).fetchone() is None:
        return None
    return [
        r[0]
        for r in conn.execute(
            "SELECT p.nome FROM acessos a JOIN pastas p ON p.id = a.pasta_id"
            " WHERE a.pessoa_id = ? ORDER BY p.nome",
            (pessoa_id,),
        )
    ]


def ve_todas_as_pastas(conn: sqlite3.Connection, pessoa_id: int) -> bool:
    faltando = conn.execute(
        "SELECT COUNT(*) FROM pastas p WHERE NOT EXISTS"
        " (SELECT 1 FROM acessos a WHERE a.pasta_id = p.id AND a.pessoa_id = ?)",
        (pessoa_id,),
    ).fetchone()[0]
    existe = conn.execute("SELECT 1 FROM pessoas WHERE id = ?", (pessoa_id,)).fetchone()
    return existe is not None and faltando == 0


_ULTIMO_VINCULO = "(SELECT MAX(id) FROM vinculos WHERE mensagem_id = m.id)"


def contexto(conn: sqlite3.Connection, contrato_codigo: str, pessoa_id: int) -> dict:
    """Mensagens ligadas ao contrato, respeitando o acesso por pasta."""
    c = contrato_por_codigo(conn, contrato_codigo)
    if c is None:
        raise LookupError(contrato_codigo)
    if not pode_ver_contrato(conn, pessoa_id, c["id"]):
        raise PermissionError(contrato_codigo)
    msgs = conn.execute(
        f"SELECT m.* FROM mensagens m JOIN vinculos v ON v.id = {_ULTIMO_VINCULO}"
        " WHERE v.contrato_id = ? ORDER BY m.data, m.id",
        (c["id"],),
    ).fetchall()
    vigente = conn.execute(
        _VINCULO + " WHERE v.contrato_id = ? AND v.status = 'confirmado'"
        " ORDER BY v.criado_em DESC, v.id DESC LIMIT 1",
        (c["id"],),
    ).fetchone()
    return {
        "contrato": c["codigo"],
        "versao_vigente": c["versao_vigente"],
        "mensagens": [_mensagem_dict(conn, m) for m in msgs],
        "vinculo_vigente": _vinculo_dict(vigente),
    }


def fila_revisao(conn: sqlite3.Connection, pessoa_id: int) -> list[dict]:
    """Mensagens cujo vínculo atual não está confirmado. Só para quem vê todas as pastas."""
    if not ve_todas_as_pastas(conn, pessoa_id):
        raise PermissionError("revisao")
    msgs = conn.execute(
        f"SELECT m.* FROM mensagens m JOIN vinculos v ON v.id = {_ULTIMO_VINCULO}"
        " WHERE v.status <> 'confirmado' ORDER BY m.data, m.id"
    ).fetchall()
    return [_mensagem_dict(conn, m) for m in msgs]


# ---------- Sessão: nome do sistema e do escritório, sempre lidos do banco ----------


def sistema_nome(conn: sqlite3.Connection) -> str:
    r = conn.execute("SELECT valor FROM configuracao WHERE chave = 'sistema_nome'").fetchone()
    return r[0] if r else "Spinal"


def escritorio_da_pessoa(conn: sqlite3.Connection, pessoa_id: int) -> str | None:
    """Nome do escritório da pessoa; None se a pessoa não existe ou não tem escritório."""
    r = conn.execute(
        "SELECT e.nome FROM pessoas p JOIN escritorios e ON e.id = p.escritorio_id WHERE p.id = ?",
        (pessoa_id,),
    ).fetchone()
    return r[0] if r else None


def escritorios(conn: sqlite3.Connection) -> list[str]:
    return [r[0] for r in conn.execute("SELECT nome FROM escritorios ORDER BY id")]


def pessoa_por_email(conn: sqlite3.Connection, email: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT id, nome, papel FROM pessoas WHERE email = ?", (email.strip().lower(),)
    ).fetchone()


def criar_sessao(conn: sqlite3.Connection, pessoa_id: int) -> str:
    token = secrets.token_urlsafe(32)
    with conn:
        conn.execute("INSERT INTO sessoes (token, pessoa_id) VALUES (?, ?)", (token, pessoa_id))
    return token


def pessoa_da_sessao(conn: sqlite3.Connection, token: str) -> int | None:
    r = conn.execute("SELECT pessoa_id FROM sessoes WHERE token = ?", (token,)).fetchone()
    return r[0] if r else None
