#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/d1-merge-logs"
python -m http.server 9700 --bind 127.0.0.1 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/diag.mjs --port 9700 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 9700 --quality full > "$out/diag-full.log" 2>&1
node tools/qa/economy.mjs > "$out/economy-ui.log" 2>&1
