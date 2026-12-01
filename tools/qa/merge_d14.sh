#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
logdir="C:/Users/Admin/hp-world-work/phaseD/d14-merge-logs"
python -m http.server 9870 --bind 127.0.0.1 > "$logdir/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
node tools/diag.mjs --port 9870 --quality lite > "$logdir/diag-lite.log" 2>&1
node tools/diag.mjs --port 9870 --quality full > "$logdir/diag-full.log" 2>&1
