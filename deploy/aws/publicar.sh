#!/usr/bin/env bash
# Publica a demo na EC2 criada pelo infra.sh.
#   deploy/aws/publicar.sh [REF_BACKEND] [REF_FRONTEND]
# Backend e data/ saem de REF_BACKEND; frontend/ sai de REF_FRONTEND (padrão: o mesmo).
# Enquanto as branches não forem juntadas: publicar.sh feat/ingestao feat/frontend-react-vite
# Segredos (chave do LLM etc.) vão em deploy/aws/.env.aws, que não entra no git.
. "$(dirname "$0")/comum.sh"
[ -f "$ESTADO" ] || { echo "Rode deploy/aws/infra.sh antes." >&2; exit 1; }
. "$ESTADO"
REF_B="${1:-HEAD}"; REF_F="${2:-$REF_B}"

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
PKG="$TMP/pkg"; mkdir -p "$PKG"
git -C "$RAIZ" archive "$REF_B" backend data | tar -x -C "$PKG"
git -C "$RAIZ" archive "$REF_F" frontend | tar -x -C "$PKG"
mkdir -p "$PKG/deploy/aws"
cp "$AQUI/nginx.conf" "$PKG/deploy/aws/"
cp "$AQUI/docker-compose.yml" "$PKG/docker-compose.yml"
if [ -f "$AQUI/.env.aws" ]; then cp "$AQUI/.env.aws" "$PKG/.env.aws"; else : > "$PKG/.env.aws"; fi
VERSAO="$(git -C "$RAIZ" rev-parse --short "$REF_B")-$(git -C "$RAIZ" rev-parse --short "$REF_F")"
tar -czf "$TMP/pacote.tgz" -C "$PKG" .
aws_ s3 cp "$(arq "$TMP/pacote.tgz")" "s3://$BUCKET/pacotes/$VERSAO.tgz" --only-show-errors
echo "pacote $VERSAO enviado"

cat > "$TMP/params.json" <<JSON
{"commands":[
 "set -euxo pipefail",
 "until command -v docker && docker compose version; do sleep 5; done",
 "aws s3 cp s3://$BUCKET/pacotes/$VERSAO.tgz /tmp/pacote.tgz --only-show-errors",
 "rm -rf /opt/lcb/app && mkdir -p /opt/lcb/app && tar -xzf /tmp/pacote.tgz -C /opt/lcb/app",
 "cd /opt/lcb/app && docker compose up -d --build --remove-orphans",
 "docker compose -f /opt/lcb/app/docker-compose.yml ps"
],"executionTimeout":["1800"]}
JSON
until [ "$(aws_ ssm describe-instance-information --filters Key=InstanceIds,Values="$ID"   --query 'InstanceInformationList[0].PingStatus' --output text)" = Online ]; do
  echo "esperando o agente SSM da EC2..."; sleep 10
done
PARAMS="file://$(arq "$TMP/params.json")"
CMD="$(aws_ ssm send-command --instance-ids "$ID" --document-name AWS-RunShellScript \
  --comment "lcb publicar $VERSAO" --parameters "$PARAMS" --query Command.CommandId --output text)"
echo "build na EC2 em andamento (comando $CMD)..."
while :; do
  S="$(aws_ ssm get-command-invocation --command-id "$CMD" --instance-id "$ID" --query Status --output text 2>/dev/null || echo Pending)"
  case "$S" in Success|Failed|Cancelled|TimedOut) break;; esac
  sleep 10
done
aws_ ssm get-command-invocation --command-id "$CMD" --instance-id "$ID" \
  --query '[StandardOutputContent,StandardErrorContent]' --output text | tail -25
[ "$S" = Success ] || { echo "publicação falhou: $S" >&2; exit 1; }
echo "no ar: http://$DNS"
