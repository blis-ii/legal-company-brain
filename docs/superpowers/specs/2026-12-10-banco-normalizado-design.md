# Recriação do banco do Spinal com nomenclatura padronizada e normalização até 5FN

Data: 10/12/2026
Status: aprovado pelo dono; plano em `docs/superpowers/plans/2026-12-10-banco-normalizado.md`

## Intenção e por quê

Recriar o banco SQLite do Spinal com nomenclatura consistente (`tb_`, `idx_` e constraints nomeadas), normalização até a 5ª forma normal e populador baseado em `data/seed.json`. O objetivo é reduzir ambiguidade e duplicidade, manter integridade e deixar o banco preparado para evolução, sem mudar o comportamento visível do produto.

## Fonte e escopo

- Fonte de cadastros/configuração: `data/seed.json`, como decidiu o dono.
- Mensagens, destinatários, anexos, vínculos e referências de lei são repovoados pela ingestão dos `.eml`, como hoje. Não haverá migrador de um banco operacional antigo.
- O pacote `data/spinal/` continua sendo a fonte de grade, playbook, exceções e normas para contexto/central/exportação. Este projeto não o move para o SQLite.
- Banco-alvo: SQLite, mantendo desenho portável para PostgreSQL.

## Metas

- Tabelas `tb_<entidade>` e índices `idx_<tabela>_<colunas>`; constraints `pk_`, `fk_`, `uq_` e `ck_`.
- 1FN: um valor por coluna, sem JSON para dados consultáveis.
- 2FN/3FN: nenhuma dependência parcial ou transitória em relação às chaves.
- 4FN/5FN: decompor dependências multivaloradas e de junção apenas quando existirem no domínio; registrar quando uma tabela já está em 5FN.
- Integridade declarativa: FKs, unique keys, checks e triggers.
- Testes de paridade para seed, ingestão, acesso por pasta e payloads das rotas.
- Recriação repetível e não destrutiva: o banco anterior não é apagado sem confirmação explícita.

## Não-metas e anti-metas

- Não alterar os contratos públicos de `/sessao`, `/contexto`, `/revisao`, `/sincronizar`, `/ask`, `/central/*` ou `/mcp`.
- Não alterar `grade.json`, Qdrant, frontmatter dos `.md` ou o motor de contexto.
- Não criar tabelas associativas especulativas nem remover tabelas só porque hoje não são escritas.
- Não introduzir dados reais, segredos ou acesso a conteúdo de anexos/links.
- Não aceitar perda de auditoria, vínculos, citações ou acesso por pasta como efeito colateral da normalização.

## Restrições de negócio e compatibilidade

- Acesso por pasta; `papel` continua informativo.
- `pessoas.id` permanece 1..5 na ordem do seed, pois testes e `MCP_TOKENS` o usam.
- Nomes de pastas permanecem `Empresarial`, `Imobiliário`, `ALFA`, `BETA`, `GAMA`, `ESCRITORIO`.
- `message_id` continua único e idempotente.
- `vinculos` continua append-only, com UPDATE/DELETE bloqueados e `metodo <> 'ia' OR status <> 'confirmado'`.
- O vínculo vigente continua sendo o mais recente, com desempate determinístico por `id`.
- Datas em ISO-8601 com fuso, comparáveis lexicograficamente; booleanos SQLite como 0/1 na API quando expostos.
- `_mensagem_dict`, `_vinculo_dict`, `contexto`, `fila_revisao` e os payloads de sessão preservam chaves e semântica.

## Abordagens consideradas

1. **Troca direta**: renomear e reescrever tudo de uma vez. Mais simples, mas sem comparação de paridade e sem rollback barato.
2. **Banco novo em paralelo, com testes de paridade (escolhida)**: novo schema e populador são validados contra o comportamento atual; o antigo é mantido até a aprovação da troca. Custo: adaptação coordenada do código e dos testes.
3. **Views de compatibilidade permanentes**: reduz mudança imediata, mas mantém dois modelos e não entrega a reestruturação.

## Modelo proposto

O engenheiro de dados está detalhando o DDL. As decisões de desenho a validar são:

