"""Central do Spinal: resumo do dia, alertas, exceções e trilha "por que estou vendo isso?".

Tudo sai da regra determinística (grade.json) e dos dados do pacote; a IA não decide nada aqui.
Acesso por pasta, falha fechada: contrato e exceção só aparecem se a pasta do cliente for da
pessoa; playbook, normas e modelos só para quem tem a pasta ESCRITORIO.
"""

import json
from datetime import date
from pathlib import Path

from app.agente.contexto import _nota_visivel

ESCRITORIO = "ESCRITORIO"
PENDENTES = ("desvio_sem_cobertura", "nao_localizado")
STATUS = ("conforme", "desvio_coberto", "desvio_sem_cobertura", "nao_localizado")
SEVERIDADE = {"critico": 0, "alto": 1, "medio": 2}
JANELA_VENCENDO = 60  # dias


def carregar_dados(pasta: Path) -> dict:
    """Playbook, normas, exceções e contratos do pacote (a grade vem de carregar_grade)."""

    def ler(nome: str) -> dict:
        return json.loads((pasta / nome).read_text(encoding="utf-8"))

    return {
        "playbook": ler("playbook.json")["posicoes"],
        "alteracoes": ler("normas.json")["alteracoes"],
        "dispositivos": {d["id"]: d for d in ler("normas.json")["dispositivos"]},
        "excecoes": ler("excecoes.json")["excecoes"],
        "contratos": ler("contratos.json")["contratos"],
    }


class _Visao:
    """O que uma pessoa vê da grade e do pacote, já filtrado por pasta."""

    def __init__(self, grade: dict, dados: dict, pastas: list[str]):
        self.grade, self.dados, self.pastas = grade, dados, set(pastas)
        self.hoje = grade["hoje"]
        self.escritorio = ESCRITORIO in self.pastas
        self.contratos = [c for c in dados["contratos"] if c["cliente"] in self.pastas]
        self.por_contrato = {c["id"]: c for c in self.contratos}
        self.celulas = [x for x in grade["celulas"] if x["contrato"] in self.por_contrato]
        self.excecoes = [e for e in dados["excecoes"] if e["cliente"] in self.pastas]
        self.posicoes = {p["id"]: p for p in grade["posicoes"]} if self.escritorio else {}
        self.playbook = {p["id"]: p for p in dados["playbook"]} if self.escritorio else {}

    def contrato(self, cid: str) -> dict:
        c = self.por_contrato[cid]
        return {"id": cid, "apelido": c["apelido"], "valor_anual": c["valor_anual"]}

    def valor(self, ids: list[str]) -> int:
        return sum(self.por_contrato[i]["valor_anual"] for i in ids)

    def notas(self, celula: dict) -> list[str]:
        return [n for n in celula.get("notas", []) if _nota_visivel(n, self.pastas, self.grade)]

    # ---------- exceções ----------

    def _alteracoes_depois(self, posicao: str, desde: str) -> list[dict]:
        fundamentos = set(
            next((p["fundamentos"] for p in self.dados["playbook"] if p["id"] == posicao), [])
        )
        return [
            a
            for a in self.dados["alteracoes"]
            if fundamentos & set(a["altera"]) and a["data"] > desde
        ]

    def _alcance(self, e: dict) -> list[str]:
        """Contratos visíveis em que a exceção se aplicaria (mesmo vencida)."""
        cond = e["condicoes"]
        ids = []
        for c in self.contratos:
            if c["cliente"] != e["cliente"]:
                continue
            if "contrato" in cond and c["id"] not in cond["contrato"]:
                continue
            if "fornecedor" in cond and c["fornecedor"] not in cond["fornecedor"]:
                continue
            if "categoria" in cond and c["categoria"] not in cond["categoria"]:
                continue
            if c["valor_anual"] > cond.get("valor_anual_max", float("inf")):
                continue
            ids.append(c["id"])
        return ids

    def excecao(self, e: dict) -> dict:
        validade = e.get("validade_ate")
        dias = (
            (date.fromisoformat(validade) - date.fromisoformat(self.hoje)).days
            if validade
            else None
        )
        if dias is None:
            status = "sem_prazo"
        elif dias < 0:
            status = "vencida"
        elif dias <= JANELA_VENCENDO:
            status = "vencendo"
        else:
            status = "vigente"
        sustenta = [
            x["contrato"] for x in self.celulas if (x.get("excecao") or {}).get("id") == e["id"]
        ]
        return {
            "id": e["id"],
            "posicao": e["posicao"],
            "cliente": e["cliente"],
            "aprovada_por": e["aprovada_por"],
            "aprovada_em": e["aprovada_em"],
            "validade_ate": validade,
            "status": status,
            "dias_para_expirar": dias,
            "sustenta": [self.contrato(c) for c in sustenta],
            "alcance": self._alcance(e),
            "reconfirmar": bool(self._alteracoes_depois(e["posicao"], e["aprovada_em"])),
            "fonte": e["fonte"],
            "trecho": e["trecho"],
        }


