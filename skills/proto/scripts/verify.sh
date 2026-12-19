#!/usr/bin/env bash
# Verify a scaffolded project the way CI will. Run from the project root.
#   verify.sh            -> install, lint, typecheck, unit tests (DB tests skipped without DATABASE_URL)
#   DATABASE_URL=... verify.sh -> also migrates and runs DB-backed tests
set -euo pipefail

step() { printf '\n\033[1;34m== %s\033[0m\n' "$*"; }

step "npm install"
npm install --no-audit --no-fund

step "lint (biome)"
npm run lint

step "typecheck"
npm run typecheck

if [[ -n "${DATABASE_URL:-}" ]]; then
  step "migrate ($DATABASE_URL)"
  npm run db:migrate
fi

step "tests"
npm test

step "build"
npm run build

step "smoke: start API and hit /health"
API_PORT="${API_PORT:-3000}"
(cd apps/api && DATABASE_URL="${DATABASE_URL:-postgres://x:x@localhost:1/x}" API_PORT="$API_PORT" CORS_ORIGINS="" LOG_LEVEL=warn node dist/server.js) &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
for _ in $(seq 1 20); do
  if curl -fsS "http://localhost:$API_PORT/health" >/dev/null 2>&1; then
    echo "health: ok"; break
  fi
  sleep 0.5
done
curl -fsS "http://localhost:$API_PORT/health" || { echo "API did not answer /health"; exit 1; }
echo
echo "verify: all steps passed"
