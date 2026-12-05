# SPINAL: contrato de integração do backend

> **Para quem é este documento.** Ele foi escrito para que um agente (ou uma pessoa) ligue o frontend do SPINAL a um backend já existente sem precisar de contexto extra. Ele traz:
> - o que cada tela consome e envia;
> - os tipos exatos que o frontend espera;
> - as rotas, as permissões e os eventos de auditoria;
> - o passo a passo para trocar os dados fixos do código pela API.
>
> **Regra de ouro.** Os componentes de tela não devem mudar por causa da integração. Se o backend usar nomes ou formatos diferentes, converta em `src/api/adapters.ts` para os tipos descritos aqui.

---

## 0. Como usar este documento

1. Leia as seções 1 a 3 (arquitetura, convenções e autenticação). Elas valem para todas as rotas.
2. Use a seção 5 (mapa de telas) para saber o que cada tela precisa e a seção 6 (rotas) para o formato de cada chamada.
3. Siga o plano da seção 11 na ordem: cada fase deixa o app funcionando.
4. Valide com a lista de aceite da seção 12 antes de concluir cada fase.

**Fonte da verdade no código:**

| Arquivo | O que tem |
| --- | --- |
| `src/engine/governanceEngine.ts` | Tipos do domínio, dados de exemplo (`createInitialGovernanceState`), regras (`evaluateCell`), estatística (`calculateClopperPearsonUpper95`), escopo por perfil e agente |
| `src/engine/spinalSearchEngine.ts` | Dados de exemplo das Pendências do dia (`SPINAL_DATA`), busca (`buscar`), resumo (`resumoLocal`, `gerarRespostaSintese`) e localização de trecho no PDF |
| `src/App.tsx` | Estado global (`useState<GovernanceState>`) e **todas** as mutações (`handle*`) |
| `src/auth/session.ts` | Login de demonstração e sessão no navegador |
| `src/main.tsx` | Roteamento por hash: landing (`#/conheca`), login e app |
| `src/components/SpinalPdfDocumentView.tsx` | Visualização do contrato e fluxo de decisão das sugestões |

---

## 1. Arquitetura e situação atual

| Aspecto | Hoje (frontend sozinho) | Com backend |
| --- | --- | --- |
| Dados | Fixos em `createInitialGovernanceState()` e `SPINAL_DATA` | Vêm da API |
| Estado | `useState` em `App.tsx`, reinicia a cada recarga | API é a fonte da verdade; o frontend guarda cache |
| Login | E-mail e senha comparados no navegador | Sessão no servidor (cookie `HttpOnly`) |
| Perfil | Seletor livre no topo (`handleSelectRole`) | Vem do usuário autenticado |
| Regras | `evaluateCell()` roda no navegador | O servidor calcula; o frontend só exibe |
| Leitura por IA | 5 leituras gravadas nos dados de exemplo | Pipeline real com LLM no servidor |
| Decisões de sugestão | `localStorage` (`spinal.decisions.<contractId>`) | Persistidas no servidor |
| Auditoria | Array `auditLogs` em memória | Tabela só de inserção |

**Rotas do frontend (hash) que precisam continuar funcionando:**

| Hash | Tela | Autenticação |
| --- | --- | --- |
| `#/conheca` | Landing page | Pública |
| (vazio) | Login ou app | Sim, para o app |
| `#c-<ID>` (ex.: `#c-C001`, regex `^[A-Z]\d+$`) | Visualização do contrato | Sim |

**Atenção: dois conjuntos de dados.**
- As Pendências do dia (`RadarScreen` e `SpinalPdfDocumentView`) usam `SPINAL_DATA`: clientes `ALFA/BETA/GAMA/DELTA`, contratos `C001…`, teses `P1…P6`.
- As demais telas usam `GovernanceState`: clientes `Cliente Alpha/Beta/Gama`, contratos `CTR_*`, teses `P01…P04`.
- O backend deve ter **um único modelo** (seção 4). Até o frontend ser unificado, a API expõe os dois formatos:
  - `/review-desk/*` para as Pendências do dia;
  - as demais rotas para o resto.
- Os dois formatos leem as mesmas tabelas.

---

## 2. Convenções da API

| Item | Regra |
| --- | --- |
| URL base | `VITE_API_URL` (ex.: `https://api.spinal.example/api/v1`). Em desenvolvimento, proxy do Vite para `/api/v1` |
| Formato | JSON UTF-8. Uploads em `multipart/form-data` |
| Nomes de campos | **Exatamente** os dos tipos TypeScript citados. O domínio mistura `camelCase` (ex.: `clauseKey`) e `snake_case` (ex.: `status_leitura`); mantenha como está |
| Datas | ISO 8601. Datas puras como `YYYY-MM-DD`; data e hora com fuso (`2026-12-05T14:02:00-03:00`). Fuso do escritório: `America/Sao_Paulo` |
| Campos derivados | `formatted*`, `daysUntilExpiration`, `daysRemaining` e `urgency` podem vir do servidor ou ser calculados no adaptador. Nunca grave esses campos no banco |
| IDs | `string`. Os IDs atuais (`CTR_ALPHA`, `C001`, `P01`, `EXC_WA_42`) são só exemplos; qualquer string estável serve. Contratos das Pendências do dia precisam casar com `^[A-Z]\d+$` por causa do hash `#c-<ID>`, ou o frontend precisa de outro identificador na rota |
| Paginação | `?cursor=&limit=` → `{ "items": [...], "nextCursor": "..." \| null }` |
| Idempotência | Toda mutação aceita o cabeçalho `Idempotency-Key` (UUID). A mesma chave repetida devolve a mesma resposta |
| Concorrência | Recursos editáveis devolvem `version` (número). Mutação com `version` desatualizada → `409` |
| Escopo | Toda consulta já vem filtrada pelo perfil do usuário (seção 3.3). O frontend não filtra por segurança |
| Autenticação | Cookie de sessão `HttpOnly; Secure; SameSite=Lax`. O frontend usa `fetch(..., { credentials: 'include' })`. Mutações exigem o cabeçalho `X-CSRF-Token` (valor devolvido em `/auth/me`) |