def _plural(n: int, um: str, varios: str) -> str:
    return f"{n} {um if n == 1 else varios}"


def resumo(grade: dict, dados: dict, pastas: list[str]) -> dict:
    v = _Visao(grade, dados, pastas)
    contagem = {s: sum(x["status"] == s for x in v.celulas) for s in STATUS}
    pendentes = [
        c["id"]
        for c in v.contratos
        if any(x["status"] in PENDENTES for x in v.celulas if x["contrato"] == c["id"])
    ]
    desatualizadas = [
        {
            "id": p["id"],
            "titulo": p["titulo"],
            "alteracoes": sorted({m["rotulo"] for m in p["motivos"]}),
        }
        for p in v.posicoes.values()
        if p["suspeita"]
    ]
    excs = [v.excecao(e) for e in v.excecoes]
    vencendo = [e for e in excs if e["status"] == "vencendo"]
    vencidas = [e for e in excs if e["status"] == "vencida"]
    frase = ", ".join(
        [
            _plural(
                len(desatualizadas),
                "posição do playbook desatualizada",
                "posições do playbook desatualizadas",
            ),
            _plural(
                len(pendentes), "contrato com decisão pendente", "contratos com decisão pendente"
            ),
            _plural(len(vencendo), "exceção vencendo", "exceções vencendo"),
        ]
    )
    return {
        "hoje": v.hoje,
        "pontos": {"total": len(v.celulas), **contagem},
        "posicoes_desatualizadas": desatualizadas,
        "contratos_pendentes": [v.contrato(c) for c in pendentes],
        "excecoes_vencendo": vencendo,
        "excecoes_vencidas": vencidas,
        "frase": frase,
    }


def excecoes(grade: dict, dados: dict, pastas: list[str]) -> list[dict]:
    v = _Visao(grade, dados, pastas)
    return [v.excecao(e) for e in v.excecoes]


def _alerta(v: _Visao, **campos) -> dict:
    contratos = campos.setdefault("contratos", [])
    campos.setdefault("acoes_sugeridas", [])
    return {**campos, "valor_em_jogo": v.valor(contratos)}


