#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/club-qa"
mkdir -p "$out"
node tools/qa/club_static.mjs > "$out/http.log" 2>&1 &
static=$!
node tools/qa/club_fixture.mjs > "$out/fixture.log" 2>&1 &
fixture=$!
trap 'kill "$static" "$fixture" 2>/dev/null || true' EXIT
node -e "let n=0; const check=()=>Promise.all([fetch('http://127.0.0.1:9731/fixture'),fetch('http://127.0.0.1:9730/tools/qa/club.html')]).then(rs=>{if(rs.some(r=>!r.ok))throw Error();}).catch(e=>{if(++n>100)process.exit(1);setTimeout(check,200)});check()"
if [[ "${1:-}" == "--software-browser" ]]; then
 node tools/qa/club_capture.mjs --software > "$out/browser-cpu.log" 2>&1
 exit
fi
if [[ "${1:-}" == "--software-render" ]]; then
 node tools/qa/club_render.mjs --software > "$out/render-cpu.log" 2>&1
 node tools/qa/club_render.mjs --software --lite > "$out/render-cpu-lite.log" 2>&1
 exit
fi
if [[ "${1:-}" == "--software-targeted" ]]; then
 node tools/qa/club_capture.mjs --software > "$out/browser-cpu.log" 2>&1
 node tools/qa/club_render.mjs --software > "$out/render-cpu.log" 2>&1
 node tools/qa/club_render.mjs --software --lite > "$out/render-cpu-lite.log" 2>&1
 exit
fi
if [[ "${1:-}" == "--software" ]]; then
 status=0
 node tools/qa/club_capture.mjs --software > "$out/browser-cpu.log" 2>&1 || status=1
 node tools/qa/club_render.mjs --software > "$out/render-cpu.log" 2>&1 || status=1
 node tools/qa/club_render.mjs --software --lite > "$out/render-cpu-lite.log" 2>&1 || status=1
 node tools/qa/club_inworld.mjs --software > "$out/inworld-cpu.log" 2>&1 || status=1
 node tools/diag.mjs --port 9730 --quality full --swiftshader > "$out/diag-full-cpu.log" 2>&1 || status=1
 node tools/diag.mjs --port 9730 --quality lite --swiftshader > "$out/diag-lite-cpu.log" 2>&1 || status=1
 exit "$status"
fi
if [[ "${1:-}" == "--render-only" ]]; then node tools/qa/club_render.mjs > "$out/render.log" 2>&1; exit; fi
status=0
node tools/qa/club_capture.mjs > "$out/browser.log" 2>&1 || status=1
node tools/qa/club_render.mjs > "$out/render.log" 2>&1 || status=1
node tools/qa/club_inworld.mjs > "$out/inworld.log" 2>&1 || status=1
node tools/diag.mjs --port 9730 --quality full > "$out/diag-full.log" 2>&1 || status=1
node tools/diag.mjs --port 9730 --quality lite > "$out/diag-lite.log" 2>&1 || status=1
exit "$status"
