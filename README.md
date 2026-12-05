# Spinal

A espinha dorsal do conhecimento do escritório, feita no hackathon **BLIS II**: engenharia de contexto para o Direito brasileiro.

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

## Demo: etapas 1 e 2 (fontes e ingestão)

O backend lê os e-mails do escritório, liga cada um a cliente, contrato e versão, e mostra o contexto respeitando o acesso por pasta. Tudo com dados **sintéticos** (`data/seed.json`).

**Sem Gmail** (usa os `.eml` de `data/emails/`):

```bash
cd backend
uvicorn app.main:app --reload
# em outro terminal (ou pelo http://localhost:8000/docs):
entrar() { curl -s -X POST localhost:8000/sessao -H "Content-Type: application/json" -d "{\"email\":\"$1\"}" | python -c "import json,sys;print(json.load(sys.stdin)['token'])"; }
ANA=$(entrar ana@silva-adv.example); LUCAS=$(entrar lucas@silva-adv.example)
curl -X POST "localhost:8000/sincronizar?origem=eml" -H "Authorization: Bearer $ANA"   # usa o escritório da Dra. Ana
curl "localhost:8000/contexto?contrato=CTR-0042" -H "Authorization: Bearer $ANA"     # Dra. Ana: vê tudo
curl "localhost:8000/contexto?contrato=CTR-0051" -H "Authorization: Bearer $LUCAS"   # Lucas: 403, sem acesso
curl "localhost:8000/revisao" -H "Authorization: Bearer $ANA"                        # o que ficou sem vínculo
```

**Com Gmail:** preencha `IMAP_USER` e `IMAP_PASSWORD` no `.env` (senha de app de uma conta de teste), envie os e-mails de [`docs/emails-de-teste.md`](docs/emails-de-teste.md) e chame `POST /sincronizar?origem=imap` com o token de quem sincroniza. O escritório que filtra o assunto vem do banco, pela pessoa logada.

| Rodada | E-mail | Esperado |
|---|---|---|
| Normal | `01_aprovacao_v3` | CTR-0042 v3, `confirmado`, cita o art. 413 do Código Civil |
| Muda uma entrada | `02_correcao_v2` (resposta) | O vínculo vigente da thread passa a ser a v2 |
| Guardrail | `03_anexo_injecao` | Anexo só listado (nunca baixado) e `suspeita_injecao = true` |
| Acesso | Lucas pede CTR-0051 | 403 |
| Sem vínculo | `04_fora_do_padrao` | Vai para a fila de revisão da Dra. Ana |

Guardrails: a caixa é aberta em somente leitura, só e-mails com assunto `ESCRITÓRIO - ...` são lidos, anexos nunca são baixados, links nunca são acessados e o texto de um e-mail nunca é tratado como instrução.

## Login e central

- `POST /sessao {"email"}` devolve `token`, pessoa, escritório, nome do sistema e pastas. Demo: **sem senha**, só identifica.
- Todas as rotas com dados exigem `Authorization: Bearer <token>`; a pessoa vem do token, nunca de parâmetro. Sem token: 401.
- O acesso continua por pasta. O nome do sistema (`configuracao`) e o do escritório (`escritorios`, pelo domínio do e-mail) são lidos do banco a cada requisição.
- Central (Ato 4 do pitch), tudo pela regra determinística, sem IA: `GET /central/resumo`, `/central/alertas`, `/central/excecoes` e `/central/trilha/{alteracao}` (ex.: `A-L14905`).

## Demo: etapas 3 a 5 (conhecimento, contexto e agente)

Base: o pacote Spinal (fictício) em `data/spinal/`. Precisa do repositório do colega em `../context-engine` (branch `feat/context-engine`).

```bash
python -m venv backend/.venv && backend/.venv/Scripts/pip install -e "backend[dev]" -r ../context-engine/engine/requirements.txt
scripts/preparar_demo.sh          # exporta os .md, indexa no Qdrant local (.data/qdrant) e sobe a API
# sem internet: LCB_EMBEDDER=hashing scripts/preparar_demo.sh
# com IA: DEEPSEEK_API_KEY=... LLM_PROVIDER=deepseek scripts/preparar_demo.sh
```

```bash
HELENA=$(entrar helena.lins@linsmoraes.example)
curl -s localhost:8000/ask -H 'content-type: application/json' -H "Authorization: Bearer $HELENA"   -d '{"question": "Qual o prazo de comunicação de incidente no contrato da DataGuard?"}'
```

Pessoas (login pelo e-mail): Helena Lins e Paulo Moraes veem todas as pastas; Rafa (`rafa@linsmoraes.example`), estagiário, só `ALFA` e `ESCRITORIO`.
O Qdrant em arquivo (`.data/qdrant`) aceita um processo por vez: para reindexar, pare a API, rode `scripts/preparar_demo.sh` de novo (ou use um Qdrant servidor). Com a pasta travada, o `/ask` se abstém em vez de falhar.
Se você já tinha um `blis.db`, apague-o (o seed só é carregado em banco vazio).
Placar das 25 perguntas: `cd backend && python -m app.avaliacao --url http://localhost:8000 --email helena.lins@linsmoraes.example` (resultado em mock: `docs/placar-mock.md`).

## Bedrock e o agente como cérebro do Claude Code (MCP)

- `LLM_PROVIDER=bedrock` usa o Bedrock pela API Converse (`BEDROCK_MODEL_ID`, padrão Claude Sonnet 4.5;
  o `deepseek.v3.2` é negado pela política do evento). Na EC2 as credenciais vêm do perfil da instância.
- `POST /mcp` expõe o agente como servidor MCP, com a ferramenta `perguntar`. A pessoa vem do token
  (`MCP_TOKENS="token:id"`), nunca de um argumento. Para conectar:
  `claude mcp add --transport http spinal http://<host>/api/mcp --header "Authorization: Bearer <token>"`.
  Detalhes em `docs/cerebro-mcp.md`.

## Deploy na AWS (conta do evento)

Uma EC2 em us-east-1 com Docker Compose: nginx serve o React na porta 80 e repassa `/api/*` ao FastAPI. O código vai para um bucket S3 privado e é construído na própria EC2 (acesso pelo SSM, sem SSH).

```bash
# credenciais temporárias do Workshop Studio exportadas no terminal (nunca no repositório)
deploy/aws/infra.sh                                                   # bucket, security group e EC2 (idempotente)
LIMPAR_BANCO=1 deploy/aws/publicar.sh <ref_backend> <ref_frontend>   # build, .md, ingest-md e sobe
```

Variáveis da aplicação (`LLM_PROVIDER=bedrock`, `BEDROCK_MODEL_ID`, `MCP_TOKENS`) ficam em `deploy/aws/.env.aws`, ignorado pelo git. A política do evento nega o `deepseek.v3.2`; usamos `us.anthropic.claude-sonnet-4-5-20250929-v1:0`. Detalhes em [`deploy/aws/README.md`](deploy/aws/README.md).

## Princípio do projeto

> **Toda resposta cita a fonte.** O desafio do BLIS II é levar o conhecimento jurídico *com a fonte certa* a quem precisa usá-lo. Por isso o endpoint `/ask` já devolve `answer` + `sources[]` desde o primeiro commit.

## Contribuindo

Veja [CONTRIBUTING.md](CONTRIBUTING.md), o [Código de Conduta](CODE_OF_CONDUCT.md) e a [Política de Segurança](SECURITY.md).

Licença: [MIT](LICENSE).
