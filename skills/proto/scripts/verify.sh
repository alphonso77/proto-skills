#!/usr/bin/env bash
# Verify a scaffolded project the way CI will, then smoke-test the built API.
# Run from the project root.
#   verify.sh                      -> install, lint, typecheck, tests (DB tests skip), build, smoke, docs
#   DATABASE_URL=... verify.sh     -> also migrates and runs DB-backed tests
#
# Full output goes to .proto-verify.log (git-ignored); stdout gets one line per step and a
# summary block at the end, so a caller can read the result without scrolling the log.
set -uo pipefail

LOG="$(pwd)/.proto-verify.log"
: > "$LOG"
API_PORT="${API_PORT:-3000}"
API_PID=""
declare -a RESULTS=()
FAILED=0

cleanup() {
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

# run <name> <command...>: runs the command, logs everything, prints one status line.
run() {
  local name="$1"; shift
  printf '== %-10s ' "$name"
  if "$@" >>"$LOG" 2>&1; then
    echo "ok"; RESULTS+=("$name: ok")
  else
    echo "FAILED (see $LOG)"; RESULTS+=("$name: FAILED"); FAILED=1
  fi
}

run install npm install --no-audit --no-fund
run lint npm run lint
run typecheck npm run typecheck

if [[ -n "${DATABASE_URL:-}" ]]; then
  run migrate npm run db:migrate
else
  echo "== migrate    skipped (no DATABASE_URL)"; RESULTS+=("migrate: skipped (no DATABASE_URL)")
fi

run tests npm test
# Pull the vitest totals out of the log so the summary carries real numbers.
TEST_SUMMARY="$(grep -E '^\s*Tests\s+[0-9]' "$LOG" | sed -E 's/^\s*Tests\s+//' | paste -sd ';' - | sed 's/;/; /g')"

run build npm run build

# Smoke: start the built API with exec so the PID we hold is node itself, not a subshell.
printf '== %-10s ' smoke
SMOKE_DB="${DATABASE_URL:-postgres://x:x@localhost:1/x}"
(cd apps/api && exec env DATABASE_URL="$SMOKE_DB" API_PORT="$API_PORT" CORS_ORIGINS="" LOG_LEVEL=warn \
  node dist/server.js) >>"$LOG" 2>&1 &
API_PID=$!
HEALTH=""
for _ in $(seq 1 30); do
  HEALTH="$(curl -fsS "http://localhost:$API_PORT/health" 2>/dev/null || true)"
  [[ -n "$HEALTH" ]] && break
  sleep 0.5
done
if [[ -n "$HEALTH" ]]; then
  echo "ok ($HEALTH)"; RESULTS+=("smoke: ok, /health answered on :$API_PORT")
else
  echo "FAILED (no answer on :$API_PORT, see $LOG)"; RESULTS+=("smoke: FAILED"); FAILED=1
fi
cleanup; API_PID=""

# Docs: no unrendered placeholders, and the ADR statuses the caller must report.
printf '== %-10s ' docs
LEFT="$(grep -rl '__[A-Z][A-Z0-9_]*__' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist --exclude-dir=drizzle --exclude=.proto-verify.log . 2>/dev/null || true)"
if [[ -z "$LEFT" ]]; then echo "ok"; RESULTS+=("docs: no unrendered placeholders"); else echo "FAILED (placeholders in: $LEFT)"; RESULTS+=("docs: FAILED, placeholders left"); FAILED=1; fi
ADRS="$(for f in docs/adr/[0-9]*.md; do printf '%s=%s ' "$(basename "$f" | cut -c1-4)" "$(grep -m1 -E '^status:' "$f" | sed 's/status: *//')"; done 2>/dev/null)"

echo
echo "verify summary"
for r in "${RESULTS[@]}"; do echo "  $r"; done
[[ -n "$TEST_SUMMARY" ]] && echo "  test totals: $TEST_SUMMARY"
[[ -n "$ADRS" ]] && echo "  adr status: $ADRS"
echo "  log: $LOG"
if [[ "$FAILED" == 0 ]]; then echo "verify: all steps passed"; else echo "verify: FAILED"; exit 1; fi
