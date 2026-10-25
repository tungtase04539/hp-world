#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/traffic_review"
python tools/qa/d16_server.py 9915 > "$out/stress-http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/d16_stress.mjs > "$out/browser-stress.log" 2>&1
