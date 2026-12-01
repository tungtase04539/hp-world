#!/usr/bin/env bash
set -euo pipefail
python -m http.server 9929 --bind 127.0.0.1 > ../weather_qa_v2/http_shots.log 2>&1 &
weather_shots_http_pid=$!
trap 'kill "$weather_shots_http_pid" 2>/dev/null || true' EXIT
sleep 1
kill -0 "$weather_shots_http_pid"
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu dgpu -- node tools/perf_weather.mjs --port 9929 --quality full --no-perf --shot-states clear,overcast,drizzle,showers,fog --out ../weather_qa_v2/dgpu_shots_final
node --import ./qa/weather/waiter.mjs tools/qa/gpulock.mjs run --gpu igpu -- node tools/perf_weather.mjs --port 9929 --quality auto --no-perf --shot-states clear,overcast,drizzle,showers,fog --out ../weather_qa_v2/igpu_shots_final
python -c "from pathlib import Path; import shutil; r=Path('../weather_qa_v2'); [(shutil.copy2(p,r/d/p.name)) for s,d in [('dgpu_shots_final','dgpu_full'),('igpu_shots_final','igpu_auto')] for p in (r/s).glob('*.png')]"
python qa/weather/contact.py
python qa/weather/summarize.py
