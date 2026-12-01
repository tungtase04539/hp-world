#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_TAL_CORE_PORT=10480
export HPW_TAL_INTEGRATE=1
export HPW_TAL_CORE_OUT="${HPW_TAL_CORE_OUT:-C:/Users/Admin/hp-world-work/phaseD/talent/integrate-evidence}"
mkdir -p "$HPW_TAL_CORE_OUT"
node tools/qa/tal_core_assets.mjs
python tools/qa/fixfeet_server.py 10480 > "$HPW_TAL_CORE_OUT/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
if [[ "${HPW_TAL_CORE_CAPTURE_ONLY:-0}" != "1" ]]; then
  node tools/diag.mjs --port 10480 --quality lite > "$HPW_TAL_CORE_OUT/diag-lite.log" 2>&1
  node tools/diag.mjs --port 10480 --quality full > "$HPW_TAL_CORE_OUT/diag-full.log" 2>&1
fi
node tools/qa/tal_core_world.mjs > "$HPW_TAL_CORE_OUT/world.log" 2>&1
echo 'TAL integration browser assertions passed'
