#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-ENGINE
if (echo >/dev/tcp/127.0.0.1/11004) 2>/dev/null; then exit 1; fi
python -m http.server 11004 --bind 127.0.0.1 --directory "$out/public-site" > "$out/public-http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
HPW_TOUR_ENGINE_PUBLIC=1 node tools/qa/tour_engine.mjs > "$out/browser-public.log" 2>&1