### 2.1 Formato de erro

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Seu perfil não pode aplicar redações ao contrato.",
    "details": { "requiredPermission": "canApplySuggestions" }
  }
}
```

| HTTP | `code` | Quando | O que o frontend faz |
| --- | --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON inválido | Mensagem genérica |
| 401 | `UNAUTHENTICATED` | Sessão ausente ou expirada | Limpa a sessão e volta ao login |
| 401 | `INVALID_CREDENTIALS` | Login com e-mail ou senha errados | Mostra o erro no formulário |
| 403 | `FORBIDDEN` | Falta permissão. **O servidor grava `ACAO_BLOQUEADA`** | Mostra `message` no aviso (`showToast(..., 'ALERT')`) |
| 404 | `NOT_FOUND` | Não existe ou está fora do escopo. Não revelar qual dos dois | Mensagem "não encontrado" |
| 409 | `CONFLICT` | Estado mudou (ex.: rascunho já decidido, `version` antiga) | Recarrega o recurso e avisa |
| 422 | `VALIDATION_FAILED` | Campo inválido. `details.fields: { campo: mensagem }` | Mostra erro no campo |
| 429 | `RATE_LIMITED` | Muitas tentativas (ex.: login) | Mostra o aviso e respeita `Retry-After` |
| 5xx | `INTERNAL` | Falha no servidor | Mensagem genérica com `requestId` |

Toda resposta traz o cabeçalho `X-Request-Id`.

---

## 3. Autenticação, perfis e escopo

### 3.1 Rotas de autenticação

**`POST /auth/login`**

```json
// request
{ "email": "joao@reisebalbinoadv.com", "password": "123456", "remember": true }
// 200
{ "user": { "id": "u_1", "email": "joao@reisebalbinoadv.com", "name": "João" }, "profile": { /* PersonaProfile */ }, "csrfToken": "..." }
```

- Normalize o e-mail com `trim()` e `toLowerCase()`, como `normalizeEmail`.
- `remember: true` → cookie persistente (ex.: 30 dias). `false` → cookie de sessão.
- Erros: `401 INVALID_CREDENTIALS`. Depois de 5 falhas em 15 minutos → `429`.
- Senhas com hash argon2id. O usuário de demonstração é cadastrado por seed, nunca no código.

**`GET /auth/me`** → mesmo corpo do login, ou `401`. O frontend chama ao abrir o app.

**`POST /auth/logout`** → `204`. Invalida a sessão no servidor.

**`POST /auth/password-reset`** `{ "email" }` → sempre `202` (não revela se o e-mail existe). Hoje o "Esqueceu a senha?" só orienta a falar com o administrador.

### 3.2 `PersonaProfile` (resposta de `profile`)

O tipo está em `governanceEngine.ts`. O backend devolve todos os campos, inclusive as permissões booleanas, para o frontend não deduzir nada pelo `id`.

| Permissão | `SOCIO_APROVADOR` | `ADVOGADO_SENIOR` | `ADVOGADO_JUNIOR` | `COMERCIAL` |
| --- | :-: | :-: | :-: | :-: |
| `allowedClients` | `["*"]` | carteiras atribuídas | carteiras atribuídas | carteiras atribuídas |
| `assignedContractIds` | — | — | contratos atribuídos | — |
| `canReadGlobalContext` | sim | não | não | não |
| `canViewThirdPartyExceptions` | sim | não | não | não |
| `canInvokeAI` | sim | sim | sim | não |
| `canReviewReadings` | sim | sim | sim | não |
| `canRegisterCentralEvents` | sim | sim | sim | não |
| `canApprovePlaybook` | sim | não | não | não |
| `canDecideExceptionDrafts` | sim | não | não | não |
| `canManageCalibrationAndBlindAudit` | sim | não | não | não |
| `canCreateException` | sim | não | não | sim |
| `canSimulateLaw` | sim | sim | sim | não |
| `canDecideSuggestions` **(novo)** | sim | sim | sim | não |
| `canApplySuggestions` **(novo)** | sim | sim | não | não |

- **Os dois campos novos ainda não existem no tipo.**
  - Hoje o frontend deduz essas permissões em `SpinalPdfDocumentView`: `canDecide = role !== 'COMERCIAL'` e `canApply = role ∈ {SOCIO_APROVADOR, ADVOGADO_SENIOR}`.
  - Adicione os campos a `PersonaProfile` e passe a ler do perfil.
- **Campos de exibição** também vêm do servidor: `name`, `roleLabel`, `shortRole`, `scopeLabel` e `scopeDescription`.

### 3.3 Regras de escopo (aplicar no servidor, em toda consulta)

- **Contratos:** o júnior só vê os contratos em `assignedContractIds` (`canProfileAccessContractRow`).
- **Cláusulas restritas:** fora das carteiras permitidas, as cláusulas `INCIDENTE_LGPD` e `LIMITE_RESP` aparecem com `status = 'RESTRITO'` (regra R04, `isCellRestrictedForProfile`). O texto delas não é enviado.
- **Exceções:** só aparecem para quem tem a carteira do cliente (`isExceptionVisibleToProfile`).
- **Contexto da IA:** nada fora do escopo entra no prompt (`buildAIContextPayload`). A resposta informa quantos itens foram filtrados.
- **Recurso fora do escopo:** responder `404`, não `403`.

### 3.4 Seletor de perfil (demonstração)

O seletor no topo do app (`#persona-select` → `handleSelectRole`) não vai para produção:
- **Opção A:** remover o seletor e usar `profile.id`.
- **Opção B (só admin):** `POST /auth/impersonate { "role": RoleId }`. Grava `TROCA_PERFIL` e devolve o novo `profile`.

---

## 4. Modelo de dados (referência)

Os nomes seguem os tipos TypeScript para facilitar o adaptador. Se o backend existente tiver outro esquema, mantenha o dele e converta no adaptador.

