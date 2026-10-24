#!/usr/bin/env bash
set -euo pipefail
# Every Blender launch, including modelling, runs under the shared dGPU lock.
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n2/blender.mjs "$@"
