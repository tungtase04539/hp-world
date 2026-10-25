#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/merge-gpu-2slot-evidence'
if (echo >/dev/tcp/127.0.0.1/10491) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py 10491 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
HPW_GPU=igpu node tools/diag.mjs --port 10491 --quality lite > "$out/diag-lite.log" 2>&1 || failed=1
HPW_GPU=dgpu node tools/diag.mjs --port 10491 --quality full > "$out/diag-full.log" 2>&1 || failed=1
exit "$failed"