def alertas(grade: dict, dados: dict, pastas: list[str]) -> list[dict]:
    v = _Visao(grade, dados, pastas)
    lista = []

    for e in map(v.excecao, v.excecoes):
        if e["status"] == "vencida" and e["alcance"]:
            detalhe = f"A exceção {e['id']} venceu em {e['validade_ate']}."
            p = v.posicoes.get(e["posicao"])
            if p and p["suspeita"]:
                rotulos = ", ".join(sorted({m["rotulo"] for m in p["motivos"]}))
                detalhe += (
                    f" Além disso, a posição {p['id']} do playbook está desatualizada ({rotulos})."
                )
            lista.append(
                _alerta(
                    v,
                    id=f"exc-{e['id']}",
                    tipo="excecao_vencida",
                    severidade="critico",
                    titulo=f"Exceção {e['id']} vencida",
                    detalhe=detalhe,
                    excecao=e["id"],
                    posicao=e["posicao"],
                    contratos=e["alcance"],
                    responsavel_sugerido=e["aprovada_por"],
                    acoes_sugeridas=["renovar a exceção", "renegociar a cláusula"],
                )
            )
        elif e["status"] == "vencendo":
            ids = [c["id"] for c in e["sustenta"]]
            lista.append(
                _alerta(
                    v,
                    id=f"exc-{e['id']}",
                    tipo="excecao_vencendo",
                    severidade="alto" if e["dias_para_expirar"] <= 30 else "medio",
                    titulo=f"Exceção {e['id']} vence em {e['dias_para_expirar']} dias",
                    detalhe=f"Sustenta {_plural(len(ids), 'contrato', 'contratos')}.",
                    excecao=e["id"],
                    posicao=e["posicao"],
                    contratos=ids,
                    responsavel_sugerido=e["aprovada_por"],
                    acoes_sugeridas=["renovar a exceção", "preparar aditivo"],
                )
            )
        elif e["reconfirmar"] and e["status"] != "vencida":
            lista.append(
                _alerta(
                    v,
                    id=f"reconf-{e['id']}",
                    tipo="excecao_reconfirmar",
                    severidade="medio",
                    titulo=f"Exceção {e['id']} é anterior a uma mudança na lei",
                    detalhe="Aprovada antes de alteração legal relevante: reconfirmar.",
                    excecao=e["id"],
                    posicao=e["posicao"],
                    contratos=e["alcance"],
                    responsavel_sugerido=e["aprovada_por"],
                    acoes_sugeridas=["reconfirmar com quem aprovou"],
                )
            )

    for p in v.posicoes.values():
        if not p["suspeita"]:
            continue
        alteracoes = list(dict.fromkeys(m["alteracao"] for m in p["motivos"]))
        rotulos = ", ".join(dict.fromkeys(m["rotulo"] for m in p["motivos"]))
        contratos = list(dict.fromkeys(x["contrato"] for x in v.celulas if x["posicao"] == p["id"]))
        lista.append(
            _alerta(
                v,
                id=f"lei-{p['id']}",
                tipo="lei_alterada",
                severidade="alto",
                titulo=f"Posição {p['id']} ({p['titulo']}) anterior a {rotulos}",
                detalhe="A lei mudou depois da última revisão da posição.",
                posicao=p["id"],
                alteracoes=alteracoes,
                trilha=f"/central/trilha/{alteracoes[0]}",
                contratos=contratos,
                responsavel_sugerido=v.playbook.get(p["id"], {}).get("revisada_por"),
                acoes_sugeridas=["revisar a posição", "atualizar o modelo de cláusula"],
            )
        )

    for x in v.celulas:
        if x["status"] in PENDENTES:
            lista.append(
                _alerta(
                    v,
                    id=f"decisao-{x['contrato']}-{x['posicao']}",
                    tipo="decisao_pendente",
                    severidade="medio",
                    titulo=f"{v.contrato(x['contrato'])['apelido']}: decisão pendente"
                    f" em {x['posicao']}",
                    detalhe=" ".join(v.notas(x)),
                    posicao=x["posicao"],
                    status=x["status"],
                    contratos=[x["contrato"]],
                )
            )

    return sorted(lista, key=lambda a: (SEVERIDADE[a["severidade"]], -a["valor_em_jogo"], a["id"]))


def trilha(grade: dict, dados: dict, pastas: list[str], alteracao_id: str) -> dict | None:
    """Lei alterada -> dispositivos -> posições -> modelos -> exceções -> contratos."""
    alt = next((a for a in dados["alteracoes"] if a["id"] == alteracao_id), None)
    if alt is None:
        return None
    v = _Visao(grade, dados, pastas)
    alterados = set(alt["altera"])
    posicoes = [p for p in v.playbook.values() if alterados & set(p["fundamentos"])]
    ids = {p["id"] for p in posicoes}
    superadas = [p for p in posicoes if p["revisada_em"] < alt["data"]]
    contratos = list(dict.fromkeys(x["contrato"] for x in v.celulas if x["posicao"] in ids))
    return {
        "alteracao": {k: alt[k] for k in ("id", "rotulo", "data", "resumo")},
        "dispositivos": [
            dados["dispositivos"][d]["rotulo"] for d in alt["altera"] if d in dados["dispositivos"]
        ],
        "posicoes": [
            {
                "id": p["id"],
                "titulo": p["titulo"],
                "revisada_em": p["revisada_em"],
                "revisada_por": p["revisada_por"],
                "superada": p["revisada_em"] < alt["data"],
            }
            for p in posicoes
        ],
        "modelos": [
            {
                "id": p["clausula_modelo"]["id"],
                "posicao": p["id"],
                "texto": p["clausula_modelo"]["texto"],
            }
            for p in posicoes
            if p.get("clausula_modelo")
        ],
        "excecoes": [v.excecao(e) for e in v.excecoes if e["posicao"] in ids],
        "contratos": [
            {
                **v.contrato(c),
                "celulas": [
                    {"posicao": x["posicao"], "status": x["status"]}
                    for x in v.celulas
                    if x["contrato"] == c and x["posicao"] in ids
                ],
            }
            for c in contratos
        ],
        "responsavel_sugerido": superadas[0]["revisada_por"] if superadas else None,
    }
