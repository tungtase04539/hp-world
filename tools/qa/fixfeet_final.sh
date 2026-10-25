#!/usr/bin/env bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/phaseD/d-fixfeet
python tools/qa/fixfeet_server.py 9902 > /tmp/fixfeet_9902.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
HPW_FEET_PORT=9902 HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after full
HPW_FEET_PORT=9902 HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after lite
node tools/qa/fixfeet_review.mjs
