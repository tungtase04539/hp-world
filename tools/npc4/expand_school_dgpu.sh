#!/bin/bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/npc4/wt
HPW_GPU_WAIT_POLL_MS=350 node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/npc4/expand_qa.mjs --quality full --port 8194 --only school_afternoon
