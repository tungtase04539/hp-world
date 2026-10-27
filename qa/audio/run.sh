#!/usr/bin/env bash
set -euo pipefail
mkdir -p ../audio_qa
python -m http.server 12240 --bind 127.0.0.1 > ../audio_qa/http.log 2>&1 &
audio_http_pid=$!
trap 'kill "$audio_http_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$audio_http_pid"
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- bash qa/audio/lite.sh
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- bash qa/audio/full.sh
