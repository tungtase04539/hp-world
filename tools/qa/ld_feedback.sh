#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/ld/evidence-feedback'
mkdir -p "$out"
python -m http.server 9970 --bind 127.0.0.1 --directory "$out/pages-dist" > "$out/http.log" 2>&1 &
server_pid=$!
cleanup() { kill "$server_pid" 2>/dev/null || true; wait "$server_pid" 2>/dev/null || true; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
export HPW_QA_EXTRA='&assetsrc=pages'
status=0
if [[ "${1:-}" != '--browser-only' ]]; then
  node tools/diag.mjs --port 9970 --quality full > "$out/diag-full.log" 2>&1 || status=1
  node tools/diag.mjs --port 9970 --quality lite > "$out/diag-lite.log" 2>&1 || status=1
fi
node tools/qa/ld_feedback_browser.mjs "$@" > "$out/browser.log" 2>&1 || status=1
exit "$status"
