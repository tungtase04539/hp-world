#!/usr/bin/env bash
set -euo pipefail
if [[ "${1:-full}" == full-igpu ]]; then
 node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n2/b2_game_qa.mjs --full
elif [[ "${1:-full}" == lite ]]; then
 node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n2/b2_game_qa.mjs
else
 node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n2/b2_game_qa.mjs
fi
