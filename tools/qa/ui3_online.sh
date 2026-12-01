#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mode="${1:-hq}"
export UI3_ONLINE_OUT="${UI3_ONLINE_OUT:-C:/Users/Admin/hp-world-work/phaseD/ui3/q-online-r1/$mode}"
mkdir -p "$UI3_ONLINE_OUT"
if [[ "$mode" == hq ]]; then
 node tools/qa/gpulock.mjs run -- node tools/qa/ui3_online.mjs "$mode" > "$UI3_ONLINE_OUT/driver.log" 2>&1
elif [[ "$mode" == group ]]; then
 python -m http.server 16727 --bind 127.0.0.1 > "$UI3_ONLINE_OUT/http.log" 2>&1 &
 hp_http_pid=$!
 trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
 sleep 2
 GROUP_E2E_SKIP_GPU=1 node tools/qa/ui3_online.mjs "$mode" > "$UI3_ONLINE_OUT/driver.log" 2>&1
else
 python tools/qa/ov5_http.py 16730 "${UI3_ONLINE_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-u3-q-online-r1}" > "$UI3_ONLINE_OUT/http.log" 2>&1 &
 hp_http_pid=$!
 trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
 sleep 2
 kill -0 "$hp_http_pid"
 node tools/qa/gpulock.mjs run -- node tools/qa/ui3_online.mjs "$mode" > "$UI3_ONLINE_OUT/driver.log" 2>&1
fi
