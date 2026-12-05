# Ideia: vigência do conhecimento jurídico

> **Status:** rascunho em discussão (05/12/2026). Ainda não é um design aprovado: faltam o documento de regras e o tema específico da organização do BLIS II.

## A ideia

Cada **posição do playbook** e cada **exceção aprovada** fica ligada aos **artigos de lei** em que se apoia, com data de vigência e data da última revisão.

Quando uma lei muda **depois** da última revisão, o sistema acende um alerta em tudo o que depende dela:
- modelos de contrato;
- exceções aprovadas (inclusive as tratadas por e-mail ou WhatsApp);
- cláusulas em revisão.

Fluxo:
1. A IA lê a mudança e **propõe** o que fazer.
2. O advogado **confirma**.
3. Uma **regra simples de datas e condições** (não a IA) decide a cor de cada célula: verde, amarelo ou vermelho.

## Diferencial

| | Pergunta que responde |
|---|---|
| Tabular Review (Legora), Strattum | "O que está escrito neste documento?" |
| **Nossa proposta** | **"Isso ainda é verdade hoje?"** |

As outras ferramentas não tratam tempo e vigência jurídica como parte do modelo. A nossa detecta quando o próprio conhecimento do escritório **envelheceu**, seja por mudança na lei, seja por uma exceção que ficou perdida fora do sistema, e diz o que fazer.

## Arquitetura proposta

| Camada | Ferramenta | Papel |
|---|---|---|
| Descoberta | **Qdrant** (busca vetorial) | **Sugere** vínculos (esta cláusula ou exceção parece se apoiar no art. X) e acha exceções espalhadas em e-mail e WhatsApp |
| Conhecimento confirmado | **Tabela relacional** (SQLite/Postgres) | `posição → artigo de lei → data da revisão → status`, com vínculos **confirmados pelo advogado** |
| Validação | **Regra determinística** | Lei alterada depois da revisão → alerta em cascata → cor da célula |

O Qdrant sugere, o advogado confirma, e a regra decide a cor. Dependências e regras **não** ficam no Qdrant: a cascata de alertas precisa de consulta exata e auditável, não de similaridade.

## Riscos e decisões para a demo

- **Detectar automaticamente** mudanças na lei (Planalto, Diário Oficial) é um projeto à parte. Na demo, usamos uma mudança real cadastrada manualmente e mostramos o efeito em cascata.
- A cor vir de uma regra fixa é um ponto forte do pitch, porque torna o resultado auditável.

## Em aberto

- [ ] Controle de pastas e versionamento para pessoas não técnicas: é para o **time** durante o hackathon ou é uma **funcionalidade do produto** para o advogado?
- [ ] Documento de regras e tema específico do BLIS II
- [ ] Critérios de avaliação (apresentados às 9h)
