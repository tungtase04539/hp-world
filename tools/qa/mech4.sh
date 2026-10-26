#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/mech/build-4'
export HPW_FUNCTIONAL_ONLY=1
python tools/qa/life_server.py 11580 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/mech4.mjs baseline > "$out/baseline.log" 2>&1
node tools/qa/mech4.mjs > "$out/browser.log" 2>&1
node tools/diag.mjs --port 11580 --quality full --settle 1500 > "$out/diag-full.log" 2>&1
node tools/diag.mjs --port 11580 --quality lite --settle 1500 > "$out/diag-lite.log" 2>&1
