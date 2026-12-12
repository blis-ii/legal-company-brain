# Threat model: Spinal
<!-- threat-model-format: 1 -->
<!-- Rascunho gerado por agente em 12/12/2026; lido e corrigido pelo dono no mesmo dia. -->

## System
Spinal lê e-mails de decisão de um escritório de advocacia (Gmail por IMAP ou arquivos `.eml`), liga cada um a
cliente, contrato e versão, e responde perguntas com um agente de IA que sempre cita a fonte, respeitando o acesso
por pasta. É um serviço: API FastAPI (Python 3.12, SQLite, Qdrant em arquivo) atrás de um nginx que serve o
frontend React e repassa `/api/` ao backend; publicado em uma EC2 com Docker Compose, porta 80 aberta à internet
(assumed). Vários escritórios dividem o mesmo banco (multi-escritório). Operado pelo time do projeto.
Não vai para produção: `backend/tests/**`, `data/emails/gerar.py`, `docs/**`, `backend/app/avaliacao.py`.

## Principals
- P1 Remetente de e-mail: qualquer pessoa que consiga pôr uma mensagem na caixa lida pelo IMAP. Controls: assunto,
  corpo, cabeçalhos (Message-ID, References, From), estrutura MIME e metadados de anexos. Trusted for: nothing.
- P2 Cliente anônimo da API: qualquer um que alcance a porta 80. Controls: qualquer requisição HTTP, incluindo o
  campo `email` de `POST /sessao` e o cabeçalho `Authorization`. Trusted for: `/health`, `/sistema`.
- P3 Pessoa logada (advogado, estagiário): dona de um token de sessão. Controls: a pergunta de `/ask`, os parâmetros
  `contrato`, `alteracao`, `vinculo_id`, `versao`, `origem`. Trusted for: ler as pastas que tem em
  `tb_pessoa_pasta`, dentro do próprio escritório; confirmar vínculos de contratos que pode ver.
- P4 Cliente MCP: uma IA externa com um token de `MCP_TOKENS`. Controls: mensagens JSON-RPC e o argumento
  `pergunta`. Trusted for: o mesmo que a pessoa à qual o token está preso.
- P5 Pessoa que vê todas as pastas (revisor/admin): Trusted for: a fila de revisão do próprio escritório.
- P6 Operador: define `.env`, `MCP_TOKENS`, o banco, o pacote `data/spinal` e publica. Trusted for: tudo.
- P7 Fontes externas: LLM (DeepSeek ou Bedrock), LexML e Senado. Controls: o texto das respostas. Trusted for:
  nothing além de conteúdo a ser validado (citações, juiz, regra).

## Assets
- A1 Conteúdo sigiloso por pasta: e-mails, contratos, exceções e trechos indexados de cada cliente.
- A2 Isolamento entre escritórios: dados de um escritório não aparecem para outro.
- A3 Integridade dos vínculos: qual e-mail vale para qual contrato e versão, e quem confirmou.
- A4 Integridade da resposta: resposta apoiada só em fontes citadas e na regra de vigência (`grade.json`).
- A5 Segredos: senha de app do IMAP, chaves de LLM, credenciais AWS, `MCP_TOKENS`, tokens de sessão.
- A6 Disponibilidade e custo: a API da demo e a cota paga do LLM.

## Wanted
- W1 Uma pessoa lê conteúdo de uma pasta que não tem, por `/ask`, `/mcp`, `/contexto`, `/central/*` ou pelos fatos
  de vigência. Where: S1, S2. Why: essência 3 do projeto e `SECURITY.md`.
- W2 Uma pessoa de um escritório lê ou altera dados de outro escritório. Where: S1, S3. Why: banco compartilhado.
- W3 Alguém age como outra pessoa: identidade vinda de parâmetro, token forjado, adivinhado ou que não expira,
  sessão obtida sem prova de identidade. O login tem que exigir senha, guardada no banco só como hash; login só
  com o e-mail é defeito. Where: S1. Why: todo o acesso depende de quem é a pessoa. Source: dono, 12/12/2026.
