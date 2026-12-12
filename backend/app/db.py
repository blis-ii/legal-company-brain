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
    tabelas = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if "pessoas" in tabelas and "tb_pessoas" not in tabelas:
        conn.close()
        raise RuntimeError(
            "banco no formato antigo: recrie a base a partir de data/seed.json"
            " (não há migração automática)"
        )
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA recursive_triggers = ON")
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))
    return conn


def _id(conn: sqlite3.Connection, tabela: str, coluna: str, valor: str) -> int:
    return conn.execute(f"SELECT id FROM {tabela} WHERE {coluna} = ?", (valor,)).fetchone()[0]


def _dominio(email: str) -> str:
    return email.strip().lower().rpartition("@")[2]


def carregar_seed(conn: sqlite3.Connection, caminho: Path) -> None:
    """Carrega o seed sintético. Idempotente: pode rodar várias vezes.

    Os cadastros de clientes, contratos e normas pertencem ao escritório
    SILVA ADVOGADOS; os demais escritórios começam sem cadastros próprios.
    """
    seed = json.loads(Path(caminho).read_text(encoding="utf-8"))
    with conn:
        for chave, valor in seed.get("configuracao", {}).items():
            conn.execute(
                "INSERT OR IGNORE INTO tb_configuracao (chave, valor) VALUES (?, ?)",
                (chave, valor),
            )
        for e in seed.get("escritorios", []):
            conn.execute(
                "INSERT OR IGNORE INTO tb_escritorios (nome, dominio) VALUES (?, ?)",
                (e["nome"], e["dominio"].lower()),
            )
        for nome in seed["pastas"]:
            conn.execute("INSERT OR IGNORE INTO tb_pastas (nome) VALUES (?)", (nome,))
        for indice, p in enumerate(seed["pessoas"], start=1):
            conn.execute(
                "INSERT OR IGNORE INTO tb_pessoas (id, nome, email, papel) VALUES (?, ?, ?, ?)",
                (indice, p["nome"], p["email"].lower(), p["papel"]),
            )
            pessoa_id = _id(conn, "tb_pessoas", "email", p["email"].lower())
            for pasta in p["pastas"]:
                conn.execute(
                    "INSERT OR IGNORE INTO tb_pessoa_pasta (pessoa_id, pasta_id) VALUES (?, ?)",
                    (pessoa_id, _id(conn, "tb_pastas", "nome", pasta)),
                )
        escritorio_id = _id(conn, "tb_escritorios", "nome", "SILVA ADVOGADOS")
        for nome in seed["clientes"]:
            conn.execute(
                "INSERT OR IGNORE INTO tb_clientes"
                " (escritorio_id, nome, nome_normalizado) VALUES (?, ?, ?)",
                (escritorio_id, nome, normalizar_nome(nome)),
            )
        for c in seed["contratos"]:
            cliente_id = conn.execute(
                "SELECT id FROM tb_clientes WHERE escritorio_id = ? AND nome_normalizado = ?",
                (escritorio_id, normalizar_nome(c["cliente"])),
            ).fetchone()[0]
            conn.execute(
                "INSERT OR IGNORE INTO tb_contratos"
                " (escritorio_id, pasta_id, cliente_id, codigo) VALUES (?, ?, ?, ?)",
                (
                    escritorio_id,
                    _id(conn, "tb_pastas", "nome", c["pasta"]),
                    cliente_id,
                    c["codigo"].upper(),
                ),
            )
            contrato_id = conn.execute(
                "SELECT id FROM tb_contratos WHERE escritorio_id = ? AND codigo = ?",
                (escritorio_id, c["codigo"].upper()),
            ).fetchone()[0]
            for v, d in c["versoes"]:
                conn.execute(
                    "INSERT OR IGNORE INTO tb_contrato_versoes"
                    " (contrato_id, versao, vigente_desde) VALUES (?, ?, ?)",
                    (contrato_id, v, d),
                )
        for n in seed.get("normas", []):
            conn.execute(
                "INSERT OR IGNORE INTO tb_normas (escritorio_id, nome, url) VALUES (?, ?, ?)",
                (escritorio_id, n["nome"], n.get("url")),
            )


