# Variáveis e funções comuns aos scripts de deploy. Use com: . deploy/aws/comum.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1                       # Git Bash: não converter /aws/... em caminho do Windows
export PYTHONIOENCODING=utf-8                  # saída do aws cli com acentos no Windows
export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"
# pwd -W (Git Bash) dá C:/...: git.exe e python.exe não entendem /c/... com MSYS_NO_PATHCONV=1
pwd_() { pwd -W 2>/dev/null || pwd; }
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd_)"
RAIZ="$(cd "$AQUI/../.." && pwd_)"
NOME="${LCB_NOME:-lcb-demo}"
TIPO="${LCB_TIPO_EC2:-t3.large}"               # 2 vCPU / 8 GB: cabe o modelo de embedding em CPU
# Perfil de instância que o Workshop Studio já cria (role de participante): S3, SSM e Bedrock,
# sem criarmos identidade nova.
PERFIL="${LCB_PERFIL:-}"
if command -v aws >/dev/null 2>&1; then AWS=(aws); else AWS=(python -m awscli); fi
# Caminho para file:// (o Python do Windows não entende /c/...)
arq() { if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi; }
aws_() { "${AWS[@]}" "$@"; }
CONTA="$(aws_ sts get-caller-identity --query Account --output text)"
BUCKET="${NOME}-${CONTA}"
ESTADO="$AQUI/.estado"