| Tabela | Tipo no frontend | Campos principais |
| --- | --- | --- |
| `users` | — | `id`, `email`, `password_hash`, `name`, `role` (`RoleId`), `active` |
| `user_client_scope` | `PersonaProfile.allowedClients` | `user_id`, `client_id` ou flag global |
| `user_contract_assignment` | `assignedContractIds` | `user_id`, `contract_id` |
| `clients` | `SpinalClient` | `id`, `name`, `domicile` |
| `contracts` | `ContractRow` + `SpinalContract` | `id`, `client_id`, `title`, `contract_type`, `version_label`, `supplier`, `nickname`, `category`, `annual_value`, `assigned_lawyer`, `effective_period`, `renewal_notice_window`, `last_review_date`, `review_deadline`, `pdf_storage_key`, `version` |
| `contract_pages` | `SpinalDocumentPage` | `contract_id`, `page_number`, `header` |
| `contract_clauses` | `ContractRow.clauses[ClauseKey]`, `SpinalDocumentPageClause` | `contract_id`, `clause_key`, `clause_number`, `title`, `current_draft_text`, `page_number`, `exception_id`, `other_alert_trigger` (JSON, regra R05) |
| `contract_items` | `SpinalContractItem` | `id` (**novo, estável**), `contract_id`, `tipo`, `posicao`, `tema`, `clausula`, `problema`, `alterar`, `trecho`, `leitura`, `chance` (JSON), `prazo_nota` |
| `playbook_positions` | `PlaybookPosition` | `id`, `code`, `clause_key`, `title`, `short_title`, `owner`, `last_review_date`, `version_label`, `linked_norm_id`, `standard_text`, `updated_proposed_text`, `rationale` |
| `legal_norms` | `LegalNorm` | `id`, `code`, `short_label`, `title`, `effective_date`, `previous_text`, `current_text`, `impact_summary` + N:N com `playbook_positions` |
| `legal_exceptions` | `LegalException` | `id`, `code`, `channel`, `sender`, `sender_role`, `captured_at`, `message_quote`, `owner`, `client_id`, `contract_id`, `clause_key`, `playbook_id`, `valid_until`, `rule_summary`, `proposed_clause_text` |
| `exception_drafts` | `ExceptionDraftRequest` | ver tipo; `status` ∈ `PENDENTE_SOCIO`, `APROVADO`, `APROVADO_COM_PRAZO`, `RECUSADO` |
| `partner_decisions` | `PartnerDecisionRecord` | ver tipo |
| `clause_readings` | `ClauseReadingRecord` | `cell_id` = `{contractId}__{clauseKey}`, ver tipo |
| `clause_reading_runs` | `RawLLMReadingRun` | `cell_id`, `run_index` (1..5), ver tipo |
| `calibrations` | `CalibrationRecord` | ver tipo; só uma `ativa` por vez |
| `blind_audits` | `BlindSampleAuditRecord` | ver tipo |
| `alert_events` | `CentralAlertEvent` | ver tipo |
| `deadlines` | `ContractDeadline` | `id`, `contract_id`, `type`, `due_date`, `target_clause_key`, `linked_exception_id`, `linked_playbook_id` |
| `suggestion_decisions` | `SuggestionDecision` (seção 8) | `id`, `contract_id`, `item_id`, `status`, `text`, `refusal_reason`, `version`, `updated_by`, `updated_at` |
| `suggestion_decision_events` | `SuggestionDecisionEvent` | `id`, `decision_id`, `actor_user_id`, `action`, `from_status`, `to_status`, `text`, `reason`, `created_at` |
| `contract_versions` | — (novo) | `id`, `contract_id`, `version`, `created_by`, `created_at`, `source` (`suggestion_apply`), `diff` (JSON) |
| `audit_log` | `AuditLogEntry` | `id`, `created_at`, `actor_user_id`, `actor_role`, `event_type`, `summary`, `rule_reference`, `severity`, `payload` (JSON). **Só inserção** |
| `settings` | `GovernanceState.modo_operacao` | `modo_operacao` por escritório |

Observações:
- `ClauseKey` hoje é um enum fixo: `JUROS_MORA`, `INCIDENTE_LGPD`, `MULTA_RESCISORIA`, `LIMITE_RESP`. `CLAUSE_COLUMNS` define as colunas da Situação dos contratos. Se o backend aceitar outras cláusulas, `GET /matrix` deve devolver `columns` (seção 6.3) e o frontend passa a usar essa lista.
- `SpinalContractItem` não tem `id` hoje. O frontend identifica cada item por `${clausula}_${índice}`. O backend deve enviar um `id` estável, e o frontend deve trocar `itemKey` em `SpinalPdfDocumentView.tsx` para usar esse `id`.

---

## 5. Mapa de telas → dados → rotas

| Tela (menu) | Componente | Lê hoje | Rotas de leitura | Ações → rotas |
| --- | --- | --- | --- | --- |
| Login | `LoginScreen.tsx` | `authenticate`, `readRememberedEmail` | — | `POST /auth/login` |
| Topo e menu lateral | `App.tsx` | `PERSONA_PROFILES`, `computeRadarMetrics` | `GET /auth/me`, `GET /dashboard/metrics` | `POST /auth/logout`; "Simular Lei 14.905/24" → seção 10 |
| **Pendências do dia** | `RadarScreen.tsx` | `SPINAL_DATA`, `buscar`, `resumoLocal`, `gerarRespostaSintese` | `GET /review-desk`, `GET /review-desk/search?q=` | Abre `#c-<ID>`; "Copiar sugestão" é local |
| Visualização do contrato | `SpinalPdfDocumentView.tsx` | `SPINAL_DATA.contratos[i]`, `localStorage` | `GET /review-desk/contracts/:id`, `GET /review-desk/contracts/:id/suggestions` | `POST …/suggestions/:itemId/decision`, `POST …/suggestions/bulk` |
| **Leituras a confirmar** | `ReadingReviewScreen.tsx` | `getPendingReadingReviewsForScope`, `evaluateCell` | `GET /reading-queue` | `POST /reading-queue/:cellId/confirm` |
| **Situação dos contratos** | `MatrixScreen.tsx` + `InspectorDrawer.tsx` | `state.contracts`, `evaluateCell` | `GET /matrix`, `GET /matrix/cells/:cellId` | `POST /playbook/:id/approve`, `POST /playbook/:id/escalate` |
| Trecho do contrato (modal) | `ContractExcerptModal.tsx` | `evaluateCell` | `GET /contracts/:id/clauses/:clauseKey/excerpt` | idem acima |
| **Assistente jurídico** | `InvestigativeAgentPanel.tsx` | `runInvestigativeAgentQuery` | — | `POST /agent/query` |
| **Teses e legislação** | `PlaybookScreen.tsx` | `state.playbookPositions`, `state.norms` | `GET /playbook`, `GET /norms` | `POST /playbook/:id/approve` |
| **Exceções aprovadas** | `ExceptionsScreen.tsx` | `state.exceptions` | `GET /exceptions` | Simulações → seção 10 |
| **Auditoria e qualidade** | `GovernanceScreen.tsx` | `state.calibracoes`, `auditorias_amostrais`, `decisoes_socio`, `rascunhos_excecao`, `auditLogs` | `GET /governance/calibration`, `GET /governance/blind-audits`, `GET /exception-drafts`, `GET /governance/decisions`, `GET /audit-log` | `POST /governance/blind-audits/:id/submit`, `POST /governance/recalibrate`, `POST /exception-drafts/:id/decision`, `PUT /settings/operation-mode` |

Props de `RadarScreen` que já existem e podem chamar a API: `onRequestCommercialException`, `onRegisterCentralEvent`, `onDecideExceptionDraft`, `onChangeOperationMode` e `onRecordSuggestionDecision`.

