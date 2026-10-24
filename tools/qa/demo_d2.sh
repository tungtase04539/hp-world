#!/usr/bin/env bash
# Run only through gpulock; owns and cleans up its static server.
set -eu
cd "$(dirname "$0")/../.."
port=9662
python -m http.server "$port" --bind 127.0.0.1 > "${TEMP:-/tmp}/hp-d2-http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
if [ "${1:-}" != "--ui-only" ]; then
  node tools/diag.mjs --port "$port" --quality full
  node tools/diag.mjs --port "$port" --quality lite
fi
node tools/qa/demo_d2.mjs --port "$port"
