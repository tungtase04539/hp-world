#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ ${1:-} != --locked ]]; then
  node tools/check_herokit.mjs
  test -f assets/flowerbed_a.glb
  test -f assets_lite/flowerbed_a.glb
  # Correctness checks for both quality modes, one Chrome at a time on the same available GPU.
  exec node tools/qa/gpulock.mjs run --gpu dgpu -- bash "$0" --locked
fi
python -m http.server 9672 --bind 127.0.0.1 >server/data/d3-http.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
full_status=0
lite_status=0
node tools/diag.mjs --port 9672 --quality full >server/data/d3-diag-full.log 2>&1 || full_status=$?
node tools/diag.mjs --port 9672 --quality lite >server/data/d3-diag-lite.log 2>&1 || lite_status=$?
if (( full_status || lite_status )); then exit 1; fi
