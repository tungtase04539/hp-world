#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export D13_PROBE_PORT=${D13_PROBE_PORT:-9665}
python -m http.server "$D13_PROBE_PORT" --bind 127.0.0.1 >../d13-probe-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
node tools/qa/d13_probe.mjs
