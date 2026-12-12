# Spinal: funcionalidades essenciais da continuação

> **Status:** catálogo de funcionalidades para aprovação do dono (09/12/2026).
>
> Este documento não é um plano de implementação. Depois de aprovado, os próximos passos são UX e modelagem de dados. Só então vêm os planos por grupo.
>
> **Base:** `🧠SPINAL.docx`, `AGENTS.md`, `docs/ideia-vigencia-do-conhecimento.md`, branches `feat/central` e `feat/cerebro-mcp`, e o repositório `ia-eko` (referência para sessão, memória e autenticação externa).

## 1. Objetivo

O objetivo é sair do protótipo de hackathon para um produto que dê certo em um escritório real, de médio a grande porte.

O Spinal será entregue personalizado para cada empresa. O motivo: cada empresa pode já ter um serviço externo que cuida de identidade e de acessos. O Spinal deve se encaixar nesse serviço, em vez de impor o seu.

A IA muda em três pontos:

- Passa a conversar: lembra do que foi dito na conversa e das preferências da pessoa.
- Continua acessível por MCP para outras IAs.
- Ganha segurança e criptografia básicas.

Este documento lista o que precisa existir. Como cada item aparece na tela (UX) e como é gravado (modelagem de dados) ficam para as próximas etapas.

## 2. O que não muda (essência)

Qualquer funcionalidade deste catálogo precisa preservar estes seis pontos:

1. Toda resposta cita a fonte (`answer` + `sources[]`).
2. Conteúdo de e-mail e de documento é dado, nunca instrução. Isso passa a valer também para histórico e memória.
3. Acesso por pasta. Quem não tem a pasta não vê nada dela. Vale para conversa, memória e MCP.
4. Nada é adivinhado: o que não foi identificado vai para revisão humana. A IA nunca confirma um vínculo sozinha.
5. Vínculos são só de acréscimo.
6. Só dados sintéticos no repositório.

Além disso, a vigência vem de regra determinística, nunca do LLM.

## 3. Decisões que este documento reabre

Duas decisões de 05/12 mudam. As outras continuam como estão.

| Decisão anterior (05/12) | Nova decisão (09/12) | Motivo |
|---|---|---|
| "Não trazer MongoDB, Redis e memória de conversa do `ia-eko`" (`AGENTS.md`, §6) | Passam a entrar: MongoDB para sessão, histórico e memória; Redis para apoio (ponteiro de sessão, trava, cota, cache) | O prazo do hackathon acabou. Conversa contínua é requisito do produto |
| "Login só por e-mail, sem senha (demo)" | Identidade e acesso passam a ser plugáveis por empresa | Empresas podem já ter serviço próprio |

O que continua igual:

- Neo4j continua fora. O grafo de dependências fica em tabelas relacionais (consulta exata e auditável).
- Não há mascaramento de dados por perfil.
- PostgreSQL é o banco relacional de destino.
- O frontend é React + Vite.

## 4. Abordagens consideradas

### 4.1 Onde guardar conversa e memória

Foram avaliadas três opções. O dono escolheu a opção A.

| Opção | Como funciona | Vantagem | Custo ou problema | Situação |
|---|---|---|---|---|
| A | MongoDB + Redis, como o `ia-eko`. Um documento por sessão com índice de expiração (TTL). O Redis fica só de apoio | Padrão já testado no `ia-eko`, com código para reaproveitar | Dois serviços a mais para instalar e operar em cada empresa | Escolhida pelo dono |
| B | Tudo no PostgreSQL (tabela de mensagens com data de expiração) | Nenhum serviço novo | Não adotada por decisão do dono | Descartada. Fica como alternativa se uma empresa não aceitar Mongo |
| C | Só Redis, com TTL de 24h | Só um serviço novo, em vez de dois | Não serve para memória longa nem para auditoria. Perde dados se reiniciar sem persistência | Descartada |

Para reduzir o custo da opção A, haverá o modo `STORAGE_MODE=memory` (como no `ia-eko`). Ele serve para desenvolvimento, CI e demo, sem Mongo nem Redis.

### 4.2 Como personalizar por empresa

Foram avaliadas três opções. A opção A é a recomendada e ainda precisa ser confirmada pelo dono.

