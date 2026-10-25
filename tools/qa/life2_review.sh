#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port=10060
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then echo "Port $port in use" >&2; exit 1; fi
python -m http.server "$port" --bind 127.0.0.1 > /tmp/hp-life2-server.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
gpu=${HPW_GPU:-igpu}
if [[ ${HPW_LIFE2_CAPTURE_ONLY:-0} != 1 ]]; then
  node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/diag.mjs --port "$port" --quality full
  node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/diag.mjs --port "$port" --quality lite
fi
node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/qa/life2_capture.mjs
