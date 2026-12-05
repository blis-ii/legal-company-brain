# Deploy na AWS (conta do Workshop Studio, us-east-1)

Uma EC2 (Amazon Linux 2023, `t3.large`) com Docker Compose: nginx serve o React na porta 80 e
repassa `/api/*` ao FastAPI. Sem SSH: os comandos chegam pelo SSM. O código vai num pacote
para um bucket S3 privado e é construído na própria EC2.

## Pré-requisitos

- AWS CLI (`pip install awscli`) e Git Bash.
- Credenciais temporárias do evento: no Workshop Studio, menu **Get AWS CLI credentials**.
  Exporte-as **no seu terminal**; nunca as grave no repositório. Elas expiram: pegue de novo
  quando a CLI disser `ExpiredToken`.
- Segredos da aplicação (ex.: chave do LLM) em `deploy/aws/.env.aws`, que é ignorado pelo git.

## Uso

```bash
deploy/aws/infra.sh                       # cria/reaproveita bucket, security group e EC2; grava .estado
deploy/aws/publicar.sh                    # publica HEAD (backend, data e frontend)
deploy/aws/publicar.sh feat/ingestao feat/frontend-react-vite   # backend de uma ref, frontend de outra
```

`infra.sh` é idempotente e reaproveita o instance profile da role de participante que o evento
já cria. Não criamos identidade nova.

## Regras do evento

- Só us-east-1. Só dados fictícios.
- Bucket sempre com Block Public Access (o `infra.sh` liga).
- Bedrock abaixo de 1 requisição por segundo.
- A conta é apagada quando o evento termina: a demo sai do ar junto.

## No container

| Caminho | O quê |
|---|---|
| `/data` (somente leitura) | `data/` do repositório |
| `/estado` (volume) | SQLite (`DB_PATH=/estado/blis.db`) e cache do modelo (`HF_HOME`) |

O backend é instalado com `pip install .`: toda dependência de execução precisa estar em
`[project] dependencies` do `backend/pyproject.toml`.
