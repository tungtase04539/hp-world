#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-ENGINE
mkdir -p "$out"
port=${HPW_TOUR_ENGINE_PORT:-11000}
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == duration ]]; then
 node tools/qa/tour_duration.mjs "${2:?driver module required}" "${3:-solo}"
 exit $?
fi
if [[ "${1:-}" == diag ]]; then
 failed=0
 for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
 done
 exit "$failed"
fi
node tools/qa/tour_engine.mjs > "$out/browser.log" 2>&1
