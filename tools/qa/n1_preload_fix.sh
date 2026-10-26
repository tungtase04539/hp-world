#!/usr/bin/env bash
# Run via: node tools/qa/gpulock.mjs run -- bash tools/qa/n1_preload_fix.sh
set -uo pipefail
cd "$(dirname "$0")/../.."
out="${N1_PRELOAD_QA_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/n1-preload/fix}"
port="${N1_PRELOAD_QA_PORT:-12102}"
if [[ ! "$port" =~ ^121(0[0-9]|1[0-9])$ ]]; then exit 2; fi
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/"$port") 2>/dev/null; then exit 2; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
ready=0
for attempt in {1..30}; do
  if curl --silent --fail "http://127.0.0.1:$port/index.html" >/dev/null; then ready=1; break; fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then exit 1; fi
failed=0
for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1
  code=$?
  echo "diag-$quality exit=$code"
  if [[ "$code" != 0 ]]; then failed=1; fi
done
exit "$failed"
