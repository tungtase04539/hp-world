#!/usr/bin/env bash
set -euo pipefail
cd "C:/Users/Admin/hp-world-work/phaseD/d-art"
mkdir -p ../art-source/qa
python -m http.server 9647 --bind 127.0.0.1 > ../art-source/qa/http.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
node tools/qa/d7_capture.mjs "$@"
node tools/diag.mjs --port 9647 --quality full > ../art-source/qa/diag-full.log 2>&1
node tools/diag.mjs --port 9647 --quality lite > ../art-source/qa/diag-lite.log 2>&1
