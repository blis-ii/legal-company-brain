# O Spinal como cérebro do Claude Code (MCP)

O backend expõe `POST /mcp`: um servidor MCP (Streamable HTTP, respostas JSON, sem sessão nem
streaming) com uma ferramenta só, `perguntar`, que roda o mesmo pipeline do `/ask`
(guardrail → contexto por pasta → LLM → juiz → guardrail) e devolve a resposta com as fontes.

- **Quem pergunta vem do token**, nunca do argumento: `MCP_TOKENS="token:id_da_pessoa"`.
  O Claude Code vê só as pastas dessa pessoa.
- **LLM:** `LLM_PROVIDER=bedrock` (`BEDROCK_MODEL_ID`, padrão Claude Sonnet 4.5; o `deepseek.v3.2` é negado pela política do evento). Na EC2 as
  credenciais vêm do perfil da instância. As chamadas são espaçadas em 1,2 s (regra do evento:
  menos de 1 req/s). Se o Bedrock falhar, o grafo cai para a resposta extrativa.

## Conectar o Claude Code

```bash
claude mcp add --transport http spinal http://<host>/api/mcp \
  --header "Authorization: Bearer <token>"
```

Depois, no Claude Code: "pergunte ao spinal se a exceção de juros da Embalix ainda vale".

**Atenção:** a demo na EC2 é HTTP puro, então o token trafega sem criptografia. Só dados
fictícios; troque o token ao fim do evento.
