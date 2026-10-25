#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=phaseD/tut/review_b
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/10130) 2>/dev/null; then echo 'Port 10130 in use' >&2; exit 1; fi
python tools/qa/fixfeet_server.py 10130 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
node tools/qa/tut_b_browser.mjs > "$out/feature-browser.log" 2>&1 || failed=1
for quality in lite full; do
 node tools/diag.mjs --port 10130 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
