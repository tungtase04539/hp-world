#!/bin/bash
set -euo pipefail
cd "${BASH_SOURCE[0]%/*}/../.."
python -m http.server 9799 --bind 127.0.0.1 >../horizon-mobile-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
node tools/qa/horizon_mobile.mjs
