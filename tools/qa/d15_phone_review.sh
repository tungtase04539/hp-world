#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port=9770
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then
  echo "Port $port already in use" >&2
  exit 1
fi
python -m http.server "$port" --bind 127.0.0.1 > /tmp/hp-d15-phone-server.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$server_pid"
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port "$port" --quality full
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port "$port" --quality lite
HPW_PHONE_OUT="${HPW_PHONE_OUT:-C:/Users/Admin/hp-world-work/phaseD/phone_review/fix}" node tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/d15_phone.mjs
