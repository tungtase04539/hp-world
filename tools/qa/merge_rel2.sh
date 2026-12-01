#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/rel2-merge-logs"
python -m http.server 9750 --bind 127.0.0.1 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
HPW_GPU=igpu node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port 9750 --quality lite > "$out/diag-lite.log" 2>&1
HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --port 9750 --quality full > "$out/diag-full.log" 2>&1
HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/fixgas_capture.mjs --port 9750 --quality full --out "$out/fixgas" > "$out/fixgas.log" 2>&1
