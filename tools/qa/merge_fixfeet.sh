#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/feet-merge-logs"
python tools/qa/fixfeet_server.py 9908 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 9908 --quality lite > "$out/diag-lite.log" 2>&1
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 9908 --quality full > "$out/diag-full.log" 2>&1
HPW_FEET_PORT=9908 HPW_FEET_OUT="$out" HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after full > "$out/feet-full.log" 2>&1
HPW_FEET_PORT=9908 HPW_FEET_OUT="$out" HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after lite > "$out/feet-lite.log" 2>&1
