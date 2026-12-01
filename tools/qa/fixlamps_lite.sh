#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after"
python tools/qa/fixlamps_server.py 10084 > "$out/http-lite.log" 2>&1 &
pid=$!
python tools/qa/fixlamps_server.py 10085 baseline > "$out/http-toggle.log" 2>&1 &
base_pid=$!
trap 'kill "$pid" "$base_pid" 2>/dev/null || true' EXIT
sleep 2
audit_status=0
node tools/fixlamps_check.mjs --port 10084 --phase lite --quality lite --strict > "$out/lite.log" 2>&1 || audit_status=$?
node tools/qa/fixlamps_toggle.mjs --port 10085 --quality lite --out "$out" > "$out/toggle.log" 2>&1
exit "$audit_status"
