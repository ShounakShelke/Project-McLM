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

  help|*)
    cat <<'EOF'
Project McLM Runner

Usage:
  ./run.sh web     Install web dependencies (if needed) and start Vite dev server
  ./run.sh build   Run TypeScript check and Vite production build for web/
  ./run.sh help    Show this help message

Note: Track 1 GPU experiments run directly via track1-colab/track1_hallucination_resurrection.ipynb on Google Colab T4.
EOF
    ;;
esac
