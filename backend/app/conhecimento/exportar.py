"""Etapa 3: gera um `.md` por fonte (contrato, e-mail, posição do playbook, alteração legal).

O sistema do colega (`context-engine`, comando `ingest-md`) lê estes arquivos e grava no Qdrant.
Contrato do cabeçalho: docs/superpowers/specs/2026-12-05-conhecimento-e-agente-design.md §6.
Nada é adivinhado: e-mail sem exceção conhecida vai para a pasta REVISAO.
"""

import json
import re
import sys
from datetime import datetime
from pathlib import Path

from app.ingestao.sanitizacao import sanitizar

ESCRITORIO = "ESCRITORIO"
REVISAO = "REVISAO"


def _json(caminho: Path) -> dict:
    return json.loads(caminho.read_text(encoding="utf-8"))


def _escrever(destino: Path, tipo: str, cab: dict[str, object], corpo: str) -> Path:
    linhas = ["---"]
    for chave, valor in cab.items():
        if valor is None or valor == "":
            continue
        if isinstance(valor, bool):
            texto = "true" if valor else "false"
        elif chave == "titulo" or re.search(r"[:#\"']", str(valor)):
            texto = json.dumps(str(valor), ensure_ascii=False)
        else:
            texto = str(valor)
        linhas.append(f"{chave}: {texto}")
    linhas += ["---", corpo.strip(), ""]
    caminho = destino / tipo / f"{cab['id']}.md"
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_text("\n".join(linhas), encoding="utf-8", newline="\n")
    return caminho


def _cabecalho_email(texto: str) -> dict[str, str]:
    campos = {}
    for linha in texto.splitlines():
        if not linha.strip():
            break
        if ":" in linha:
            chave, valor = linha.split(":", 1)
            campos[chave.strip().lower()] = valor.strip()
    return campos


def _contratos(origem: Path, destino: Path, meta: dict) -> list[Path]:
    saida = []
    for c in meta["contratos"]:
        corpo = (origem / c["arquivo"]).read_text(encoding="utf-8")
        cab = {
            "id": c["id"],
            "tipo": "contrato",
            "pasta": c["cliente"],
            "titulo": f"{c['id']} · {c['apelido']} ({c['categoria']})",
            "cliente": c["cliente"],
            "contrato": c["id"],
            "fornecedor": c["fornecedor"],
        }
        saida.append(_escrever(destino, "contrato", cab, corpo))
    return saida


def _contrato_da_excecao(exc: dict, meta: dict) -> str:
    cond = exc.get("condicoes") or {}
    if len(cond.get("contrato", [])) == 1:
        return cond["contrato"][0]
    fornecedores = cond.get("fornecedor", [])
    achados = [c["id"] for c in meta["contratos"] if c["fornecedor"] in fornecedores]
    return achados[0] if len(achados) == 1 else ""


def _emails(origem: Path, destino: Path, meta: dict, excecoes: list[dict]) -> list[Path]:
    por_arquivo = {Path(e["fonte"]).name: e for e in excecoes}
    saida = []
    for arquivo in sorted((origem / "emails").glob("*.txt")):
        bruto = arquivo.read_text(encoding="utf-8")
        s = sanitizar(bruto)
        head = _cabecalho_email(bruto)
        autor = re.sub(r"\s*<.*>", "", head.get("de", "")).strip()
        data = (
            datetime.strptime(head["data"][:10], "%d/%m/%Y").date().isoformat()
            if "data" in head
            else ""
        )
        exc = por_arquivo.get(arquivo.name)
        cab = {
            "id": arquivo.stem,
            "tipo": "email",
            "pasta": exc["cliente"] if exc else REVISAO,
            "titulo": f"E-mail de {autor} ({data}): {head.get('assunto', '')}",
            "cliente": exc["cliente"] if exc else "",
            "contrato": _contrato_da_excecao(exc, meta) if exc else "",
            "excecao": exc["id"] if exc else "",
            "data": data,
            "autor": autor,
            "status_vinculo": "confirmado"
            if exc and exc.get("status_confirmacao") == "confirmada"
            else "sugerido",
            "suspeita_injecao": s.suspeita_injecao,
        }
        saida.append(_escrever(destino, "email", cab, s.texto))
    return saida


def _playbook(destino: Path, playbook: dict, rotulos: dict[str, str]) -> list[Path]:
    saida = []
    for p in playbook["posicoes"]:
        modelo = p.get("clausula_modelo") or {}
        fundamentos = "; ".join(rotulos.get(f, f) for f in p.get("fundamentos", []))
        corpo = (
            f"Posição {p['id']} do playbook do escritório: {p['titulo']}.\n\n"
            f"{p['posicao']}\n\n"
            f"Fundamentos: {fundamentos}.\n"
            f"Revisada em {p['revisada_em']} por {p['revisada_por']}.\n\n"
            f"Cláusula-modelo {modelo.get('id', '')}: {modelo.get('texto', '')}"
        )
        cab = {
            "id": p["id"],
            "tipo": "playbook",
            "pasta": ESCRITORIO,
            "titulo": f"Playbook {p['id']}: {p['titulo']}",
            "data": p["revisada_em"],
            "autor": p["revisada_por"],
        }
        saida.append(_escrever(destino, "playbook", cab, corpo))
    return saida


def _normas(destino: Path, normas: dict, rotulos: dict[str, str]) -> list[Path]:
    saida = []
    for a in normas["alteracoes"]:
        alterados = "; ".join(rotulos.get(d, d) for d in a.get("altera", []))
        corpo = f"{a['rotulo']}, de {a['data']}.\n\nAltera: {alterados}.\n\n{a['resumo']}"
        cab = {
            "id": a["id"],
            "tipo": "norma",
            "pasta": ESCRITORIO,
            "titulo": f"Alteração legal: {a['rotulo']}",
            "data": a["data"],
        }
        saida.append(_escrever(destino, "norma", cab, corpo))
    return saida


def exportar(origem: Path, destino: Path) -> list[Path]:
    origem, destino = Path(origem), Path(destino)
    meta = _json(origem / "contratos.json")
    normas = _json(origem / "normas.json")
    rotulos = {d["id"]: d["rotulo"] for d in normas["dispositivos"]}
    return (
        _contratos(origem, destino, meta)
        + _emails(origem, destino, meta, _json(origem / "excecoes.json")["excecoes"])
        + _playbook(destino, _json(origem / "playbook.json"), rotulos)
        + _normas(destino, normas, rotulos)
    )


if __name__ == "__main__":
    arquivos = exportar(Path(sys.argv[1]), Path(sys.argv[2]))
    print(f"{len(arquivos)} arquivos .md em {sys.argv[2]}")
