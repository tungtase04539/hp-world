#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov5/diag}"
mkdir -p "$out"
python tools/qa/ov5_http.py 10929 "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov5}" > "$out/http.log" 2>&1 &
hp_http_pid=$!
trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$hp_http_pid" || exit 1
export HPW_FUNCTIONAL_ONLY=1
status=0
for quality in lite full; do
 node tools/diag.mjs --port 10929 --quality "$quality" --server off > "$out/$quality.log" 2>&1
 code=$?
 echo "$code" > "$out/$quality.exit"
 if [ "$code" != 0 ]; then status=1; fi
done
exit "$status"
