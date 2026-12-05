#!/usr/bin/env bash
# Publica a demo na EC2 criada pelo infra.sh.
#   deploy/aws/publicar.sh [REF_BACKEND] [REF_FRONTEND] [REF_ENGINE]
# Backend e data/ saem de REF_BACKEND; frontend/ sai de REF_FRONTEND (padrão: o mesmo);
# engine/ do context-engine (clone em LCB_ENGINE_REPO, padrão ../context-engine) sai de REF_ENGINE.
# LIMPAR_BANCO=1 apaga o SQLite da EC2 (o seed só é carregado em banco vazio).
# Enquanto as branches não forem juntadas: publicar.sh feat/ingestao feat/frontend-react-vite
# Segredos (chave do LLM etc.) vão em deploy/aws/.env.aws, que não entra no git.
. "$(dirname "$0")/comum.sh"
[ -f "$ESTADO" ] || { echo "Rode deploy/aws/infra.sh antes." >&2; exit 1; }
. "$ESTADO"
REF_B="${1:-HEAD}"; REF_F="${2:-$REF_B}"; REF_E="${3:-feat/busca-por-pasta}"
ENGINE_REPO="${LCB_ENGINE_REPO:-$RAIZ/../context-engine}"

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
PKG="$TMP/pkg"; mkdir -p "$PKG"
git -C "$RAIZ" archive "$REF_B" backend data | tar -x -C "$PKG"
git -C "$RAIZ" archive "$REF_F" frontend | tar -x -C "$PKG"
mkdir -p "$PKG/context-engine"
git -C "$ENGINE_REPO" archive "$REF_E" engine | tar -x -C "$PKG/context-engine" --strip-components=1
mkdir -p "$PKG/deploy/aws"
cp "$AQUI/nginx.conf" "$PKG/deploy/aws/"
cp "$AQUI/docker-compose.yml" "$PKG/docker-compose.yml"
if [ -f "$AQUI/.env.aws" ]; then cp "$AQUI/.env.aws" "$PKG/.env.aws"; else : > "$PKG/.env.aws"; fi
VERSAO="$(git -C "$RAIZ" rev-parse --short "$REF_B")-$(git -C "$RAIZ" rev-parse --short "$REF_F")-$(git -C "$ENGINE_REPO" rev-parse --short "$REF_E")"
tar -czf "$TMP/pacote.tgz" -C "$PKG" .
aws_ s3 cp "$(arq "$TMP/pacote.tgz")" "s3://$BUCKET/pacotes/$VERSAO.tgz" --only-show-errors
echo "pacote $VERSAO enviado"

cat > "$TMP/params.json" <<JSON
{"commands":[
 "set -euxo pipefail",
 "until command -v docker && docker compose version; do sleep 5; done",
 "aws s3 cp s3://$BUCKET/pacotes/$VERSAO.tgz /tmp/pacote.tgz --only-show-errors",
 "rm -rf /opt/lcb/app && mkdir -p /opt/lcb/app && tar -xzf /tmp/pacote.tgz -C /opt/lcb/app",
 "cd /opt/lcb/app",
 "docker compose --profile indexar build",
 "docker compose stop backend",
 "if [ '${LIMPAR_BANCO:-0}' = 1 ]; then docker compose run --rm --no-deps --entrypoint rm backend -f /estado/blis.db; fi",
 "docker compose run --rm --no-deps --entrypoint rm backend -rf /estado/md",
 "docker compose run --rm --no-deps backend python -m app.conhecimento.exportar /data/spinal /estado/md",
 "docker compose run --rm --no-deps backend python -m app.normas.monitor --dados /data/spinal --saida /estado/monitor_normas.json || echo 'monitor de normas: fonte oficial fora do ar, vale o relatório do pacote'",
 "docker compose --profile indexar run --rm indexador",
 "docker compose up -d --remove-orphans",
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