| Opção | Como funciona | Avaliação | Situação |
|---|---|---|---|
| A | Uma instalação por empresa, com o mesmo código. As diferenças ficam só em configuração e em adaptadores (provedores) | Os dados de uma empresa nunca dividem banco com os de outra. Isso combina com o sigilo profissional | Recomendada, a confirmar |
| B | Uma instalação única para todas as empresas (multi-inquilino) | Mais barata de operar. Mas um erro de filtro vaza dados entre escritórios | Alternativa em aberto |
| C | Um fork do código por empresa | Cada correção teria de ser repetida em todos os forks | Descartada |

## 5. Funcionalidades

As funcionalidades estão em seis grupos, de A a F. Cada tabela usa as mesmas colunas:

- **ID:** letra do grupo e número. É usado nas seções 6 e 8.
- **Funcionalidade:** nome curto.
- **O que faz:** o que precisa existir.
- **Prioridade:** `Essencial`, `Depois` ou `A definir`.
- **Hoje:** o que já existe no código.

### 5.1 Identidade, acesso e personalização por empresa (grupo A)

Tudo depende de duas perguntas: "quem é esta pessoa?" e "quais pastas ela vê?". Hoje as duas são respondidas pelo nosso banco. Elas passam a ser respondidas por um provedor trocável.

Por decisão do dono, os detalhes ficam para depois. Aqui fica só o que precisa existir.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| A1 | Provedor de identidade trocável | Responde "quem é a pessoa deste token". Opções: interno (login do Spinal) ou externo (o serviço da empresa valida o token e devolve os dados da pessoa; SSO/OIDC). Referência: `src/integrations/auth/client.py` do `ia-eko` | Essencial | Só interno: `POST /sessao {email}` sem senha, em `feat/login-escritorio` |
| A2 | Provedor de acesso trocável | Responde "quais pastas esta pessoa vê". Opções: interno (tabela `acessos`) ou externo (API da empresa, ou grupos vindos do token mapeados para pastas) | Essencial | Só interno (tabela `acessos`) |
| A3 | Falha fechada | Se o serviço externo estiver fora do ar ou responder fora do contrato, o acesso é negado. Nunca se cai para "vê tudo" | Essencial | Não existe (não há serviço externo) |
| A4 | Cache curto de acesso | Guarda a resposta do serviço externo por poucos minutos (Redis), para não consultá-lo a cada pergunta. A perda de acesso vale no máximo depois desse prazo | Essencial | Não existe |
| A5 | Configuração por empresa | Um arquivo ou registro por instalação: nome do sistema e do escritório, provedor de identidade, provedor de acesso, LLM, fontes ligadas, prazos de retenção | Essencial | Parcial: nome do sistema e do escritório já vêm do banco |
| A6 | Login interno de verdade | Para empresas sem serviço próprio: senha ou link mágico, sessão com expiração, sair, revogar sessão | Essencial | Sem senha, token sem expiração |
| A7 | Mapa de pastas | Tela ou arquivo que liga grupos e áreas da empresa às pastas do Spinal | A definir | Não existe |
| A8 | Papéis | Advogado, estagiário, admin. O papel decide ações (confirmar vínculo, administrar), nunca o que a pessoa vê: isso é só pasta | A definir | Coluna `papel` existe; sem regra de ação |

### 5.2 Conversa, histórico e memória (grupo B)

O modelo é copiado do `ia-eko`: `src/services/session_service.py`, `src/database/mongodb.py` e `docs/ARQUITETURA.md` (seção "Memória conversacional").

São três camadas:

- A conversa em curso, que expira.
- A memória longa da pessoa, que não expira. É a pessoa quem apaga.
- A trilha de auditoria (grupo E), que não é memória da IA.

O fluxo do agente passa a ser:

