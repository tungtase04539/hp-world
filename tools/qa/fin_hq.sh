#!/usr/bin/env bash
# Reproduce: node tools/qa/fin_hq_gates.mjs; run this file through gpulock;
# then node tools/qa/fin_hq_finish.mjs && node tools/qa/fin_hq_report.mjs.
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/fin-hq
mkdir -p "$out"
docker build -f server/Dockerfile -t hp-fin-hq:local . > "$out/build.log" 2>&1 || exit 1
LD_CLOCK_PORT=12320 node tools/qa/fin_hq_static.mjs > "$out/static.log" 2>&1 &
static_pid=$!
cleanup() {
  curl --max-time 10 -fsS -X POST http://127.0.0.1:12320/__fin_hq_close >/dev/null 2>&1 || kill "$static_pid" 2>/dev/null || true
  wait "$static_pid" 2>/dev/null || true
  if [[ -f "$out/.active-compose.json" ]]; then
    project=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["project"])' "$out/.active-compose.json")
    compose=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["compose"])' "$out/.active-compose.json")
    docker compose -p "$project" -f "$compose" down --volumes --remove-orphans >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM
status=0
node tools/qa/fin_hq_compose.mjs > "$out/compose-run.log" 2>&1 || status=1
node tools/diag.mjs --port 12320 --quality lite --server off > "$out/diag-lite.log" 2>&1 || status=1
node tools/diag.mjs --port 12320 --quality full --server off > "$out/diag-full.log" 2>&1 || status=1
node tools/qa/fin_hq_index.mjs || status=1
exit "$status"
