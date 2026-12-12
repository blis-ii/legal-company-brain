import asyncio
import logging
import os
import sqlite3
from collections.abc import Iterator
from contextlib import asynccontextmanager, suppress
from dataclasses import asdict
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app import central, db, mcp_servidor
from app.agente.busca import Buscador, buscador_padrao
from app.agente.contexto import carregar_grade
from app.agente.grafo import Source, responder
from app.agente.llm import LLM, LLMMock, llm_padrao
from app.ingestao.leitor_eml import ler_pasta_eml
from app.ingestao.modelos import VinculoNovo
from app.ingestao.pipeline import Resumo, ingerir
from app.normas import monitor

log = logging.getLogger("blis")

RAIZ = Path(__file__).resolve().parents[2]
SEED = RAIZ / "data" / "seed.json"


def abrir_banco() -> sqlite3.Connection:
    conn = db.conectar(os.environ.get("DB_PATH", "blis.db"))
    vazio = conn.execute("SELECT COUNT(*) FROM tb_pessoas").fetchone()[0] == 0
    if vazio and SEED.exists():
        db.carregar_seed(conn, SEED)
    return conn


def get_conn() -> Iterator[sqlite3.Connection]:
    conn = abrir_banco()
    try:
        yield conn
    finally:
        conn.close()


def get_pasta_emails() -> Path:
    return Path(os.environ.get("EMAILS_DIR", RAIZ / "data" / "emails"))


def sincronizar_imap(conn: sqlite3.Connection, escritorio: str) -> Resumo:
    from app.ingestao.leitor_imap import ler_imap

    faltando = [v for v in ("IMAP_HOST", "IMAP_USER", "IMAP_PASSWORD") if not os.environ.get(v)]
    if faltando:
        raise HTTPException(503, f"IMAP não configurado: defina {', '.join(faltando)} no .env")
    msgs = ler_imap(
        os.environ["IMAP_HOST"],
        os.environ["IMAP_USER"],
        os.environ["IMAP_PASSWORD"],
        escritorio,
    )
    return ingerir(conn, msgs, escritorio)


async def _polling(segundos: float) -> None:
    def rodada() -> None:
        conn = abrir_banco()
        try:
            # Sem ninguém logado no polling: cada escritório do banco lê os e-mails do seu assunto.
            for escritorio in db.escritorios(conn):
                log.info("polling IMAP %s: %s", escritorio, sincronizar_imap(conn, escritorio))
        finally:
            conn.close()

    while True:
        try:
            await asyncio.to_thread(rodada)
        except Exception:  # o polling não pode derrubar a API
            log.exception("falha no polling IMAP")
        await asyncio.sleep(segundos)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    segundos = os.environ.get("IMAP_POLL_SEGUNDOS")
    tarefa = asyncio.create_task(_polling(float(segundos))) if segundos else None
    yield
    if tarefa:
        tarefa.cancel()
        with suppress(asyncio.CancelledError):
            await tarefa


