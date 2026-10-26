#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/mech/build-7
mkdir -p "$out"
export HPW_FUNCTIONAL_ONLY=1
python tools/qa/fixfeet_server.py 11640 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:11640/ >/dev/null; then break; fi
  sleep 1
done
if [[ "${1:-}" == diag ]]; then
  status=0
  for quality in lite full; do
    node tools/diag.mjs --port 11640 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || status=1
  done
  exit "$status"
fi
if [[ "${1:-}" == controls ]]; then
 node tools/qa/mech7_controls.mjs > "$out/controls.log" 2>&1
 exit $?
fi
node tools/qa/mech7.mjs "${1:-after}" > "$out/browser-${1:-after}.log" 2>&1
