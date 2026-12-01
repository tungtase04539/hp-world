#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
mkdir -p phaseD/tut/review
port=10130
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then echo "Port $port in use" >&2; exit 1; fi
python tools/qa/fixfeet_server.py "$port" > phaseD/tut/review/http.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
node tools/qa/tut_browser.mjs > phaseD/tut/review/browser.log 2>&1 || failed=1
node tools/qa/tut_online.mjs > phaseD/tut/review/online.log 2>&1 || failed=1
node tools/qa/tut_fixture.mjs > phaseD/tut/review/fixture.log 2>&1 || failed=1
for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "phaseD/tut/review/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