---

## 6. Rotas

Todas as rotas exigem sessão, exceto `/auth/login` e `/auth/password-reset`. As consultas aplicam o escopo da seção 3.3. As mutações gravam `audit_log` **na mesma transação** (seção 9).

### 6.1 Painel

**`GET /dashboard/metrics`** → `RadarMetrics` (tipo em `governanceEngine.ts`). O menu lateral usa:
- `pendingReadingReviewCount` (Leituras a confirmar);
- `quebradoCount` (Situação dos contratos);
- `excecaoCount` (Exceções aprovadas).

O selo de Pendências do dia está fixo em `5` em `App.tsx`. Ele deve passar a usar a contagem de itens `invalida + ausente` de `/review-desk`.

### 6.2 Pendências do dia e visualização do contrato

**`GET /review-desk`** → `SpinalData`:

```json
{
  "escritorio": "Lins & Moraes Advogados",
  "hoje": "05/12/2026",
  "clientes": [{ "id": "ALFA", "nome": "Alfa Alimentos", "domicilio": "São Paulo/SP" }],
  "contratos": [/* SpinalContract sem `paginas` */],
  "posicoes": [{ "codigo": "P2", "titulo": "Juros e correção monetária", "leis": ["Lei 14.905/2024"], "suspeita": true, "resumoMudanca": "..." }]
}
```

**`GET /review-desk/search?q=`** → `{ "resultado": BuscaResultado, "resumo": string, "sintese": string }`.
- `resumo` substitui `resumoLocal()` e `sintese` substitui `gerarRespostaSintese()`.
- A busca é determinística e pode ser portada como está (`buscar` em `spinalSearchEngine.ts`):
  - detecta contrato pelo id `^[A-Z]\d+$`, pelo apelido ou pelo fornecedor;
  - detecta cliente pelo primeiro nome ou pelo id;
  - detecta temas por `TEMAS_KEYWORDS` e o tipo de pendência.
- Os casos de `spinalSearchEngine.test.ts` servem de teste de contrato.

**`GET /review-desk/contracts/:id`** → `SpinalContract` completo, **com** `paginas` e com `itens[].id`.
- **Alternativa ao texto das páginas:** devolver `pdfUrl`, uma URL assinada e temporária. Nesse caso, o canvas atual (`PdfPageCanvas`) dá lugar a um visualizador de PDF (ex.: pdf.js), e o trecho é localizado por coordenadas. Combine com o time antes de mudar.

### 6.3 Situação dos contratos

**`GET /matrix?client=`**

```json
{
  "columns": [{ "key": "JUROS_MORA", "label": "Juros de Mora", "playbookCode": "#P01" }],
  "rows": [
    {
      "contract": { /* ContractRow */ },
      "cells": { "JUROS_MORA": { /* EvaluatedCell */ }, "INCIDENTE_LGPD": { } }
    }
  ]
}
```

**`GET /matrix/cells/:cellId`** → `EvaluatedCell`. O `cellId` tem o formato `{contractId}__{clauseKey}`.
- **Calculado pelo servidor:** todos os campos, inclusive `status`, `ruleId`, `ruleTitle`, `ruleExpression`, `ruleResultText`, `beforeText`, `afterText`, `aiAnalysis`, `aiCitations` e `dependencyNodes`.
- **Célula `RESTRITO`:** não enviar `readingRecord.leituras_brutas` nem textos da cláusula. Usar strings vazias e `badgeText`.

**`GET /contracts/:id/clauses/:clauseKey/excerpt`** → `EvaluatedCell`, mais `pageNumber` e `highlight`. Grava `DEEP_LINK_INSPECAO`.

### 6.4 Leituras a confirmar

**`GET /reading-queue`** → `EvaluatedCell[]` com `effectiveReadingStatus = 'revisar'`, incluindo as 5 `leituras_brutas`.

**`POST /reading-queue/:cellId/confirm`** (`canReviewReadings`)

```json
{ "valorConfirmado": "2% a.m. + IGP-M", "chosenRunIndex": 3, "hasRuleConflictAfterConfirmation": false }
```

- `chosenRunIndex` pode ser `1..5` ou `"MANUAL"`.
- Resposta: o `EvaluatedCell` reavaliado e as `RadarMetrics` atualizadas.
- Efeitos (iguais a `handleConfirmReading`):
  - grava `valor_final`, `revisado_por`, `timestamp_confirmacao` e `status_leitura = 'confirmado_humano'`;
  - incrementa `rotulos_desde_calibracao`; ao chegar em 200, liga `triggers_ativos.limite_200_rotulos`;
  - grava `PORTAO_ESTATISTICO`.
- Erros: `409` se a leitura já foi confirmada.

### 6.5 Teses e legislação

**`GET /playbook`** → `PlaybookPosition[]` · **`GET /norms`** → `LegalNorm[]`.

**`POST /playbook/:id/approve`** (`canApprovePlaybook`)
- Faz `standardText = updatedProposedText` e `lastReviewDate = hoje`.
- Reavalia as células afetadas e grava `APROVACAO_PLAYBOOK`.
- Resposta: `{ "playbook": PlaybookPosition, "affectedCells": EvaluatedCell[] }`.

**`POST /playbook/:id/escalate`** (para quem não tem a alçada) `{ "cellId": "...", "note": "..." }`
- Notifica o sócio e grava `ACAO_BLOQUEADA` com o pedido. Responde `202`.

### 6.6 Exceções

**`GET /exceptions`** → `LegalException[]`, só as visíveis ao perfil.

**`POST /exceptions`** (`canCreateException`): registro manual de uma exceção capturada por WhatsApp, e-mail ou decisão de sócio. Corpo com os campos de `LegalException`, sem `id` e sem os campos derivados. Grava `NOVA_EXCECAO`.

**`GET /exception-drafts`** → `(ExceptionDraftRequest & { approvalChance: { media: number, lo: number, hi: number, n_grupo: number } })[]`. A chance vem de `calculateExceptionApprovalChance`.

**`POST /exception-drafts`** (`canCreateException`). **Hoje `handleRequestCommercialException` só grava o log.**

```json
{ "contrato_id": "CTR_ALPHA", "posicao_playbook_id": "P03", "clause_key": "MULTA_RESCISORIA", "justificativa_comercial": "...", "redacao_solicitada": "..." }
```

- Cria o rascunho com `status = 'PENDENTE_SOCIO'` e grava `NOVA_EXCECAO`. Responde `201` com `ExceptionDraftRequest`.

