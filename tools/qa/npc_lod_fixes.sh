#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/qa/npc-lod/f-npclod'
mkdir -p "$out"
python tools/qa/npc_lod_server.py 12060 > "$out/http.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
export HPW_GPU="${HPW_GPU:-igpu}" HPW_QA_EXTRA='&assetsrc=pages'
result=0
if [[ "${1:-all}" != functional ]]; then
for quality in lite full; do
  node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 12060 --quality "$quality" > "$out/diag_$quality.log" 2>&1 || result=1
done
node tools/qa/gpulock.mjs run -- node tools/tour.mjs --port 12060 --candidates 12 --out "$out/tour" > "$out/tour.log" 2>&1 || result=1
fi
node tools/qa/gpulock.mjs run -- node tools/qa/npc_lod_fixes.mjs > "$out/functional.log" 2>&1 || result=1
exit "$result"
