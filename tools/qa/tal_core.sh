#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/talent/core-evidence"
mkdir -p "$out"
port="${HPW_TAL_CORE_PORT:-10400}"
node tools/qa/tal_core_assets.mjs
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${HPW_TAL_CORE_CAPTURE_ONLY:-0}" != "1" ]]; then
  node tools/diag.mjs --port "$port" --quality lite > "$out/diag-lite.log" 2>&1
  node tools/diag.mjs --port "$port" --quality full > "$out/diag-full.log" 2>&1
fi
node tools/qa/tal_core_world.mjs > "$out/world.log" 2>&1
