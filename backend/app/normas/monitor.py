"""Monitor de normas: confere nas fontes oficiais se um fundamento do playbook mudou.

1. LexML resolve a URN da norma (normas.json) para o código dela no Senado Federal.
2. Os dados abertos do Senado listam, por dispositivo, as normas que o alteraram.
3. Regra determinística: alteração oficial assinada depois de `revisada_em` da posição = alerta.
   Norma posterior que não está em normas.json é marcada `fora_da_base` (a base curada ficou
   para trás). Nada vem do LLM.

Uso: python -m app.normas.monitor [--dados data/spinal] [--saida monitor_normas.json]
"""

import argparse
import json
import os
import re
from contextlib import suppress
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Protocol

import httpx

LEXML = "https://www.lexml.gov.br/urn/"
SENADO_API = "https://legis.senado.leg.br/dadosabertos/legislacao/"
SENADO_NORMA = "https://legis.senado.leg.br/norma/"
FONTE = "LexML Brasil + dados abertos do Senado Federal"
ARQUIVO = "monitor_normas.json"
# Resolvidos pelo LexML em 05/12/2026; usados só se o LexML não responder.
CODIGOS_SENADO = {
    "urn:lex:br:federal:lei:2002-01-10;10406": "552282",
    "urn:lex:br:federal:decreto:1933-04-07;22626": "443315",
    "urn:lex:br:federal:lei:2015-03-16;13105": "584917",
    "urn:lex:br:federal:lei:2018-08-14;13709": "27457334",
}

_DATA = re.compile(r"de (\d{2})/(\d{2})/(\d{4})")
_NUMERO_SENADO = re.compile(r"n[º°o]\s*([\d.]+)", re.IGNORECASE)
_ROTULO = re.compile(r"([\d.]+)/(\d{4})")


@dataclass
class AlteracaoOficial:
    norma: str  # "Lei nº 14.905 de 28/06/2024"
    data: str  # ISO, data de assinatura
    tipo: str  # "Alteração", "Acréscimo", "Revogação"
    dispositivo: str  # "Art. 389, caput"
    url: str


class Fonte(Protocol):
    def alteracoes(self, urn: str, artigo: str) -> list[AlteracaoOficial]: ...


def _lista(x: dict | None, chave: str) -> list[dict]:
    v = (x or {}).get(chave) or []
    return [v] if isinstance(v, dict) else v


def alteracoes_do_documento(doc: dict, artigo: str, url: str) -> list[AlteracaoOficial]:
    """Alterações de um artigo, a partir do JSON de detalhe de norma do Senado."""
    padrao = re.compile(rf"^Art\. {re.escape(artigo)}(?![\w-])")
    achadas = []
    for d in _lista(doc.get("disps"), "disp"):
        nome = d.get("nomeDispositivo", "")
        if not padrao.match(nome):
            continue
        for r in _lista(d.get("refs"), "ref"):
            m = _DATA.search(r.get("dispositivo", ""))
            if m:
                achadas.append(
                    AlteracaoOficial(
                        norma=r["dispositivo"].strip(),
                        data=f"{m[3]}-{m[2]}-{m[1]}",
                        tipo=r.get("comentario", "").split("(")[0].strip(),
                        dispositivo=nome.split("[")[0].strip(),
                        url=url,
                    )
                )
    return sorted(achadas, key=lambda a: (a.data, a.dispositivo))


class FonteSenado:
    """Consulta real: LexML (URN → código no Senado) + detalhe da norma no Senado."""

    def __init__(self, client: httpx.Client | None = None) -> None:
        self.c = client or httpx.Client(timeout=30, follow_redirects=True)
        self._docs: dict[str, tuple[dict, str]] = {}

    def _codigo(self, urn: str) -> str:
        for _ in range(2):
            with suppress(httpx.HTTPError):
                m = re.search(r"legis\.senado\.leg\.br/norma/(\d+)", self.c.get(LEXML + urn).text)
                if m:
                    return m[1]
        if urn in CODIGOS_SENADO:
            return CODIGOS_SENADO[urn]
        raise LookupError(f"o LexML não indica a norma no Senado: {urn}")

    def _documento(self, urn: str) -> tuple[dict, str]:
        if urn not in self._docs:
            codigo = self._codigo(urn)
            r = self.c.get(SENADO_API + codigo, headers={"Accept": "application/json"})
            r.raise_for_status()
            doc = r.json()["DetalheDocumento"]["documentos"]["documento"][0]
            self._docs[urn] = (doc, SENADO_NORMA + codigo)
        return self._docs[urn]

    def alteracoes(self, urn: str, artigo: str) -> list[AlteracaoOficial]:
        doc, url = self._documento(urn)
        return alteracoes_do_documento(doc, artigo, url)


