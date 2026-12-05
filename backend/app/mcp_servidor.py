"""O agente como servidor MCP, para o Claude Code (ou outra IA) usar o Spinal como cérebro.

Transporte Streamable HTTP no modo mais simples: cada POST traz uma mensagem JSON-RPC e recebe
uma resposta JSON, sem sessão e sem streaming (passa pelo nginx sem ajuste). Uma ferramenta só,
`perguntar`, que roda o mesmo pipeline do /ask. Quem pergunta vem do token, nunca do argumento:
a IA não escolhe de quem são os dados.
"""

import hmac
import os
from collections.abc import Callable
from typing import Any

from app.agente.grafo import Resultado

VERSAO_PADRAO = "2025-06-18"

FERRAMENTA = {
    "name": "perguntar",
    "title": "Perguntar ao Spinal",
    "description": (
        "Responde perguntas sobre os contratos, exceções aprovadas, playbook e normas do "
        "escritório, sempre citando a fonte (contrato e cláusula, e-mail, posição ou norma) e "
        "dizendo se a posição ainda vale depois de mudanças na lei. Só enxerga as pastas da "
        "pessoa dona do token. Quando não há fonte, se abstém em vez de inventar."
    ),
    "inputSchema": {
        "type": "object",
        "properties": {"pergunta": {"type": "string", "description": "A pergunta, em português."}},
        "required": ["pergunta"],
    },
    "annotations": {"readOnlyHint": True, "openWorldHint": False},
}


def pessoa_do_token(autorizacao: str | None) -> int | None:
    """MCP_TOKENS="token1:3,token2:5" (token:id da pessoa). None = token inválido ou ausente."""
    if not autorizacao or not autorizacao.startswith("Bearer "):
        return None
    recebido = autorizacao.removeprefix("Bearer ").strip()
    achou = None
    for par in os.environ.get("MCP_TOKENS", "").split(","):
        token, _, pessoa = par.strip().rpartition(":")
        if token and hmac.compare_digest(token.encode(), recebido.encode()):
            achou = int(pessoa)
    return achou


def _texto(r: Resultado) -> str:
    linhas = [r.answer, "", "Fontes:"]
    for i, s in enumerate(r.sources, 1):
        ref = f" ({s.id})" if s.id else ""
        linhas.append(f"[{i}] {s.title}{ref}, {s.location}: {s.excerpt}")
    if not r.sources:
        linhas.append("(nenhuma)")
    return "\n".join(linhas)


def _erro(id_: Any, codigo: int, msg: str) -> dict:
    return {"jsonrpc": "2.0", "id": id_, "error": {"code": codigo, "message": msg}}


def tratar(msg: dict, perguntar: Callable[[str], Resultado]) -> dict | None:
    """Uma mensagem JSON-RPC → a resposta, ou None para notificações."""
    if "id" not in msg:
        return None
    id_, metodo, params = msg["id"], msg.get("method"), msg.get("params") or {}
    if metodo == "initialize":
        resultado: dict = {
            "protocolVersion": params.get("protocolVersion", VERSAO_PADRAO),
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "spinal", "version": "0.1.0"},
            "instructions": (
                "Use `perguntar` para qualquer dúvida sobre contratos, exceções, playbook ou "
                "normas do escritório. Cite as fontes que ela devolve."
            ),
        }
    elif metodo == "ping":
        resultado = {}
    elif metodo == "tools/list":
        resultado = {"tools": [FERRAMENTA]}
    elif metodo == "tools/call":
        pergunta = (params.get("arguments") or {}).get("pergunta")
        if params.get("name") != "perguntar" or not isinstance(pergunta, str):
            return _erro(id_, -32602, "Ferramenta desconhecida ou sem 'pergunta'.")
        r = perguntar(pergunta)
        resultado = {
            "content": [{"type": "text", "text": _texto(r)}],
            "structuredContent": {
                "answer": r.answer,
                "abstencao": r.abstencao,
                "sources": [s.model_dump() for s in r.sources],
            },
            "isError": False,
        }
    else:
        return _erro(id_, -32601, f"Método não suportado: {metodo}")
    return {"jsonrpc": "2.0", "id": id_, "result": resultado}
