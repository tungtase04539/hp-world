#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa
LD_CLOCK_PORT=12140 node tools/qa/hoi_static.mjs > "$out/final-static.log" 2>&1 &
static_pid=$!
cleanup() {
  if curl --max-time 10 -fsS -X POST http://127.0.0.1:12140/__hoi_qa_close >/dev/null 2>&1; then
    wait "$static_pid" 2>/dev/null || true
  else
    kill "$static_pid" 2>/dev/null || true
    wait "$static_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM
status=0
node tools/qa/hoi_ui.mjs > "$out/ui-regression-final.log" 2>&1 || status=1
node tools/diag.mjs --port 12140 --quality lite --server off > "$out/diag-lite.log" 2>&1 || status=1
node tools/diag.mjs --port 12140 --quality full --server off > "$out/diag-full.log" 2>&1 || status=1
node tools/qa/hoi_index.mjs || status=1
exit "$status"
