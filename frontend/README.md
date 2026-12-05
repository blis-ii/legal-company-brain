# SPINAL — Governança Temporal do Conhecimento Jurídico

Plataforma para escritórios de advocacia acompanharem a vigência das cláusulas contratuais frente ao **Playbook** do escritório, à **legislação** e às **exceções** aprovadas pelos sócios. A leitura das cláusulas por IA passa por um **portão estatístico** (5 leituras independentes + calibração Clopper-Pearson) antes de qualquer regra jurídica ser aplicada.

> **Estado atual:** protótipo **somente frontend**. Todos os dados estão fixos no código (`src/engine/*.ts`), o estado vive em memória no navegador e o login é de demonstração. O guia para o time de backend está em [`docs/BACKEND.md`](docs/BACKEND.md).

## Stack

| Camada | Tecnologia |
| --- | --- |
| UI | React 19, TypeScript, Tailwind CSS 4, `lucide-react`, `motion` |
| Build | Vite 8 |
| Testes | `node:test` executado via `tsx` |

## Como rodar

Requer Node 22+.

```bash
npm install --legacy-peer-deps   # o install normal falha: esbuild ^0.25 conflita com o peer do Vite 8
npm run dev                      # http://localhost:3000
```

Login de demonstração: `joao@reisebalbinoadv.com` / `123456` (definido em `src/auth/session.ts`).

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento na porta 3000 |
| `npm run lint` | Checagem de tipos (`tsc --noEmit`) |
| `npx tsx --test src/engine/*.test.ts` | Testes unitários dos motores |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Serve o build de produção |

## Estrutura

```
src/
├── main.tsx                     # Raiz: decide entre LoginScreen e App
├── App.tsx                      # Shell (sidebar, perfil, toasts) e TODOS os handlers que mutam estado
├── auth/session.ts              # Login de demonstração (localStorage: spinal.session)
├── engine/
│   ├── governanceEngine.ts      # Tipos de domínio, dados seed, RBAC, motor de regras, portão estatístico,
│   │                            # priorização de alertas, chance de aprovação, agente investigativo
│   └── spinalSearchEngine.ts    # Dataset da Pendências do dia + busca determinística em linguagem natural
└── components/
    ├── LoginScreen.tsx
    ├── RadarScreen.tsx              # Pendências do dia (busca, pendências por contrato/cliente)
    ├── ReadingReviewScreen.tsx      # Leituras a confirmar (fila do portão estatístico)
    ├── MatrixScreen.tsx             # Situação dos contratos (contrato × cláusula)
    ├── InspectorDrawer.tsx          # Detalhe da célula: regra, norma, playbook, exceção, análise
    ├── InvestigativeAgentPanel.tsx  # Assistente jurídico
    ├── PlaybookScreen.tsx           # Teses e legislação
    ├── ExceptionsScreen.tsx         # Exceções aprovadas
    ├── GovernanceScreen.tsx         # Auditoria e qualidade (calibração, auditoria cega, decisões, log)
    ├── ContractExcerptModal.tsx     # Trecho do contrato com destaque (antes/depois)
    └── SpinalPdfDocumentView.tsx    # Visualização paginada do documento
```

## Módulos da plataforma

| Tela | Para que serve |
| --- | --- |
| **Pendências do dia** | Ponto de entrada. Busca por cliente, contrato, tema ou tipo de pendência; lista o que conferir hoje. |
| **Leituras a confirmar** | Cláusulas cuja leitura por IA não atingiu a concordância calibrada; um humano confirma ou corrige. |
| **Situação dos contratos** | Status de cada cláusula de cada contrato: `VIGENTE`, `EXCECAO`, `QUEBRADO`, `RESTRITO`, `AGUARDANDO_CONFIRMACAO_LEITURA`. |
| **Assistente jurídico** | Diagnóstico cronológico de um contrato respeitando o portão estatístico e o escopo do perfil. |
| **Teses e legislação** | Posições padrão do escritório e normas vinculadas; aprovação de nova redação (só sócio). |
| **Exceções aprovadas** | Exceções concedidas (WhatsApp, e-mail, decisão de sócio) com validade e escopo. |
| **Auditoria e qualidade** | Calibração ativa, gatilhos de recalibração, auditoria amostral cega, decisões de sócio e trilha de auditoria. |

## Próximos passos

O frontend já modela as entidades, regras e permissões. O trabalho do backend é persistir esses dados, executar as regras no servidor e expor uma API. Veja **[`docs/BACKEND.md`](docs/BACKEND.md)**.
