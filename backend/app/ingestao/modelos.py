"""Estruturas compartilhadas pela ingestão."""

from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class AnexoMeta:
    """Só metadados: o conteúdo do anexo nunca é baixado."""

    nome: str
    tipo_mime: str
    tamanho_bytes: int


@dataclass(frozen=True)
class Destinatario:
    """Destinatário preservado: e-mail, nome de exibição, To/Cc e ordem."""

    email: str
    nome: str
    tipo: str
    ordem: int


@dataclass
class MensagemBruta:
    message_id: str
    thread_id: str
    in_reply_to: str | None
    remetente: str
    destinatarios: list[Destinatario]
    data: datetime
    assunto: str
    corpo_texto: str
    anexos: list[AnexoMeta] = field(default_factory=list)
    fonte: str = "gmail"


@dataclass
class AssuntoParseado:
    escritorio: str
    tema: str
    tipo: str | None  # "contrato" | "decisao" | None
    cliente: str


@dataclass
class RefLei:
    norma: str
    artigo: str
    trecho: str


@dataclass
class VinculoNovo:
    contrato_id: int | None
    versao_citada: int | None
    metodo: str
    confianca: float
    trecho: str
    status: str
