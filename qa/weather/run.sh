#!/usr/bin/env bash
# Run from weather_wt, with port 9925 free.
# Hardware launches also acquire the gpulock child lock; commands are sequential.
set -euo pipefail
mkdir -p ../weather_qa
python -m http.server 9925 --bind 127.0.0.1 > ../weather_qa/http.log 2>&1 &
weather_http_pid=$!
trap 'kill "$weather_http_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$weather_http_pid"
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/perf_weather.mjs --port 9925 --quality full --baseline --out ../weather_qa/dgpu_full
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9925 --quality auto --out ../weather_qa/igpu_auto
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9925 --quality lite --no-shots --out ../weather_qa/igpu_lite
# Optional TIER0 fallback: small viewport, numbers cannot be compared to hardware FPS.
node tools/perf_weather.mjs --port 9925 --quality auto --software --no-shots --out ../weather_qa/software
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/perf_weather.mjs --port 9925 --quality full --baseline --still-trees --view street --shot-states clear --no-perf --out ../weather_qa/sunny_proof
HPW_QA_EXTRA='&weather=showers&time=8&timefreeze=1' node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/diag.mjs --port 9925 --quality full
HPW_QA_EXTRA='&weather=showers&time=8&timefreeze=1' node tools/qa/gpulock.mjs run --gpu igpu -- node tools/diag.mjs --port 9925 --quality lite
python qa/weather/contact.py
node --test tests/pages/*.test.mjs tests/wave7_*.test.mjs tests/weather.test.mjs
