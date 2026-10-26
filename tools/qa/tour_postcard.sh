#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/tour/TOUR-POSTCARD'
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/11060) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py 11060 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
failed=0
node tools/qa/tour_postcard.mjs > "$out/browser.log" 2>&1 || failed=1
if [[ "${1:-}" == browser ]]; then exit "$failed"; fi
for quality in lite full; do
 node tools/diag.mjs --port 11060 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
