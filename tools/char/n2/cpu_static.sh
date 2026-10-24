#!/usr/bin/env bash
set -euo pipefail
# CPU-only Cycles. No GPU renderer, no Chrome, no server and no GPU lock bypass.
for sex in male female; do
 for method in N1 B_raw B C; do
  node tools/char/n2/blender.mjs tools/char/n2/review.py -- "$sex" "$method" static --cpu
 done
done
