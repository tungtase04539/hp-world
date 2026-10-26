#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence
python tools/qa/fixfeet_server.py 10903 > "$out/diag-server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
export HPW_FUNCTIONAL_ONLY=1
for quality in lite full; do
 node tools/diag.mjs --port 10903 --quality "$quality" > "$out/diag-$quality.log" 2>&1
done
