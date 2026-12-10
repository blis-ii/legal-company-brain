# Convenções de GitHub e DevOps da organização `blis-ii`

> Vale para todos os repositórios da organização `blis-ii` (hoje: `legal-company-brain`, `context-engine`, `spinal`, `template` e `.github`).
> Última verificação do estado real no GitHub: **09/12/2026**, pela API.
>
> Cada seção marca o que é **aplicado hoje** e o que é **regra desejada** (ainda não configurada no GitHub). Não confie só no texto: quando a regra depender de configuração, confira na aba *Settings* do repositório.

## 1. Repositórios

**Nome**

- Minúsculas, palavras separadas por hífen (`kebab-case`): `legal-company-brain`, `context-engine`.
- Sem acento, espaço, underline ou letra maiúscula.
- Nome curto e descritivo do que o repositório é. Evite nome pessoal (`projeto-do-joao`) e datas.
- Repositórios de configuração da organização usam nomes reservados: `.github` (arquivos padrão de comunidade e template de PR da organização) e `template` (modelo para novos projetos).

**Descrição e tópicos (obrigatórios)**

- Todo repositório tem uma descrição de uma linha em português. Hoje `context-engine`, `spinal`, `template` e `.github` estão sem descrição: preencher.
- Adicione tópicos (*topics*) para facilitar a busca na organização.

**Visibilidade**

- **Padrão: privado.** Hoje `legal-company-brain`, `context-engine` e `template` são **públicos**, e `spinal` é privado.
- Repositório público só com decisão explícita do dono da organização. Mesmo com dados sintéticos, todo commit fica visível e indexado.

**Ciclo de vida**

- Não apague repositório com histórico útil: **arquive** (*Settings → Archive*).
- Em caso de dúvida sobre o nome ou a visibilidade, pergunte antes de criar.

## 2. Branches

**Formato**

```
<tipo>/<descricao-curta-em-kebab-case>
```

| Tipo | Uso | Exemplo (já existente no repo) |
|---|---|---|
| `feat/` | Funcionalidade nova | `feat/login-escritorio` |
| `fix/` | Correção de defeito | `fix/juiz-regra` |
| `docs/` | Só documentação | `docs/readme` |
| `chore/` | Configuração, ferramentas, hooks | `chore/hook-pre-push` |
| `refactor/` | Reorganização sem mudar comportamento | `refactor/contexto` |
| `test/` | Só testes | `test/avaliacao-juiz` |
| `ci/` | Pipelines e workflows | `ci/cache-pip` |

- Tudo em minúsculas, sem acento, em kebab-case.
- Uma branch = um assunto. Se o assunto muda, abra outra branch.
- **Nunca** dê push direto na `main` (ver seção 8).
- Branches de dependências do Dependabot (`dependabot/...`) são geradas automaticamente: não renomeie.

**Vida útil**

- A branch é apagada automaticamente depois do merge (ativo desde 09/12/2026: `deleteBranchOnMerge = true`).
- Branch parada por mais de 30 dias sem PR aberto deve ser apagada ou retomada.

## 3. Commits

Padrão **Conventional Commits**, em português:

```
<tipo>(<escopo>): <descrição no imperativo ou presente>
```

