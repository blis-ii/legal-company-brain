"""Etapa 4: motor de contexto.

1. Pastas da pessoa vêm do NOSSO banco (acesso por pasta).
2. Busca no Qdrant filtrada por essas pastas.
3. Conferência dupla, falha fechada: trecho de pasta que a pessoa não tem é descartado.
4. Fatos de vigência vêm da regra determinística (grade.json), nunca da IA.
"""

import json
import re
import sqlite3
from dataclasses import dataclass, field
from pathlib import Path

from app import db
from app.agente.busca import Buscador, Trecho

MAX_FATOS = 6
ESCRITORIO = "ESCRITORIO"

STATUS = {
    "conforme": "conforme ao playbook",
    "desvio_coberto": "desvio do playbook coberto por exceção",
    "desvio_sem_cobertura": "desvio do playbook sem exceção que o cubra",
    "nao_localizado": "nenhuma cláusula localizada para esta posição (abster-se)",
}


@dataclass
class Fato:
    titulo: str
    local: str
    texto: str


@dataclass
class Contexto:
    trechos: list[Trecho]
    fatos: list[Fato] = field(default_factory=list)


def carregar_grade(caminho: Path) -> dict:
    """Lê grade.json e anota a pasta (cliente) de cada contrato, vinda de contratos.json."""
    caminho = Path(caminho)
    grade = json.loads(caminho.read_text(encoding="utf-8"))
    meta = caminho.parent / "contratos.json"
    pastas = {}
    if meta.exists():
        pastas = {c["id"]: c["cliente"] for c in json.loads(meta.read_text("utf-8"))["contratos"]}
    grade["pasta_do_contrato"] = pastas
    exc = caminho.parent / "excecoes.json"
    grade["pasta_da_excecao"] = (
        {e["id"]: e["cliente"] for e in json.loads(exc.read_text("utf-8"))["excecoes"]}
        if exc.exists()
        else {}
    )
    return grade


def _rotulos(motivos: list[dict]) -> str:
    vistos: dict[str, str] = {}
    for m in motivos:
        vistos.setdefault(m["rotulo"], m["data"])
    return "; ".join(f"{r} ({d})" for r, d in vistos.items())


def _nota_visivel(nota: str, pastas: set[str], grade: dict) -> bool:
    """Falha fechada: nota que cita exceção ou cliente de pasta que a pessoa não tem é omitida."""
    pasta_exc = grade.get("pasta_da_excecao", {})
    for e in re.findall(r"\bE\d+\b", nota):
        if pasta_exc.get(e) not in pastas:
            return False
    clientes = set(pasta_exc.values()) | set(grade.get("pasta_do_contrato", {}).values())
    return not any(re.search(rf"\b{re.escape(c)}\b", nota) for c in clientes - pastas)


def _texto_celula(c: dict, titulo_posicao: str, hoje: str, pastas: set[str], grade: dict) -> str:
    partes = [
        f"Regra determinística (grade de {hoje}): contrato {c['contrato']}, "
        f"posição {c['posicao']} ({titulo_posicao})",
        f"status: {STATUS.get(c['status'], c['status'])}",
    ]
    if c.get("clausula"):
        partes.append(f"cláusula {c['clausula']}")
    if c.get("alerta_vigencia"):
        partes.append(
            "alerta de vigência: lei alterada depois da última revisão — "
            + _rotulos(c.get("motivos_vigencia", []))
        )
    exc = c.get("excecao")
    if exc and grade.get("pasta_da_excecao", {}).get(exc.get("id")) not in pastas:
        exc = None  # exceção de pasta que a pessoa não tem
    if exc:
        if exc.get("expirada"):
            prazo = "expirada"
        elif exc.get("dias_para_expirar") is not None:
            prazo = f"vigente, expira em {exc['dias_para_expirar']} dias"
        else:
            prazo = "vigente"
        aviso = ""
        if exc.get("suspeita") and exc.get("motivos"):
            aviso = (
                "; atenção: exceção aprovada antes de alteração legal, precisa ser reconfirmada — "
                + _rotulos(exc["motivos"])
            )
        partes.append(
            f"exceção {exc['id']} aprovada por {exc['aprovada_por']} em {exc['aprovada_em']} "
            f"({prazo}){aviso}"
        )
    notas = [n for n in c.get("notas", []) if _nota_visivel(n, pastas, grade)]
    if notas:
        partes.append("notas: " + " ".join(notas))
    return "; ".join(partes).rstrip(".") + "."


def _texto_posicao(p: dict, hoje: str) -> str:
    if p.get("suspeita") and p.get("motivos"):
        return (
            f"Regra determinística (grade de {hoje}): a posição {p['id']} ({p['titulo']}) "
            f"precisa de revisão; houve alteração legal depois da última revisão: "
            f"{_rotulos(p['motivos'])}."
        )
    return (
        f"Regra determinística (grade de {hoje}): a posição {p['id']} ({p['titulo']}) não tem "
        f"alerta; nenhuma alteração legal posterior à última revisão."
    )


def _fatos(trechos: list[Trecho], grade: dict, pastas: set[str]) -> list[Fato]:
    hoje = grade.get("hoje", "")
    pasta_do_contrato = grade.get("pasta_do_contrato", {})
    contratos: list[str] = []
    posicoes: list[str] = []
    for t in trechos:
        c = t.doc_id if t.tipo == "contrato" else t.contrato
        if c and c not in contratos:
            contratos.append(c)
        if t.tipo == "playbook" and t.doc_id not in posicoes:
            posicoes.append(t.doc_id)
    # Falha fechada: contrato de pasta desconhecida ou que a pessoa não tem não gera fato.
    contratos = [c for c in contratos if pasta_do_contrato.get(c) in pastas]
    titulos = {p["id"]: p["titulo"] for p in grade.get("posicoes", [])}

    celulas = []
    for c in contratos:
        doc = [x for x in grade.get("celulas", []) if x["contrato"] == c]
        if posicoes:
            celulas += [x for x in doc if x["posicao"] in posicoes]
        else:
            celulas += [x for x in doc if x.get("alerta_vigencia") or x.get("excecao")][:3]
    fatos = [
        Fato(
            f"Grade de vigência, {x['contrato']} × {x['posicao']}",
            f"regra, {hoje}",
            _texto_celula(x, titulos.get(x["posicao"], ""), hoje, pastas, grade),
        )
        for x in celulas
    ]
    if ESCRITORIO in pastas:
        for p in grade.get("posicoes", []):
            if p["id"] in posicoes:
                fatos.append(
                    Fato(
                        f"Vigência da posição {p['id']}", f"regra, {hoje}", _texto_posicao(p, hoje)
                    )
                )
    return fatos[:MAX_FATOS]


def montar_contexto(
    conn: sqlite3.Connection, buscador: Buscador, grade: dict, pergunta: str, pessoa_id: int
) -> Contexto:
    pastas = db.pastas_da_pessoa(conn, pessoa_id)
    if pastas is None:
        raise PermissionError("pessoa desconhecida")
    permitidas = set(pastas)
    trechos = [t for t in buscador.buscar(pergunta, sorted(permitidas)) if t.pasta in permitidas]
    return Contexto(trechos, _fatos(trechos, grade, permitidas))
