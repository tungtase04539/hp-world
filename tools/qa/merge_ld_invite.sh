#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/invite-merge-logs'
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/9951) 2>/dev/null; then echo 'Port 9951 in use' >&2; exit 1; fi
python tools/qa/fixfeet_server.py 9951 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
LD_INVITE_PORT=9951 LD_INVITE_OUT="$out" node tools/qa/ld_invite_browser.mjs > "$out/browser.log" 2>&1 || failed=1
for quality in lite full; do
  node tools/diag.mjs --port 9951 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
