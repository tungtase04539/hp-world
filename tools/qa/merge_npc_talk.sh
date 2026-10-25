#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/merge-npc-talk-evidence"
python tools/qa/fixfeet_server.py 10300 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
node tools/diag.mjs --port 10300 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 10300 --quality full > "$out/diag-full.log" 2>&1