**`POST /exception-drafts/:id/decision`** (`canDecideExceptionDrafts`)

```json
{ "decision": "aprovar_com_prazo", "validUntil": "2027-06-30" }
```

- `validUntil` é obrigatório quando a decisão é `aprovar_com_prazo`.
- **Tudo numa transação:**
  - atualiza o rascunho;
  - grava `partner_decisions` com `chance_aprovacao_prevista`;
  - se aprovado, cria `legal_exceptions`, vincula à cláusula e limpa `other_alert_trigger`;
  - grava `DECISAO_SOCIO`.
- Resposta: `{ "draft", "decision": PartnerDecisionRecord, "exception"?: LegalException }`.
- Erros: `409` se o rascunho já foi decidido.

### 6.7 Alertas, prazos e eventos

**`GET /alerts?client=`** → `CategorizedReviewAlert[]`, ordenados por `priorityScore` (seção 7.3).

**`GET /deadlines?client=`** → `ContractDeadline[]`. `daysRemaining` e `urgency` são calculados pelo servidor.
- Hoje os dois valores estão fixos nos dados de exemplo: 9 dias = `CRITICO`; 12 e 22 dias = `ATENCAO`; 28 dias = `NORMAL`.
- Regra sugerida, compatível com esses valores: `CRITICO` até 10 dias, `ATENCAO` até 25 dias, `NORMAL` acima disso.

**`POST /alerts/:alertId/events`** (`canRegisterCentralEvents`)
- Corpo: `{ "category": AlertCategory, "playbookId": "P01", "action": "resolvido" | "nao_se_aplica" | "adiado" }`.
- Grava `alert_events` e `EVENTO_CENTRAL`. Responde com a lista de alertas reordenada.

### 6.8 Auditoria e qualidade

| Rota | Permissão | Resposta / efeito |
| --- | --- | --- |
| `GET /governance/calibration` | todos | `{ "active": CalibrationRecord, "history": CalibrationRecord[] }` |
| `GET /governance/blind-audits` | `canManageCalibrationAndBlindAudit` | `BlindSampleAuditRecord[]`. **Sem `valor_aceito_auto` enquanto `status_auditoria = 'PENDENTE_CEGO'`** |
| `POST /governance/blind-audits/:id/submit` `{ "valorRevisor": "..." }` | idem | Seção 7.2. Resposta: auditoria concluída + calibração ativa |
| `POST /governance/recalibrate` | idem | Arquiva a ativa e cria uma nova com contadores zerados. Grava `RECALIBRACAO` |
| `PUT /settings/operation-mode` `{ "mode": OperationMode }` | idem | Atualiza o modo e o `origem` da calibração ativa. Grava `PORTAO_ESTATISTICO` |
| `GET /governance/decisions` | `canDecideExceptionDrafts` | `PartnerDecisionRecord[]` |
| `GET /audit-log?type=&actor=&from=&to=&cursor=&limit=` | todos (escopo aplicado) | Página de `AuditLogEntry`, mais recente primeiro |

### 6.9 Assistente jurídico

**`POST /agent/query`** (`canInvokeAI`) `{ "contractId": "CTR_ALPHA", "question": "..." }` → `InvestigativeAgentResponse`.
- **Leitura pendente:** se o contrato tiver uma leitura pendente, a resposta vem com `isBlockedByStatisticalGate = true`, `diagnosisSeverity = 'AGUARDANDO_LEITURA'` e `pendingReadingCellId`. Não chame o LLM nesse caso.
- **Com LLM:** monte o contexto com as regras de `buildAIContextPayload` e exija citações (`aiCitations`) de tese, norma ou exceção.
- **Auditoria:** grave `CONSULTA_AGENTE` com a pergunta, o contexto enviado (ou o hash dele) e a resposta.
- **Tempo de resposta:** até 30 s. Pode responder `202` com `jobId` e `GET /agent/jobs/:id`.

### 6.10 Upload de contrato (novo)

**`POST /contracts`** (`multipart`: `file`, `clientId`, `title`, `contractType`) → `202` com `{ "contractId", "processing": "queued" }`.
- `GET /contracts/:id/processing` → `{ "status": "queued" | "extracting" | "reading" | "ready" | "failed", "progress": 0..1 }`.
- Ao chegar em `ready`, o contrato aparece em `/matrix` e `/review-desk`.

---

## 7. Regras de negócio que o servidor executa

### 7.1 Motor de regras (`evaluateCell`)

A primeira regra que casar define o status da célula (contrato × cláusula):

| Ordem | Regra | Condição | Status |
| :-: | --- | --- | --- |
| 1 | **R04** Isolamento de carteira | `isCellRestrictedForProfile` | `RESTRITO` |
| 2 | **G01** Portão estatístico | `getEffectiveReadingStatus() == 'revisar'` | `AGUARDANDO_CONFIRMACAO_LEITURA` |
| 3 | **R01** Vigência normativa | `norma.effectiveDate > playbook.lastReviewDate` | `QUEBRADO` |
| 4 | **R02** Exceção | Cláusula com exceção: `QUEBRADO` se `validUntil < hoje` ou se o cliente não confere; senão `EXCECAO` | `QUEBRADO` / `EXCECAO` |
| 5 | **R05** Integridade documental | `other_alert_trigger` presente e não resolvido pela leitura confirmada | `QUEBRADO` |
| 6 | **R03** Conformidade | Nenhuma das anteriores | `VIGENTE` |

- **R01 genérica:** no protótipo, R01 só vale para `JUROS_MORA`, só para `CTR_ALPHA`/`CTR_BETA` e depende do flag `lei14905Active`. No servidor, vale para qualquer cláusula cuja norma vinculada tenha vigência posterior à última revisão da tese.
- **Reavaliação:** reavaliar as células quando mudar norma, tese, exceção, leitura ou calibração. Pode ser síncrono ou uma tabela `cell_status` atualizada por eventos.

### 7.2 Pipeline de leitura e portão estatístico

1. **Extração:** texto por página → segmentação das cláusulas.
2. **Cinco leituras por cláusula:** leituras independentes do LLM com o mesmo `prompt_versao` (`RawLLMReadingRun`).
3. **Concordância:** fração das leituras que batem com a maioria (`extractedNormalizedKey`). Ex.: 4/5 = 0,80.
4. **Status efetivo (`getEffectiveReadingStatus`):**
   - `confirmado_humano` continua como está;
   - com `modo_operacao = 'piloto_sombra'`, tudo vira `revisar`;
   - senão, `auto` se `concordancia >= max(limite_concordancia, limites_por_posicao[tese])`, e `revisar` caso contrário.
