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

# Node major vs .nvmrc: a different npm re-resolves the lockfile and CI runs the pinned one.
if [[ -f .nvmrc ]]; then
  WANT="$(tr -d 'v \n' < .nvmrc | cut -d. -f1)"; HAVE="$(node -v | tr -d 'v' | cut -d. -f1)"
  if [[ "$WANT" != "$HAVE" ]]; then
    echo "== node       warn: running Node $HAVE, .nvmrc pins $WANT (run: nvm use)"; RESULTS+=("node: warn, $HAVE in use but .nvmrc pins $WANT")
  else
    echo "== node       ok (v$HAVE)"; RESULTS+=("node: ok (v$HAVE matches .nvmrc)")
  fi
fi

if [[ -f package-lock.json ]]; then run install npm ci --no-audit --no-fund; else run install npm install --no-audit --no-fund; fi
# Formatting depends on the names chosen at scaffold time (line width), so format once
# before linting. This is Biome's formatter only: deterministic, no lint rewrites.
run format npx biome format --write .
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

# Schema drift: the committed migrations must match schema.ts, or the next db:generate
# emits a bogus migration. drizzle-kit generate needs no database for this.
printf '== %-10s ' drift
BEFORE="$(ls apps/api/drizzle/*.sql 2>/dev/null | sort)"
(cd apps/api && npx drizzle-kit generate) >>"$LOG" 2>&1 || true
AFTER="$(ls apps/api/drizzle/*.sql 2>/dev/null | sort)"
if [[ "$BEFORE" == "$AFTER" ]]; then
  echo "ok"; RESULTS+=("drift: ok, schema matches committed migrations")
else
  NEW="$(comm -13 <(echo "$BEFORE") <(echo "$AFTER"))"
  echo "FAILED (schema.ts differs from migrations; generated: $NEW)"; RESULTS+=("drift: FAILED, schema.ts does not match migrations"); FAILED=1
  for f in $NEW; do rm -f "$f"; done
  (cd apps/api && git checkout -- drizzle/meta 2>/dev/null || true)
fi

run build npm run build

ENTITY="$(grep -E '^entity:' prototype.yaml 2>/dev/null | sed 's/entity: *//')"; ENTITY="${ENTITY:-items}"
LIVE="$(grep -E '^live_updates:' prototype.yaml 2>/dev/null | sed 's/live_updates: *//')"
MOBILE="$(grep -E '^mobile:' prototype.yaml 2>/dev/null | sed 's/mobile: *//')"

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

# Round trip through the placeholder entity: create 201, delete 204, delete again 404.
if [[ -n "$HEALTH" && -n "${DATABASE_URL:-}" ]]; then
  printf '== %-10s ' roundtrip
  BASE="http://localhost:$API_PORT/api/v1/$ENTITY"
  CREATED="$(curl -sS -X POST -H 'content-type: application/json' -d '{"name":"verify-roundtrip"}' "$BASE")"
  ID="$(echo "$CREATED" | sed -n 's/.*"id":\([0-9]*\).*/\1/p')"
  C1="$(curl -sS -o /dev/null -w '%{http_code}' -X DELETE "$BASE/$ID")"
  C2="$(curl -sS -o /dev/null -w '%{http_code}' -X DELETE "$BASE/$ID")"
  if [[ -n "$ID" && "$C1" == "204" && "$C2" == "404" ]]; then
    echo "ok (create 201, delete 204, again 404)"; RESULTS+=("roundtrip: ok, /api/v1/$ENTITY create/delete/404")
  else
    echo "FAILED (created=$CREATED delete=$C1 again=$C2)"; RESULTS+=("roundtrip: FAILED"); FAILED=1
  fi
fi

# Server-sent events: the stream must answer with the change event right after connecting.
if [[ -n "$HEALTH" && "$LIVE" == "sse" ]]; then
  printf '== %-10s ' sse
  FRAME="$(curl -sN -m 2 "http://localhost:$API_PORT/api/v1/$ENTITY/events" 2>/dev/null || true)"
  if echo "$FRAME" | grep -q "event: $ENTITY-changed"; then
    echo "ok (event: $ENTITY-changed on connect)"; RESULTS+=("sse: ok, /api/v1/$ENTITY/events streams $ENTITY-changed")
  else
    echo "FAILED (no $ENTITY-changed event within 2s)"; RESULTS+=("sse: FAILED"); FAILED=1
  fi
fi
cleanup; API_PID=""

# Mobile: a Metro bundle export catches monorepo resolution breakage in a few seconds.
if [[ "$MOBILE" == "expo" && -d apps/mobile ]]; then
  run mobile bash -c 'cd apps/mobile && CI=1 EXPO_NO_TELEMETRY=1 npx expo export --platform ios --output-dir .expo/export-check'
fi

# Docs: no unrendered placeholders, and the ADR statuses the caller must report.
printf '== %-10s ' docs
LEFT="$(grep -rl '__[A-Z][A-Z0-9_]*__' --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist --exclude-dir=drizzle --exclude-dir=.expo --exclude=.proto-verify.log . 2>/dev/null || true)"
if [[ -z "$LEFT" ]]; then echo "ok"; RESULTS+=("docs: no unrendered placeholders"); else echo "FAILED (placeholders in: $LEFT)"; RESULTS+=("docs: FAILED, placeholders left"); FAILED=1; fi
ADRS="$(for f in docs/adr/[0-9]*.md; do printf '%s=%s ' "$(basename "$f" | cut -c1-4)" "$(grep -m1 -E '^status:' "$f" | sed 's/status: *//')"; done 2>/dev/null)"

echo
echo "verify summary"
for r in "${RESULTS[@]}"; do echo "  $r"; done
[[ -n "$TEST_SUMMARY" ]] && echo "  test totals: $TEST_SUMMARY"
[[ -n "$ADRS" ]] && echo "  adr status: $ADRS"
echo "  log: $LOG"
if [[ "$FAILED" == 0 ]]; then echo "verify: all steps passed"; else echo "verify: FAILED"; exit 1; fi
