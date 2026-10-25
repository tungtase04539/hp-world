#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/traffic-merge-logs'
mkdir -p "$out"
python tools/qa/fixfeet_server.py 9916 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
for quality in lite full; do
  node tools/diag.mjs --port 9916 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
D16_PORT=9916 node tools/qa/d16_review.mjs > "$out/browser-review.log" 2>&1 || failed=1
exit "$failed"
