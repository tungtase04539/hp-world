#!/usr/bin/env bash
set -euo pipefail
# Cycles CPU-only fallback; no GPU tracing or GPU denoising. Separate output directory.
node tools/char/n2/blender.mjs tools/char/n2/review.py -- "$1" C motion --cpu
