#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/phaseD/qa/ov3/${OV3_PLACES_MODE:-places}"
mkdir -p "$out"
python -m http.server 10923 --bind 127.0.0.1 --directory "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang}" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$pid"
HPW_FUNCTIONAL_ONLY=1 node tools/qa/ov3_places.mjs > "$out/compose-run.log" 2>&1
