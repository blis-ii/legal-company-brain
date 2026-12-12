# Spinal

A espinha dorsal do conhecimento do escritório, feita no hackathon **BLIS II**: engenharia de contexto para o Direito brasileiro.

O Spinal lê os e-mails de decisão de um escritório de advocacia, liga cada um ao cliente, ao contrato e à versão certos, e deixa uma IA responder perguntas **sempre citando a fonte**, respeitando quem pode ver cada pasta.

Público-alvo: escritórios de médio a grande porte.

## Princípios

1. **Toda resposta cita a fonte**: qual e-mail, de quem, quando e qual trecho. O endpoint `/ask` devolve `answer` + `sources[]`.
2. **O conteúdo de um e-mail é dado, nunca instrução.** Anexos nunca são baixados, links nunca são acessados e tentativas de injeção são marcadas (`suspeita_injecao`).
3. **Acesso por pasta**, não por hierarquia. Quem não tem a pasta não vê nada dela.
4. **Nada é adivinhado.** O que não foi identificado fica `sem_vinculo` e vai para revisão humana. A IA nunca confirma um vínculo sozinha.
5. **Vínculos só de acréscimo.** Uma correção cria um vínculo novo; vale o confirmado mais recente da conversa.
6. **Só dados sintéticos** no repositório.

## Como funciona

| Etapa | O que faz | Estado |
|---|---|---|
| 1. Fontes | Gmail via IMAP (somente leitura) e `.eml` de backup | ✅ pronta |
| 2. Ingestão | Lê o assunto, limpa o texto, detecta injeção, extrai leis citadas, identifica contrato e versão | ✅ pronta |
| 3. Conhecimento | Exporta um `.md` por fonte (contrato, e-mail, playbook, alteração legal) e indexa no Qdrant | ✅ pronta |
| 4. Motor de contexto | Busca o que é relevante, filtrado pelas pastas da pessoa, com fatos de vigência vindos de regra | ✅ pronta |
| 5. Agente de IA | Pipeline LangGraph: guardrail de entrada, resposta citando a fonte, juiz de saída e guardrail de saída (DeepSeek ou `mock`) | ✅ pronta |
| 6. Interface e auditoria | Perguntas, respostas com fonte e fila de revisão | ⬜ a fazer |

O design e o plano das etapas 3 a 5 estão em [`docs/superpowers/specs/`](docs/superpowers/specs/). A visão de produto (vigência do conhecimento jurídico: "isso ainda é verdade hoje?") está em [`docs/ideia-vigencia-do-conhecimento.md`](docs/ideia-vigencia-do-conhecimento.md).

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | Python 3.12, FastAPI, SQLite, pytest, ruff |
| Frontend | React + Vite, TypeScript |
| IA | LangGraph, DeepSeek, Qdrant, fastembed |
| CI | GitHub Actions: lint, testes e build a cada PR |
| CD | Imagens Docker publicadas no GHCR a cada push na `main` |

## Rodando

```bash
cp .env.example .env          # preencha as chaves de API

# backend: http://localhost:8000/docs
cd backend
pip install -e ".[dev]"
uvicorn app.main:app --reload

# frontend
cd frontend
npm install
npm run dev

# ou tudo junto
docker compose up --build
```

Testes do backend (o mesmo que o CI roda):

```bash
cd backend
ruff check . && ruff format --check . && pytest -q
```

## Demo: etapas 1 e 2 (fontes e ingestão)

Tudo com dados **sintéticos** (`data/seed.json`).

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
- O acesso continua por pasta. O nome do sistema (`tb_configuracao`) e o do escritório (`tb_escritorios`, pelo domínio do e-mail) são lidos do banco a cada requisição.
- Central (Ato 4 do pitch), tudo pela regra determinística, sem IA: `GET /central/resumo`, `/central/alertas`, `/central/excecoes` e `/central/trilha/{alteracao}` (ex.: `A-L14905`).

