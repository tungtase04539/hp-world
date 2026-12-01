#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/c2/g2-voice-evidence"
mkdir -p "$out"
export HPW_FUNCTIONAL_ONLY=1
python tools/qa/fixfeet_server.py 11660 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/g2_voice_browser.mjs > "$out/browser.log" 2>&1
node tools/diag.mjs --port 11660 --quality lite > "$out/diag-lite.log" 2>&1
node tools/diag.mjs --port 11660 --quality full > "$out/diag-full.log" 2>&1
node tools/qa/g2_voice_play.mjs > "$out/play.log" 2>&1
