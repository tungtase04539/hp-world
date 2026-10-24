#!/usr/bin/env bash
set -u
python -m http.server 9655 --bind 127.0.0.1 > "$TEMP/d5-http.log" 2>&1 &
demo_server=$!
trap 'kill "$demo_server" 2>/dev/null || true' EXIT
sleep 2
result=0
node tools/qa/d5_brand.mjs || result=1
if [ "${1:-}" = "browser" ]; then exit "$result"; fi
node tools/diag.mjs --port 9655 --quality full || result=1
node tools/diag.mjs --port 9655 --quality lite || result=1
exit "$result"
