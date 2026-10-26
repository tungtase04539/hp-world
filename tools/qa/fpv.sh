#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=phaseD/fpv/review
mkdir -p "$out"
port=11120
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == verify ]]; then
 node tools/qa/fpv.mjs > "$out/browser-final.log" 2>&1
 for quality in lite full; do node tools/diag.mjs --fpv --port "$port" --quality "$quality" > "$out/diag-fpv-$quality.log" 2>&1; done
elif [[ "${1:-}" == all ]]; then
 node tools/qa/fpv.mjs > "$out/browser-final.log" 2>&1
 node tools/qa/fpv_perf.mjs > "$out/performance-final.log" 2>&1
 for quality in lite full; do node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1; done
elif [[ "${1:-}" == perf ]]; then
 node tools/qa/fpv_perf.mjs
elif [[ "${1:-}" == diag ]]; then
 for quality in lite full; do node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1; done
else
 node tools/qa/fpv.mjs
fi
