#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export D13_PORT=${D13_PORT:-9668}
python -m http.server "$D13_PORT" --bind 127.0.0.1 >"../d13-server-$D13_PORT.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
for quality in ${D13_QUALITIES:-lite auto full}; do
  for phase in ${1:-before1 after1 before2 after2}; do
    node tools/qa/d13.mjs "$phase" "$quality"
  done
done
