#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/mech/build-1
mkdir -p "$out"
python tools/qa/mech1_server.py 11520 "${1:-after}" > "$out/server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
export HPW_FUNCTIONAL_ONLY=1
if [[ ${1:-browser} == diag ]]; then
 for quality in lite full; do
  node tools/diag.mjs --port 11520 --quality "$quality" > "$out/diag-$quality.log" 2>&1
 done
else
 node tools/qa/mech1.mjs "${1:-after}"
 if [[ ${1:-after} == after ]]; then
  for quality in lite full; do
   node tools/diag.mjs --port 11520 --quality "$quality" > "$out/diag-$quality.log" 2>&1
  done
 fi
fi
