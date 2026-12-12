"""Lê e-mails em formato RFC 822 (.eml). Só o texto: anexos viram metadados."""

import email
import email.policy
import hashlib
import re
from datetime import UTC, datetime
from email.message import EmailMessage
from email.utils import getaddresses, parsedate_to_datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from app.ingestao.modelos import AnexoMeta, Destinatario, MensagemBruta
from app.ingestao.sanitizacao import html_para_texto

FUSO = ZoneInfo("America/Sao_Paulo")
_ID = re.compile(r"<([^<>\s]+)>")


def _ids(valor: str | None) -> list[str]:
    return _ID.findall(valor or "")


def _data(valor: str | None) -> datetime:
    try:
        d = parsedate_to_datetime(valor) if valor else None
    except (TypeError, ValueError):
        d = None
    if d is None:
        d = datetime.now(UTC)
    elif d.tzinfo is None:
        d = d.replace(tzinfo=UTC)
    return d.astimezone(FUSO)


def _tamanho(parte: EmailMessage) -> int:
    """Tamanho estimado a partir do payload codificado, sem decodificar o anexo."""
    bruto = parte.get_payload()
    if not isinstance(bruto, str):
        return 0
    if parte.get("Content-Transfer-Encoding", "").lower() == "base64":
        return len(re.sub(r"\s", "", bruto)) * 3 // 4
    return len(bruto.encode())


def _corpo(msg: EmailMessage) -> str:
    parte = msg.get_body(preferencelist=("plain", "html"))
    if parte is None:
        return ""
    try:
        texto = parte.get_content()
    except (LookupError, UnicodeDecodeError):
        texto = (parte.get_payload(decode=True) or b"").decode("latin-1")
    return html_para_texto(texto) if parte.get_content_subtype() == "html" else texto


def mensagem_de_bytes(raw: bytes, fonte: str = "gmail") -> MensagemBruta:
    msg = email.message_from_bytes(raw, policy=email.policy.default)
    proprio = _ids(msg.get("Message-ID"))
    message_id = proprio[0] if proprio else "sem-id-" + hashlib.sha256(raw).hexdigest()[:32]
    respondendo = _ids(msg.get("In-Reply-To"))
    refs = _ids(msg.get("References"))
    thread_id = (refs or respondendo or [message_id])[0]
    remetentes = getaddresses([str(msg.get("From", ""))])
    destinos = []
    ordem = 0
    for tipo, cabecalho in (("to", "To"), ("cc", "Cc")):
        for nome, endereco in getaddresses([str(v) for v in msg.get_all(cabecalho, [])]):
            if endereco:
                destinos.append(
                    Destinatario(email=endereco.lower(), nome=nome, tipo=tipo, ordem=ordem)
                )
                ordem += 1
    anexos = [
        AnexoMeta(
            nome=p.get_filename() or "sem_nome",
            tipo_mime=p.get_content_type(),
            tamanho_bytes=_tamanho(p),
        )
        for p in msg.iter_attachments()
    ]
    return MensagemBruta(
        message_id=message_id,
        thread_id=thread_id,
        in_reply_to=respondendo[0] if respondendo else None,
        remetente=(remetentes[0][1] if remetentes else "").lower(),
        destinatarios=destinos,
        data=_data(msg.get("Date")),
        assunto=str(msg.get("Subject", "")).strip(),
        corpo_texto=_corpo(msg),
        anexos=anexos,
        fonte=fonte,
    )


def ler_eml(caminho: Path) -> MensagemBruta:
    return mensagem_de_bytes(Path(caminho).read_bytes())


def ler_pasta_eml(pasta: Path) -> list[MensagemBruta]:
    return [ler_eml(p) for p in sorted(Path(pasta).glob("*.eml"))]