def _chave_rotulo(rotulo: str) -> str | None:
    m = _ROTULO.search(rotulo)
    return f"{m[1].replace('.', '')}/{m[2]}" if m else None


def _chave_senado(norma: str) -> str | None:
    n, d = _NUMERO_SENADO.search(norma), _DATA.search(norma)
    return f"{n[1].replace('.', '')}/{d[3]}" if n and d else None


def verificar(dados: Path, fonte: Fonte, agora: str | None = None) -> dict:
    """Confere cada fundamento de cada posição do playbook na fonte oficial."""
    normas = json.loads((dados / "normas.json").read_text(encoding="utf-8"))
    playbook = json.loads((dados / "playbook.json").read_text(encoding="utf-8"))
    dispositivos = {d["id"]: d for d in normas["dispositivos"]}
    conhecidas = {_chave_rotulo(a["rotulo"]) for a in normas["alteracoes"]} - {None}
    posicoes = []
    for p in playbook["posicoes"]:
        revisada = p.get("revisada_em", "")
        itens = []
        for fid in p.get("fundamentos", []):
            d = dispositivos.get(fid, {})
            item = {"id": fid, "rotulo": d.get("rotulo", fid), "urn": d.get("urn")}
            if not d.get("urn") or not d.get("fragmento"):
                itens.append({**item, "status": "sem_fonte_oficial"})
                continue
            try:
                alts = fonte.alteracoes(d["urn"], d["fragmento"].removeprefix("art"))
            except Exception as e:  # fonte fora do ar não derruba o relatório
                itens.append({**item, "status": "erro", "erro": str(e)[:200]})
                continue
            posteriores = [a for a in alts if a.data > revisada]
            itens.append(
                {
                    **item,
                    "status": "alterado_apos_revisao" if posteriores else "sem_alteracao_posterior",
                    "alteracoes": [asdict(a) for a in alts],
                    "posteriores": [asdict(a) for a in posteriores],
                    "fora_da_base": sorted(
                        {a.norma for a in posteriores if _chave_senado(a.norma) not in conhecidas}
                    ),
                }
            )
        posicoes.append(
            {
                "id": p["id"],
                "titulo": p["titulo"],
                "revisada_em": revisada,
                "alerta": any(i["status"] == "alterado_apos_revisao" for i in itens),
                "dispositivos": itens,
            }
        )
    return {
        "verificado_em": agora or datetime.now(UTC).isoformat(timespec="seconds"),
        "fonte": FONTE,
        "posicoes": posicoes,
    }


def caminho_relatorio(dados: Path) -> Path:
    """O relatório mais recente: o da última verificação ao vivo, senão o que veio no pacote."""
    saida = os.environ.get("MONITOR_NORMAS_SAIDA")
    if saida and Path(saida).exists():
        return Path(saida)
    return Path(dados) / ARQUIVO


def carregar_relatorio(dados: Path) -> dict | None:
    caminho = caminho_relatorio(dados)
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else None


def frases_por_posicao(relatorio: dict | None) -> dict[str, str]:
    """Texto citável por posição com alerta, para o motor de contexto."""
    if not relatorio:
        return {}
    dia = relatorio.get("verificado_em", "")[:10]
    frases = {}
    for p in relatorio.get("posicoes", []):
        partes = []
        for i in p["dispositivos"]:
            normas = sorted({a["norma"] for a in i.get("posteriores", [])})
            if normas:
                novo = " (fora da base do escritório)" if i.get("fora_da_base") else ""
                partes.append(f"{i['rotulo']} alterado por {', '.join(normas)}{novo}")
        if partes:
            frases[p["id"]] = (
                f"Fonte oficial ({relatorio.get('fonte', FONTE)}, verificado em {dia}): "
                f"na posição {p['id']} ({p['titulo']}), revisada em {p['revisada_em']}, "
                + "; ".join(partes)
                + "."
            )
    return frases


if __name__ == "__main__":
    raiz = Path(__file__).resolve().parents[3]
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dados", type=Path, default=raiz / "data" / "spinal")
    ap.add_argument("--saida", type=Path, default=None)
    a = ap.parse_args()
    rel = verificar(a.dados, FonteSenado())
    for p in rel["posicoes"]:
        print(p["id"], "ALERTA" if p["alerta"] else "ok", p["titulo"])
    erros = [i["id"] for p in rel["posicoes"] for i in p["dispositivos"] if i["status"] == "erro"]
    if erros:
        raise SystemExit(f"fonte oficial falhou em {erros}; relatório anterior mantido")
    saida = a.saida or a.dados / ARQUIVO
    saida.write_text(json.dumps(rel, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"relatório em {saida}")
