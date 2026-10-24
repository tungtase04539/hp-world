#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [ "${1:-}" = "--cache-shadows" ]; then
  bash tools/qa/d6_review.sh cache
  bash tools/qa/d6_review.sh shadows
  exit
fi
python -m http.server 9820 --bind 127.0.0.1 > "${TEMP:-/tmp}/merge-d6-http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
node tools/diag.mjs --port 9820 --quality lite
node tools/diag.mjs --port 9820 --quality full
bash tools/qa/d6_review.sh phone
bash tools/qa/d6_review.sh cache
bash tools/qa/d6_review.sh shadows
