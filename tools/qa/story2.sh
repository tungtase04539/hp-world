#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../story2
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/10600) 2>/dev/null; then exit 1; fi
if [[ "${HPW_STORY2_PUBLIC:-0}" == 1 ]]; then
 python -m http.server 10600 --bind 127.0.0.1 --directory "$out/public-site" > "$out/http.log" 2>&1 &
else
 python tools/qa/fixfeet_server.py 10600 > "$out/http.log" 2>&1 &
fi
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
 failed=0
 for quality in lite full; do
  node tools/diag.mjs --port 10600 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
 done
 exit "$failed"
fi
node tools/qa/story2.mjs > "$out/browser.log" 2>&1