- `tb_configuracao`, `tb_escritorios`, `tb_pastas`, `tb_pessoas`, `tb_sessoes`.
- Acesso N:N por `tb_pessoa_pasta` (antiga `acessos`).
- `tb_clientes`, `tb_contratos`, `tb_contrato_versoes`.
- Todas as entidades de negócio são isoladas por `escritorio_id`. Chaves naturais como cliente normalizado, código de contrato e nome de norma são únicas **por escritório**, não globalmente.
- `tb_pessoas` não guarda `escritorio_id`: o escritório é derivado do domínio do e-mail a cada consulta. Isso elimina a dependência transitória identificada na 3FN.
- `tb_vinculos` usa FK composta `(contrato_id, versao_citada) → tb_contrato_versoes(contrato_id, versao)`. Quando a ingestão lê uma versão inexistente, preserva o contrato, grava `versao_citada = NULL`, status `sugerido` e o trecho original para revisão. Nada é confirmado com versão inexistente.
- `tb_destinatarios` guarda e-mail normalizado e nome de exibição; `tb_mensagem_destinatarios` associa mensagem, destinatário, tipo (`to`, `cc`) e ordem. Os leitores preservam os dois cabeçalhos, a ordem e o nome.
- A versão vigente deixa de ser duplicada em `tb_contratos` e passa a ser derivada da maior versão em `tb_contrato_versoes` (ou da vigência mais recente, se o dono preferir essa semântica). A API continua expondo `versao_vigente` e `vigente_desde`.
- `tb_mensagens` sem o JSON `destinatarios`: criar `tb_destinatarios` e `tb_mensagem_destinatarios` para suportar destinatários consultáveis. O payload atual não os expõe, então o impacto externo é nulo.
- `tb_mensagens` mantém `assunto`, `assunto_tipo` e `assunto_cliente` como registro do que foi interpretado na ingestão; eles são derivados, mas fazem parte da trilha de auditoria. Se o dono optar por removê-los, os testes que verificam a leitura do assunto serão adaptados.
- `tb_anexos_meta`, `tb_vinculos`, `tb_normas`, `tb_referencias_lei`, `tb_consultas_lei`, `tb_avaliacoes_risco` e `tb_justificativas_risco` permanecem, com nomes padronizados.
- A referência polimórfica `justificativas_risco.fonte_tipo/fonte_id` precisa de solução de integridade: quatro FKs opcionais com exatamente uma preenchida ou uma tabela de origem unificada. O engenheiro deve recomendar a opção mais simples que preserve a semântica.
- Constraints com nomes únicos; índices para todas as consultas quentes: thread, natureza/data, vínculo por mensagem, contrato/status/criação, acesso por pessoa, versões, consultas de lei e avaliações por contrato.

## Estratégia de recriação

- O novo `schema.sql` e `carregar_seed` constroem o banco do zero.
- Antes de apontar a aplicação para o novo modelo, os testes criam bancos temporários, nunca o `blis.db` do usuário.
- Se houver necessidade de substituir um `blis.db` existente, ele será preservado como cópia antes da troca e a substituição exige confirmação explícita do dono.
- A API não fará migração automática silenciosa de um banco antigo. Como o seed é a fonte, o dono poderá recriar a base a partir dele.

## Atualização dos consumidores

- `db.py`: SQL e mapeamento para os dicts públicos.
- `main.py`: remover o SQL direto de `confirmar_vinculo` e contar pessoas por `tb_pessoas`.
- Ingestão: gravação de destinatários normalizados, mensagens, anexos, vínculos e referências.
- `agente/contexto.py`, `central.py`, `conhecimento/exportar.py` e Qdrant: preservados; só mudam se houver impacto indireto.
- Testes: atualizar nomes de tabelas/colunas sem mudar os comportamentos verificados; adicionar testes de constraints, índices e paridade.
- Documentação: `AGENTS.md`, README, specs e scripts de demo/deploy.

## Verificação

- TDD: testes novos falham antes da implementação.
- `ruff check . && ruff format --check . && pytest -q` no backend.
- `PRAGMA integrity_check` e `PRAGMA foreign_key_check` sem erros.
- Contagens do seed: 2 escritórios, 6 pastas, 5 pessoas, 3 clientes, 4 contratos, 9 versões e 2 normas; seed executado duas vezes não duplica.
- IDs e ordem das pessoas preservados.
- Ingestão das 5 fixtures: `Resumo(5, 0, 1, 1)`; reingestão: `Resumo(0, 5, 0, 0)`; vínculo manual preservado.
- `/sessao`, `/contexto`, `/revisao`, `/sincronizar` e `/ask` com os mesmos payloads e regras de acesso.

## Decisões já respondidas pelo dono

1. Clientes, contratos e normas: **isolados por escritório**.
2. Versões citadas: **FK composta obrigatória**; versões inexistentes viram sugestão com versão nula, nunca confirmação.
3. Escritório da pessoa: **derivado do domínio do e-mail**.
4. Destinatários: **preservar e-mail, nome de exibição, To/Cc e ordem**.

## Decisões restantes para o dono

1. Derivar a versão vigente de `tb_contrato_versoes`, eliminando a duplicação em `tb_contratos`.
2. Manter `assunto_tipo`/`assunto_cliente` como trilha da ingestão ou removê-los por serem derivados.
3. Estratégia de integridade para as fontes polimórficas de `justificativas_risco`.
4. Manter as tabelas de risco/consultas ainda não usadas, apenas normalizadas.
5. ~~Como o seed é compartilhado, duplicar clientes/contratos/normas para cada escritório (recomendado para validar o isolamento) ou cadastrá-los apenas no escritório SILVA ADVOGADOS.~~ **Decisão de desenho:** os cadastros do seed ficam no escritório SILVA ADVOGADOS. O isolamento será testado com um segundo conjunto sintético inserido apenas no LINS & MORAES, sem mudar a ingestão da demo.

## O que fica para o builder

- DDL final e constraints.
- Implementação do populador e dos testes.
- Migração coordenada dos módulos e testes.
- Eventuais índices adicionais comprovados por consulta.
- Execução da suíte e relatório de paridade.