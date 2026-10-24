#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
HPW_NPC4_CPU=1 node tools/npc4/blender.mjs tools/npc4/render.py P6 still > C:/Users/Admin/hp-world-work/npc4/logs/P6_still.log 2>&1
