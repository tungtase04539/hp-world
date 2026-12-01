#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if (echo >/dev/tcp/127.0.0.1/10138) 2>/dev/null; then echo 'Port 10138 in use' >&2; exit 1; fi
python tools/qa/fixfeet_server.py 10138 > /dev/null 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/tut_food.mjs
