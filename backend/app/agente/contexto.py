"""Etapa 4: motor de contexto.

1. Pastas da pessoa vêm do NOSSO banco (acesso por pasta).
2. Busca no Qdrant filtrada por essas pastas.
3. Conferência dupla, falha fechada: trecho de pasta que a pessoa não tem é descartado.
4. Fatos de vigência vêm da regra determinística (grade.json), nunca da IA.
"""

import json
import re
import sqlite3
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

from app import db
from app.agente.busca import Buscador, Trecho
from app.normas.monitor import carregar_relatorio, frases_por_posicao

MAX_FATOS = 6
CANDIDATOS = 100  # o Qdrant devolve mais; a reordenação escolhe os TRECHOS melhores
TRECHOS = 8
PESO_PALAVRAS = 0.6
BONUS_CITADO = 0.3
_VAZIAS = {
    "qual",
    "quais",
    "contrato",
    "contratos",
    "cliente",
    "para",
    "pela",
    "pelo",
    "este",
    "esta",
    "isso",
    "como",
    "onde",
    "quando",
    "ainda",
    "algum",
    "alguma",
    "sobre",
    "deve",
}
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
    abster: bool = False  # a regra diz que a cláusula perguntada não existe


def carregar_grade(caminho: Path) -> dict:
    """Lê grade.json e anota a pasta (cliente) de cada contrato, vinda de contratos.json."""
    caminho = Path(caminho)
    grade = json.loads(caminho.read_text(encoding="utf-8"))
    meta = caminho.parent / "contratos.json"
    contratos = json.loads(meta.read_text("utf-8"))["contratos"] if meta.exists() else []
    grade["pasta_do_contrato"] = {c["id"]: c["cliente"] for c in contratos}
    grade["apelidos"] = {c["id"]: c.get("apelido", "") for c in contratos if c.get("apelido")}
    exc = caminho.parent / "excecoes.json"
    grade["pasta_da_excecao"] = (
        {e["id"]: e["cliente"] for e in json.loads(exc.read_text("utf-8"))["excecoes"]}
        if exc.exists()
        else {}
    )
    grade["monitor"] = frases_por_posicao(carregar_relatorio(caminho.parent))
    return grade


# Palavras da pergunta que apontam uma posição, além das palavras do próprio título dela.
SINONIMOS = {
    "teto": "responsabilidade",
    "tribut": "tributos",
    "reforma": "tributos",
    "testemunh": "assinatura",
    "usura": "juros",
    "indice": "correcao",
    "lgpd": "incidente",
}


def _norm(texto: str) -> str:
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return sem_acento.lower()


def _alvo(pergunta: str, grade: dict) -> tuple[list[str], list[str]]:
    """Contratos (pelo apelido) e posições (pelas palavras do título) citados na pergunta."""
    q = _norm(pergunta)
    contratos = [c for c, a in grade.get("apelidos", {}).items() if _norm(a) in q]
    palavras = set(re.findall(r"[a-z]{4,}", q))
    palavras |= {v for k, v in SINONIMOS.items() if any(p.startswith(k) for p in palavras)}
    posicoes = []
    for p in grade.get("posicoes", []):
        titulo = set(re.findall(r"[a-z]{4,}", _norm(p["titulo"]))) - {"seguranca"}
        if any(t[:6] == w[:6] for t in titulo for w in palavras):
            posicoes.append(p["id"])
    return contratos, posicoes


def _radicais(texto: str) -> set[str]:
    palavras = set(re.findall(r"[a-z0-9]{4,}", _norm(texto))) - _VAZIAS
    palavras |= {v for k, v in SINONIMOS.items() if any(p.startswith(k) for p in palavras)}
    return {p[:6] for p in palavras}


def _reordenar(trechos: list[Trecho], pergunta: str, grade: dict) -> list[Trecho]:
    """Busca híbrida: nota do vetor + palavras da pergunta no trecho + contrato/posição citados."""
    alvo = _radicais(pergunta)
    contratos, posicoes = _alvo(pergunta, grade)

    def nota(t: Trecho) -> float:
        texto = _radicais(f"{t.titulo} {t.texto}")
        palavras = len(alvo & texto) / len(alvo) if alvo else 0.0
        citado = (t.contrato or t.doc_id) in contratos or t.doc_id in posicoes
        # Exceções são aprovadas por e-mail: pergunta sobre exceção puxa os e-mails.
        citado = citado or (t.tipo == "email" and any(a.startswith("excec") for a in alvo))
        return t.score + PESO_PALAVRAS * palavras + (BONUS_CITADO if citado else 0.0)

    return sorted(trechos, key=nota, reverse=True)[:TRECHOS]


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


def _fatos(
    trechos: list[Trecho], grade: dict, pastas: set[str], pergunta: str = ""
) -> tuple[list[Fato], bool]:
    hoje = grade.get("hoje", "")
    pasta_do_contrato = grade.get("pasta_do_contrato", {})
    # O que a pergunta nomeia vem antes do que a busca trouxe.
    contratos, posicoes = _alvo(pergunta, grade)
    nomeados = bool(contratos)
    for t in trechos:
        if nomeados and t.tipo != "playbook":
            continue
        c = t.doc_id if t.tipo == "contrato" else t.contrato
        if c and c not in contratos:
            contratos.append(c)
        if t.tipo == "playbook" and t.doc_id not in posicoes:
            posicoes.append(t.doc_id)
    # Falha fechada: contrato de pasta desconhecida ou que a pessoa não tem não gera fato.
    contratos = [c for c in contratos if pasta_do_contrato.get(c) in pastas]
    titulos = {p["id"]: p["titulo"] for p in grade.get("posicoes", [])}

    celulas = []
    abster = False
    if contratos and posicoes:
        alvo = [
            x
            for x in grade.get("celulas", [])
            if x["contrato"] in contratos and x["posicao"] in posicoes
        ]
        abster = bool(alvo) and all(x["status"] == "nao_localizado" for x in alvo)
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
                if frase := grade.get("monitor", {}).get(p["id"]):
                    fatos.append(
                        Fato(f"Monitor oficial da posição {p['id']}", "fonte oficial", frase)
                    )
    return fatos[:MAX_FATOS], abster


def montar_contexto(
    conn: sqlite3.Connection, buscador: Buscador, grade: dict, pergunta: str, pessoa_id: int
) -> Contexto:
    pastas = db.pastas_da_pessoa(conn, pessoa_id)
    if pastas is None:
        raise PermissionError("pessoa desconhecida")
    permitidas = set(pastas)
    candidatos = buscador.buscar(pergunta, sorted(permitidas), limite=CANDIDATOS)
    trechos = _reordenar([t for t in candidatos if t.pasta in permitidas], pergunta, grade)
    fatos, abster = _fatos(trechos, grade, permitidas, pergunta)
    return Contexto(trechos, fatos, abster)
