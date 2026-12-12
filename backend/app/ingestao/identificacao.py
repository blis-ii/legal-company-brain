"""Liga cada mensagem a contrato e versão: regras determinísticas, completadas pela thread.

A IA (passo 3 do spec) fica para depois. O que não for resolvido vira `sem_vinculo`.
"""

import re
import sqlite3

from app import db
from app.ingestao.assunto import normalizar_nome
from app.ingestao.modelos import AssuntoParseado, MensagemBruta, VinculoNovo

_CODIGO = re.compile(r"\bCTR-\d{4}\b", re.IGNORECASE)
_VERSAO = re.compile(r"\b(?:v|vers[aã]o\s*)(\d+)\b", re.IGNORECASE)
_FRASE = re.compile(r"[^.!?\n]+[.!?]?")

_DECISAO = ("aprovad", "de acordo", "fechado", "autorizad", "confirmad")
_DISCUSSAO = ("?", "proposta", "sugiro", "podemos", "avaliar", "discutir", "o que acham")


def _trecho(texto: str, alvo: re.Match | None, padrao: str) -> str:
    if alvo is None:
        return padrao
    for f in _FRASE.finditer(texto):
        if f.start() <= alvo.start() < f.end():
            return f[0].strip()
    return alvo[0]


def identificar(
    conn: sqlite3.Connection,
    m: MensagemBruta,
    assunto: AssuntoParseado | None,
    escritorio_id: int | None,
) -> VinculoNovo:
    corpo = m.corpo_texto
    candidatos = (
        db.contratos_do_cliente(conn, normalizar_nome(assunto.cliente), escritorio_id)
        if assunto
        else []
    )

    contrato_id: int | None = None
    alvo: re.Match | None = None
    for cod in _CODIGO.finditer(corpo):
        c = db.contrato_por_codigo(conn, cod[0], escritorio_id)
        if c is not None:
            contrato_id, alvo = c["id"], cod
            break
    if contrato_id is None and len(candidatos) == 1:
        contrato_id = candidatos[0]["id"]

    versoes = [v for v in _VERSAO.finditer(corpo) if int(v.group(1)) >= 1]
    versao = int(versoes[-1].group(1)) if versoes else None
    if versoes:
        alvo = versoes[-1]

    pela_regra = contrato_id is not None or versao is not None
    pela_thread = False
    thread_confirmada = True
    if contrato_id is None or versao is None:
        t = db.vinculo_vigente_da_thread(conn, m.thread_id, escritorio_id)
        if t is not None and (contrato_id is None or t["contrato_id"] == contrato_id):
            if contrato_id is None and t["contrato_id"] is not None:
                contrato_id, pela_thread = t["contrato_id"], True
            if versao is None and t["versao_citada"] is not None:
                versao, pela_thread = t["versao_citada"], True
            thread_confirmada = t["status"] == "confirmado"

    metodo = (
        "regra+thread" if pela_regra and pela_thread else ("thread" if pela_thread else "regra")
    )
    # A FK composta exige versão existente. Se não existe, preserva o contrato e
    # manda para revisão com a versão nula; o trecho original fica no vínculo.
    existe = (
        contrato_id is not None
        and versao is not None
        and db.versao_existe(conn, contrato_id, versao)
    )
    if contrato_id is None:
        versao_valida = versao is not None and any(
            db.versao_existe(conn, c["id"], versao) for c in candidatos
        )
        if candidatos and versao_valida:
            status, confianca = "sugerido", 0.5
        else:
            status, confianca = "sem_vinculo", 0.0
            versao = None
    elif existe and (not pela_thread or thread_confirmada):
        status, confianca = "confirmado", 1.0
    elif versao is not None:
        status, confianca = "sugerido", 0.5
        if not existe:
            versao = None
    else:
        status, confianca = "sugerido", 0.5

    return VinculoNovo(
        contrato_id=contrato_id,
        versao_citada=versao,
        metodo=metodo,
        confianca=confianca,
        trecho=_trecho(corpo, alvo, m.assunto),
        status=status,
    )


def classificar_natureza(texto: str, assunto: AssuntoParseado | None) -> str:
    """decisao | em_discussao | indefinida (spec de validação, §5)."""
    t = normalizar_nome(f"{assunto.tema if assunto else ''} {texto}")
    decisao = any(p in t for p in _DECISAO)
    discussao = any(p in t for p in _DISCUSSAO)
    if decisao and discussao and assunto is not None and assunto.tipo == "decisao":
        return "decisao"
    if decisao != discussao:
        return "decisao" if decisao else "em_discussao"
    return "indefinida"
