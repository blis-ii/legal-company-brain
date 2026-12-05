"""LLM do agente: Bedrock ou DeepSeek em produção; `mock` para CI e demo offline."""

import os
import re
import threading
import time
from typing import Any, Protocol

import httpx

ABSTENCAO = "Não encontrei isso nas fontes que você pode ver."

_FONTE = re.compile(r'<fonte n="(\d+)"([^>]*)>\n?(.*?)\n?</fonte>', re.S)


class LLM(Protocol):
    def gerar(self, sistema: str, usuario: str) -> str: ...


def _primeira_frase(texto: str, limite: int = 240) -> str:
    linhas = [
        x
        for x in texto.splitlines()
        if x.strip() and not x.startswith(("[ATENÇÃO", "De:", "Para:", "Data:", "Assunto:"))
    ]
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


class LLMDeepSeek:
    """DeepSeek pela API compatível com OpenAI (POST /chat/completions)."""

    def __init__(
        self,
        api_key: str,
        modelo: str = "deepseek-chat",
        base_url: str = "https://api.deepseek.com",
        transport: Any = None,
    ):
        self.modelo = modelo
        self.cliente = httpx.Client(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=30,
            transport=transport,
        )

    def gerar(self, sistema: str, usuario: str) -> str:
        r = self.cliente.post(
            "/chat/completions",
            json={
                "model": self.modelo,
                "temperature": 0,
                "messages": [
                    {"role": "system", "content": sistema},
                    {"role": "user", "content": usuario},
                ],
            },
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]


def _cliente_bedrock() -> Any:
    import boto3

    # Na EC2, as credenciais vêm do perfil da instância (IMDS); nenhuma chave no código.
    return boto3.client("bedrock-runtime", region_name=os.environ.get("AWS_REGION", "us-east-1"))


class LLMBedrock:
    """Bedrock pela API Converse. Erros sobem: o grafo cai para a resposta extrativa.

    `intervalo` espaça as chamadas (regra do evento: menos de 1 requisição por segundo).
    """

    def __init__(self, modelo: str, cliente: Any = None, intervalo: float = 1.2):
        self.modelo = modelo
        self.cliente = cliente or _cliente_bedrock()
        self.intervalo = intervalo
        self._trava = threading.Lock()
        self._ultima = float("-inf")

    def gerar(self, sistema: str, usuario: str) -> str:
        with self._trava:
            espera = self._ultima + self.intervalo - time.monotonic()
            if espera > 0:
                time.sleep(espera)
            self._ultima = time.monotonic()
        r = self.cliente.converse(
            modelId=self.modelo,
            system=[{"text": sistema}],
            messages=[{"role": "user", "content": [{"text": usuario}]}],
            inferenceConfig={"temperature": 0, "maxTokens": 2000},
        )
        return "".join(p.get("text", "") for p in r["output"]["message"]["content"])


def llm_padrao() -> LLM:
    provedor = os.environ.get("LLM_PROVIDER", "mock").lower()
    if provedor == "mock":
        return LLMMock()
    if provedor == "deepseek":
        chave = os.environ.get("DEEPSEEK_API_KEY", "")
        if not chave:
            raise RuntimeError("LLM_PROVIDER=deepseek precisa de DEEPSEEK_API_KEY no .env")
        return LLMDeepSeek(chave, os.environ.get("DEEPSEEK_MODEL", "deepseek-chat"))
    if provedor == "bedrock":
        return LLMBedrock(
            os.environ.get("BEDROCK_MODEL_ID", "us.anthropic.claude-sonnet-4-5-20250929-v1:0"),
            cliente=_cliente_bedrock(),
        )
    raise RuntimeError(f"LLM_PROVIDER={provedor!r} inválido. Use mock, deepseek ou bedrock.")
