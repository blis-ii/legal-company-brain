# BLIS II: Template de projeto

Template para os projetos do hackathon **BLIS II**: engenharia de contexto para o Direito brasileiro.

Clique em **Use this template** para criar o repositório do seu time.

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | Python 3.12, FastAPI, pytest, ruff |
| Frontend | Next.js 15, React 19, TypeScript |
| CI | GitHub Actions: lint, testes e build a cada PR |
| CD | Imagens Docker publicadas no GHCR a cada push na `main` |

## Rodando

```bash
cp .env.example .env          # preencha as chaves de API

# backend: http://localhost:8000/docs
cd backend
pip install -e ".[dev]"
uvicorn app.main:app --reload

# frontend: http://localhost:3000
cd frontend
npm install
npm run dev

# ou tudo junto
docker compose up --build
```

## Princípio do projeto

> **Toda resposta cita a fonte.** O desafio do BLIS II é levar o conhecimento jurídico *com a fonte certa* a quem precisa usá-lo. Por isso o endpoint `/ask` já devolve `answer` + `sources[]` desde o primeiro commit.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md), o [Código de Conduta](CODE_OF_CONDUCT.md) e a [Política de Segurança](SECURITY.md).

Licença: [MIT](LICENSE).