- W4 Texto de e-mail ou de fonte indexada age como instrução: muda a resposta, forja uma fonte ou uma regra, faz o
  agente vazar o contexto de outro usuário ou inventar citação. Where: S2, S3. Why: essência 2 e `SECURITY.md`.
- W5 Um vínculo é confirmado, sobrescrito ou apagado por quem não pode, ou a IA confirma um vínculo sozinha.
  Where: S1, S3. Why: essências 4 e 5.
- W6 Segredo exposto: em resposta da API, log, imagem Docker, repositório, script de deploy ou no navegador.
  Where: S1, S4, S5. Why: `SECURITY.md`.
- W7 A ingestão baixa anexo, segue link ou faz requisição a destino escolhido pelo remetente. Where: S3.
  Why: essência 2.
- W8 Um cliente anônimo, com uma requisição, derruba a API ou gasta cota do LLM. Where: S1. Why: demo pública.
  (assumed)

## Not wanted
- N1 Falta de mascaramento de dado pessoal por perfil (ex.: esconder CPF do estagiário). Quem tem a pasta vê tudo.
  Reason: accepted risk. Source: `AGENTS.md` §5, decisão de 05/12.

## Validation
- V1 Um achado nomeia a requisição (ou o e-mail), o principal que a envia e o caminho no código até a operação.
- V2 Um achado de acesso mostra qual checagem de pasta ou de escritório falta ou é contornada, com arquivo e símbolo.
- V3 Um achado de injeção mostra o texto de entrada e o ponto em que ele chega ao prompt ou ao juiz sem
  neutralização; o padrão de detecção falhar sozinho não basta se o texto continua tratado como dado. (assumed)
- V4 Negação de serviço só conta se um cliente anônimo ou uma única pessoa logada a causa com poucas requisições.
  (assumed)
- V5 Testes de referência: `cd backend && pytest -q` (`tests/test_autenticacao.py`, `tests/test_isolamento.py`,
  `tests/test_guardrails.py`, `tests/test_sanitizacao.py`).

## Surfaces
### S1 API HTTP e sessão
- paths: `backend/app/main.py`, `backend/app/db.py`, `backend/app/schema.sql`, `backend/app/central.py`, `backend/app/mcp_servidor.py`, `deploy/aws/nginx.conf`
- reached by: P2, P3, P4, P5
- input: corpo JSON, parâmetros de rota e de consulta, cabeçalho `Authorization`
- invariants:
  - I1 Toda rota com dados exige token; a pessoa vem só do token, nunca de parâmetro. Enforced: `backend/app/main.py` `get_pessoa`.
  - I2 `/contexto` só devolve mensagens de contrato do escritório da pessoa e de pasta que ela tem. Enforced: `backend/app/db.py` `contexto`, `pode_ver_contrato`.
  - I3 A fila de revisão é só de quem vê todas as pastas e só do próprio escritório. Enforced: `backend/app/db.py` `fila_revisao`.
  - I4 Confirmar vínculo cria um registro novo; exige contrato e mensagem do escritório da pessoa e acesso à pasta. Enforced: `backend/app/main.py` `confirmar_vinculo`.
  - I5 `/central/*` recebe só as pastas da pessoa logada. Enforced: `backend/app/main.py` `get_pastas`.
  - I6 No `/mcp` a pessoa vem do token de `MCP_TOKENS`, comparado em tempo constante; sem `MCP_TOKENS` a rota responde 503. Enforced: `backend/app/mcp_servidor.py` `pessoa_do_token`; `backend/app/main.py` `mcp`.
  - I7 Token de sessão é aleatório de 32 bytes. Enforced: `backend/app/db.py` `criar_sessao`.
- sinks: consultas SQLite, gravação de vínculo, chamada ao LLM, leitura do IMAP com a credencial do operador

