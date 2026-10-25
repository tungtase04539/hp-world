#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
out='C:/Users/Admin/hp-world-work/phaseD/merge-write-a-evidence'
if (echo >/dev/tcp/127.0.0.1/10380) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py 10380 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
node tools/diag.mjs --port 10380 --quality lite > "$out/diag-lite.log" 2>&1 || failed=1
node tools/diag.mjs --port 10380 --quality full > "$out/diag-full.log" 2>&1 || failed=1
exit "$failed"
