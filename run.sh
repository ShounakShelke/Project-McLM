#!/usr/bin/env bash
set -euo pipefail

SCRIPT_PATH="${BASH_SOURCE[0]:-$0}"
ROOT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" && pwd)"

# Ensure Homebrew, /usr/local/bin, and nvm Node binaries are on PATH
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ -d "$HOME/.nvm/versions/node" ]; then
  LATEST_NVM_NODE="$(ls -1 "$HOME/.nvm/versions/node" 2>/dev/null | sort -V | tail -n 1 || true)"
  if [ -n "$LATEST_NVM_NODE" ] && [ -d "$HOME/.nvm/versions/node/$LATEST_NVM_NODE/bin" ]; then
    export PATH="$HOME/.nvm/versions/node/$LATEST_NVM_NODE/bin:$PATH"
  fi
fi

ensure_web_deps() {
  cd "$ROOT_DIR/web"
  if [ ! -d node_modules ] || [ ! -x node_modules/.bin/vite ]; then
    echo "[run.sh] Installing web dependencies..."
    npm install
  fi
}

ensure_dryrun_venv() {
  cd "$ROOT_DIR/track1-colab"
  local needs_rebuild=0

  if [ ! -x .venv/bin/python ] || [ ! -f .venv/bin/pip ]; then
    needs_rebuild=1
  elif ! .venv/bin/pip --version >/dev/null 2>&1; then
    echo "[run.sh] Detected stale/relocated Python venv; rebuilding..."
    needs_rebuild=1
  elif ! .venv/bin/python -c "import numpy, sklearn, scipy, pandas" >/dev/null 2>&1; then
    echo "[run.sh] Missing dry-run packages in .venv; reinstalling..."
    needs_rebuild=1
  fi

  if [ "$needs_rebuild" -eq 1 ]; then
    rm -rf .venv
    echo "[run.sh] Creating lightweight dry-run Python venv (no multi-GB weights)..."
    python3 -m venv .venv
    .venv/bin/python -m pip install --upgrade pip
    .venv/bin/python -m pip install -r requirements-dryrun.txt
  fi
}

cmd="${1:-help}"

case "$cmd" in
  web)
    ensure_web_deps
    echo "[run.sh] Starting Project McLM dev server..."
    npm run dev
    ;;

  build)
    ensure_web_deps
    echo "[run.sh] Running TypeScript check and Vite production build..."
    npm run typecheck
    npm run build
    ;;

  dry-run)
    ensure_dryrun_venv
    echo "[run.sh] Executing Track 1 --dry_run (32 samples)..."
    "$ROOT_DIR/track1-colab/.venv/bin/python" -m src.run_benchmark --dry_run --dataset halueval_qa --offline
    ;;

  check)
    ensure_web_deps
    echo "[run.sh] Running TypeScript check and Vite production build..."
    npm run typecheck
    npm run build
    ensure_dryrun_venv
    echo "[run.sh] Executing Track 1 --dry_run (32 samples)..."
    "$ROOT_DIR/track1-colab/.venv/bin/python" -m src.run_benchmark --dry_run --dataset halueval_qa --offline
    echo "[run.sh] All checks passed."
    ;;

  help|*)
    cat <<'EOF'
Project McLM Monorepo Runner

Usage:
  ./run.sh web       Install deps (if needed) and launch Vite dev server for web/
  ./run.sh build     Run tsc --noEmit and vite build for web/
  ./run.sh dry-run   Create/verify lightweight track1-colab/.venv and run 32-sample --dry_run
  ./run.sh check     Run both ./run.sh build and ./run.sh dry-run
  ./run.sh help      Show this help message
EOF
    ;;
esac
