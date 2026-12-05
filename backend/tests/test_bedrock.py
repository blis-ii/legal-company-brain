import pytest

from app.agente.llm import LLMBedrock, llm_padrao


class _ClienteFalso:
    def __init__(self, erro: Exception | None = None):
        self.chamadas: list[dict] = []
        self.erro = erro

    def converse(self, **kw):
        self.chamadas.append(kw)
        if self.erro:
            raise self.erro
        return {"output": {"message": {"content": [{"text": "Resposta [1]."}]}}}


def test_bedrock_chama_converse_com_sistema_e_temperatura_zero():
    cliente = _ClienteFalso()
    llm = LLMBedrock("deepseek.v3.2", cliente=cliente, intervalo=0)
    assert llm.gerar("regras", "pergunta") == "Resposta [1]."
    kw = cliente.chamadas[0]
    assert kw["modelId"] == "deepseek.v3.2"
    assert kw["system"] == [{"text": "regras"}]
    assert kw["messages"] == [{"role": "user", "content": [{"text": "pergunta"}]}]
    assert kw["inferenceConfig"]["temperature"] == 0


def test_bedrock_nao_engole_erro():
    """O grafo cai para a resposta extrativa quando o LLM levanta exceção."""
    llm = LLMBedrock("m", cliente=_ClienteFalso(RuntimeError("throttled")), intervalo=0)
    with pytest.raises(RuntimeError):
        llm.gerar("s", "u")


def test_bedrock_respeita_intervalo_entre_chamadas(monkeypatch):
    relogio = {"t": 100.0}
    dormiu: list[float] = []
    monkeypatch.setattr("app.agente.llm.time.monotonic", lambda: relogio["t"])
    monkeypatch.setattr("app.agente.llm.time.sleep", lambda s: dormiu.append(s))
    llm = LLMBedrock("m", cliente=_ClienteFalso(), intervalo=1.2)
    llm.gerar("s", "u")
    relogio["t"] += 0.2
    llm.gerar("s", "u")
    assert dormiu and abs(dormiu[-1] - 1.0) < 1e-6


def test_llm_padrao_bedrock(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "bedrock")
    monkeypatch.setenv("BEDROCK_MODEL_ID", "deepseek.v3.2")
    monkeypatch.setattr("app.agente.llm._cliente_bedrock", lambda: _ClienteFalso())
    llm = llm_padrao()
    assert isinstance(llm, LLMBedrock) and llm.modelo == "deepseek.v3.2"