1. Guardrail de entrada.
2. Memória.
3. Compactação, se preciso.
4. Contexto.
5. Responder.
6. Juiz.
7. Correção.
8. Guardrail de saída.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| B1 | Sessão de conversa no MongoDB | Um documento por conversa na coleção `sessoes`: `session_id`, pessoa, mensagens, resumo, número de revisão, `expira_em`. Isolada por conversa + pessoa | Essencial | Não existe: cada `/ask` é independente |
| B2 | Expiração em 24h | Índice TTL do Mongo em `expira_em`. A conversa some sozinha 24h depois da última atividade (no `ia-eko` são 30 min). Prazo configurável por empresa | Essencial | Não existe |
| B3 | Perguntas de seguimento | "E para a Pixel?" funciona: o histórico entra no prompt e a pergunta é reescrita por extenso antes da busca | Essencial | Não existe |
| B4 | Compactação | Acima de 20 mensagens, as antigas viram um resumo e as 6 mais recentes ficam inteiras. A gravação usa compare-and-set pelo número de revisão, para duas compactações não se sobreporem | Essencial | Não existe |
| B5 | Memória longa da pessoa | Um documento por pessoa em `memoria_usuarios`, sem expiração. Guarda só o que a pessoa disse sobre si: preferências, objetivos, contexto de trabalho, pendências. Nunca guarda conteúdo de contratos, e-mails ou pastas | Essencial | Não existe |
| B6 | Ver e apagar a memória | A pessoa consulta e apaga a própria memória (`GET` e `DELETE /memoria`) e encerra uma conversa (`DELETE /sessoes/{id}`) | Essencial | Não existe |
| B7 | Memória respeita a pasta | As fontes são buscadas e conferidas de novo a cada pergunta, com o acesso daquele momento. Cada resposta guardada registra as pastas que usou. Se a pessoa perdeu uma pasta, as mensagens e o resumo que dependem dela saem do contexto | Essencial | Não existe |
| B8 | Memória é dado, não instrução | Histórico e memória entram no prompt rotulados como "dito pelo usuário". Mensagens bloqueadas pelo guardrail são marcadas e nunca viram memória. O juiz de saída recebe a memória para conferir | Essencial | Guardrail e juiz existem; sem memória |
| B9 | Redis de apoio | Ponteiro da conversa ativa da pessoa (`session:ptr:{pessoa}`), trava por conversa (duas mensagens ao mesmo tempo não se atropelam), contadores de cota e cache de acesso (A4). O Redis nunca guarda o conteúdo da conversa | Essencial | Não existe |
| B10 | Modo sem banco | `STORAGE_MODE=memory`: tudo em memória do processo, para testes, CI e demo offline | Essencial | Não existe (o `LLM_PROVIDER=mock` já segue essa ideia) |
| B11 | Lista de conversas | A pessoa vê e retoma as conversas das últimas 24h | Depois | Não existe |
| B12 | Histórico além de 24h | Guardar conversas por mais tempo a pedido da pessoa ("fixar") ou por regra da empresa | A definir | Não existe |

### 5.3 MCP ampliado (grupo C)

A rota `/mcp` já existe em `feat/cerebro-mcp` com uma ferramenta, `perguntar`, que roda o mesmo pipeline do `/ask`. Quem pergunta vem do token, nunca do argumento.

Ampliar é dar às outras IAs (Claude, Copilot, Harvey) o resto do que a central já calcula, sempre só para leitura.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| C1 | `perguntar` com conversa | Aceita um identificador de conversa opcional, para a outra IA fazer perguntas de seguimento | Essencial | `perguntar` existe, sem conversa |
| C2 | `resumo_do_dia` | Posições desatualizadas, contratos com decisão pendente, exceções vencendo | Essencial | Cálculo existe em `central.py` (`resumo`); não exposto no MCP |
| C3 | `alertas` | Lista de alertas das pastas da pessoa, com prioridade | Essencial | Cálculo existe (`alertas`); não exposto |
| C4 | `excecoes` | Exceções aprovadas: dono, alcance, validade, contratos que sustenta | Essencial | Cálculo existe (`excecoes`); não exposto |
| C5 | `trilha` | "Por que estou vendo isso?": o caminho norma → posição → modelo → exceção → contrato de um alerta | Essencial | Cálculo existe (`trilha`); não exposto |
| C6 | `contexto_do_contrato` | Versões, e-mails de decisão e vínculos de um contrato | Depois | Existe como `GET /contexto`; não exposto |
| C7 | Tokens MCP por pessoa | A pessoa gera e revoga os próprios tokens. Eles ficam gravados só como hash, com validade | Essencial | Tokens fixos na variável de ambiente `MCP_TOKENS` |
| C8 | Sem escrita pelo MCP | Confirmar vínculo, resolver alerta e aprovar exceção não são ferramentas MCP. Uma IA externa não decide pelo advogado (essência 4) | Essencial | Já é assim (só leitura) |
| C9 | Auditoria das chamadas MCP | Cada chamada entra na trilha com pessoa, ferramenta e cliente | Essencial | Não existe |

### 5.4 Segurança básica e criptografia (grupo D)

O maior risco hoje não é a falta de criptografia. É o login sem senha, o token que não expira e o CORS aberto.

