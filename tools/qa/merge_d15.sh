#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/d15-merge-logs"
python -m http.server 9860 --bind 127.0.0.1 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/diag.mjs --port 9860 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 9860 --quality full > "$out/diag-full.log" 2>&1
export HPW_PHONE_PORT=9860 HPW_PHONE_FUNCTIONAL=1 HPW_PHONE_OUT="$out/browser"
node tools/qa/d15_phone.mjs > "$out/phone-browser.log" 2>&1
node tools/qa/d15_reroute.mjs > "$out/reroute-open.log" 2>&1
HPW_PHONE_CLOSED=1 node tools/qa/d15_reroute.mjs > "$out/reroute-closed.log" 2>&1