5. **Clopper-Pearson:** `calculateClopperPearsonUpper95(k, n)` é o limite superior unilateral de 95%, igual a `beta.ppf(0.95, k+1, n-k)`. Os valores de referência estão em `governanceEngine.test.ts`.
6. **Gatilhos de recalibração:** troca de modelo ou prompt, novo tipo de contrato, 200 rótulos e erro amostral acima da meta.
7. **Auditoria cega:**
   - toda semana, sortear ~5% das leituras `auto` e criar as auditorias com `PENDENTE_CEGO`;
   - na submissão: `erro_detectado = normalizar(valorRevisor) ≠ normalizar(valor_aceito_auto)`, `n += 1`, `k += erro`;
   - recalcular o limite superior.
8. **Proteção automática:** se houve erro na amostra ou o limite passou de `meta_erro_maximo`:
   - `limite_concordancia = 1.00`;
   - `protecao_automatica_ativa = true`;
   - gravar `AUDITORIA_AMOSTRAL`.

A chave do LLM fica **só no servidor**. A fila de extração é assíncrona.

### 7.3 Prioridade dos alertas (`calculateAlertPriorityScore`)

- **Base:** `LEGISLACAO` 100, `EXCECAO` 80, `OUTROS` 75.
- **Evento no próprio alerta:** `resolvido` −120, `nao_se_aplica` −90, `adiado` −45.
- **Eventos na mesma categoria ou tese:** +12 por `resolvido`, −18 por `nao_se_aplica`.
- **Quando não gerar alerta:** células `RESTRITO` e `AGUARDANDO_CONFIRMACAO_LEITURA` nunca geram alerta.
- **Pesos corretos:** o comentário acima da função cita pesos antigos. Valem os do corpo da função, listados aqui.

---

## 8. Fluxo de decisão das sugestões de redação

**Onde fica:** na visualização do contrato (`#c-<ID>`). Cada item (`SpinalContractItem`) tem uma redação sugerida (`alterar`) que o advogado pode aceitar, ajustar, recusar e aplicar.

**Hoje no frontend:** o estado fica em `localStorage['spinal.decisions.<contractId>']`, e cada ação chama `onRecordDecision(summary, severity)`, que grava `DECISAO_SUGESTAO` na trilha.

### 8.1 Tipos

```ts
type SuggestionStatus = 'pendente' | 'aceita' | 'ajustada' | 'enviada' | 'aplicada' | 'recusada';

interface SuggestionDecisionEvent {
  at: string;          // ISO 8601; o frontend formata como dd/mm hh:mm
  who: string;         // nome do usuário
  what: string;        // texto pronto para exibir (ex.: "Aceitou a sugestão")
  action: SuggestionAction;
  fromStatus: SuggestionStatus;
  toStatus: SuggestionStatus;
}

interface SuggestionDecision {
  itemId: string;
  status: SuggestionStatus;
  texto: string;       // redação vigente da decisão (original ou ajustada)
  motivo?: string;     // obrigatório quando status = 'recusada'
  version: number;
  historico: SuggestionDecisionEvent[]; // mais recente primeiro
}

type SuggestionAction = 'accept' | 'adjust' | 'send' | 'apply' | 'return' | 'refuse' | 'reopen' | 'undo' | 'unapply';
```

**Correspondência com o frontend:** `ItemDecision` em `SpinalPdfDocumentView.tsx` tem `status`, `texto`, `motivo` e `historico` com `{ at, who, what }`. O adaptador converte `at` (ISO) para o texto curto que o frontend exibe.

### 8.2 Transições permitidas

| De | Ação | Para | Permissão | Corpo | `what` na trilha |
| --- | --- | --- | --- | --- | --- |
| `pendente` | `accept` | `aceita` | `canDecideSuggestions` | — | Aceitou a sugestão |
| `pendente`, `aceita`, `ajustada` | `adjust` | `ajustada` | `canDecideSuggestions` | `{ text }` (obrigatório, não vazio) | Ajustou a redação sugerida |
| `pendente` | `refuse` | `recusada` | `canDecideSuggestions` | `{ reason, note? }` | Recusou a sugestão (motivo) |
| `aceita`, `ajustada` | `send` | `enviada` | `canDecideSuggestions` e **não** `canApplySuggestions` | — | Enviou para aplicação pela advogada responsável |
| `aceita`, `ajustada` | `apply` | `aplicada` | `canApplySuggestions` | — | Aplicou a redação ao contrato |
| `enviada` | `apply` | `aplicada` | `canApplySuggestions` | — | Aprovou e aplicou a redação ao contrato |
| `enviada` | `return` | `pendente` | `canApplySuggestions` | `{ note? }` | Devolveu para nova revisão |
| `aceita`, `ajustada` | `undo` | `pendente` (texto volta ao original) | `canDecideSuggestions` | — | Desfez a decisão |
| `aplicada` | `unapply` | `aceita` | `canApplySuggestions` | — | Desfez a aplicação no contrato |
| `recusada` | `reopen` | `pendente` (texto volta ao original) | `canDecideSuggestions` | — | Reabriu a sugestão |

- **Transição fora da tabela:** responder `409 CONFLICT`.
- **Falta de permissão:** responder `403` e gravar `ACAO_BLOQUEADA`.
- **Motivos de recusa da interface (`MOTIVOS_RECUSA`):** "Cliente não aceita a alteração", "Coberta por exceção aprovada", "Risco aceito pelo escritório" e "Não se aplica a este contrato". `reason` aceita um desses valores ou texto livre. `motivo` é salvo como `"{reason} — {note}"`.

### 8.3 Rotas

**`GET /review-desk/contracts/:id/suggestions`** → `Record<itemId, SuggestionDecision>`. Item sem decisão vem com `status: 'pendente'` e `texto = alterar`.

**`POST /review-desk/contracts/:id/suggestions/:itemId/decision`**

```json
// request
{ "action": "adjust", "text": "Juros de mora pela taxa legal (SELIC deduzido o IPCA), conforme art. 406 do Código Civil.", "version": 2 }
// 200
{ "decision": { "itemId": "it_7_3", "status": "ajustada", "texto": "...", "version": 3, "historico": [ ... ] } }
```

**`POST /review-desk/contracts/:id/suggestions/bulk`** `{ "action": "accept" | "send" | "apply" }`. Equivale aos botões "Aceitar pendentes", "Enviar para aplicação" e "Aplicar ao contrato":
- `accept` vale para os itens `pendente`;
- `send` vale para os itens `aceita` e `ajustada`;
- `apply` vale para os itens `aceita`, `ajustada` e `enviada`.

