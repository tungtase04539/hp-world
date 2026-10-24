#!/usr/bin/env bash
set -uo pipefail
python -m http.server 9693 --bind 127.0.0.1 > "$TEMP/d9-http.log" 2>&1 &
d9_server=$!
node tools/qa/d9_fixture.mjs > "$TEMP/d9-fixture.log" 2>&1 &
d9_fixture=$!
trap 'kill "$d9_server" "$d9_fixture" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$d9_server" 2>/dev/null || exit 1
sleep 3
kill -0 "$d9_fixture" 2>/dev/null || exit 1
for d9_attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:9694/healthz >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:9694/healthz >/dev/null || exit 1
result=0
node tools/qa/d9_browser.mjs || result=1
if [[ "${1:-}" == "--browser-only" ]]; then exit "$result"; fi
node tools/diag.mjs --port 9693 --quality full || result=1
node tools/diag.mjs --port 9693 --quality lite || result=1
exit "$result"
