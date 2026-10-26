#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov5/journey}"
export ONLINE_VERIFY_DIST="${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov5}"
export ONLINE_VERIFY_PROJECT="${ONLINE_VERIFY_PROJECT:-hp-ov5-journey}"
export ONLINE_VERIFY_IMAGE="${ONLINE_VERIFY_IMAGE:-hp-ov5:local}"
export ONLINE_VERIFY_PORT_BASE="${ONLINE_VERIFY_PORT_BASE:-10920}"
export ONLINE_VERIFY_BROWSER=1 ONLINE_VERIFY_TOUR=1 HPW_FUNCTIONAL_ONLY=1
mkdir -p "$ONLINE_VERIFY_OUT"
python tools/qa/ov5_http.py "$ONLINE_VERIFY_PORT_BASE" "$ONLINE_VERIFY_DIST" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
hp_http_pid=$!
trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$hp_http_pid"
node tools/qa/online_verify_compose.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
