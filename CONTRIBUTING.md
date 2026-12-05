# Como contribuir

Obrigado por contribuir com o **BLIS II**! Este guia vale para todos os repositórios da organização.

## Fluxo de trabalho

1. **Abra ou pegue uma issue.** Toda mudança começa com uma issue, mesmo que pequena.
2. **Crie uma branch** a partir da `main`:
   - `feat/<descricao-curta>`: nova funcionalidade
   - `fix/<descricao-curta>`: correção
   - `docs/`, `chore/`, `refactor/`, `test/`: demais tipos
3. **Faça commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/)**, por exemplo:
   ```
   feat(busca): cita a fonte de cada cláusula retornada
   fix(api): trata contrato sem data de vigência
   ```
4. **Abra um Pull Request** para a `main` usando o template. Ele precisa ter:
   - CI verde (lint, testes e build);
   - pelo menos **1 aprovação** de outra pessoa do time.
5. **Faça squash & merge** e apague a branch.

> Durante o hackathon, priorize PRs pequenos e frequentes. Um PR de 50 linhas é revisado em 2 minutos; um de 2.000 linhas não é revisado nunca.

## Rodando localmente

Veja o `README.md` de cada repositório. No template:

```bash
# backend
cd backend && pip install -e ".[dev]" && pytest && ruff check .
# frontend
cd frontend && npm ci && npm run lint && npm run typecheck && npm run build
```

## Dados jurídicos e sigilo

- **Nunca** faça commit de documentos reais de clientes, processos sob segredo de justiça ou dados pessoais (LGPD).
- Use dados públicos (legislação, jurisprudência, modelos públicos) ou dados sintéticos.
- Chaves de API vão no `.env` (que está no `.gitignore`) ou em GitHub Secrets, nunca no código.

## Para quem vem do Direito

Não precisa programar para contribuir! Você pode:
- escrever e revisar os **casos de uso** e os **critérios de "resposta correta"** nas issues;
- montar os **dados de teste** (contratos sintéticos, pareceres, exceções aprovadas);
- revisar a **saída da IA** e checar se as fontes citadas realmente sustentam a conclusão.

## Código de Conduta

Ao participar, você concorda com o nosso [Código de Conduta](CODE_OF_CONDUCT.md).
