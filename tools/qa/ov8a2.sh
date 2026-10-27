#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_IMAGE=hp-ov8a2:local
export ONLINE_VERIFY_DIST="C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov8a2"
export ONLINE_VERIFY_PORT_BASE=13260 ONLINE_VERIFY_FEATURE_PORT_BASE=13263
export ONLINE_VERIFY_FEATURE_PROJECT=hp-ov8a2-features
export ONLINE_VERIFY_WALLET_CLIENT=2
export ONLINE_VERIFY_VOICE_MOUNT=1 HPW_FUNCTIONAL_ONLY=1
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2/${1:-phone}}"
mkdir -p "$ONLINE_VERIFY_OUT"
case "${1:-phone}" in
 phone)
  export ONLINE_VERIFY_PROJECT=hp-ov8a2-journey ONLINE_VERIFY_BROWSER=1 ONLINE_VERIFY_TOUR=1
  export ONLINE_VERIFY_TOUR_CLIENT=2 ONLINE_VERIFY_LOST_REFRESH=1 ONLINE_VERIFY_BARE_URL=1 ONLINE_VERIFY_TOUR_FAST=1
  [[ -f "$ONLINE_VERIFY_DIST/index.html" ]]
  python tools/qa/ov5_http.py 13260 "$ONLINE_VERIFY_DIST" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
  hp_http_pid=$!
  trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
  sleep 2
  kill -0 "$hp_http_pid"
  node tools/qa/online_verify_compose.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
  ;;
 talents|places|content|apps|wallet)
  export OV5_FEATURE_MODE="$1" OV7A_PHONE_APPS=1
  bash tools/qa/ov5_features.sh
  ;;
 *) echo 'Expected phone|talents|places|content|apps|wallet' >&2; exit 2 ;;
esac
