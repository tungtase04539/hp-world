#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
for id in P7 P8; do
 HPW_NPC4_CPU=1 node tools/npc4/blender.mjs tools/npc4/render.py "$id" still > "C:/Users/Admin/hp-world-work/npc4/expand/${id}_cpu_preview.log" 2>&1
done