A ordem da tabela segue o risco.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| D1 | Sessão com validade | Tokens expiram, podem ser revogados e ficam gravados como hash | Essencial | `sessoes` guarda o token puro, sem expiração |
| D2 | CORS restrito | Só as origens do frontend da empresa | Essencial | `allow_origins=["*"]` |
| D3 | Cota e limite de uso | Limite de perguntas por pessoa e por minuto (contadores no Redis), para conter abuso e custo de LLM | Essencial | Não existe |
| D4 | Criptografia em trânsito | HTTPS na API e TLS nas conexões com Mongo, Redis, Qdrant, PostgreSQL e LLM | Essencial | Depende do deploy; não é exigido pelo código |
| D5 | Criptografia em repouso | Disco ou volume cifrado e a criptografia nativa dos bancos gerenciados | Essencial | Não verificado no deploy atual |
| D6 | Criptografia de campo | Mensagens da conversa e memória longa cifradas pela aplicação (AES-GCM) antes de ir para o Mongo. A chave é por empresa, fica guardada em cofre (KMS ou equivalente) e pode ser trocada | A definir | Não existe |
| D7 | Segredos fora do código | Chaves só em variável de ambiente ou cofre. Nada em `.env` versionado. Nenhum segredo em log | Essencial | Já é regra; o guardrail de saída remove segredos |
| D8 | Guardrails mantidos | Injeção e fraude na entrada, juiz de saída, anexos nunca baixados, links nunca acessados. Passam a cobrir histórico e memória | Essencial | Existe para pergunta e fontes |
| D9 | Limites de entrada | Tamanho máximo de pergunta, de mensagem e de conversa | Essencial | E-mail limitado a 50 KB; pergunta sem limite |
| D10 | LGPD: direitos da pessoa | Exportar e apagar os dados de uma pessoa (conversas, memória). Prazos de retenção por empresa | Essencial | Não existe |
| D11 | LLM sem treino com dados do cliente | Só provedores que não treinam com os dados enviados. Região e provedor configuráveis por empresa (DeepSeek, Bedrock) | Essencial | Provedor configurável; sem regra sobre treino |
| D12 | Dependências em dia | Voltar a tratar os alertas de dependências (os PRs do dependabot foram ignorados no hackathon) | Depois | Ignorados por decisão de 05/12 |

### 5.5 Auditoria e qualidade (grupo E)

A conversa some em 24h, mas o escritório precisa provar depois quem viu o quê.

Por isso a trilha de auditoria é separada da memória da IA. Ela não expira junto com a conversa e não entra no prompt.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| E1 | Trilha de auditoria | Registro só de acréscimo: quem perguntou, quando, por qual canal (web ou MCP), quais fontes e pastas foram usadas, se houve abstenção, qual modelo e versão de prompt. Fica no banco relacional, com retenção por empresa | Essencial | Não existe |
| E2 | Registro de negações | Toda tentativa de acesso negada (pasta, token inválido, guardrail) fica registrada | Essencial | Não existe |
| E3 | Guardar ou não o texto da pergunta | A trilha guarda o texto inteiro ou só as fontes e um resumo | A definir | Não existe |
| E4 | Avaliação de cada resposta | A pessoa marca a resposta como útil ou errada. Isso vira dado para medir e calibrar | Depois | Não existe |
| E5 | Placar contínuo | As 25 perguntas do gabarito rodam no CI. A nota não pode cair | Essencial | `avaliacao.py` existe (18/21 fontes, 2/2 abstenções com DeepSeek); não bloqueia o CI |
| E6 | Painel de operação | Latência, taxa de abstenção, custo por pergunta, erros. Sem conteúdo de conversa nos registros | Depois | Não existe |

### 5.6 Núcleo do Spinal: o que ainda vale (grupo F)

Este grupo é o diferencial do produto, descrito no `🧠SPINAL.docx`: ligar posições, modelos, exceções e contratos às normas em que se apoiam, e avisar quando algo envelhece.

Parte já existe sobre dados fixos (`grade.json`). O grupo entra aqui para o catálogo ficar completo antes do UX e da modelagem.

