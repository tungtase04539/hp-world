#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port="${LD_CLOCK_PORT:-10030}"
gpu="${LD_CLOCK_GPU:-igpu}"
LD_CLOCK_PORT="$port" node tools/qa/club_static.mjs > "${TEMP:-/tmp}/ld-clock-http.log" 2>&1 &
static=$!
trap 'kill "$static" 2>/dev/null || true' EXIT
for i in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:$port/" >/dev/null 2>&1; then break; fi
  sleep 1
done
kill -0 "$static"
status=0
node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/qa/ld_clock.mjs || status=1
node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/diag.mjs --port "$port" --quality lite --swiftshader || status=1
node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/diag.mjs --port "$port" --quality full --swiftshader || status=1
exit "$status"
