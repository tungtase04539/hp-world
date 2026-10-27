#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/fin-disband
mkdir -p "$out"
export HOI_QA_OUT="$out"
docker build -f server/Dockerfile -t hp-fin-disband:local . > "$out/build.log" 2>&1 || exit 1
LD_CLOCK_PORT=12360 node tools/qa/hoi_static.mjs > "$out/static.log" 2>&1 &
static_pid=$!
cleanup() {
  if curl --max-time 10 -fsS -X POST http://127.0.0.1:12360/__hoi_qa_close >/dev/null 2>&1; then wait "$static_pid" 2>/dev/null || true
  else kill "$static_pid" 2>/dev/null || true; wait "$static_pid" 2>/dev/null || true; fi
  if [[ -f "$out/.active-compose.json" ]]; then
    project=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["project"])' "$out/.active-compose.json")
    compose=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["compose"])' "$out/.active-compose.json")
    docker compose -p "$project" -f "$compose" down --volumes --remove-orphans >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM
status=0
node tools/qa/fin_disband_compose.mjs > "$out/run.log" 2>&1 || status=1
node tools/diag.mjs --port 12360 --quality lite --server off > "$out/diag-lite.log" 2>&1 || status=1
node tools/diag.mjs --port 12360 --quality full --server off > "$out/diag-full.log" 2>&1 || status=1
node tools/qa/fin_disband_index.mjs || status=1
exit "$status"
