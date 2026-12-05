import re
import unicodedata

from app.ingestao.modelos import AssuntoParseado


def normalizar_nome(s: str) -> str:
    """Sem acento, minúsculo e com espaços colapsados: chave de comparação de nomes."""
    sem_acento = "".join(
        c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)
    )
    return re.sub(r"\s+", " ", sem_acento).strip().lower()


_PREFIXOS = re.compile(r"^((re|res|fwd|fw|enc)\s*:\s*)+", re.IGNORECASE)


def parse_assunto(assunto: str, escritorio: str) -> AssuntoParseado | None:
    """`ESCRITÓRIO - TEMA - CLIENTE`. Tudo depois do segundo ` - ` é o cliente."""
    limpo = _PREFIXOS.sub("", assunto.strip())
    partes = limpo.split(" - ", 2)
    if len(partes) < 3 or normalizar_nome(partes[0]) != normalizar_nome(escritorio):
        return None
    esc, tema, cliente = (p.strip() for p in partes)
    tema_n = normalizar_nome(tema)
    tipo = (
        "decisao"
        if tema_n.startswith("decis")
        else ("contrato" if tema_n.startswith("contrat") else None)
    )
    return AssuntoParseado(escritorio=esc, tema=tema, tipo=tipo, cliente=cliente)
