#!/usr/bin/env bash
set -euo pipefail
mkdir -p ../weather_qa_v2
python -m http.server 9927 --bind 127.0.0.1 > ../weather_qa_v2/http_trace.log 2>&1 &
weather_trace_http_pid=$!
trap 'kill "$weather_trace_http_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$weather_trace_http_pid"
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9927 --quality auto --trace-user-timing --no-shots --samples 360 --out ../weather_qa_v2/igpu_trace
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9927 --quality lite --trace-user-timing --no-shots --samples 360 --out ../weather_qa_v2/lite_trace
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node tools/perf_weather.mjs --port 9927 --quality full --trace-user-timing --no-shots --samples 360 --out ../weather_qa_v2/dgpu_trace
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/weather_a4.mjs --port 9927
python qa/weather/contact.py
python qa/weather/summarize.py
