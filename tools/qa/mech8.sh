#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/mech/build-8
mkdir -p "$out"
export HPW_FUNCTIONAL_ONLY=1
diag_args=()
if [[ "${HPW_MECH8_SOFTWARE:-0}" == 1 ]]; then diag_args+=(--software); fi
python tools/qa/mech8_server.py 11660 "${1:-after}" > "$out/http-${1:-after}.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
node tools/qa/mech8_browser.mjs "${1:-after}"
if [[ "${1:-after}" == after && "${HPW_MECH8_CAPTURE_ONLY:-0}" != 1 ]]; then
 for quality in lite full; do
  node tools/diag.mjs --port 11660 --quality "$quality" "${diag_args[@]}" > "$out/diag-$quality.log" 2>&1
 done
fi
