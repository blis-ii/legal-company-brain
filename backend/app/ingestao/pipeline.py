"""Leitura → sanitização → identificação → banco. Idempotente por Message-ID."""

import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass

from app import db
from app.ingestao.assunto import parse_assunto
from app.ingestao.identificacao import classificar_natureza, identificar
from app.ingestao.leis import extrair_referencias
from app.ingestao.modelos import MensagemBruta
from app.ingestao.sanitizacao import sanitizar


@dataclass
class Resumo:
    novas: int = 0
    ignoradas: int = 0
    sem_vinculo: int = 0
    suspeitas: int = 0


def ingerir(
    conn: sqlite3.Connection, mensagens: Iterable[MensagemBruta], escritorio: str
) -> Resumo:
    r = Resumo()
    escritorio_row = db.escritorio_por_nome(conn, escritorio)
    escritorio_id = escritorio_row["id"] if escritorio_row else None
    # Em ordem de data, para que a resposta encontre o vínculo da mensagem original.
    for m in sorted(mensagens, key=lambda x: x.data):
        s = sanitizar(m.corpo_texto)
        assunto = parse_assunto(m.assunto, escritorio)
        natureza = classificar_natureza(s.texto, assunto)
        mensagem_id = db.salvar_mensagem(conn, m, s, natureza, assunto, escritorio_id)
        if mensagem_id is None:
            r.ignoradas += 1
            continue
        m.corpo_texto = s.texto
        v = identificar(conn, m, assunto, escritorio_id)
        db.salvar_vinculo(conn, mensagem_id, v)
        db.salvar_referencias(conn, mensagem_id, extrair_referencias(s.texto), escritorio_id)
        r.novas += 1
        r.sem_vinculo += v.status == "sem_vinculo"
        r.suspeitas += s.suspeita_injecao
    return r
