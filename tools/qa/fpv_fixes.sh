#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
port=11121
out=phaseD/fpv/review
mkdir -p "$out"
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/fixes-http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
node tools/qa/fpv_fixes.mjs > "$out/fixes-browser.log" 2>&1
