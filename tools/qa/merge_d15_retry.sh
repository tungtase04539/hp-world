#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/d15-merge-logs"
python -m http.server 9861 --bind 127.0.0.1 > "$out/http-retry.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
export HPW_PHONE_PORT=9861 HPW_PHONE_FUNCTIONAL=1 HPW_PHONE_ONLY=390 HPW_PHONE_OUT="$out/browser-retry"
node tools/qa/d15_phone.mjs > "$out/phone-mobile-retry.log" 2>&1
node tools/qa/d15_reroute.mjs > "$out/reroute-open.log" 2>&1
HPW_PHONE_CLOSED=1 node tools/qa/d15_reroute.mjs > "$out/reroute-closed.log" 2>&1
