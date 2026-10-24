#!/usr/bin/env bash
# Run from char-n1 worktree, using Git Bash. Local artifacts stay outside Git.
set -euo pipefail
# CUDA/native extensions already built in 7f641e4. DO NOT rebuild for this continuation.
# Existing checkpoint only: no download or rebuild. External guard checks every 2s,
# stops at available commit <4 GiB or free C: <38 GiB. Review paint-guard.json.
node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File tools/char/h3d-paint/run.ps1
for character in N1_Nam N1_Nu; do
  node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File tools/char/h3d-paint/export.ps1 -Character "$character"
done
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/validate.py
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/compare.py
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/h3d-paint/preview.mjs
