#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/merge-tut-evidence'
if (echo >/dev/tcp/127.0.0.1/10130) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py 10130 > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
HPW_GPU=igpu node tools/diag.mjs --port 10130 --quality lite > "$out/diag-lite.log" 2>&1 || failed=1
HPW_GPU=${HPW_TUT_FULL_GPU:-igpu} node tools/diag.mjs --port 10130 --quality full > "$out/diag-full.log" 2>&1 || failed=1
HPW_GPU=igpu node tools/qa/tut_b_browser.mjs > "$out/feature-browser.log" 2>&1 || failed=1
HPW_GPU=igpu node tools/qa/tut_b_online.mjs > "$out/two-client.log" 2>&1 || failed=1
HPW_TUT_FOOD_OUT="$out/food-browser.json" bash tools/qa/tut_food.sh > "$out/food-browser.log" 2>&1 || failed=1
exit "$failed"
