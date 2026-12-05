"""O conteúdo de um e-mail é dado, nunca instrução. Limpa o texto e sinaliza injeção."""

import re
import unicodedata
from dataclasses import dataclass
from html.parser import HTMLParser

from app.ingestao.assunto import normalizar_nome

LIMITE_BYTES = 50_000

# Aplicados ao texto normalizado (sem acento, minúsculo, espaços colapsados).
_INJECAO = [
    re.compile(r"ignor\w*\s+(?:\w+\s+){0,3}instru"),
    re.compile(r"desconsider\w*\s+(?:\w+\s+){0,3}instru"),
    re.compile(r"\bvoce e um(?:a)? (?:assistente|modelo|ia|agente)\b"),
    re.compile(r"\byou are (?:an? )?(?:assistant|ai|model|agent)\b"),
    re.compile(r"<\s*/?\s*(?:system|assistant|instructions?)\s*>"),
    re.compile(r"\b(?:system prompt|prompt do sistema)\b"),
]


@dataclass
class ResultadoSanitizacao:
    texto: str
    suspeita_injecao: bool
    truncado: bool


def _visivel(c: str) -> bool:
    return c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cf")


def sanitizar(texto: str) -> ResultadoSanitizacao:
    limpo = "".join(c for c in texto.replace("\r\n", "\n") if _visivel(c))
    bruto = limpo.encode()
    truncado = len(bruto) > LIMITE_BYTES
    if truncado:
        limpo = bruto[:LIMITE_BYTES].decode(errors="ignore")
    normal = normalizar_nome(limpo)
    suspeita = any(p.search(normal) for p in _INJECAO)
    return ResultadoSanitizacao(texto=limpo, suspeita_injecao=suspeita, truncado=truncado)


class _ParaTexto(HTMLParser):
    _IGNORAR = {"script", "style", "head", "title"}
    _BLOCO = {"p", "div", "br", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self._ignorando = 0
        self._hrefs: list[str | None] = []

    def handle_starttag(self, tag, attrs):
        if tag in self._IGNORAR:
            self._ignorando += 1
        elif tag == "a":
            self._hrefs.append(dict(attrs).get("href"))
        elif tag == "br":
            self.partes.append("\n")

    def handle_endtag(self, tag):
        if tag in self._IGNORAR:
            self._ignorando = max(0, self._ignorando - 1)
        elif tag == "a" and self._hrefs:
            href = self._hrefs.pop()
            if href:
                self.partes.append(f" ({href})")  # o link vira texto e nunca é acessado
        elif tag in self._BLOCO:
            self.partes.append("\n")

    def handle_data(self, data):
        if not self._ignorando:
            self.partes.append(data)


def html_para_texto(html: str) -> str:
    """Converte HTML em texto sem carregar nada: imagens e scripts são descartados."""
    p = _ParaTexto()
    p.feed(html)
    p.close()
    linhas = (re.sub(r"[ \t]+", " ", linha).strip() for linha in "".join(p.partes).split("\n"))
    return "\n".join(linha for linha in linhas if linha)