Tudo numa transação. Resposta: `{ "decisions": Record<itemId, SuggestionDecision>, "affected": number }`. A trilha recebe **um** evento por lote: `"{contractId}: {ação} em {n} cláusula(s)"`.

### 8.4 Efeito de `apply` no documento

- Substitui o texto da cláusula (`clause_number` = `clausula` sem o sufixo ` (Ausente)`) pela redação da decisão.
- Se a cláusula não existir (item `ausente`), inclui no fim da última página com o título `"{tema} (incluída)"`.
- Cria um registro em `contract_versions` e incrementa `contracts.version`.
- `GET /review-desk/contracts/:id` passa a devolver o texto novo. Envie também `appliedClauseNumbers: string[]` para o visualizador marcar "REDAÇÃO APLICADA". Hoje o frontend calcula isso em `paginasRevisadas` e `aplicadas`.
- `unapply` restaura o texto da versão anterior.
- **Severidade na trilha:** `SUCCESS` para `apply`; `WARNING` para `refuse`, `return` e `unapply`; `INFO` para as demais.

### 8.5 Migração do `localStorage`

No primeiro carregamento com API, se existir `spinal.decisions.<id>`, o frontend pode enviar as decisões em `POST …/suggestions/import` (opcional) e depois apagar a chave. Se o time preferir, basta apagar a chave, porque os dados atuais são de demonstração.

---

## 9. Trilha de auditoria

**Tipo:** `AuditLogEntry`.
- **`eventType`:** `ALERTA_CASCATA`, `ACAO_BLOQUEADA`, `APROVACAO_PLAYBOOK`, `SIMULACAO_EXCECAO`, `TROCA_PERFIL`, `NOVA_EXCECAO`, `DEEP_LINK_INSPECAO`, `CONSULTA_AGENTE`, `PORTAO_ESTATISTICO`, `EVENTO_CENTRAL`, `DECISAO_SOCIO`, `AUDITORIA_AMOSTRAL`, `RECALIBRACAO`, `DECISAO_SUGESTAO`.
- **`severity`:** `INFO`, `WARNING`, `CRITICAL` ou `SUCCESS`.

| Ação | `eventType` | `ruleReference` sugerido |
| --- | --- | --- |
| Confirmar leitura, mudar modo de operação | `PORTAO_ESTATISTICO` | `G01` |
| Aprovar tese | `APROVACAO_PLAYBOOK` | código da tese |
| Pedido sem alçada / 403 | `ACAO_BLOQUEADA` | permissão exigida |
| Pedido de exceção | `NOVA_EXCECAO` | `FLUXO #C01` |
| Decisão do sócio | `DECISAO_SOCIO` | id do rascunho |
| Evento em alerta | `EVENTO_CENTRAL` | id do alerta |
| Abrir trecho do contrato | `DEEP_LINK_INSPECAO` | `cellId` |
| Pergunta ao assistente | `CONSULTA_AGENTE` | `contractId` |
| Auditoria cega | `AUDITORIA_AMOSTRAL` | id da auditoria |
| Recalibrar | `RECALIBRACAO` | id da calibração nova |
| Decisão de sugestão | `DECISAO_SUGESTAO` | `REVISÃO DE CLÁUSULA` |
| Trocar perfil (só admin) | `TROCA_PERFIL` | — |

**Regras da trilha:**
- **Gravação:** na mesma transação da ação, com o usuário real e a data e hora do servidor.
- **`payload`:** JSON com o estado antes e depois.
- **Imutável:** sem UPDATE nem DELETE.
- **Exibição:** `actor` no formato `"{nome} ({shortRole})"`, como no frontend.

`timestamp` vem em ISO. Hoje o frontend grava `HH:MM:SS` (`formatNowTime`), e o adaptador deve formatar a data ISO para exibição.

---

## 10. Recursos de demonstração (não vão para produção)

| No frontend | O que fazer |
| --- | --- |
| Seletor de perfil no topo (`handleSelectRole`) | Seção 3.4 |
| Botão "Simular Lei 14.905/24" (`handleToggleLei14905`, `lei14905Active`) | Trocar pelo cadastro real de normas com vigência (R01 genérica). Manter só com `modo_operacao = 'simulacao'`, sem gravar dados reais |
| `handleResetPlaybookDate` ("Repetir demo") | Remover |
| `simulatedExpired` / `simulatedWrongClient` (`handleToggleSimulate*`) | Remover. Validade e cliente vêm dos dados reais |
| `handleTriggerCalibrationEvent` | Os gatilhos são detectados pelo sistema |
| Datas fixas (`referenceToday = '2026-05-15'`, `SPINAL_DATA.hoje`, validade padrão `2026-12-31`) | Usar a data do servidor |
| IDs com `Date.now()` | IDs gerados pelo banco |
| Credencial `joao@reisebalbinoadv.com` / `123456` em `src/auth/session.ts` | Cadastrar por seed no servidor e remover `DEMO_USERS` do código |
| Selo "5" fixo em Pendências do dia | `GET /review-desk` (seção 6.1) |
| "Precisão da leitura 98,5%" fixa no menu lateral | `GET /governance/calibration` (`1 - clopper_pearson_upper_95` ou `taxa_aceite_auto`; definir com o time) |

---

## 11. Plano de integração no frontend (passo a passo)

> Cada fase termina com lint, testes e build passando, e com o app utilizável.

**Fase 0: base**
1. Criar `src/api/client.ts`:
   - `apiFetch<T>(path, init)` usando `import.meta.env.VITE_API_URL`, `credentials: 'include'` e `Content-Type: application/json`;
   - `X-CSRF-Token` nas mutações e `Idempotency-Key` gerada com `crypto.randomUUID()`;
   - converte o erro da seção 2.1 em `class ApiError { status; code; message; details }`.
2. Criar `src/api/types.ts`, reexportando os tipos de `src/engine/*.ts` e adicionando os novos (`SuggestionDecision`, `ApiError`, `Paginated<T>`).
3. Criar `src/api/adapters.ts`, que converte o formato do backend existente para esses tipos (datas formatadas, campos derivados).
4. Adicionar `VITE_API_URL` em `.env.example` e um proxy em `vite.config.ts` para desenvolvimento.

**Fase 1: autenticação**
1. `src/auth/session.ts`:
   - `authenticate` → `POST /auth/login`;
   - `readSession` → `GET /auth/me`, agora assíncrono;
   - `clearSession` → `POST /auth/logout`.
   - Manter `readRememberedEmail`/`spinal.rememberedEmail`, que só pré-preenche o e-mail.
