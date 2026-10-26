#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/c2/g3-group-evidence'
mkdir -p "$out"
python tools/qa/fixfeet_server.py 11800 > "$out/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
status=0
node tools/qa/g3_group_checks.mjs group > "$out/compose-browser.log" 2>&1 || status=1
node tools/qa/g3_group_checks.mjs talents > "$out/talents-run.log" 2>&1 || status=1
exit "$status"
