#!/usr/bin/env bash
set -euo pipefail
sexes=("$@")
if (( ${#sexes[@]} == 0 )); then sexes=(male female); fi
for sex in "${sexes[@]}"; do
 [[ "$sex" == male || "$sex" == female ]] || exit 2
 bash tools/char/n2/gpu.sh tools/char/n2/review.py -- "$sex" C motion
done
