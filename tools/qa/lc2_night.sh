#!/usr/bin/env bash
set -euo pipefail
cd /c/Users/Admin/hp-world-work/phaseD/d-fixlc
out=/c/Users/Admin/hp-world-work/phaseD/fix-lc-ref/night
mkdir -p "$out"
for gpu in igpu dgpu; do
  for quality in full lite; do
    HPW_GPU="$gpu" node tools/qa/gpulock.mjs run --gpu "$gpu" -- node tools/qa/lc2_night.mjs --port 9920 --quality "$quality" --out "$out" > "$out/${gpu}-${quality}.log" 2>&1
  done
done
