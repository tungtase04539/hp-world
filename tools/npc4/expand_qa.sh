#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
SLOT=${1:-dgpu}
QUALITY=${2:-full}
node tools/qa/gpulock.mjs run --gpu "$SLOT" -- node tools/npc4/expand_qa.mjs --port 8194 --quality "$QUALITY"
