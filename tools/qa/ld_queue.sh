#!/usr/bin/env bash
set -euo pipefail
# Invoke through: node tools/qa/gpulock.mjs run -- bash tools/qa/ld_queue.sh [browser|diag|all]
export LD_QUEUE_EVIDENCE="${LD_QUEUE_EVIDENCE:-C:/Users/Admin/hp-world-work/phaseD/ld/evidence-queue}"
mode="${1:-all}"
if [[ "$mode" == browser || "$mode" == all ]]; then
  node tools/qa/ld_queue_browser.mjs > "$LD_QUEUE_EVIDENCE/browser.log" 2>&1 &
  probe_pid=$!
  trap 'kill -TERM "$probe_pid" 2>/dev/null || true; wait "$probe_pid" 2>/dev/null || true' EXIT
  wait "$probe_pid"
  trap - EXIT
fi
if [[ "$mode" == diag || "$mode" == all ]]; then
  node tools/qa/ld_queue_serve.mjs > "$LD_QUEUE_EVIDENCE/static.log" 2>&1 &
  static_pid=$!
  trap 'kill "$static_pid" 2>/dev/null || true; wait "$static_pid" 2>/dev/null || true' EXIT
  sleep 2
  kill -0 "$static_pid" # Do not probe another process if our reserved port failed to bind.
  export HPW_QA_EXTRA="&assetsrc=pages"
  failed=0
  node tools/diag.mjs --port 9940 --quality lite > "$LD_QUEUE_EVIDENCE/diag-lite.log" 2>&1 || failed=1
  node tools/diag.mjs --port 9940 --quality full > "$LD_QUEUE_EVIDENCE/diag-full.log" 2>&1 || failed=1
  exit "$failed"
fi
