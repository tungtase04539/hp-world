#!/usr/bin/env bash
set -uo pipefail
cd "C:/Users/Admin/hp-world-work/phaseD/d-uikit"
out=../art-source/d12a/qa
mkdir -p "$out"
python -m http.server 9652 --bind 127.0.0.1 > "$out/http.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
status=0
node tools/qa/d12a_capture.mjs > "$out/capture.log" 2>&1 || status=1
if [[ "${1:-}" == "--capture-only" ]]; then exit "$status"; fi
node tools/diag.mjs --port 9652 --quality full > "$out/diag-full.log" 2>&1 || status=1
node tools/diag.mjs --port 9652 --quality lite > "$out/diag-lite.log" 2>&1 || status=1
exit "$status"
