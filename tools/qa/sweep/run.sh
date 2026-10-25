#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
out="${SWEEP_OUT:-C:/Users/Admin/hp-world-work/phaseD/qasweep}"
port="${SWEEP_PORT:-10150}"
mkdir -p "$out"
python tools/qa/sweep/server.py "$port" > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
case "${1:-scan}" in
 scan) node tools/qa/sweep/run.mjs --port "$port" --out "$out" "${@:2}" ;;
 review) node tools/qa/sweep/review.mjs --port "$port" --out "$out" "${@:2}" ;;
 live) node tools/qa/sweep/live.mjs --port "$port" --out "$out" "${@:2}" ;;
 tour)
  node tools/tour.mjs --port "$port" --quality lite --out "$out/tour-lite" > "$out/tour-lite.log" 2>&1
  node tools/tour.mjs --port "$port" --quality full --out "$out/tour-full" > "$out/tour-full.log" 2>&1 ;;
 diag)
  node tools/diag.mjs --port "$port" --quality lite > "$out/diag-lite.log" 2>&1
  node tools/diag.mjs --port "$port" --quality full > "$out/diag-full.log" 2>&1 ;;
 *) exit 2 ;;
esac
