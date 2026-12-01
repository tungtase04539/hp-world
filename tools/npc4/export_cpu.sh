#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
R=C:/Users/Admin/hp-world-work/npc4
mkdir -p "$R/logs"
node tools/npc4/assemble.mjs
# Background import/export only; no render engine, GPU work or browser.
for id in P1 P2 P3 P4 P5 P6; do
  [[ -f "$R/${id}_merged.glb" ]] || continue
  [[ -f "$R/${id}_export.json" ]] && continue
  if [[ "$id" == P5 && ! -f "$R/receipts/P5_youth_work/result.json" ]]; then continue; fi
  node tools/npc4/blender.mjs tools/npc4/export.py "$id" > "$R/logs/${id}_export.log" 2>&1
done
