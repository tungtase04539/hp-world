#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/tal-a-evidence"
mkdir -p "$out"
python tools/qa/tal_a_server.py > "$out/http.log" 2>&1 &
server_pid=$!
child_pid=""
cleanup() {
 if [[ -n "$child_pid" ]]; then kill "$child_pid" 2>/dev/null || true; fi
 kill "$server_pid" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
export PW_PATH="${PW_PATH:-file:///C:/Users/Admin/hp-world-work/phaseC/wt/tools/qa/node_modules/playwright-core/index.mjs}"
sleep 2
node tools/qa/tal_a_gameplay.mjs > "$out/gameplay.log" 2>&1 &
child_pid=$!
wait "$child_pid"
child_pid=""
