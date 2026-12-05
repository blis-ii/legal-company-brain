import re
import unicodedata


def normalizar_nome(s: str) -> str:
    """Sem acento, minúsculo e com espaços colapsados: chave de comparação de nomes."""
    sem_acento = "".join(
        c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)
    )
    return re.sub(r"\s+", " ", sem_acento).strip().lower()
