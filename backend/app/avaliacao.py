"""Placar das 25 perguntas do gabarito (data/spinal/gabarito_perguntas.json) contra o /ask.

Mede duas coisas por pergunta:
- fonte_ok: alguma fonte do gabarito (C1, P2, E3, email_03, A-L14905…) aparece nas sources;
- abstencao_ok: nas perguntas do tipo "abstencao", o sistema se absteve.
A resposta em texto é conferida a olho; o placar não julga o texto.

Uso: python -m app.avaliacao --url http://localhost:8000 --email helena.lins@linsmoraes.example
     --saida placar.md   (faz login em POST /sessao e pergunta com o token)
"""

import argparse
import json
import re
from pathlib import Path

import httpx

GABARITO = Path(__file__).resolve().parents[2] / "data" / "spinal" / "gabarito_perguntas.json"
_ID = re.compile(r"\b(email_0\d|A-[A-Z0-9]+|[CPE]\d+)\b")


def ids_da_fonte(fonte: str) -> set[str]:
    return set(_ID.findall(fonte))


def _tokens(source: dict) -> set[str]:
    texto = " ".join(str(source.get(k, "")) for k in ("id", "title"))
    tokens = set(re.split(r"[^\w-]+", texto))
    for t in list(tokens):  # email_03_E3 → email_03, E3
        if m := re.fullmatch(r"(email_\d+)_(E\d+)", t):
            tokens |= {m.group(1), m.group(2)}
    return tokens


def pontuar(item: dict, resultado: dict) -> dict:
    esperados = ids_da_fonte(item.get("fonte", ""))
    tokens = (
        set().union(*(_tokens(s) for s in resultado.get("sources", [])))
        if resultado.get("sources")
        else set()
    )
    fonte_ok = bool(esperados & tokens) if esperados else None
    abstencao_ok = bool(resultado.get("abstencao")) if item.get("tipo") == "abstencao" else None
    if abstencao_ok is not None:
        fonte_ok = None  # na abstenção, o certo é não citar
    return {"fonte_ok": fonte_ok, "abstencao_ok": abstencao_ok}


def resumo(linhas: list[dict]) -> tuple[int, int]:
    """(acertos, total pontuável) de fonte_ok."""
    validas = [x["fonte_ok"] for x in linhas if x.get("fonte_ok") is not None]
    return sum(validas), len(validas)


def rodar(url: str, email: str, saida: Path) -> str:
    itens = json.loads(GABARITO.read_text(encoding="utf-8"))["perguntas"]
    linhas = []
    with httpx.Client(base_url=url, timeout=120) as c:
        token = c.post("/sessao", json={"email": email}).raise_for_status().json()["token"]
        c.headers["Authorization"] = f"Bearer {token}"
        for item in itens:
            r = c.post("/ask", json={"question": item["pergunta"]}).json()
            linhas.append(
                {
                    **item,
                    **pontuar(item, r),
                    "obtida": r["answer"],
                    "citadas": "; ".join(s["title"] for s in r["sources"]),
                }
            )
    acertos, total = resumo(linhas)
    abst = [x["abstencao_ok"] for x in linhas if x["abstencao_ok"] is not None]
    marca = {True: "✅", False: "❌", None: "—"}
    md = [
        "# Placar das 25 perguntas do gabarito",
        "",
        f"- Fonte certa citada: **{acertos}/{total}**",
        f"- Abstenção correta: **{sum(abst)}/{len(abst)}**",
        "",
        "| # | Tipo | Pergunta | Fonte esperada | Fontes citadas | Fonte | Abstenção |",
        "|---|---|---|---|---|---|---|",
    ]
    md += [
        f"| {x['id']} | {x['tipo']} | {x['pergunta']} | {x['fonte']} | {x['citadas']} | "
        f"{marca[x['fonte_ok']]} | {marca[x['abstencao_ok']]} |"
        for x in linhas
    ]
    md += ["", "## Respostas", ""]
    md += [
        f"**{x['id']}. {x['pergunta']}**\n\n- Esperada: {x['resposta']}\n- Obtida: {x['obtida']}\n"
        for x in linhas
    ]
    texto = "\n".join(md) + "\n"
    saida.write_text(texto, encoding="utf-8")
    return texto


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--url", default="http://localhost:8000")
    p.add_argument("--email", default="helena.lins@linsmoraes.example")
    p.add_argument("--saida", type=Path, default=Path("placar.md"))
    a = p.parse_args()
    print("\n".join(rodar(a.url, a.email, a.saida).splitlines()[:5]))
