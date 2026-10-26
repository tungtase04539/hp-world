#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/c2/fix-server-evidence
export HPW_FUNCTIONAL_ONLY=1
python tools/qa/fixfeet_server.py 10898 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
status=0
for quality in lite full; do
 node tools/diag.mjs --port 10898 --quality "$quality" > "$out/diag-$quality.log" 2>&1
 rc=$?;echo "$rc" > "$out/diag-$quality.exit"
 if [[ "$rc" != 0 ]];then status=1;fi
done
exit "$status"
