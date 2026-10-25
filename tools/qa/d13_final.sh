#!/bin/bash
# Invoke through gpulock CLI. No Chrome can run before the explicit local handoff.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${D13_BATCH_ID:?}" "${D13_PORT:?}" "${HPW_GPU:?}"
if [[ "$HPW_GPU" == dgpu ]]; then owner="$HPWORLD_GPU_LOCK_DGPU"; else owner="$HPWORLD_GPU_LOCK"; fi
printf '%s' "$owner" >"../$D13_BATCH_ID-$HPW_GPU.ready"
while [[ ! -f "../$D13_BATCH_ID.go" ]]; do sleep 1; done
python -m http.server "$D13_PORT" --bind 127.0.0.1 >"../d13-final-server-$HPW_GPU.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
unset D13_VIEWS D13_EXTRA HPW_QA_EXTRA
export D13_RESUME=1
D13_PROBE_PORT="$D13_PORT" node tools/qa/d13_probe.mjs
if [[ "$HPW_GPU" == igpu ]]; then
  HPW_QA_EXTRA='&d13cells=1&d13occ=1&weather=clear&time=13.2&timefreeze=1' node tools/diag.mjs --port "$D13_PORT" --quality full >../d13-diag-full.log 2>&1
  HPW_QA_EXTRA='&d13cells=1&d13occ=1&weather=clear&time=13.2&timefreeze=1' node tools/diag.mjs --port "$D13_PORT" --quality lite >../d13-diag-lite.log 2>&1
  HPW_QA_EXTRA='&d13cells=1&d13occ=1&weather=clear&time=13.2&timefreeze=1' node tools/tour.mjs --port "$D13_PORT" --out ../d13-tour >../d13-tour.log 2>&1
fi
for quality in lite auto full; do
  for phase in before1 after1 before2 after2; do node tools/qa/d13.mjs "$phase" "$quality"; done
  for phase in beforeExtra1 afterExtra1 beforeExtra2 afterExtra2; do D13_VIEWS=street node tools/qa/d13.mjs "$phase" "$quality"; done
done
if [[ "$HPW_GPU" == igpu ]]; then D13_VIEWS=far D13_EXTRA='&d13horizon=1&d13occ=1' node tools/qa/d13.mjs afterH lite; fi
printf 'complete' >"../$D13_BATCH_ID-$HPW_GPU.done"

# WDDM spot-checks stay under the same parent lock; .done above marks the primary matrix.
for phase in beforeMemory afterMemory; do D13_VIEWS=street node tools/qa/d13.mjs "$phase" lite; done
printf 'complete' >"../$D13_BATCH_ID-$HPW_GPU.memory-done"
