#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after"
phase="${FIXLAMPS_SCAN_PHASE:-after}"
if [[ "$phase" == "lite" ]]; then port=10087; quality=lite; else port=10086; quality=full; fi
python tools/qa/fixlamps_server.py "$port" > "$out/http-scan-$phase.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
if [[ "$phase" == "lite" ]]; then
  node tools/fixlamps_check.mjs --port "$port" --phase lite --quality "$quality" --strict > "$out/lite.log" 2>&1
else
  node tools/fixlamps_check.mjs --port "$port" --phase after --quality "$quality" --capture --strict > "$out/after.log" 2>&1
fi