app = FastAPI(title="Spinal API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class AskRequest(BaseModel):
    question: str  # um campo "pessoa" no corpo é ignorado: quem pergunta vem do token


class AskResponse(BaseModel):
    answer: str
    sources: list[Source]
    abstencao: bool = False


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# ---------- Sessão: nomes lidos do banco a cada requisição ----------


@app.get("/sistema")
def sistema(conn: Annotated[sqlite3.Connection, Depends(get_conn)]) -> dict[str, str]:
    return {"nome": db.sistema_nome(conn)}


class SessaoRequest(BaseModel):
    email: str


class Sessao(BaseModel):
    token: str
    pessoa: int
    nome: str
    papel: str
    escritorio: str | None
    sistema: str
    pastas: list[str]


@app.post("/sessao", response_model=Sessao)
def sessao(req: SessaoRequest, conn: Annotated[sqlite3.Connection, Depends(get_conn)]) -> Sessao:
    """Login pelo e-mail (demo: sem senha). Devolve o token que as outras rotas exigem
    (Authorization: Bearer <token>). Não concede acesso: pasta é pasta."""
    p = db.pessoa_por_email(conn, req.email)
    if p is None:
        raise HTTPException(401, "e-mail não cadastrado")
    return Sessao(
        token=db.criar_sessao(conn, p["id"]),
        pessoa=p["id"],
        nome=p["nome"],
        papel=p["papel"],
        escritorio=db.escritorio_da_pessoa(conn, p["id"]),
        sistema=db.sistema_nome(conn),
        pastas=db.pastas_da_pessoa(conn, p["id"]) or [],
    )


def get_pessoa(
    conn: Annotated[sqlite3.Connection, Depends(get_conn)],
    authorization: Annotated[str | None, Header()] = None,
) -> int:
    """A pessoa vem só do token da sessão; nunca de um parâmetro escolhido pelo cliente."""
    esquema, _, token = (authorization or "").partition(" ")
    pessoa = db.pessoa_da_sessao(conn, token.strip()) if esquema.lower() == "bearer" else None
    if pessoa is None:
        raise HTTPException(
            401, "faça login em POST /sessao", headers={"WWW-Authenticate": "Bearer"}
        )
    return pessoa


PessoaLogada = Annotated[int, Depends(get_pessoa)]


# ---------- Etapas 4 e 5: motor de contexto e agente ----------


class _BuscadorIndisponivel:
    """Qdrant travado ou fora: a busca falha dentro do grafo, que se abstém (sem 500)."""

    def buscar(self, pergunta: str, pastas: list[str], limite: int = 8) -> list:
        raise RuntimeError("Qdrant indisponível")


@lru_cache
def _buscador_cacheado() -> Buscador:
    return buscador_padrao()  # exceção não é guardada no cache: tenta de novo no próximo /ask


def get_buscador() -> Buscador:
    try:
        return _buscador_cacheado()
    except Exception:
        log.exception(
            "Qdrant indisponível (em modo path:, outro processo pode estar usando a pasta)"
        )
        return _BuscadorIndisponivel()


@lru_cache
def get_grade() -> dict:
    return carregar_grade(
        Path(os.environ.get("GRADE_PATH", RAIZ / "data" / "spinal" / "grade.json"))
    )


@lru_cache
def get_llm() -> LLM:
    return llm_padrao()


def get_juiz(llm: Annotated[LLM, Depends(get_llm)]) -> LLM | None:
    """O juiz de saída usa o mesmo LLM; no modo mock não há juiz."""
    return None if isinstance(llm, LLMMock) else llm


@app.post("/ask", response_model=AskResponse)
def ask(
    req: AskRequest,
    pessoa: PessoaLogada,
    conn: Annotated[sqlite3.Connection, Depends(get_conn)],
    buscador: Annotated[Buscador, Depends(get_buscador)],
    grade: Annotated[dict, Depends(get_grade)],
    llm: Annotated[LLM, Depends(get_llm)],
    juiz: Annotated[LLM | None, Depends(get_juiz)],
) -> AskResponse:
    r = responder(conn, buscador, grade, llm, req.question, pessoa, juiz)
    return AskResponse(answer=r.answer, sources=r.sources, abstencao=r.abstencao)


@app.post("/mcp")
def mcp(
    msg: dict,
    conn: Annotated[sqlite3.Connection, Depends(get_conn)],
    buscador: Annotated[Buscador, Depends(get_buscador)],
    grade: Annotated[dict, Depends(get_grade)],
    llm: Annotated[LLM, Depends(get_llm)],
    juiz: Annotated[LLM | None, Depends(get_juiz)],
    authorization: Annotated[str | None, Header()] = None,
) -> Response:
    """O agente como servidor MCP (ver app/mcp_servidor.py). A pessoa vem do token."""
    if not os.environ.get("MCP_TOKENS"):
        raise HTTPException(503, "MCP desligado: defina MCP_TOKENS")
    pessoa = mcp_servidor.pessoa_do_token(authorization)
    if pessoa is None or db.pastas_da_pessoa(conn, pessoa) is None:
        raise HTTPException(401, "token inválido", headers={"WWW-Authenticate": "Bearer"})
    resposta = mcp_servidor.tratar(
        msg, lambda q: responder(conn, buscador, grade, llm, q, pessoa, juiz)
    )
    return Response(status_code=202) if resposta is None else JSONResponse(resposta)


@app.get("/mcp")
def mcp_sem_stream() -> Response:
    return Response(status_code=405, headers={"Allow": "POST"})


# ---------- Central (Ato 4): resumo, alertas, exceções e trilha ----------


@lru_cache
def get_dados_spinal() -> dict:
    """Playbook, normas, exceções e contratos: mesma pasta do grade.json."""
    grade = Path(os.environ.get("GRADE_PATH", RAIZ / "data" / "spinal" / "grade.json"))
    return central.carregar_dados(grade.parent)


def get_pastas(
    pessoa: PessoaLogada, conn: Annotated[sqlite3.Connection, Depends(get_conn)]
) -> list[str]:
    return db.pastas_da_pessoa(conn, pessoa) or []


Pastas = Annotated[list[str], Depends(get_pastas)]
Grade = Annotated[dict, Depends(get_grade)]
DadosSpinal = Annotated[dict, Depends(get_dados_spinal)]


@app.get("/central/resumo")
def central_resumo(pastas: Pastas, grade: Grade, dados: DadosSpinal) -> dict:
    """Resumo do dia: pontos verificados, posições desatualizadas, pendências e exceções."""
    return central.resumo(grade, dados, pastas)


@app.get("/central/alertas")
def central_alertas(pastas: Pastas, grade: Grade, dados: DadosSpinal) -> list[dict]:
    """Alertas por severidade (crítico, alto, médio) e valor em jogo."""
    return central.alertas(grade, dados, pastas)


@app.get("/central/excecoes")
def central_excecoes(pastas: Pastas, grade: Grade, dados: DadosSpinal) -> list[dict]:
    """Exceções com dono, alcance, prazo e o que cada uma sustenta."""
    return central.excecoes(grade, dados, pastas)


@app.get("/normas/monitor")
def normas_monitor(pessoa: PessoaLogada) -> dict:
    """Fundamentos do playbook conferidos nas fontes oficiais (LexML + Senado), por regra."""
    grade = Path(os.environ.get("GRADE_PATH", RAIZ / "data" / "spinal" / "grade.json"))
    relatorio = monitor.carregar_relatorio(grade.parent)
    if relatorio is None:
        raise HTTPException(404, "monitor ainda não rodou: python -m app.normas.monitor")
    return relatorio


@app.get("/central/trilha/{alteracao}")
def central_trilha(alteracao: str, pastas: Pastas, grade: Grade, dados: DadosSpinal) -> dict:
    """Por que estou vendo isso: lei, dispositivos, posições, modelos, exceções e contratos."""
    t = central.trilha(grade, dados, pastas, alteracao)
    if t is None:
        raise HTTPException(404, "alteração legal não encontrada")
    return t


# ---------- Etapas 1 e 2: fontes e ingestão ----------

Conn = Annotated[sqlite3.Connection, Depends(get_conn)]
PastaEmails = Annotated[Path, Depends(get_pasta_emails)]


@app.post("/sincronizar")
def sincronizar(
    conn: Conn,
    pasta: PastaEmails,
    pessoa: PessoaLogada,
    origem: Literal["imap", "eml"] = "eml",
) -> dict[str, int]:
    """Sincroniza como a pessoa logada: o escritório dela decide como o assunto é lido."""
    escritorio = db.escritorio_da_pessoa(conn, pessoa)
    if escritorio is None:
        raise HTTPException(409, "pessoa sem escritório cadastrado")
    if origem == "imap":
        try:
            resumo = sincronizar_imap(conn, escritorio)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(502, f"falha ao ler o IMAP: {type(e).__name__}") from e
    else:
        resumo = ingerir(conn, ler_pasta_eml(pasta), escritorio)
    return asdict(resumo)


@app.get("/contexto")
def get_contexto(contrato: str, pessoa: PessoaLogada, conn: Conn) -> dict:
    try:
        return db.contexto(conn, contrato, pessoa)
    except LookupError as e:
        raise HTTPException(404, "contrato não encontrado") from e
    except PermissionError as e:
        raise HTTPException(403, "sem acesso a este contrato") from e


@app.get("/revisao")
def get_revisao(pessoa: PessoaLogada, conn: Conn) -> list[dict]:
    try:
        return db.fila_revisao(conn, pessoa)
    except PermissionError as e:
        raise HTTPException(403, "a fila de revisão é só para quem vê todas as pastas") from e


class Confirmacao(BaseModel):
    contrato: str | None = None
    versao: int | None = None


@app.post("/vinculos/{vinculo_id}/confirmar", status_code=201)
def confirmar_vinculo(
    vinculo_id: int, corpo: Confirmacao, pessoa: PessoaLogada, conn: Conn
) -> dict:
    """Cria um vínculo novo (manual, confirmado) na mesma mensagem. Nada é sobrescrito."""
    atual = db.vinculo_base_por_id(conn, vinculo_id)
    if atual is None:
        raise HTTPException(404, "vínculo não encontrado")
    escritorio_id = db.escritorio_por_nome(conn, db.escritorio_da_pessoa(conn, pessoa))
    contrato_id = atual["contrato_id"]
    if corpo.contrato:
        c = db.contrato_por_codigo(
            conn, corpo.contrato, escritorio_id["id"] if escritorio_id else None
        )
        if c is None:
            raise HTTPException(404, "contrato não encontrado")
        contrato_id = c["id"]
    versao = corpo.versao or atual["versao_citada"]
    if contrato_id is None or versao is None or versao < 1:
        raise HTTPException(422, "informe contrato e versão para confirmar")
    if not db.versao_existe(conn, contrato_id, versao):
        raise HTTPException(422, "versão inexistente para este contrato")
    dono = conn.execute(
        "SELECT escritorio_id FROM tb_contratos WHERE id = ?", (contrato_id,)
    ).fetchone()
    if dono is None or escritorio_id is None or dono["escritorio_id"] != escritorio_id["id"]:
        raise HTTPException(404, "contrato não encontrado")
    mensagem = conn.execute(
        "SELECT escritorio_id FROM tb_mensagens WHERE id = ?", (atual["mensagem_id"],)
    ).fetchone()
    if mensagem is None or mensagem["escritorio_id"] != escritorio_id["id"]:
        raise HTTPException(404, "vínculo não encontrado")
    if not db.pode_ver_contrato(conn, pessoa, contrato_id):
        raise HTTPException(403, "sem acesso a este contrato")
    novo = VinculoNovo(contrato_id, versao, "manual", 1.0, atual["trecho"], "confirmado")
    novo_id = db.salvar_vinculo(conn, atual["mensagem_id"], novo, confirmado_por=pessoa)
    return db.vinculo_por_id(conn, novo_id)
