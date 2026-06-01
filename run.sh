#!/usr/bin/env bash
# ============================================================
# BRAHMO Rules Engine — one-command setup + run (macOS / Linux)
#
#   ./run.sh            # set up (if needed) and start backend + frontend
#   ./run.sh setup      # set up only (venv, deps, seed.json) — no servers
#   ./run.sh backend    # run backend only  (http://localhost:8000)
#   ./run.sh frontend   # run frontend only (http://localhost:3000)
#   REPO_BACKEND=memory ./run.sh   # force offline mode (ignore .env Supabase)
#
# Idempotent: re-running skips work that's already done.
# Windows users: see run.ps1
# ============================================================
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
PY="${PYTHON:-python3}"

c_blue()  { printf "\033[1;34m%s\033[0m\n" "$1"; }
c_green() { printf "\033[1;32m%s\033[0m\n" "$1"; }
c_red()   { printf "\033[1;31m%s\033[0m\n" "$1"; }

require() {
  command -v "$1" >/dev/null 2>&1 || { c_red "Missing required tool: $1"; exit 1; }
}

setup_backend() {
  require "$PY"
  if [ ! -d venv ]; then
    c_blue "→ creating Python venv"
    "$PY" -m venv venv
  fi
  # shellcheck disable=SC1091
  source venv/bin/activate
  # install deps only when missing (fast re-runs); force with FORCE_INSTALL=1
  if [ "${FORCE_INSTALL:-0}" = "1" ] || ! python -c "import fastapi, uvicorn, supabase" >/dev/null 2>&1; then
    c_blue "→ installing backend dependencies"
    pip install -q --upgrade pip
    pip install -q -r backend/requirements.txt
  fi
  c_blue "→ generating data/seed.json from seed.sql"
  (cd backend && python build_seed_json.py >/dev/null)
  c_green "✓ backend ready"
}

setup_frontend() {
  require node
  require npm
  if [ ! -d frontend/node_modules ]; then
    c_blue "→ installing frontend dependencies (first run, ~1-2 min)"
    (cd frontend && npm install)
  fi
  c_green "✓ frontend ready"
}

run_backend() {
  # shellcheck disable=SC1091
  source venv/bin/activate
  # load .env so Supabase config (if present) is picked up
  if [ -f .env ]; then set -a; # shellcheck disable=SC1091
    source .env; set +a; fi
  cd backend
  exec uvicorn main:app --reload --port "$BACKEND_PORT"
}

run_frontend() {
  cd frontend
  exec npm run dev -- --port "$FRONTEND_PORT"
}

run_both() {
  local pids=()
  cleanup() { c_blue "\n→ stopping…"; for p in "${pids[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
  trap cleanup EXIT INT TERM

  ( run_backend ) & pids+=($!)
  ( run_frontend ) & pids+=($!)

  c_green "────────────────────────────────────────────"
  c_green "  Backend : http://localhost:${BACKEND_PORT}   (/docs, /api/health)"
  c_green "  Frontend: http://localhost:${FRONTEND_PORT}"
  c_green "  Mode    : ${REPO_BACKEND:-auto (.env)}"
  c_green "  Ctrl+C to stop both"
  c_green "────────────────────────────────────────────"
  wait
}

case "${1:-all}" in
  setup)    setup_backend; setup_frontend ;;
  backend)  setup_backend; run_backend ;;
  frontend) setup_frontend; run_frontend ;;
  all)      setup_backend; setup_frontend; run_both ;;
  *) c_red "Unknown command: $1"; sed -n '2,12p' "$0"; exit 1 ;;
esac
