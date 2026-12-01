#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-STAMPS
mkdir -p "$out"
port=11040
if [[ "${1:-}" == diag ]]; then port=11044; fi
python tools/qa/tour_stamps_server.py "$port" > "$out/http-online.log" 2>&1 &
p1=$!
p2=
if [[ "${1:-}" != diag ]]; then
 python tools/qa/tour_stamps_server.py 11043 solo > "$out/http-solo.log" 2>&1 &
 p2=$!
fi
trap 'kill "$p1" "$p2" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
 failed=0
 for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
 done
 exit "$failed"
fi
node tools/qa/tour_stamps.mjs > "$out/${HPW_TOUR_STAMPS_LOG:-browser.log}" 2>&1
