#!/usr/bin/env bash
set -euo pipefail
cd 'C:/Users/Admin/hp-world-work/phaseD/d-platform'
out='C:/Users/Admin/AppData/Local/Temp/hp-d11-qa'
mkdir -p "$out"
repo="$PWD"
dist="$out/dist"
node tools/build_pages.mjs --out "$dist" --json > "$out/build.json"
python -m http.server 9762 --bind 127.0.0.1 --directory "$dist" > "$out/game-http.log" 2>&1 &
game=$!
python -m http.server 9763 --bind 127.0.0.1 --directory "$repo" > "$out/ui-http.log" 2>&1 &
ui=$!
trap 'kill "$game" "$ui" 2>/dev/null || true' EXIT
node tools/diag.mjs --port 9762 --quality full > "$out/full.log" 2>&1
node tools/diag.mjs --port 9762 --quality lite > "$out/lite.log" 2>&1
D11_PORT=9763 node tools/qa/platform_capture.mjs > "$out/platform.log" 2>&1
D11_PORT=9763 node tools/qa/platform_push_browser.mjs > "$out/push.log" 2>&1