- `tipo`: os mesmos da tabela de branches (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`).
- `escopo` (opcional): a parte do sistema afetada, por exemplo `agente`, `sessao`, `ingestao`, `deploy`, `normas`.
- Primeira linha com até **72 caracteres**, sem ponto final.
- Corpo opcional, explicando **o porquê** quando não for óbvio. Linhas de até 72 caracteres.

Exemplos reais do histórico:

```
feat(sessao): pessoa vem do token da sessao em todas as rotas, nunca de parametro
fix(ci): pytest acha o pacote tests (pythonpath da raiz do backend)
docs(normas): monitor de normas no README e no AGENTS
chore(git): hook pre-push que bloqueia push direto na main
```

- Um commit deve compilar e passar nos testes. Não faça commit "WIP" em branch que vai para PR sem limpar antes.
- Não commite arquivos gerados, `.env`, chaves, senhas ou dados reais (ver seção 7).
- Use LF nos arquivos de script (`.sh`, `pre-push`, `.yml`). Já houve commit só para isso (`chore(git): hooks sempre com quebra de linha LF`).

## 4. Pull Requests

**Título**

- Mesmo formato do commit: `tipo(escopo): descrição`.
- Quando o PR tem um único commit, o título pode ser idêntico a ele.

**Descrição**

- Use o template `.github/PULL_REQUEST_TEMPLATE.md`. A cópia da organização está no repositório `.github`, e este repositório usa a mesma. O template pede o tipo da mudança, o que muda, o porquê, como testar, o impacto e o checklist:

```markdown
## Tipo
- [ ] feat: funcionalidade nova
- [ ] fix: correção
- [ ] docs: só documentação
- [ ] chore, refactor, test ou ci

## O que muda
<!-- 1 a 3 linhas. Se houver issue, termine com Closes #<numero> -->

Closes #

## Por que
<!-- Motivação, quando não for óbvia -->

## Como testar
<!-- Passos que outra pessoa consegue repetir -->
- [ ]

## Impacto
- [ ] Muda endpoint ou contrato da API
- [ ] Muda configuração ou variável de ambiente (descrever abaixo)
- [ ] Afeta respostas da IA (a fonte de cada resposta continua sendo citada)

## Checklist
- [ ] Título no formato `tipo(escopo): descrição`
- [ ] O CI está verde
- [ ] Não incluí dados reais de clientes nem dados pessoais
- [ ] Não incluí chaves de API, `.env` ou segredos
- [ ] Os testes cobrem a mudança
```

**Regras de fluxo**

- Base sempre `main`.
- PR **pequeno**: uma mudança de cada vez. Se passar de cerca de 400 linhas alteradas, considere dividir.
- Abra como **rascunho** (*Draft*) enquanto estiver em andamento. Tire do rascunho só quando estiver pronto para revisão.
- Não faça merge com o CI vermelho.
- Não faça merge do próprio PR sem revisão de outra pessoa quando a mudança toca código de produção ou a IA.
  - Aplicado: 1 aprovação obrigatória (ver seção 8).

**Estratégia de merge**

- *Regra desejada:* **Squash and merge** para todos os PRs. Assim a `main` tem um commit por PR, com o título do PR como mensagem.
- Hoje o repositório aceita os três modos (merge, squash e rebase). O histórico mistura commits `Merge pull request #N` com commits diretos: a regra corrige isso daqui para frente.

**Revisão**

- Quem abriu o PR não aprova o próprio PR.
- Ao revisar, verificar nesta ordem:
  1. O CI passou?
  2. Algum segredo, dado real ou arquivo `.env` entrou no diff?
  3. A mudança mantém as regras de acesso por pasta e a citação de fonte (AGENTS.md, seção 2)?
  4. O teste novo prova o comportamento, e não só a existência do código?
- Comentário de revisão sobre código: ser específico e dizer o que mudar. Resolver a conversa só depois da correção.

## 5. Issues, labels e projeto

- Toda tarefa relevante vira uma issue antes de virar PR, com título claro e o que "pronto" significa.
- Labels mínimas: `bug`, `feature`, `docs`, `ci`, `seguranca`, `dependencias`.
- Use `Closes #N` no PR para a issue fechar sozinha no merge.

## 6. Releases e versões

- Versões seguem **SemVer**: `vMAJOR.MINOR.PATCH` (ex.: `v1.2.0`).
- Tag e release só para versões que alguém vai usar ou implantar. Para o hackathon, não é obrigatório.
- A imagem Docker publicada pelo `cd.yml` recebe a tag `latest` e a tag do commit (`github.sha`).

## 7. Segurança e dados

- **Nunca** commitar: `.env`, chaves de API, senhas, tokens, certificados, nem dados reais de clientes ou pessoas.
- Segredos de CI e de deploy ficam em **GitHub Secrets** (*Settings → Secrets and variables → Actions*), nunca no código.
- Dados de teste são **sintéticos** (ver `data/seed.json` e `data/spinal/`).
- Se um segredo for commitado por engano: **revogue a chave imediatamente**. Apagar o commit não basta, porque o histórico fica no GitHub e pode ter sido copiado.
- *Regra desejada:* ativar **Secret scanning** e **Push protection** (*Settings → Code security*), além dos alertas do Dependabot. Não confirmei se estão ativos.
- O Dependabot abre PR de atualização de dependências toda semana (`.github/dependabot.yml`: pip, npm e GitHub Actions). Atualizações de segurança devem ser tratadas antes das demais.

## 8. Proteção da branch `main`

**Estado aplicado em 09/12/2026** (ruleset `main-protect`, ativa sobre `refs/heads/main`)

| Item | Estado |
|---|---|
| Pull Request obrigatório | Sim, com **1 aprovação**; aprovações antigas são descartadas quando entra commit novo |
| Status checks obrigatórios | `backend` e `frontend` (CI), com a branch atualizada com a `main` antes do merge |
| Push direto na `main` | Bloqueado pela ruleset |
| Force push e deleção da `main` | Bloqueados |
| Bypass | Ninguém, nem admin |
| Hook local `.githooks/pre-push` | Continua valendo nos clones que rodaram `git config core.hooksPath .githooks`. É uma camada extra para avisar antes do envio; a proteção real é a ruleset |

**Revisores:** `shinitihm` e `EricDev1312` são os únicos com permissão de escrita. Quem abre o PR não aprova o próprio PR, então o autor sempre precisa de outro revisor.

## 9. CI/CD

| Workflow | Quando roda | O que faz |
|---|---|---|
| `ci.yml` | Em todo PR e em todo push na `main` | Backend: `ruff check`, `ruff format --check`, `pytest`. Frontend: `npm run lint` e `npm run build` |
| `cd.yml` | Em todo push na `main` (ou manual) | Publica as imagens `backend` e `frontend` no `ghcr.io` |
| Dependabot | Semanal | Abre PRs de pip, npm e GitHub Actions |

- O CI precisa ficar verde antes do merge. Se o CI quebrar na `main`, corrigir primeiro, antes de qualquer outra mudança.
- Cada workflow declara `permissions` mínimas (hoje `contents: read` e `packages: write` só no CD). Manter esse padrão em workflows novos.
- Ações de terceiros são fixadas por versão (`@v4`, `@v5`). Dependabot mantém essas versões em dia.

## 10. Organização e `.github`

- O repositório `blis-ii/.github` já guarda os arquivos padrão da organização: `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/PULL_REQUEST_TEMPLATE.md` e os templates de issue (bug e feature). Repositórios sem o arquivo próprio herdam o da organização.
- Esta convenção também está em `docs/convencoes-github.md` do repositório `.github`, e o `CONTRIBUTING.md` aponta para ela. Quando uma regra mudar, atualize as duas cópias no mesmo PR.
- Permissão padrão de membros nos repositórios: **leitura** (`default_repository_permission = read`). Dar escrita só a quem precisa, por time ou por pessoa.
- Criação de repositório: a organização hoje permite que membros criem repositórios (`members_can_create_repositories = true`). *Regra desejada:* criar só com aprovação do dono, para manter os nomes e a visibilidade sob controle.

## 11. Checklists

**Criar repositório**

- [ ] Nome em kebab-case, sem acento
- [ ] Descrição de uma linha e tópicos
- [ ] Visibilidade privada (ou decisão registrada para público)
- [ ] Branch `main` como padrão
- [ ] Ruleset da `main` ativo (seção 8)
- [ ] Secret scanning e push protection ativos (seção 7)
- [ ] `ci.yml` e Dependabot copiados do `template`

**Abrir PR**

- [ ] Branch no formato `tipo/descricao`
- [ ] Commits no formato `tipo(escopo): descrição`
- [ ] Título do PR no mesmo formato
- [ ] Template de PR preenchido, incluindo `Closes #` quando houver issue
- [ ] CI verde
- [ ] Nenhum segredo, `.env` ou dado real no diff
- [ ] Rascunho enquanto não estiver pronto

**Fazer merge**

- [ ] Uma aprovação de outra pessoa
- [ ] CI verde
- [ ] Squash and merge
- [ ] Branch apagada depois do merge

## 12. Como manter este documento

- Quem mudar uma regra atualiza este arquivo no mesmo PR que muda a configuração ou o workflow.
- Atualize a seção 8 sempre que a proteção da `main` mudar.
- Este arquivo vale como convenção do time. Se um repositório precisar de exceção, documente a exceção no próprio README do repositório.
