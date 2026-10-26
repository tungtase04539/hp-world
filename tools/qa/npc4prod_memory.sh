#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_GPU=dgpu HPW_NPC4_OUT='C:/Users/Admin/hp-world-work/phaseD/npc4prod/fix_review'
python -m http.server 10561 --bind 127.0.0.1 --directory 'C:/Users/Admin/AppData/Local/Temp/npc4prod-pages' > "$HPW_NPC4_OUT/memory_http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
HPW_NPC4_PORT=10561 node tools/qa/gpulock.mjs run -- node tools/qa/npc4prod_skeleton.mjs > "$HPW_NPC4_OUT/memory.log" 2>&1
