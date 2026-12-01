#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../qa/hud-v2
mkdir -p "$out"
port=10960
if [[ "${1:-}" == story ]]; then port=10963; fi
if [[ "${1:-}" == diag ]]; then port=10966; fi
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http-$port.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
 failed=0
 for quality in lite full; do
  node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
 done
 exit "$failed"
fi
if [[ "${1:-}" == story ]]; then
 HPW_STORY2_SMOKE=1 node tools/qa/hud_v2_story.mjs > "$out/story.log" 2>&1
 exit $?
fi
node tools/qa/hud_v2.mjs > "$out/browser.log" 2>&1
