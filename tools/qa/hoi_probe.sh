#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/hoi-qa
if [[ "${1:-}" == "--existing" ]] && curl -fsS http://127.0.0.1:12140/tools/qa/hoi_ui.html >/dev/null 2>&1; then
  node tools/qa/hoi_probe.mjs
  exit "$?"
fi
LD_CLOCK_PORT=12140 node tools/qa/hoi_static.mjs > "$out/probe-static.log" 2>&1 &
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
node tools/qa/hoi_probe.mjs
