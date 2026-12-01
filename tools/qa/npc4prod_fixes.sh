#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/npc4prod/fix_review"
dist="C:/Users/Admin/AppData/Local/Temp/npc4prod-pages"
mkdir -p "$out"
cp js/npc4.js "$dist/js/npc4.js"
cp js/interior/scene.js "$dist/js/interior/scene.js"
python -m http.server 10560 --bind 127.0.0.1 --directory "$dist" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
export HPW_GPU=dgpu HPW_QA_EXTRA='&assetsrc=pages' HPW_NPC4_OUT="$out" HPW_NPC4_PORT=10560
node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 10560 --quality lite > "$out/diag_lite.log" 2>&1
node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 10560 --quality full > "$out/diag_full.log" 2>&1
node tools/qa/gpulock.mjs run -- node tools/qa/npc4prod_smoke.mjs > "$out/smoke.log" 2>&1
node tools/qa/gpulock.mjs run -- node tools/tour.mjs --port 10560 --candidates 12 --out "$out/tour" > "$out/tour.log" 2>&1
node tools/qa/npc4prod_index.mjs
