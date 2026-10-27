#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa
mkdir -p "$out"
docker build -f server/Dockerfile -t hp-hoi-qa:local . > "$out/build.log" 2>&1
LD_CLOCK_PORT=12140 node tools/qa/hoi_static.mjs > "$out/static.log" 2>&1 &
static_pid=$!
cleanup() {
  if curl --max-time 10 -fsS -X POST http://127.0.0.1:12140/__hoi_qa_close >/dev/null 2>&1; then
    wait "$static_pid" 2>/dev/null || true
  else
    kill "$static_pid" 2>/dev/null || true
    wait "$static_pid" 2>/dev/null || true
  fi
  if [[ -f "$out/.active-compose.json" ]]; then
    project=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["project"])' "$out/.active-compose.json")
    compose=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["compose"])' "$out/.active-compose.json")
    docker compose -p "$project" -f "$compose" down --volumes --remove-orphans >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM
node tools/qa/hoi_ui.mjs > "$out/ui-regression.log" 2>&1
node tools/qa/hoi_compose.mjs 2>&1 | tee "$out/run.log"