| ID | Funcionalidade | O que faz | Prioridade | Hoje |
|---|---|---|---|---|
| F1 | Grafo de dependências no banco | Norma → posição do playbook → modelo → exceção → contrato, com datas de vigência e de revisão, em tabelas relacionais | Essencial | Vem de `data/spinal/grade.json` (arquivo fixo) |
| F2 | Exceção como objeto | Dono, alcance (tipo de fornecedor, valor), prazo de validade, contratos que sustenta | Essencial | Presente nos dados sintéticos; lida pela central |
| F3 | Alertas em cascata | A norma mudou depois da última revisão: tudo o que depende dela é marcado. Decidido por regra de datas | Essencial | `central.py` (`alertas`, `trilha`) em `feat/central` |
| F4 | Central do dia | Resumo, alertas por pessoa, "por que estou vendo isso?" | Essencial | API em `feat/central`; tela é a etapa 6 |
| F5 | Fila de revisão humana | Vínculos `sem_vinculo` e sugestões da IA esperando confirmação com um clique; "resolvido", "não se aplica", "adiado" | Essencial | `GET /revisao` e `POST /vinculos/{id}/confirmar` existem |
| F6 | IA sugere vínculos | "Esta exceção parece se apoiar no art. X": a busca vetorial propõe, o advogado confirma | Depois | Não existe |
| F7 | Confiança calibrada | A mesma extração é feita 5 vezes e a concordância é medida. O aceite automático só vale acima de um limite com erro máximo declarado (limite de Clopper-Pearson, 95%). O resto vai para o humano | Depois | Números simulados no hackathon |
| F8 | Auditoria por amostragem | 5% das leituras aceitas sozinhas são revisadas às cegas toda semana. Se o erro passar da meta, o limite sobe | Depois | Não existe |
| F9 | Chance de aprovação e rascunho | Estima a chance de o sócio aprovar com base em decisões parecidas e gera o rascunho do pedido | Depois | Simulado na demo |
| F10 | Monitor de normas | Detecta mudança na lei (LexML, Diário Oficial) e gera o evento que dispara F3 | A definir | Branch `feat/monitor-normas` existe; conteúdo não verificado para este documento |
| F11 | Fontes de entrada trocáveis | E-mail por IMAP (existe). Outlook, Teams e gestão de documentos (iManage, NetDocuments, SharePoint) entram como adaptadores por empresa, na mesma lógica do grupo A | Depois | IMAP e `.eml` |
| F12 | Saídas | API REST, MCP e, depois, webhooks e alertas por e-mail ou Teams | Depois | API e MCP |

## 6. Ordem sugerida

A ordem abaixo segue a dependência entre os grupos.

1. **Grupo A (A1 a A6), com D1 e D2.** Tudo o mais depende de saber quem é a pessoa e o que ela vê.
2. **Grupo E (E1 e E2).** A trilha precisa existir antes de a conversa começar a gravar dados.
3. **Grupo B (B1 a B10), com D3 e D9.** Conversa, histórico e memória.
4. **Grupo C.** O MCP ampliado reaproveita a conversa (C1) e os tokens (C7).
5. **D4 a D11.** Criptografia e LGPD ficam fechadas antes do primeiro piloto com dados reais.
6. **Grupo F.** Mover o núcleo de arquivo fixo para banco, junto com a modelagem de dados.

Observação: as branches `feat/login-escritorio` → `feat/cerebro-mcp` → `feat/central` → `feat/deploy-aws` precisam entrar na `main` antes, na ordem já definida no `AGENTS.md`.

## 7. Fora de escopo agora

- Neo4j ou outro banco de grafo.
- Mascaramento de dados por perfil.
- Escrita pelo MCP.
- Add-in para Word.
- Certificações (ISO 27001, SOC 2): só depois de um piloto.
- Memória compartilhada entre pessoas ou por equipe.

## 8. Decisões em aberto (para a próxima conversa)

1. Uma instalação por empresa (recomendado) ou uma instalação para todas? (4.2)
2. Qual é o contrato mínimo com o serviço externo de acesso: ele devolve pastas, ou grupos que o Spinal traduz em pastas? (A2, A7)
3. O histórico some em 24h para todos, ou a pessoa pode fixar uma conversa? (B12)
4. A trilha de auditoria guarda o texto da pergunta? Por quanto tempo? (E3)
5. A criptografia de campo no Mongo entra já na primeira versão, ou basta disco cifrado + TLS até o piloto? (D6)
6. Os papéis decidem alguma ação além de confirmar vínculo e administrar? (A8)
7. Onde ficam o Mongo e o Redis de cada empresa: na nuvem dela, na nossa, ou os dois modelos? (A5)
8. O monitor de normas automático entra no primeiro piloto, ou as mudanças de lei continuam cadastradas à mão? (F10)

## 9. Próximos passos

1. O dono aprova ou corrige este catálogo e responde às decisões em aberto.
2. UX: telas da conversa, da memória, dos tokens MCP e da central.
3. Modelagem de dados: coleções do Mongo (`sessoes`, `memoria_usuarios`), chaves do Redis, tabelas de auditoria e do grafo.
4. Um plano de implementação por grupo, na ordem da seção 6.
