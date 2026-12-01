#!/usr/bin/env bash
set -euo pipefail
python -m http.server 9808 --bind 127.0.0.1 > "$TEMP/d9-solo-http.log" 2>&1 &
d9_solo_pid=$!
trap 'kill "$d9_solo_pid" 2>/dev/null || true' EXIT
for i in $(seq 1 20); do
 if curl -fsS http://127.0.0.1:9808/ >/dev/null 2>&1; then break; fi
 sleep 1
done
kill -0 "$d9_solo_pid" 2>/dev/null
curl -fsS http://127.0.0.1:9808/ >/dev/null
node tools/qa/d9_solo_browser.mjs
