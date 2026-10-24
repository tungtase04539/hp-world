#!/usr/bin/env bash
# Safe fallback when a long journey owns the discrete GPU. Record the actual GPU.
set -euo pipefail
python -m http.server 9936 --bind 127.0.0.1 > ../audio_qa/http_full_igpu.log 2>&1 &
audio_full_pid=$!
trap 'kill "$audio_full_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$audio_full_pid"
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- bash qa/audio/full_igpu_batch.sh
