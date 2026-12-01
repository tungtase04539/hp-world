#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
python -m http.server 9667 --bind 127.0.0.1 >../d13-verify-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
export HPW_QA_EXTRA='&d13cells=1&d13occ=1&weather=clear&time=13.2&timefreeze=1'
node tools/diag.mjs --port 9667 --quality full >../d13-diag-full.log 2>&1
node tools/diag.mjs --port 9667 --quality lite >../d13-diag-lite.log 2>&1
node tools/tour.mjs --port 9667 --out ../d13-tour >../d13-tour.log 2>&1
