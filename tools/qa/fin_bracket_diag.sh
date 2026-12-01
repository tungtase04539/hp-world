#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/fin-bracket
mkdir -p "$out/diag"
FIN_BRACKET_MODE=diag LD_CLOCK_PORT=12340 node tools/qa/fin_bracket_static.mjs > "$out/diag/static.log" 2>&1 &
static_pid=$!
cleanup() {
  if curl --max-time 10 -fsS -X POST http://127.0.0.1:12340/__hoi_qa_close >/dev/null 2>&1; then
    wait "$static_pid" 2>/dev/null || true
  else
    kill "$static_pid" 2>/dev/null || true
    wait "$static_pid" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM
node tools/qa/fin_bracket_ui.mjs > "$out/ui-contract.log" 2>&1
node tools/diag.mjs --port 12340 --quality lite --server off > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 12340 --quality full --server off > "$out/diag-full.log" 2>&1
node tools/qa/fin_bracket_index.mjs
