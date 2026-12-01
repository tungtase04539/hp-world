#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${OV8C_JOURNEY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov8c/journey-pc}"
export ONLINE_VERIFY_DIST="${OV8C_PHOCANG_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov8c}"
export ONLINE_VERIFY_PROJECT=hp-ov8c-journey ONLINE_VERIFY_IMAGE=hp-ov8c:local ONLINE_VERIFY_PORT_BASE=13300
export ONLINE_VERIFY_BROWSER=1 ONLINE_VERIFY_TOUR=1 ONLINE_VERIFY_VOICE_MOUNT=1 HPW_FUNCTIONAL_ONLY=1
export ONLINE_VERIFY_BARE_URL=1 ONLINE_VERIFY_LOST_REFRESH=1 ONLINE_VERIFY_TOUR_FAST=1
export ONLINE_VERIFY_TOUR_CLIENT="${OV8C_TOUR_CLIENT:-0}"
mkdir -p "$ONLINE_VERIFY_OUT"
# The certification coordinator may leave this sentinel while it repeats the
# microbenchmarks without any of this run's Chrome/Compose load.
while [[ -f "$ONLINE_VERIFY_OUT/../wait-for-gates" ]]; do sleep 2; done
python tools/qa/ov5_http.py 13300 "$ONLINE_VERIFY_DIST" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
sleep 2
kill -0 "$http_pid"
node tools/qa/online_verify_compose.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
