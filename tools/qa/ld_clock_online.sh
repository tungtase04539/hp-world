#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port="${LD_CLOCK_PORT:-10033}"
gpu="${LD_CLOCK_GPU:-igpu}"
LD_CLOCK_PORT="$port" node tools/qa/club_static.mjs > "${TEMP:-/tmp}/ld-clock-online-http.log" 2>&1 &
static=$!
trap 'kill "$static" 2>/dev/null || true' EXIT
for i in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:$port/" >/dev/null 2>&1; then break; fi
  sleep 1
done
kill -0 "$static"
node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/qa/mp2_c1_e2e.mjs --clock-only --port "$port" --game 10034 --out "${TEMP:-/tmp}/ld-clock-online" --data "${TEMP:-/tmp}/ld-clock-online-data" --bots 0
