#!/usr/bin/env bash
set -euo pipefail
for sex in male female; do
 for method in N1 B_raw B C; do
  bash tools/char/n2/gpu.sh tools/char/n2/review.py -- "$sex" "$method" static
 done
 bash tools/char/n2/gpu.sh tools/char/n2/review.py -- "$sex" C motion
done
