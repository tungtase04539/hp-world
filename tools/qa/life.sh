#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p phaseD/ld/evidence
if [ -f phaseD/ld/.qa-done ] && [ "${HPW_LIFE_FORCE:-0}" != "1" ]; then echo 'LD-LIFE1 QA complete; set HPW_LIFE_FORCE=1 to repeat.'; exit 0; fi
if ! mkdir phaseD/ld/.qa-running 2>/dev/null; then exit 0; fi
server_pid=""
cleanup() { if [ -n "$server_pid" ]; then kill "$server_pid" 2>/dev/null || true; fi; rmdir phaseD/ld/.qa-running 2>/dev/null || true; }
trap cleanup EXIT
python tools/qa/life_server.py 10050 > phaseD/ld/http.log 2>&1 &
server_pid=$!
sleep 2
capture() { for attempt in 1 2 3; do if node tools/qa/life_capture.mjs "$1" > "phaseD/ld/capture-$1.log" 2>&1; then return 0; fi; sleep 10; done; return 1; }
capture full
capture lite
if [ "${HPW_LIFE_CAPTURE_ONLY:-0}" = "1" ]; then exit 0; fi
node tools/diag.mjs --port 10050 --quality full --settle 1500 > phaseD/ld/diag-full.log 2>&1
node tools/diag.mjs --port 10050 --quality lite --settle 1500 > phaseD/ld/diag-lite.log 2>&1
node tools/qa/life_online.mjs > phaseD/ld/online.log 2>&1
date -u > phaseD/ld/.qa-done
