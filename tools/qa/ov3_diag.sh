#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=phaseD/qa/ov3/diag
mkdir -p "$out"
python -m http.server 10929 --bind 127.0.0.1 --directory "${ONLINE_VERIFY_DIST:-C:/Users/Admin/AppData/Local/Temp/hp-ov3-final-auth}" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
kill -0 "$pid" || exit 1
export HPW_FUNCTIONAL_ONLY=1
status=0
for quality in lite full; do
  node tools/diag.mjs --port 10929 --quality "$quality" --server off > "$out/$quality.log" 2>&1
  code=$?
  echo "$code" > "$out/$quality.exit"
  if [ "$code" != 0 ]; then status=1; fi
done
exit "$status"
