# Guia para agentes: estado atual do projeto

> Leia este arquivo antes de qualquer tarefa. Ele diz o que é o projeto, o que já existe, o que foi decidido e qual é o próximo passo. **Atualize a seção "Estado atual" ao terminar uma etapa.**
>
> Última atualização: 05/12/2026, 14h40.

## 1. O projeto em uma frase

**Legal Company Brain** (hackathon BLIS II): lê os e-mails de decisão de um escritório de advocacia, liga cada um ao cliente, contrato e versão certos, e deixa uma IA responder perguntas **sempre citando a fonte**, respeitando quem pode ver cada pasta.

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
- **Remoto:** `https://github.com/blis-ii/legal-company-brain`. **Nenhuma branch foi enviada ainda.** Não faça push nem abra PR sem o dono pedir.

| Branch | Conteúdo | Estado |
|---|---|---|
| `main` | Template inicial + schema do banco (SQLite) + seed sintético + specs | base |
| `feat/ingestao` | Etapas 1 e 2 completas (leitura de e-mail, identificação, API, demo) | **a mais atual do backend**, 69 testes verdes |
| `feat/frontend-react-vite` | Frontend migrado de Next.js para React + Vite, CI com `npm ci` | pronta, ainda não juntada com `feat/ingestao` |

## 4. Estado atual

| Etapa (fluxo do time) | Estado |
|---|---|
| 1. Fontes (Gmail via IMAP, `.eml` de backup) | ✅ pronta em `feat/ingestao` (IMAP testado com mock; falta testar com uma conta Gmail real) |
| 2. Ingestão e normalização | ✅ pronta em `feat/ingestao` |
| 3. Camada de conhecimento (`.md` → Qdrant) | 🟡 em design. O embedding no Qdrant é feito pelo sistema **de um colega do time**; nós geramos os `.md` |
| 4. Motor de contexto | 🟡 em design (junto com a 5) |
| 5. Agente de IA com guardrail | 🟡 em design: caminho **A** escolhido (ver §5) |
| 6. Interface e auditoria | ⬜ não começou (o frontend só chama o `/ask` de exemplo) |

**Próximo passo:** escrever o design das etapas 3 a 5 em `docs/superpowers/specs/` e obter a aprovação do dono **antes** de qualquer código.

### O que existe em `feat/ingestao` (backend, Python 3.12 + FastAPI + SQLite)

```
backend/app/
  main.py               API: /health, /ask (stub), /sincronizar, /contexto, /revisao, /vinculos/{id}/confirmar
  db.py, schema.sql     banco SQLite, seed, consultas com acesso por pasta
  ingestao/
    assunto.py          lê o assunto "ESCRITÓRIO - TEMA - CLIENTE" (ignora Re:/Fwd:/ENC:)
    sanitizacao.py      limpa o texto, limita a 50 KB, detecta injeção, HTML → texto
    leis.py             extrai "art. 413 do Código Civil", "Lei 8.245/91, art. 4"
    leitor_eml.py       lê .eml (só texto; anexos viram metadados)
    leitor_imap.py      Gmail somente leitura, BODY.PEEK só das partes de texto
    identificacao.py    contrato e versão por regra + thread; natureza da mensagem
    pipeline.py         ingestão idempotente por Message-ID
data/seed.json          pastas, pessoas, clientes e contratos SINTÉTICOS
data/emails/*.eml       roteiro da demo (gerado por data/emails/gerar.py)
docs/emails-de-teste.md os mesmos e-mails, para enviar pelo Gmail
```

Specs e plano já executados: `docs/superpowers/specs/2026-12-05-fontes-e-ingestao-design.md`, `docs/superpowers/specs/2026-12-05-validacao-design.md`, `docs/superpowers/plans/2026-12-05-fontes-e-ingestao.md`.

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

### Pendente de decisão
- Formato do `.md` e o contrato com o sistema do colega. **Proposta (não aprovada):** um `.md` por e-mail, com cabeçalho YAML contendo `message_id` (ID estável para substituir sem duplicar), `pasta`, `cliente`, `contrato`, `versao`, `status_vinculo`, `suspeita_injecao` e `data`. A `pasta` vai para o payload do Qdrant para filtrar o acesso na busca.
- Qual banco substitui o SQLite (o `ia-eko` usa PostgreSQL, MongoDB, Redis e Neo4j opcional).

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

Demo sem Gmail: `POST /sincronizar?origem=eml`, depois `GET /contexto?contrato=CTR-0042&pessoa=1` (Dra. Ana, vê tudo) e `GET /contexto?contrato=CTR-0051&pessoa=2` (Lucas, 403). Roteiro completo no `README.md`.

## 8. Regras de trabalho

- Respostas e documentos em **português**.
- Teste primeiro (TDD); o CI (`ruff` + `pytest` no backend; lint, type check e build no frontend) precisa ficar verde.
- Commits pequenos, mensagens no padrão `tipo(escopo): descrição`.
- Nada de push, PR ou merge sem o dono pedir.
- Prazo do hackathon: até as **18h de 05/12/2026**.
