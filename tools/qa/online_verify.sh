#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${ONLINE_VERIFY_OUT:-$PWD/phaseD/qa/online-verify}"
mkdir -p "$out"
python -m http.server "${ONLINE_VERIFY_PORT_BASE:-10920}" --bind 127.0.0.1 --directory "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang}" > "$out/http.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$http_pid"
ONLINE_VERIFY_BROWSER=1 HPW_FUNCTIONAL_ONLY=1 node tools/qa/online_verify_compose.mjs > "$out/compose-browser-run.log" 2>&1
