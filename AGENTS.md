# Guia para agentes: estado atual do projeto

> Leia este arquivo antes de qualquer tarefa. Ele diz o que é o projeto, o que já existe, o que foi decidido e qual é o próximo passo. **Atualize a seção "Estado atual" ao terminar uma etapa.**
>
> Última atualização: 10/12/2026 (schema normalizado `tb_`/`idx_`, seed como fonte e recriação sem migrador; PRs #17 das citações, #18 da busca híbrida e #19/#21 do README já na `main`).

## 1. O projeto em uma frase

**Spinal** (antes "Legal Company Brain"; hackathon BLIS II): lê os e-mails de decisão de um escritório de advocacia, liga cada um ao cliente, contrato e versão certos, e deixa uma IA responder perguntas **sempre citando a fonte**, respeitando quem pode ver cada pasta.

## 2. A essência (não negociável)

Qualquer mudança tem que preservar isto:

1. **Toda resposta cita a fonte** (qual e-mail, de quem, quando, qual trecho). O endpoint `/ask` devolve `answer` + `sources[]` desde o primeiro commit.
2. **O conteúdo de um e-mail é dado, nunca instrução.** Anexos nunca são baixados, links nunca são acessados, tentativas de injeção são marcadas (`suspeita_injecao`).
3. **Acesso por pasta**, não por hierarquia. Quem não tem a pasta não vê nada dela.
4. **Nada é adivinhado:** o que não foi identificado fica `sem_vinculo` e vai para revisão humana. A IA nunca confirma um vínculo sozinha.
5. **Vínculos são só de acréscimo:** uma correção cria um vínculo novo; vale o confirmado mais recente da conversa.
6. **Só dados sintéticos** no repositório. Nada de `.env`, senha ou dado real de cliente.

A visão de produto (vigência do conhecimento jurídico: "isso ainda é verdade hoje?") está em `docs/ideia-vigencia-do-conhecimento.md`.

## 3. Onde está o código

- **Pasta de trabalho:** `C:\Users\heitormiasato-ieg\Documents - Fora do OneDrive\template`.
  A cópia antiga em `OneDrive - Instituto J&F\...\BLIS\repos\template` está **desatualizada: não use**. (O `&` no caminho também quebra o `npm run` no Windows.)
- **Remoto:** `https://github.com/blis-ii/legal-company-brain`. A `main` só recebe mudanças por Pull Request: o hook `.githooks/pre-push` recusa push direto (ative com `git config core.hooksPath .githooks`). Não faça push nem abra PR sem o dono pedir.

| Branch | Conteúdo | Estado |
|---|---|---|
| `main` | Etapas 1 a 5 (PR #14), citações/juiz (PR #17) e busca híbrida (PR #18) | **base atual**, CI verde |
| `feat/frontend-react-vite` | Frontend migrado de Next.js para React + Vite | PR #15 aberto, com o time humano; precisa mandar `{question, pessoa}` ao `/ask` |
| `docs/readme` | README do Legal Company Brain, hook que bloqueia push na `main`, este arquivo | PRs #19 e #21 mergeados |
| `feat/login-escritorio` | `POST /sessao {email}` → token; pessoa só pelo `Authorization: Bearer`; escritório vindo do banco | pronta, 149 testes (sessão template-50); login sem senha (demo) |
| `feat/deploy-aws` | Deploy na AWS (EC2), sobre a `feat/central` | pronta; republicar só depois do merge |
| `feat/cerebro-mcp` | Provedor Bedrock (`LLM_PROVIDER=bedrock`) e rota `/mcp` | pronta, 161 testes (sessão template-59) |
| `feat/central` | Sobre a `feat/cerebro-mcp`; token obrigatório em todos os endpoints | pronta, 183 testes (sessão template-50) |

## 4. Estado atual

| Etapa (fluxo do time) | Estado |
|---|---|
| 1. Fontes (Gmail via IMAP, `.eml` de backup) | ✅ pronta em `feat/ingestao` (IMAP testado com mock; falta testar com uma conta Gmail real) |
| 2. Ingestão e normalização | ✅ pronta em `feat/ingestao` |
| 3. Camada de conhecimento (`.md` → Qdrant) | ✅ `app/conhecimento/exportar.py` gera os `.md`; o `ingest-md` do colega (`blis-ii/context-engine`, branch `feat/context-engine`, PR #15) indexa |
| 4. Motor de contexto | ✅ `app/agente/contexto.py`: busca por pasta, conferência dupla no nosso banco, fatos de vigência de `grade.json` |
| 5. Agente de IA com guardrail | ✅ `app/agente/grafo.py` (LangGraph): guardrail → contexto → responder → juiz → correção → guardrail. `mock`: 19/21 fontes certas, 0/2 abstenções. **DeepSeek (chave real): 14/21 fontes certas, 2/2 abstenções**; as perdas eram abstenções porque a busca não trazia a cláusula certa. A busca híbrida do PR #18 (100 candidatos reordenados por vetor + palavras + contrato citado) subiu para **18/21 fontes, 2/2 abstenções** (faltam Q3, Q9 e Q25). As citações `[n]` seguem a ordem de `sources` e o juiz tolera texto em volta do JSON (PR #17) |
| 6. Interface e auditoria | ⬜ não começou. **Login obrigatório**: o frontend faz `POST /sessao {email}` e manda `Authorization: Bearer <token>` no `/ask {question}` e na `/central/*` |

**Próximo passo:** o dono abre os PRs, nesta ordem: `feat/login-escritorio` → `feat/cerebro-mcp` → `feat/central` → `feat/deploy-aws`; republicar a EC2 depois do merge; ajustar o frontend (PR #15) ao login; etapa 6. A API não lê o `.env` sozinha: carregue com `set -a; . ./.env; set +a` antes do `scripts/preparar_demo.sh`.

**Schema do banco (SQLite da demo):** normalizado até 5FN com prefixos `tb_` (tabelas), `idx_` (índices), `vw_` (views) e constraints/triggers nomeadas (`pk_`, `fk_`, `uq_`, `ck_`, `tr_`). Exemplos: `tb_pessoas`, `tb_pastas`, `tb_pessoa_pasta`, `tb_contratos`, `tb_contrato_versoes`, `tb_mensagens`, `tb_vinculos`, `tb_sessoes`. **`data/seed.json` é a fonte**: o banco é **recriado a partir do seed**, sem migrador. Um `blis.db` no formato antigo (`pessoas`, `pastas`, `acessos`, ...) não é migrado: `conectar` recusa com `RuntimeError` e a base deve ser recriada (apague o `.db` e suba a API/rode o seed de novo). Invariantes validadas em `backend/tests/test_schema_normalizado.py` (nomes padronizados, contagens/IDs do seed, idempotência, versão vigente derivada de `tb_contrato_versoes`, escritório por domínio do e-mail).

### O que existe em `feat/ingestao` (backend, Python 3.12 + FastAPI + SQLite)

```
backend/app/
  main.py               API: /health, /sistema, /sessao {email} → token; com Bearer: /ask {question}, /central/*, /sincronizar, /contexto, /revisao, /vinculos/{id}/confirmar
  db.py, schema.sql     banco SQLite normalizado (tb_/idx_/vw_), seed.json como fonte, consultas com acesso por pasta
  ingestao/
    assunto.py          lê o assunto "ESCRITÓRIO - TEMA - CLIENTE" (ignora Re:/Fwd:/ENC:)
    sanitizacao.py      limpa o texto, limita a 50 KB, detecta injeção, HTML → texto
    leis.py             extrai "art. 413 do Código Civil", "Lei 8.245/91, art. 4"
    leitor_eml.py       lê .eml (só texto; anexos viram metadados)
    leitor_imap.py      Gmail somente leitura, BODY.PEEK só das partes de texto
    identificacao.py    contrato e versão por regra + thread; natureza da mensagem
    pipeline.py         ingestão idempotente por Message-ID
  conhecimento/exportar.py  etapa 3: um .md por fonte (contrato, e-mail, playbook, norma)
  agente/busca.py       busca no Qdrant do colega filtrada por pasta (mesmo modelo de embedding)
  agente/contexto.py    pastas da pessoa + conferência dupla + fatos de vigência (regra)
  agente/grafo.py       pipeline LangGraph, prompt, citações [n], abstenção
  agente/guardrails.py  injeção/fraude na entrada; só segredos removidos na saída
  agente/juiz.py        juiz de saída (LLM) adaptado do ia-eko
  agente/llm.py         DeepSeek (httpx) e mock; cai para extrativo se o LLM falhar
  avaliacao.py          placar das 25 perguntas do gabarito
data/seed.json          pastas, pessoas, clientes e contratos SINTÉTICOS (+ Lins & Moraes: Helena=3, Paulo=4, Rafa=5)
data/spinal/            pacote Spinal (fictício): contratos, e-mails, playbook, normas, gabarito, grade.json
scripts/preparar_demo.sh  exporta .md → ingest-md → sobe a API
data/emails/*.eml       roteiro da demo (gerado por data/emails/gerar.py)
docs/emails-de-teste.md os mesmos e-mails, para enviar pelo Gmail
```

Specs e planos já executados: `docs/superpowers/specs/2026-12-05-fontes-e-ingestao-design.md`, `docs/superpowers/specs/2026-12-05-validacao-design.md`, `docs/superpowers/plans/2026-12-05-fontes-e-ingestao.md`, `docs/superpowers/specs/2026-12-05-conhecimento-e-agente-design.md`, `docs/superpowers/plans/2026-12-05-conhecimento-e-agente.md`.

## 5. Decisões tomadas (não reabrir sem o dono)

| Data | Decisão |
|---|---|
| 05/12 | Público-alvo mudou: escritórios de **médio a grande porte**. O banco vai mudar para isso. |
| 05/12 | A saída da nossa ingestão passa a ser **arquivos `.md`**, que o sistema do colega transforma em embeddings no **Qdrant**. |
| 05/12 | O **agente de IA e o guardrail ficam no nosso repositório**, lendo o Qdrant do colega. |
| 05/12 | Caminho **A**: trazer o **pipeline e o guardrail** do [`ia-eko`](https://github.com/EcoCiente-Instituto-J-F/ia-eko) (MIT) para dentro do **nosso** backend (FastAPI + LangGraph), sem trazer os bancos e especialistas dele. O caminho B (usar o `ia-eko` inteiro como base) foi descartado: arriscado demais para o prazo. |
| 05/12 | LLM: **DeepSeek** (`LLM_PROVIDER=deepseek`, já suportado pelo `ia-eko`). |
| 05/12 | **Não** haverá mascaramento de dados por perfil (ex.: esconder CPF do estagiário). Quem tem acesso à pasta vê tudo. |
| 05/12 | Frontend em React + Vite (não Next.js). |
| 05/12 | Contrato com o colega: **um `.md` por fonte** com cabeçalho `id, tipo, pasta, titulo, contrato, data, autor, suspeita_injecao`; o colega indexa com `ingest-md` (corte por cláusula, IDs `uuid5`, busca por pasta). Detalhes: spec das etapas 3 a 5, §6. |
| 05/12 | Banco para escritórios maiores: **PostgreSQL (Neon)**, schema `fontes.*` que o colega já portou. A demo segue no SQLite. |
| 05/12 | Perguntas da demo = as 25 de `data/spinal/gabarito_perguntas.json` (roteiro ao vivo de 6 no spec, §2); o placar entra no pitch. |
| 05/12 | Vigência vem da **regra** (`grade.json`), nunca do LLM. Pastas: `ALFA`, `BETA`, `GAMA` (por cliente) e `ESCRITORIO` (playbook e normas). |
| 05/12 | O projeto se chama **Spinal**. O nome do sistema (`tb_configuracao.sistema_nome`) e o do escritório (`tb_escritorios`, pelo domínio do e-mail no `POST /sessao`) vêm do **banco a cada requisição**: nada de `.env` nem de reiniciar a API. O login identifica; o acesso continua só por pasta. |
| 10/12 | Schema SQLite normalizado com `tb_`, `idx_`, `vw_` e constraints/triggers nomeadas. **`data/seed.json` é a fonte e o banco é recriado, sem migrador**: base antiga (`pessoas`, `pastas`, `acessos`) é recusada por `conectar`; apague o `.db` e recrie pelo seed. |

### Pendente de decisão
- Resolvido: `feat/ingestao` entrou na `main` (PR #14) e a busca por pasta do colega entrou na `feat/context-engine` dele (PR #15 do `context-engine`).
- PRs do dependabot (#6 a #13): **ignorar** por decisão do dono.
- IA da demo: DeepSeek pela API própria (testado) ou Claude Sonnet 4.5 pelo Bedrock do evento (o `deepseek.v3.2` é negado pela política do evento; Bedrock em `feat/cerebro-mcp`, já no ar na EC2).

## 6. O que aproveitar do `ia-eko` (caminho A)

Pipeline LangGraph: `guardrail_entrada → memória → orquestrador → especialista → juiz_saida → (correção) → guardrail_saida`.

- `src/security/guardrails.py`: regex de injeção, privacidade e fraude; `sanitize_output` remove CPF, e-mail e segredos.
- `src/security/policies.py` + `tool_scope.py`: autorização perfil × ação; a IA não escolhe de quem são os dados; tool fora da lista é negada (falha fechada).
- `src/prompts/shared/judges.py`: juiz de entrada (LLM) e juiz de saída, que confere a resposta contra as evidências consultadas.
- `src/services/qdrant_service.py`, `rag_service.py`: busca no Qdrant.
- Modo `LLM_PROVIDER=mock`: roda sem chamar nenhuma IA (útil para CI e demo offline).

**Não trazer:** MongoDB, Redis, Neo4j, memória de conversa, especialistas de reciclagem (`faq`, `educacional`, `analytics`, `coletas`, `grafo`) e perfis de condomínio. Os perfis viram os nossos (advogado, estagiário, admin) e a autorização vira **acesso por pasta**.

## 7. Como rodar e testar (`feat/ingestao`)

```bash
cd backend
pip install -e ".[dev]"
ruff check . && ruff format --check . && pytest -q      # o mesmo que o CI roda
uvicorn app.main:app --reload                           # http://localhost:8000/docs
```

Demo sem Gmail: login em `POST /sessao {email}` (devolve `token`); com `Authorization: Bearer <token>`: `POST /sincronizar?origem=eml`, `GET /contexto?contrato=CTR-0042` (Dra. Ana, vê tudo) e `GET /contexto?contrato=CTR-0051` (Lucas, 403). Roteiro completo no `README.md`.

Se existir um `blis.db` de antes do schema `tb_`, **recrie o banco**: apague o arquivo e deixe a API recriar a partir de `data/seed.json` (não há migração automática). Os testes usam banco em memória (`:memory:`) sempre recriado pelo seed.

## 8. Regras de trabalho

- Respostas e documentos em **português**.
- Teste primeiro (TDD); o CI (`ruff` + `pytest` no backend; lint, type check e build no frontend) precisa ficar verde.
- Commits pequenos, mensagens no padrão `tipo(escopo): descrição`.
- Nada de push, PR ou merge sem o dono pedir. Push direto na `main` nunca: sempre por PR.
- Prazo do hackathon: até as **18h de 05/12/2026**.

## 9. Login, central e deploy

- **Login:** `POST /sessao {email}` → `token` (demo sem senha). Toda rota com dados exige `Authorization: Bearer <token>`; a pessoa vem do token, **nunca** de parâmetro (teste: `backend/tests/test_autenticacao.py`). Acesso continua por pasta.
- **Central:** `app/central.py`, rotas `/central/resumo`, `/alertas`, `/excecoes`, `/trilha/{alteracao}`. Só regra determinística (`grade.json` + pacote), sem LLM.
- **Deploy:** `deploy/aws/` (EC2 + Docker Compose, S3 privado, SSM). `infra.sh` e `publicar.sh`; segredos em `deploy/aws/.env.aws` (ignorado). Qdrant em arquivo: a indexação roda com a API parada. Ordem de merge combinada: `main ← login-escritorio ← cerebro-mcp ← central ← deploy-aws`.

## 10. Bedrock e `/mcp` (branch `feat/cerebro-mcp`)

- `app/agente/llm.py`: `LLMBedrock` (Converse, 1,2 s entre chamadas, erros sobem para o grafo cair no extrativo). `LLM_PROVIDER=bedrock`; o modelo padrão é Claude Sonnet 4.5 porque o `deepseek.v3.2` é **negado** pela política do evento. Trocar o LLM da decisão "DeepSeek" é decisão do dono.
- `app/mcp_servidor.py` + rota `POST /mcp` no `main.py`: MCP por JSON-RPC sem streaming (passa pelo nginx em `/api/mcp`). Ferramenta única `perguntar`, mesmo pipeline do `/ask`. A pessoa vem do token (`MCP_TOKENS`); sem `MCP_TOKENS` a rota responde 503. Como conectar: `docs/cerebro-mcp.md`.

## 11. Monitor de normas (branch `feat/monitor-normas`)

- `app/normas/monitor.py`: LexML (URN → código no Senado; fallback em `CODIGOS_SENADO`) + dados abertos do Senado (`disps[].refs`: normas que alteraram cada artigo). Regra: alteração assinada depois de `revisada_em` da posição = alerta; norma ausente de `normas.json` = `fora_da_base`. O Planalto não responde a partir daqui (timeout), por isso não é usado.
- Relatório versionado em `data/spinal/monitor_normas.json`; ao vivo no deploy em `/estado/monitor_normas.json` (`MONITOR_NORMAS_SAIDA`). A CLI não grava se alguma consulta falhar.
- Entra no contexto como fato "Monitor oficial da posição Pn" (só para quem tem a pasta `ESCRITORIO`) e em `GET /normas/monitor`.
- Limites: só leis federais com URN; resoluções de agência (ex.: ANPD 15/2024) e a reforma tributária (sem URN de dispositivo) continuam só na base curada.
