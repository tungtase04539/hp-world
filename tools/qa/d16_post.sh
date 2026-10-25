#!/usr/bin/env bash
set -uo pipefail
failed=0
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/traffic_review"
python tools/qa/d16_server.py 9913 --baseline > "$out/accept-baseline-http.log" 2>&1 &
base_pid=$!
python tools/qa/d16_server.py 9914 > "$out/accept-http.log" 2>&1 &
after_pid=$!
trap 'kill "$base_pid" "$after_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/d16_measure.mjs "$out/accept-before.json" 9913 > "$out/accept-before.log" 2>&1
code=$?
echo "before=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/qa/d16_measure.mjs "$out/accept-after.json" 9914 > "$out/accept-after.log" 2>&1
code=$?
echo "after=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/diag.mjs --port 9914 --quality lite > "$out/accept-diag-lite.log" 2>&1
code=$?
echo "diag-lite=$code"
if [ "$code" -ne 0 ]; then failed=1; fi
node tools/diag.mjs --port 9914 --quality full > "$out/accept-diag-full.log" 2>&1
code=$?
echo "diag-full=$code"
if [ "$code" -ne 0 ]; then failed=1; fi

exit "$failed"