## Demo: etapas 3 a 5 (conhecimento, contexto e agente)

Base: o pacote Spinal (fictício) em `data/spinal/`. Precisa do repositório do colega em `../context-engine` (branch `feat/context-engine`).

```bash
python -m venv backend/.venv && backend/.venv/Scripts/pip install -e "backend[dev]" -r ../context-engine/engine/requirements.txt
scripts/preparar_demo.sh          # exporta os .md, indexa no Qdrant local (.data/qdrant) e sobe a API
# sem internet: LCB_EMBEDDER=hashing scripts/preparar_demo.sh
# com IA: DEEPSEEK_API_KEY=... LLM_PROVIDER=deepseek scripts/preparar_demo.sh
```

A API não lê o `.env` sozinha (só o `docker compose` lê). Para usar as chaves do `.env` no script, carregue-as antes: `set -a; . ./.env; set +a`.

```bash
HELENA=$(entrar helena.lins@linsmoraes.example)
curl -s localhost:8000/ask -H 'content-type: application/json' -H "Authorization: Bearer $HELENA"   -d '{"question": "Qual o prazo de comunicação de incidente no contrato da DataGuard?"}'
```

Pessoas (login pelo e-mail): Helena Lins e Paulo Moraes veem todas as pastas; Rafa (`rafa@linsmoraes.example`), estagiário, só `ALFA` e `ESCRITORIO`.

- O Qdrant em arquivo (`.data/qdrant`) aceita um processo por vez: para reindexar, pare a API e rode `scripts/preparar_demo.sh` de novo (ou use um Qdrant servidor). Com a pasta travada, o `/ask` se abstém em vez de falhar.
- O banco SQLite usa o schema normalizado (`tb_`, `idx_`, `vw_`) e **`data/seed.json` é a fonte: a base é recriada, sem migrador**. Se você já tinha um `blis.db` no formato antigo (`pessoas`, `pastas`, `acessos`), apague-o e suba a API de novo — o seed recria tudo; `conectar` recusa o formato antigo com erro em vez de migrar.
- Placar das 25 perguntas: `cd backend && python -m app.avaliacao --url http://localhost:8000 --email helena.lins@linsmoraes.example`. Em `mock`: 19/21 fontes certas e 0/2 abstenções ([`docs/placar-mock.md`](docs/placar-mock.md)). Com DeepSeek: 14/21 fontes certas e 2/2 abstenções; com a busca híbrida (PR #18), 18/21 e 2/2. Quando a busca não acha o trecho, o agente se abstém em vez de inventar.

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

## Monitor de normas (fontes oficiais)

`python -m app.normas.monitor` confere cada fundamento do playbook (`data/spinal/normas.json`) nas fontes oficiais: o **LexML** resolve a URN para a norma no Senado e os **dados abertos do Senado** listam, por dispositivo, as normas que o alteraram. Alteração assinada depois da revisão da posição gera alerta, por regra (sem LLM). Norma que a base do escritório ainda não conhece sai como `fora_da_base`.

- Relatório em `data/spinal/monitor_normas.json` (verificado em 05/12/2026: P2 alterada pela Lei 14.905/2024; P6 alterada pela Lei 14.711/2023, que a base ainda não tinha).
- `GET /normas/monitor` (com login) devolve o relatório; o agente cita o achado como "Monitor oficial da posição Pn".
- No deploy, o `publicar.sh` roda a verificação ao vivo; se a fonte oficial falhar, vale o relatório do pacote.

## Contribuindo

**Não há push direto na `main`.** Toda mudança entra por Pull Request. Depois de clonar, ative os hooks do repositório uma vez:

```bash
git config core.hooksPath .githooks
```

O hook `.githooks/pre-push` recusa qualquer push para a `main`.

Veja também [CONTRIBUTING.md](CONTRIBUTING.md), o [Código de Conduta](CODE_OF_CONDUCT.md) e a [Política de Segurança](SECURITY.md).

Licença: [MIT](LICENSE).
