#!/usr/bin/env bash
set -euo pipefail
mkdir -p ../weather_qa_v2
python -m http.server 9926 --bind 127.0.0.1 > ../weather_qa_v2/http_finish.log 2>&1 &
weather_finish_http_pid=$!
trap 'kill "$weather_finish_http_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$weather_finish_http_pid"
HPW_QA_EXTRA='&weather=showers&time=8&timefreeze=1' node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --port 9926 --quality full > ../weather_qa_v2/diag_full.log 2>&1
HPW_QA_EXTRA='&weather=showers&time=8&timefreeze=1' node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port 9926 --quality lite > ../weather_qa_v2/diag_lite.log 2>&1
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/weather_a4.mjs --port 9926
python qa/weather/contact.py
