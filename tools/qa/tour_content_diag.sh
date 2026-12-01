#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-CONTENT
python tools/qa/fixfeet_server.py 11098 > "$out/diag-http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
export HPW_FUNCTIONAL_ONLY=1
status=0
for quality in lite full;do node tools/diag.mjs --port 11098 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || status=1;done
exit "$status"
