#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/npc4/blender.mjs tools/npc4/gear.py
