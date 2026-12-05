"""Referências a artigos de lei citadas no texto (só a referência; a consulta é da etapa 3)."""

import re

from app.ingestao.modelos import RefLei

_CODIGOS = {
    "codigo civil": "Código Civil",
    "código civil": "Código Civil",
    "cdc": "CDC",
    "codigo de defesa do consumidor": "CDC",
    "código de defesa do consumidor": "CDC",
    "clt": "CLT",
}

_ART_DO_CODIGO = re.compile(
    r"art(?:igo)?\.?\s*(\d+)[ºo°]?\s*(?:,\s*)?d[oa]\s+"
    r"(c[óo]digo civil|cdc|c[óo]digo de defesa do consumidor|clt)\b",
    re.IGNORECASE,
)
_LEI_ART = re.compile(
    r"\blei\s+(?:n\.?\s*[º°o]?\s*)?([\d.]+/\d{2,4}),?\s*art(?:igo)?\.?\s*(\d+)",
    re.IGNORECASE,
)


def extrair_referencias(texto: str) -> list[RefLei]:
    refs: list[RefLei] = []
    for m in _ART_DO_CODIGO.finditer(texto):
        refs.append(RefLei(norma=_CODIGOS[m.group(2).lower()], artigo=m.group(1), trecho=m[0]))
    for m in _LEI_ART.finditer(texto):
        refs.append(RefLei(norma=f"Lei {m.group(1)}", artigo=m.group(2), trecho=m[0]))
    return refs
