"""LLM do agente: DeepSeek em produção, `mock` para CI e demo offline (nunca chama rede)."""

import os
import re
from typing import Protocol

ABSTENCAO = "Não encontrei isso nas fontes que você pode ver."

_FONTE = re.compile(r'<fonte n="(\d+)"([^>]*)>\n?(.*?)\n?</fonte>', re.S)


class LLM(Protocol):
    def gerar(self, sistema: str, usuario: str) -> str: ...


def _primeira_frase(texto: str, limite: int = 240) -> str:
    linhas = [x for x in texto.splitlines() if x.strip() and not x.startswith("[ATENÇÃO")]
    if linhas and linhas[0].upper().startswith(("CLÁUSULA", "ANEXO")) and len(linhas) > 1:
        linhas = linhas[1:]
    corrido = " ".join(linhas).strip()
    frase = re.split(r"(?<=[.;])\s", corrido, maxsplit=1)[0]
    return frase[:limite].rstrip(" .;")


class LLMMock:
    """Responde com a primeira frase da fonte de maior score e com o fato de regra, se houver."""

    def gerar(self, sistema: str, usuario: str) -> str:
        fontes = _FONTE.findall(usuario)
        trechos = [(n, txt) for n, attrs, txt in fontes if 'tipo="regra"' not in attrs]
        fatos = [(n, txt) for n, attrs, txt in fontes if 'tipo="regra"' in attrs]
        if not trechos:
            return ABSTENCAO
        n, txt = trechos[0]
        resposta = f"{_primeira_frase(txt)} [{n}]."
        if fatos:
            resposta += f" {fatos[0][1].strip()[:500].rstrip('.')} [{fatos[0][0]}]."
        return resposta


def llm_padrao() -> LLM:
    provedor = os.environ.get("LLM_PROVIDER", "mock").lower()
    if provedor == "mock":
        return LLMMock()
    raise RuntimeError(f"LLM_PROVIDER={provedor!r} inválido. Use mock ou deepseek.")
