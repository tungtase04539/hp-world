#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/c2/g2-group-evidence'
mkdir -p "$out"
python tools/qa/fixfeet_server.py 11600 > "$out/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
node tools/qa/g2_group_checks.mjs ui > "$out/ui.log" 2>&1
node tools/diag.mjs --port 11600 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 11600 --quality full > "$out/diag-full.log" 2>&1
node tools/qa/g2_group_checks.mjs compose > "$out/compose-browser.log" 2>&1
