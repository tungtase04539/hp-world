#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after"
python tools/qa/fixlamps_server.py 10082 baseline > "$out/http-baseline.log" 2>&1 &
base_pid=$!
python tools/qa/fixlamps_server.py 10083 > "$out/http-after.log" 2>&1 &
after_pid=$!
trap 'kill "$base_pid" "$after_pid" 2>/dev/null || true' EXIT
sleep 2
if [[ "${FIXLAMPS_RESUME:-0}" != "1" ]]; then
  node tools/fixlamps_check.mjs --port 10082 --phase before --capture > "$out/before.log" 2>&1
fi
audit_status=0
node tools/fixlamps_check.mjs --port 10083 --phase after --capture --strict > "$out/after.log" 2>&1 || audit_status=$?
node tools/diag.mjs --port 10083 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 10083 --quality full > "$out/diag-full.log" 2>&1
node tools/tour.mjs --port 10083 --quality "${FIXLAMPS_TOUR_QUALITY:-lite}" --out "$out/tour" > "$out/tour.log" 2>&1

exit "$audit_status"
