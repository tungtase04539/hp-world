#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/fx-note/repro}"
export ONLINE_VERIFY_PORT_BASE=14080 ONLINE_VERIFY_IMAGE=hp-ov8a:local
export ONLINE_VERIFY_DIST=C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-fx-note
export ONLINE_VERIFY_TOUR_DEVICE=pc ONLINE_VERIFY_TOUR_FAST=1 TOUR_CAPTURE_ACTIVITIES=1 HPW_FUNCTIONAL_ONLY=1
mkdir -p "$ONLINE_VERIFY_OUT"
python tools/qa/ov5_http.py 14080 "$ONLINE_VERIFY_DIST" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
hp_http_pid=$!
trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$hp_http_pid"
node tools/qa/gpulock.mjs run -- node tools/qa/fx_note_compose.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
