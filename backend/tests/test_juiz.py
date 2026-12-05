import json
from pathlib import Path

import httpx
import pytest

from app import db
from app.agente.busca import Trecho
from app.agente.contexto import carregar_grade
from app.agente.grafo import ABSTENCAO, responder
from app.agente.juiz import julgar
from app.agente.llm import LLMDeepSeek, llm_padrao

RAIZ = Path(__file__).resolve().parents[2]


@pytest.fixture
def conn():
    c = db.conectar()
    db.carregar_seed(c, RAIZ / "data" / "seed.json")
    return c


@pytest.fixture
def grade() -> dict:
    return carregar_grade(RAIZ / "data" / "spinal" / "grade.json")


def _helena(conn) -> int:
    return conn.execute("SELECT id FROM pessoas WHERE nome = 'Helena Lins'").fetchone()[0]


C4 = Trecho("C4", "contrato", "ALFA", "C4 · DataGuard", "cl. 8.3", "", "", "10 dias úteis.", 0.9)
P4 = Trecho("P4", "playbook", "ESCRITORIO", "Playbook P4", "posição", "", "", "2 d.u.", 0.5)


class Buscador:
    def buscar(self, pergunta, pastas, limite=8):
        return [C4, P4]


class Fila:
    def __init__(self, *respostas: str):
        self.respostas, self.chamadas = list(respostas), []

    def gerar(self, sistema: str, usuario: str) -> str:
        self.chamadas.append(usuario)
        return self.respostas.pop(0)


APROVA = json.dumps({"aprovado": True, "motivo": ""})
REPROVA = json.dumps({"aprovado": False, "motivo": "afirmação sem fonte"})


def test_citacao_inexistente_corrige(conn, grade):
    llm = Fila("Dez dias [7].", "Dez dias úteis [1].")
    r = responder(conn, Buscador(), grade, llm, "prazo", _helena(conn), juiz=Fila(APROVA))
    assert r.answer == "Dez dias úteis [1]."
    assert "reprovada" in llm.chamadas[1]


def test_juiz_reprova_e_correcao_aprovada(conn, grade):
    llm = Fila("Vinte dias [1].", "Dez dias úteis [1].")
    r = responder(conn, Buscador(), grade, llm, "prazo", _helena(conn), juiz=Fila(REPROVA, APROVA))
    assert r.answer == "Dez dias úteis [1]."
    assert "afirmação sem fonte" in llm.chamadas[1]


def test_reprova_duas_vezes_abstem(conn, grade):
    llm = Fila("Vinte dias [1].", "Trinta dias [1].")
    r = responder(conn, Buscador(), grade, llm, "prazo", _helena(conn), juiz=Fila(REPROVA, REPROVA))
    assert r.answer == ABSTENCAO
    assert r.abstencao is True


def test_juiz_recebe_fontes_como_dado():
    juiz = Fila(APROVA)
    assert julgar(juiz, "Dez dias [1].", ["[1] C4 cl. 8.3: 10 dias úteis."]) == (True, "")
    assert "10 dias úteis" in juiz.chamadas[0]


def test_juiz_json_invalido_reprova():
    aprovado, motivo = julgar(Fila("ok"), "Dez dias [1].", ["[1] 10 dias"])
    assert aprovado is False
    assert motivo


def test_juiz_json_com_cercas_aceito():
    assert julgar(Fila(f"```json\n{APROVA}\n```"), "x [1]", ["[1] y"])[0] is True


def test_deepseek_payload():
    visto = {}

    def handler(req: httpx.Request) -> httpx.Response:
        visto["url"] = str(req.url)
        visto["auth"] = req.headers["authorization"]
        visto["corpo"] = json.loads(req.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": "Resposta [1]."}}]})

    llm = LLMDeepSeek("chave-teste", transport=httpx.MockTransport(handler))
    assert llm.gerar("sistema", "usuario") == "Resposta [1]."
    assert visto["url"] == "https://api.deepseek.com/chat/completions"
    assert visto["auth"] == "Bearer chave-teste"
    assert visto["corpo"]["model"] == "deepseek-chat"
    assert visto["corpo"]["temperature"] == 0
    assert [m["role"] for m in visto["corpo"]["messages"]] == ["system", "user"]


def test_deepseek_sem_chave(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "deepseek")
    monkeypatch.delenv("DEEPSEEK_API_KEY", raising=False)
    with pytest.raises(RuntimeError, match="DEEPSEEK_API_KEY"):
        llm_padrao()


class Quebrado:
    def gerar(self, sistema: str, usuario: str) -> str:
        raise ConnectionError("deepseek fora")


def test_llm_fora_cai_para_extrativo(conn, grade):
    r = responder(conn, Buscador(), grade, Quebrado(), "prazo", _helena(conn), juiz=Quebrado())
    assert "[1]" in r.answer
    assert r.abstencao is False
    assert r.sources[0].location == "cl. 8.3"


class CaiNaCorrecao:
    def __init__(self):
        self.n = 0

    def gerar(self, sistema: str, usuario: str) -> str:
        self.n += 1
        if self.n > 1:
            raise ConnectionError("deepseek fora")
        return "Dez dias [7]."


def test_llm_cai_na_correcao_abstem(conn, grade):
    r = responder(conn, Buscador(), grade, CaiNaCorrecao(), "prazo", _helena(conn))
    assert r.answer == ABSTENCAO


def test_juiz_aceita_texto_antes_do_json():
    class Llm:
        def gerar(self, sistema, usuario):
            return 'Analisando o rascunho:\n{"aprovado": true, "motivo": ""}\nFim.'

    assert julgar(Llm(), "x [1]", ["[1] y"]) == (True, "")


def test_juiz_com_json_quebrado_vale_o_veredito_explicito():
    class LLMQuebrado:
        def gerar(self, sistema: str, usuario: str) -> str:
            return '```json\n{"aprovado": true, "motivo": "diz "conforme" sem escapar"}\n```'

    assert julgar(LLMQuebrado(), "R [1]", ["[1] (regra) G: status: conforme"]) == (True, "")
