#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov9a/pc-final}"
export ONLINE_VERIFY_DIST="${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov9a}"
export ONLINE_VERIFY_PROJECT=hp-ov9a-journey ONLINE_VERIFY_IMAGE=hp-ov9a:local ONLINE_VERIFY_PORT_BASE=13720
export ONLINE_VERIFY_BROWSER=1 ONLINE_VERIFY_TOUR=1 ONLINE_VERIFY_VOICE_MOUNT=1 HPW_FUNCTIONAL_ONLY=1
export ONLINE_VERIFY_ONLY_TOUR=1 ONLINE_VERIFY_TOUR_DEVICE=pc ONLINE_VERIFY_TOUR_FAST=1 ONLINE_VERIFY_BARE_URL=1
export TOUR_CAPTURE_ACTIVITIES=1 OV9A_ACCEPTANCE=1
export HPW_GPU="${HPW_GPU:-dgpu}"
mkdir -p "$ONLINE_VERIFY_OUT"
python tools/qa/ov5_http.py "$ONLINE_VERIFY_PORT_BASE" "$ONLINE_VERIFY_DIST" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
hp_http_pid=$!
trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$hp_http_pid"
node tools/qa/gpulock.mjs run -- node tools/qa/online_verify_compose.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
