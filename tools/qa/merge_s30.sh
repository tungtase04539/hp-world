#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/merge-s30-evidence
mkdir -p "$out"
port=${HPW_S30_PORT:-10540}
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
export HPW_STORY30_OUT=file:///C:/Users/Admin/hp-world-work/phaseD/merge-s30-evidence/story-browser/
export HPW_FUNCTIONAL_ONLY=1 HPW_S30_PORT=$port HPW_S30_GAME_PORT=10541 HPW_S30_ADMIN_PORT=10542
if [[ "${1:-all}" == all ]]; then
for quality in lite full; do
 node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
fi
HPW_JOBS_FAST=1 node tools/qa/s30_jobs.mjs > "$out/jobs-browser.log" 2>&1 || failed=1
if [[ "${1:-all}" == all ]]; then
HPW_STORY30_SMOKE=1 node tools/qa/story30.mjs > "$out/story-browser.log" 2>&1 || failed=1
fi
exit "$failed"
