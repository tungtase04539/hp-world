#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/ride-merge-logs"
mkdir -p "$out" "C:/Users/Admin/hp-world-work/phaseD/fix-ride-ref/after"
export HPW_RIDE_PORT=10074
python tools/qa/fixfeet_server.py "$HPW_RIDE_PORT" > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
for quality in full lite; do
  node tools/diag.mjs --port "$HPW_RIDE_PORT" --quality "$quality" > "$out/diag-$quality.log" 2>&1
  HPW_RIDE_QUALITY="$quality" node tools/qa/fixride_game.mjs > "$out/game-$quality.log" 2>&1
  node tools/qa/fixride_capture.mjs after "$quality" > "$out/capture-$quality.log" 2>&1
done
