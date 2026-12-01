#!/usr/bin/env bash
set -euo pipefail
python -m http.server 12241 --bind 127.0.0.1 > ../audio_qa/http_lite_refresh.log 2>&1 &
audio_refresh_pid=$!
trap 'kill "$audio_refresh_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$audio_refresh_pid"
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/qa/audio_b3.mjs --port 12241 --quality lite --out ../audio_qa/lite
