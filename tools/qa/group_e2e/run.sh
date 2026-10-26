#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="${GROUP_E2E_OUT:-C:/Users/Admin/hp-world-work/phaseD/c2/g5-int-evidence}"
mkdir -p "$out"
python -u -m http.server 12002 --bind 127.0.0.1 > "$out/static.log" 2>&1 &
static_pid=$!
cleanup() {
  kill "$static_pid" 2>/dev/null || true
  wait "$static_pid" 2>/dev/null || true
  if [[ -f "$out/.active-compose.json" ]]; then
    project=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["project"])' "$out/.active-compose.json" 2>/dev/null || true)
    compose=$(python -c 'import json,sys; print(json.load(open(sys.argv[1]))["compose"])' "$out/.active-compose.json" 2>/dev/null || true)
    [[ -n "$project" && -n "$compose" ]] && docker compose -p "$project" -f "$compose" down --volumes --remove-orphans >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM
node tools/qa/group_e2e/compose.mjs | tee "$out/run.log"