def _agora() -> str:
    return datetime.now(FUSO).isoformat(timespec="microseconds")


# ---------- Contratos ----------


def contratos_do_cliente(
    conn: sqlite3.Connection, nome_normalizado: str, escritorio_id: int | None
) -> list[sqlite3.Row]:
    if escritorio_id is None:
        return []
    return conn.execute(
        "SELECT c.* FROM vw_contratos_vigentes c"
        " JOIN tb_clientes cl ON cl.id = c.cliente_id"
        " WHERE cl.nome_normalizado = ? AND c.escritorio_id = ? ORDER BY c.codigo",
        (nome_normalizado, escritorio_id),
    ).fetchall()


def contrato_por_codigo(
    conn: sqlite3.Connection, codigo: str, escritorio_id: int | None
) -> sqlite3.Row | None:
    if escritorio_id is None:
        return None
    return conn.execute(
        "SELECT * FROM vw_contratos_vigentes WHERE codigo = ? AND escritorio_id = ?",
        (codigo.strip().upper(), escritorio_id),
    ).fetchone()


def versao_existe(conn: sqlite3.Connection, contrato_id: int | None, versao: int | None) -> bool:
    if contrato_id is None or versao is None:
        return False
    return (
        conn.execute(
            "SELECT 1 FROM tb_contrato_versoes WHERE contrato_id = ? AND versao = ?",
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
    escritorio_id: int | None = None,
) -> int | None:
    """Grava a mensagem, destinatários e metadados dos anexos.

    `None` se o message_id já existe.
    """
    with conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO tb_mensagens (escritorio_id, fonte, message_id,"
            " thread_id, in_reply_to, remetente, data, assunto, assunto_tipo,"
            " assunto_cliente, corpo_texto, natureza, truncado,"
            " suspeita_injecao, coletado_em)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                escritorio_id,
                m.fonte,
                m.message_id,
                m.thread_id,
                m.in_reply_to,
                m.remetente.lower(),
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
        mensagem_id = cur.lastrowid
        for d in m.destinatarios:
            conn.execute(
                "INSERT OR IGNORE INTO tb_destinatarios (email, nome_exibicao) VALUES (?, ?)",
                (d.email, d.nome),
            )
            destinatario_id = conn.execute(
                "SELECT id FROM tb_destinatarios WHERE email = ? AND nome_exibicao = ?",
                (d.email, d.nome),
            ).fetchone()[0]
            conn.execute(
                "INSERT INTO tb_mensagem_destinatarios"
                " (mensagem_id, ordem, destinatario_id, tipo) VALUES (?, ?, ?, ?)",
                (mensagem_id, d.ordem, destinatario_id, d.tipo),
            )
        for a in m.anexos:
            conn.execute(
                "INSERT INTO tb_anexos_meta (mensagem_id, nome, tipo_mime, tamanho_bytes)"
                " VALUES (?, ?, ?, ?)",
                (mensagem_id, a.nome, a.tipo_mime, a.tamanho_bytes),
            )
    return mensagem_id


def salvar_vinculo(
    conn: sqlite3.Connection,
    mensagem_id: int,
    v: VinculoNovo,
    confirmado_por: int | None = None,
) -> int:
    with conn:
        return conn.execute(
            "INSERT INTO tb_vinculos (mensagem_id, contrato_id, versao_citada, metodo,"
            " confianca, trecho, status, confirmado_por, criado_em)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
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


def salvar_referencias(
    conn: sqlite3.Connection,
    mensagem_id: int,
    refs: list[RefLei],
    escritorio_id: int | None,
) -> None:
    if escritorio_id is None:
        return
    with conn:
        for r in refs:
            conn.execute(
                "INSERT OR IGNORE INTO tb_normas (escritorio_id, nome) VALUES (?, ?)",
                (escritorio_id, r.norma),
            )
            norma_id = conn.execute(
                "SELECT id FROM tb_normas WHERE escritorio_id = ? AND nome = ?",
                (escritorio_id, r.norma),
            ).fetchone()[0]
            conn.execute(
                "INSERT INTO tb_referencias_lei (mensagem_id, norma_id, artigo, trecho)"
                " VALUES (?, ?, ?, ?)",
                (mensagem_id, norma_id, r.artigo, r.trecho),
            )


# ---------- Leitura ----------

_VINCULO = (
    "SELECT v.*, c.codigo AS contrato FROM tb_vinculos v"
    " LEFT JOIN tb_contratos c ON c.id = v.contrato_id"
)


def vinculo_vigente_da_thread(
    conn: sqlite3.Connection, thread_id: str, escritorio_id: int | None
) -> sqlite3.Row | None:
    """O vínculo confirmado mais recente da thread, dentro do escritório, prevalece."""
    if escritorio_id is None:
        return None
    return conn.execute(
        _VINCULO + " JOIN tb_mensagens m ON m.id = v.mensagem_id"
        " JOIN tb_contratos c2 ON c2.id = v.contrato_id AND c2.escritorio_id = ?"
        " WHERE m.thread_id = ? AND v.status = 'confirmado'"
        " ORDER BY v.criado_em DESC, v.id DESC LIMIT 1",
        (escritorio_id, thread_id),
    ).fetchone()


def vinculo_por_id(conn: sqlite3.Connection, vinculo_id: int) -> dict | None:
    return _vinculo_dict(conn.execute(_VINCULO + " WHERE v.id = ?", (vinculo_id,)).fetchone())


def vinculo_base_por_id(conn: sqlite3.Connection, vinculo_id: int) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM tb_vinculos WHERE id = ?", (vinculo_id,)).fetchone()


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
        "SELECT nome, tipo_mime, tamanho_bytes FROM tb_anexos_meta WHERE mensagem_id = ?",
        (m["id"],),
    ).fetchall()
    refs = conn.execute(
        "SELECT n.nome AS norma, r.artigo, r.trecho FROM tb_referencias_lei r"
        " JOIN tb_normas n ON n.id = r.norma_id WHERE r.mensagem_id = ?",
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
            "SELECT 1 FROM tb_contratos c"
            " JOIN tb_pessoa_pasta a ON a.pasta_id = c.pasta_id"
            " WHERE c.id = ? AND a.pessoa_id = ?",
            (contrato_id, pessoa_id),
        ).fetchone()
        is not None
    )


def pastas_da_pessoa(conn: sqlite3.Connection, pessoa_id: int) -> list[str] | None:
    """Nomes das pastas da pessoa; None se a pessoa não existe."""
    if conn.execute("SELECT 1 FROM tb_pessoas WHERE id = ?", (pessoa_id,)).fetchone() is None:
        return None
    return [
        r[0]
        for r in conn.execute(
            "SELECT p.nome FROM tb_pessoa_pasta a JOIN tb_pastas p ON p.id = a.pasta_id"
            " WHERE a.pessoa_id = ? ORDER BY p.nome",
            (pessoa_id,),
        )
    ]


def ve_todas_as_pastas(conn: sqlite3.Connection, pessoa_id: int) -> bool:
    faltando = conn.execute(
        "SELECT COUNT(*) FROM tb_pastas p WHERE NOT EXISTS"
        " (SELECT 1 FROM tb_pessoa_pasta a WHERE a.pasta_id = p.id AND a.pessoa_id = ?)",
        (pessoa_id,),
    ).fetchone()[0]
    existe = conn.execute("SELECT 1 FROM tb_pessoas WHERE id = ?", (pessoa_id,)).fetchone()
    return existe is not None and faltando == 0


_ULTIMO_VINCULO = "(SELECT MAX(id) FROM tb_vinculos WHERE mensagem_id = m.id)"


def escritorio_por_nome(conn: sqlite3.Connection, nome: str | None) -> sqlite3.Row | None:
    if nome is None:
        return None
    return conn.execute("SELECT * FROM tb_escritorios WHERE nome = ?", (nome,)).fetchone()


def _escritorio_id_da_pessoa(conn: sqlite3.Connection, pessoa_id: int) -> int | None:
    nome = escritorio_da_pessoa(conn, pessoa_id)
    e = escritorio_por_nome(conn, nome)
    return e["id"] if e else None


def contexto(conn: sqlite3.Connection, contrato_codigo: str, pessoa_id: int) -> dict:
    """Mensagens ligadas ao contrato, respeitando o acesso por pasta e o escritório."""
    c = contrato_por_codigo(conn, contrato_codigo, _escritorio_id_da_pessoa(conn, pessoa_id))
    if c is None:
        raise LookupError(contrato_codigo)
    if not pode_ver_contrato(conn, pessoa_id, c["id"]):
        raise PermissionError(contrato_codigo)
    msgs = conn.execute(
        f"SELECT m.* FROM tb_mensagens m JOIN tb_vinculos v ON v.id = {_ULTIMO_VINCULO}"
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
    """Pendências do escritório da pessoa. Só para quem vê todas as pastas.

    Mensagens sem contrato identificado são do escritório cujo nome aparece no
    assunto; mensagens com contrato são do escritório do contrato.
    """
    if not ve_todas_as_pastas(conn, pessoa_id):
        raise PermissionError("revisao")
    escritorio = escritorio_da_pessoa(conn, pessoa_id)
    if escritorio is None:
        return []
    msgs = conn.execute(
        f"SELECT m.* FROM tb_mensagens m JOIN tb_vinculos v ON v.id = {_ULTIMO_VINCULO}"
        " WHERE v.status <> 'confirmado' AND m.escritorio_id = ?"
        " ORDER BY m.data, m.id",
        (_escritorio_id_da_pessoa(conn, pessoa_id),),
    ).fetchall()
    return [_mensagem_dict(conn, m) for m in msgs]


# ---------- Sessão: nome do sistema e do escritório, sempre lidos do banco ----------


def sistema_nome(conn: sqlite3.Connection) -> str:
    r = conn.execute("SELECT valor FROM tb_configuracao WHERE chave = 'sistema_nome'").fetchone()
    return r[0] if r else "Spinal"


def escritorio_da_pessoa(conn: sqlite3.Connection, pessoa_id: int) -> str | None:
    """Nome do escritório derivado do domínio do e-mail; None se não houver correspondência."""
    r = conn.execute(
        "SELECT e.nome FROM tb_pessoas p"
        " JOIN tb_escritorios e"
        " ON e.dominio = lower(substr(p.email, instr(p.email, '@') + 1))"
        " WHERE p.id = ?",
        (pessoa_id,),
    ).fetchone()
    return r[0] if r else None


def escritorios(conn: sqlite3.Connection) -> list[str]:
    return [r[0] for r in conn.execute("SELECT nome FROM tb_escritorios ORDER BY id")]


def pessoa_por_email(conn: sqlite3.Connection, email: str) -> sqlite3.Row | None:
    return conn.execute(
        "SELECT id, nome, papel FROM tb_pessoas WHERE email = ?", (email.strip().lower(),)
    ).fetchone()


def criar_sessao(conn: sqlite3.Connection, pessoa_id: int) -> str:
    token = secrets.token_urlsafe(32)
    with conn:
        conn.execute("INSERT INTO tb_sessoes (token, pessoa_id) VALUES (?, ?)", (token, pessoa_id))
    return token


def pessoa_da_sessao(conn: sqlite3.Connection, token: str) -> int | None:
    r = conn.execute("SELECT pessoa_id FROM tb_sessoes WHERE token = ?", (token,)).fetchone()
    return r[0] if r else None
