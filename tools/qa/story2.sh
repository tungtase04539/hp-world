#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../story2
port=${HPW_STORY2_PORT:-10600}
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
if [[ "${HPW_STORY2_PUBLIC:-0}" == 1 ]]; then
 python -m http.server "$port" --bind 127.0.0.1 --directory "$out/public-site" > "$out/http.log" 2>&1 &
else
 python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
fi
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
 failed=0
 for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1
  result=$?
  printf '\nQA node exit: %s\n' "$result" >> "$out/diag-$quality.log"
  if [[ "$result" != 0 ]]; then failed=1; fi
 done
 exit "$failed"
fi
runner=tools/qa/story2.mjs
if [[ "${1:-}" == fixes ]]; then runner=tools/qa/story2_fixes.mjs; fi
node "$runner" > "$out/${HPW_STORY2_LOG:-browser.log}" 2>&1
result=$?
printf '\nQA node exit: %s\n' "$result" >> "$out/${HPW_STORY2_LOG:-browser.log}"
exit "$result"
