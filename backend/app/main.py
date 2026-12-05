from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="BLIS II API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class Source(BaseModel):
    """De onde veio a informação: o coração do desafio BLIS II."""

    title: str
    location: str  # ex.: "Modelo de contrato v3, cláusula 7.2" ou URL
    excerpt: str


class AskRequest(BaseModel):
    question: str


class AskResponse(BaseModel):
    answer: str
    sources: list[Source]


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/ask", response_model=AskResponse)
def ask(req: AskRequest) -> AskResponse:
    # TODO: trocar pelo pipeline real (recuperação + LLM). Toda resposta deve citar fontes.
    return AskResponse(
        answer=f"Resposta de exemplo para: {req.question}",
        sources=[
            Source(
                title="Código Civil, art. 421",
                location="https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm",
                excerpt=(
                    "A liberdade contratual será exercida nos limites da função social do contrato."
                ),
            )
        ],
    )
