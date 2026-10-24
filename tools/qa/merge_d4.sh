#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/d4-merge-logs"
python -m http.server 9710 --bind 127.0.0.1 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for i in $(seq 1 20); do
 if curl -fsS http://127.0.0.1:9710/ >/dev/null 2>&1; then break; fi
 sleep 1
done
node tools/diag.mjs --port 9710 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 9710 --quality full > "$out/diag-full.log" 2>&1
node tools/qa/content4_photo.mjs "$out" > "$out/photo.log" 2>&1