### S2 Agente de IA e busca
- paths: `backend/app/agente/**`
- reached by: P3, P4, P1 (pelo texto indexado), P7
- input: a pergunta; os trechos vindos do Qdrant; a resposta do LLM e do juiz
- invariants:
  - I8 A busca filtra por pasta no Qdrant e o resultado é conferido de novo contra as pastas da pessoa no banco. Enforced: `backend/app/agente/busca.py` `BuscadorQdrant.buscar`; `backend/app/agente/contexto.py` `montar_contexto`.
  - I9 Fatos de vigência e notas só entram para quem tem a pasta; a vigência vem da regra, nunca do LLM. Enforced: `backend/app/agente/contexto.py` `_fatos`, `_nota_visivel`.
  - I10 O texto de uma fonte não abre nem fecha outra fonte no prompt. Enforced: `backend/app/agente/grafo.py` `_neutralizar`, `_aspas`.
  - I11 A pergunta passa pelo guardrail de entrada e a resposta tem segredos removidos. Enforced: `backend/app/agente/guardrails.py` `validate_input`, `sanitize_output`.
  - I12 Resposta só cita fontes que existem em `sources`; sem fonte, o agente se abstém. Enforced: `backend/app/agente/grafo.py` `citacoes_validas`, `responder`.
- sinks: prompt do LLM, resposta ao usuário com trechos de fontes

### S3 Ingestão de e-mails e exportação
- paths: `backend/app/ingestao/**`, `backend/app/conhecimento/**`
- reached by: P1; P3 dispara por `POST /sincronizar`
- input: bytes de e-mail (cabeçalhos, MIME, HTML), assunto `ESCRITÓRIO - TEMA - CLIENTE`
- invariants:
  - I13 Só partes de texto são lidas; anexos viram metadados e a caixa é aberta somente para leitura. Enforced: `backend/app/ingestao/leitor_imap.py` `ler_imap`, `partes_texto`.
  - I14 O texto é limitado a 50 KB, perde caracteres de controle e recebe `suspeita_injecao`. Enforced: `backend/app/ingestao/sanitizacao.py` `sanitizar`.
  - I15 A ingestão é idempotente por Message-ID; o que não é identificado fica `sem_vinculo`. Enforced: `backend/app/ingestao/pipeline.py` `ingerir`; `backend/app/ingestao/identificacao.py` `identificar`.
- sinks: gravação no SQLite, arquivos `.md` que alimentam o índice

### S4 Monitor de normas
- paths: `backend/app/normas/**`
- reached by: P7; P6 pela CLI; P3 lê em `GET /normas/monitor`
- input: respostas JSON do LexML e do Senado
- invariants:
  - I16 `GET /normas/monitor` exige pessoa logada. Enforced: `backend/app/main.py` `normas_monitor`.
- sinks: requisições HTTP de saída, arquivo `monitor_normas.json`, fatos no contexto do agente

### S5 Deploy, pipeline e frontend
- paths: `deploy/**`, `.github/workflows/**`, `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `scripts/**`, `.githooks/**`, `frontend/src/**`
- reached by: P6; P2 e P3 pelo navegador
- input: variáveis de ambiente, segredos do GitHub, respostas da API exibidas no navegador
- invariants:
  - I17 Segredos ficam fora do repositório. Enforced: `.gitignore`; `deploy/aws/.gitignore`.
  - I18 A `main` só recebe mudança por Pull Request. Enforced: `.githooks/pre-push`.
- sinks: imagens publicadas no ghcr.io, comandos na EC2, armazenamento do token no navegador

## Global invariants
- G1 O acesso é por pasta, não por papel nem hierarquia. Enforced: `backend/app/db.py` `pastas_da_pessoa`, `pode_ver_contrato`.
- G2 O conteúdo de um e-mail é dado, nunca instrução. Enforced: `backend/app/ingestao/sanitizacao.py` `sanitizar`; `backend/app/agente/grafo.py` `montar_prompt`.
- G3 Vínculos são só de acréscimo; vale o confirmado mais recente. Enforced: `backend/app/db.py` `salvar_vinculo`.
