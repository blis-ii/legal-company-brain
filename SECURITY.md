# Política de Segurança

## Versões suportadas

Os projetos do BLIS II são protótipos de hackathon. Só a branch `main` de cada repositório recebe correções.

## Como reportar uma vulnerabilidade

**Não abra uma issue pública.** Use o reporte privado do GitHub:

1. Vá até a aba **Security** do repositório afetado.
2. Clique em **Report a vulnerability**.
3. Descreva o problema, os passos para reproduzir e o impacto.

Respondemos em até 72 horas durante o evento e em até 7 dias depois dele.

## O que reportar com prioridade

- Vazamento de **chaves de API** ou credenciais (AWS, provedores de LLM).
- Exposição de **dados pessoais ou sigilosos** (LGPD, segredo de justiça).
- **Prompt injection** que faça o agente ignorar fontes, inventar citações ou vazar o contexto de outros usuários.
- Falhas de controle de acesso entre documentos de equipes ou clientes diferentes.

## Se você vazou um segredo

1. **Revogue a chave imediatamente** no provedor (não basta apagar o commit).
2. Avise o time.
3. Gere uma nova chave e coloque-a em GitHub Secrets.
