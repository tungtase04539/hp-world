#!/usr/bin/env bash
set -uo pipefail
failed=0
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/traffic_review"
python tools/qa/d16_server.py 9911 --baseline > "$out/final-baseline-http.log" 2>&1 &
base_pid=$!
python tools/qa/d16_server.py 9912 > "$out/final-http.log" 2>&1 &
after_pid=$!
trap 'kill "$base_pid" "$after_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/d16_measure.mjs "$out/final-before.json" 9911 > "$out/final-before.log" 2>&1
code=$?
echo "before=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/qa/d16_measure.mjs "$out/final-after.json" 9912 > "$out/final-after.log" 2>&1
code=$?
echo "after=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/diag.mjs --port 9912 --quality lite > "$out/final-diag-lite.log" 2>&1
code=$?
echo "diag-lite=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/diag.mjs --port 9912 --quality full > "$out/final-diag-full.log" 2>&1
code=$?
echo "diag-full=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
D16_PORT=9912 node tools/qa/d16_review.mjs > "$out/final-review.log" 2>&1
code=$?
echo "review=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/tour.mjs --port 9912 --quality lite --out "$out/tour" > "$out/final-tour.log" 2>&1
code=$?
echo "tour=$code"
if [ "$code" -ne 0 ]; then failed=1; fi

exit "$failed"
