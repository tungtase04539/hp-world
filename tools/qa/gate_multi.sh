#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/phaseD/c2/gate-multi-evidence"
mkdir -p "$out"
python tools/qa/fixfeet_server.py 11360 > "$out/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
node tools/qa/gate_multi_ui.mjs > "$out/ui-regression.log" 2>&1
if [[ "${GATE_MULTI_SKIP_DIAG:-0}" != "1" ]]; then
node tools/diag.mjs --port 11360 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 11360 --quality full > "$out/diag-full.log" 2>&1
fi
node tools/qa/gate_multi_door.mjs > "$out/door.log" 2>&1
ONLINE_VERIFY_BROWSER=1 HPW_FUNCTIONAL_ONLY=1 node tools/qa/gate_multi_compose.mjs > "$out/compose-browser.log" 2>&1