2. `src/main.tsx`:
   - `Root` passa a carregar `/auth/me` ao abrir, com um estado de carregamento antes de decidir entre login e app;
   - `#/conheca` continua pública.
3. `LoginScreen.tsx`: `handleSubmit` aguarda a API e trata `INVALID_CREDENTIALS` e `RATE_LIMITED`. Não mudar o layout.
4. `App.tsx`: o perfil passa a vir de `/auth/me`. Esconder `#persona-select`, ou mostrar só para admin.

**Fase 2: leitura de dados**
1. Substituir `createInitialGovernanceState()` por um carregamento inicial das rotas da seção 5, em paralelo:
   - montar um `GovernanceState` compatível, para não mudar as telas;
   - mostrar esqueleto de carregamento e erro com "Tentar novamente".
2. `RadarScreen.tsx`:
   - `SPINAL_DATA` → `GET /review-desk`;
   - `buscar` / `resumoLocal` / `gerarRespostaSintese` → `GET /review-desk/search`, com debounce de 300 ms.
3. `SpinalPdfDocumentView`: receber o contrato de `GET /review-desk/contracts/:id`.
4. `evaluateCell` e `computeRadarMetrics` deixam de rodar no navegador para dados reais. Use `GET /matrix`, `/matrix/cells/:cellId` e `/dashboard/metrics`.

**Fase 3: ações**
1. Trocar cada `handle*` de `App.tsx` pela rota da seção 6. Depois do sucesso, atualizar o estado com a resposta do servidor, não com cálculo local. Em `403` e `409`, chamar `showToast(title, message, 'ALERT')`.

| Handler | Rota |
| --- | --- |
| `handleConfirmReading` | `POST /reading-queue/:cellId/confirm` |
| `handleChangeOperationMode` | `PUT /settings/operation-mode` |
| `handleRegisterCentralEvent` | `POST /alerts/:alertId/events` |
| `handleDecideExceptionDraft` | `POST /exception-drafts/:id/decision` |
| `handleRequestCommercialException` | `POST /exception-drafts` |
| `handleSubmitBlindAudit` | `POST /governance/blind-audits/:id/submit` |
| `handleRunRecalibration` | `POST /governance/recalibrate` |
| `handleApprovePlaybook` | `POST /playbook/:id/approve` |
| `handleEscalateToPartner` | `POST /playbook/:id/escalate` |
| `handleOpenContractExcerpt` | `GET /contracts/:id/clauses/:clauseKey/excerpt` (grava o log no servidor) |
| `handleOpenInvestigativeAgent` → `runInvestigativeAgentQuery` | `POST /agent/query` |
| `handleRecordSuggestionDecision` | Remover; o servidor grava a trilha nas rotas da seção 8 |

2. `SpinalPdfDocumentView.tsx`:
   - `update(...)`, `bulk(...)` e `apply(...)` passam a chamar as rotas da seção 8;
   - remover a leitura e a gravação de `localStorage`;
   - `itemKey` passa a usar `item.id`;
   - `canDecide` e `canApply` passam a vir de `profile.canDecideSuggestions` e `profile.canApplySuggestions`.

**Fase 4: upload e pipeline**: tela de envio de PDF (nova) com `POST /contracts` e acompanhamento por `GET /contracts/:id/processing`.

**Fase 5: limpeza**: remover os recursos da seção 10 e os dados de exemplo do bundle de produção (manter só nos testes).

---

## 12. Critérios de aceite

**Comandos (frontend):**
```bash
npm install --legacy-peer-deps   # o install normal falha por conflito esbuild × Vite 8
npm run lint                     # tsc --noEmit
npx tsx --test src/engine/*.test.ts
npm run build
```

**Fluxos manuais:**

| # | Fluxo | Resultado esperado |
| :-: | --- | --- |
| 1 | Login com usuário válido, "Manter conectado" ligado, recarregar | Continua logado |
| 2 | Login com senha errada | Erro no formulário, sem recarregar |
| 3 | "Sair" | Volta ao login; `/auth/me` responde `401` |
| 4 | Abrir `#/conheca` sem sessão | Landing abre; "Entrar" leva ao login |
| 5 | Pendências do dia → "Abrir e decidir" | Abre `#c-<ID>` com os pontos e o documento |
| 6 | Aceitar → Ajustar → Aplicar um item (sócio ou sênior) | Status "Aplicada ao contrato"; documento mostra "REDAÇÃO APLICADA"; histórico com 3 eventos; recarregar mantém tudo |
| 7 | Mesmo fluxo como associado | Só aparece "Enviar para aplicação"; o sênior vê "Aprovar e aplicar" |
| 8 | Comercial abre o contrato | Nenhum botão de decisão; chamada direta à API responde `403` e grava `ACAO_BLOQUEADA` |
| 9 | Confirmar uma leitura em Leituras a confirmar | A célula muda de status na Situação dos contratos; o contador do menu cai |
| 10 | Associado acessa um contrato fora de `assignedContractIds` pela URL | `404` |
| 11 | Auditoria cega pendente | A resposta da API não contém `valor_aceito_auto` |
| 12 | Auditoria e qualidade → trilha | Todas as ações acima aparecem com autor, data e hora |

**Testes do backend:**
- Portar os casos de `governanceEngine.test.ts` (Clopper-Pearson, portão estatístico, regras) e `spinalSearchEngine.test.ts` (busca).
- Testar cada regra da seção 7.1 isolada e a ordem de precedência.
- Testar o escopo de cada perfil em todas as consultas, inclusive no contexto enviado à IA.
- Testar a atomicidade de `POST /exception-drafts/:id/decision` e de `POST …/suggestions/bulk`.
- Testar todas as transições da seção 8.2, inclusive as proibidas (`409`).

---

## 13. Decisões em aberto (confirmar com o time antes de implementar)

| Tema | Opções | Sugestão |
| --- | --- | --- |
| Unificação dos dois conjuntos de dados | Manter as duas famílias de rotas ou unificar no frontend | Manter as duas na fase 2 e unificar depois |
| Documento do contrato | Texto por página (canvas atual) ou PDF real (pdf.js) | Texto por página na fase 2; PDF na fase 4 |
| Quem aplica sugestões | Sênior e sócio (atual) ou só o sócio | Atual; configurável por escritório |
| Métrica "Precisão da leitura" | `1 - clopper_pearson_upper_95` ou `taxa_aceite_auto` | `1 - clopper_pearson_upper_95` |
| Novas cláusulas além das 4 de `ClauseKey` | Enum fixo ou tabela | Tabela + `columns` em `/matrix` |
