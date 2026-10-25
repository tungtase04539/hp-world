#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
python tools/qa/fixride_server.py ${HPW_RIDE_PORT:-10070} ${1:-before} > /tmp/fixride-http-${HPW_RIDE_PORT:-10070}.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 1
if [[ "${1:-before}" == game ]]; then
  node tools/qa/fixride_game.mjs
elif [[ "${1:-before}" == diag ]]; then
  node tools/diag.mjs --port "${HPW_RIDE_PORT:-10070}" --quality full ${HPW_RIDE_SOFTWARE:+--software} --settle 1500
  node tools/diag.mjs --port "${HPW_RIDE_PORT:-10070}" --quality lite ${HPW_RIDE_SOFTWARE:+--software} --settle 1500
else
  node tools/qa/fixride_capture.mjs "${1:-before}" "${2:-full}"
fi

