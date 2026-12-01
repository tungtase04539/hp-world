#!/usr/bin/env bash
set -euo pipefail
# Import/modelling/export only: this Python script never creates a GPU renderer.
# Use the free iGPU lock while the dGPU is occupied by other agents.
node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n2/blender.mjs tools/char/n2/layers.py -- "$1"
python tools/char/n2/assemble.py "$1"
