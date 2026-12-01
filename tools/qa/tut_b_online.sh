#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=phaseD/tut/review_b
if (echo >/dev/tcp/127.0.0.1/10130) 2>/dev/null; then echo 'Port 10130 in use' >&2; exit 1; fi
python tools/qa/fixfeet_server.py 10130 > "$out/online-http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/tut_b_online.mjs > "$out/two-client.log" 2>&1
