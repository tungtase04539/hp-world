#!/usr/bin/env bash
set -euo pipefail
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9926 --quality auto --trace-user-timing --no-shots --samples 60 --perf-states off,showers,off --out ../weather_qa_v2/trace_minimal_smoke_igpu
