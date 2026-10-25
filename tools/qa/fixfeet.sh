#!/usr/bin/env bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/phaseD/d-fixfeet
python tools/qa/fixfeet_server.py 9900 > /tmp/fixfeet_9900.log 2>&1 &
after_server=$!
python tools/qa/fixfeet_server.py 9901 baseline > /tmp/fixfeet_9901.log 2>&1 &
before_server=$!
trap 'kill "$after_server" "$before_server" 2>/dev/null || true' EXIT
sleep 1
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs before full
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after full
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/qa/fixfeet_capture.mjs after lite
node tools/qa/fixfeet_review.mjs
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 9900 --quality full --settle 1500
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 9900 --quality lite --settle 1500
HPW_GPU=dgpu node tools/qa/gpulock.mjs run -- node tools/tour.mjs --port 9900 --quality full --out C:/Users/Admin/hp-world-work/phaseD/fix-feet-ref/after/tour
