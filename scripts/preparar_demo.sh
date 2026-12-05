#!/usr/bin/env bash
# Prepara a demo das etapas 3 a 5: exporta os .md, indexa no Qdrant local (em arquivo) e sobe a API.
# Requisitos: backend/.venv com `pip install -e "backend[dev]"` e o repo do colega em ../context-engine
# (branch feat/busca-por-pasta) com `pip install -r engine/requirements.txt` no mesmo venv.
# Sem internet: LCB_EMBEDDER=hashing (busca por palavras, não baixa modelo).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
PY="${PY:-$RAIZ/backend/.venv/Scripts/python}"; [ -x "$PY" ] || PY="$RAIZ/backend/.venv/bin/python"
ENGINE="${ENGINE:-$RAIZ/../context-engine/engine}"
export QDRANT_URL="${QDRANT_URL:-path:$RAIZ/.data/qdrant}"
export QDRANT_COLLECTION="${QDRANT_COLLECTION:-lcb_conhecimento}"
export LCB_EMBEDDER="${LCB_EMBEDDER:-fastembed}" LCB_VECTORS=qdrant
export LLM_PROVIDER="${LLM_PROVIDER:-mock}" DB_PATH="${DB_PATH:-$RAIZ/.data/demo.db}"

(cd "$RAIZ/backend" && "$PY" -m app.conhecimento.exportar "$RAIZ/data/spinal" "$RAIZ/data/conhecimento")
(cd "$ENGINE" && "$PY" -W ignore -m lcb.cli ingest-md "$RAIZ/data/conhecimento")
cd "$RAIZ/backend" && exec "$PY" -m uvicorn app.main:app --port "${PORTA:-8000}"
