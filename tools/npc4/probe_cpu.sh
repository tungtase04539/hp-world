#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
HPW_NPC4_CPU=1 node tools/npc4/blender.mjs tools/npc4/render.py "${1:-P2}" motion --probe > "C:/Users/Admin/hp-world-work/npc4/logs/${1:-P2}_probe.log" 2>&1
