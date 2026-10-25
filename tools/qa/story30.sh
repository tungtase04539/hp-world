#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../story30
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/10500) 2>/dev/null; then echo 'Port 10500 in use' >&2; exit 1; fi
if [[ "${HPW_STORY30_PUBLIC:-0}" == 1 ]]; then
 python -m http.server 10500 --bind 127.0.0.1 --directory "$out/public-site" > "$out/http.log" 2>&1 &
else
 python tools/qa/fixfeet_server.py 10500 > "$out/http.log" 2>&1 &
fi
server_pid=$!
runner_pid=
trap 'if [[ -n "$runner_pid" ]]; then kill "$runner_pid" 2>/dev/null || true; fi; kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
failed=0
node tools/qa/story30.mjs > "$out/browser.log" 2>&1 &
runner_pid=$!
wait "$runner_pid" || failed=1
runner_pid=
if [[ "${1:-}" == smoke ]]; then exit "$failed"; fi
for quality in lite full; do
 node tools/diag.mjs --port 10500 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
