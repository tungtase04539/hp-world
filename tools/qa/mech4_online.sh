#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/mech/build-4'
export HPW_FUNCTIONAL_ONLY=1
python tools/qa/life_server.py 11580 > "$out/http-online.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/mech4_online.mjs > "$out/browser-online.log" 2>&1
