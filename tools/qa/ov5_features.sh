#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov5/${OV5_FEATURE_MODE:-places}}"
mkdir -p "$ONLINE_VERIFY_OUT"
port_base="${ONLINE_VERIFY_FEATURE_PORT_BASE:-10923}"
[[ "$port_base" =~ ^[0-9]+$ ]] && (( (port_base >= 13020 && port_base <= 13037) || (port_base >= 10920 && port_base <= 10927) || (port_base >= 12520 && port_base <= 12527) || (port_base >= 13260 && port_base <= 13265) || (port_base >= 13740 && port_base <= 13757) )) || { echo 'Invalid feature port base' >&2; exit 1; }
[[ -f "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov5}/index.html" ]] || { echo 'Pages build must finish before browser verification' >&2; exit 1; }
python tools/qa/ov5_http.py "$port_base" "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov5}" > "$ONLINE_VERIFY_OUT/http.log" 2>&1 &
hp_http_pid=$!
trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$hp_http_pid"
HPW_FUNCTIONAL_ONLY=1 node tools/qa/ov5_features.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
