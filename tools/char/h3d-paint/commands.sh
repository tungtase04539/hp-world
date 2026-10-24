#!/usr/bin/env bash
# Run from char-n1 worktree, using Git Bash. Local artifacts stay outside Git.
set -euo pipefail
# CUDA/native extensions already built in 7f641e4. DO NOT rebuild for this continuation.
# STOPPED 2026-10-24: torch_cpu.dll 0xc0000005 during UNet loading;
# C: transiently fell to 25.55 GiB. Do not rerun inference until this is resolved.
# Commands below document the intended sequence, not a successful end-to-end run.
echo 'STOP: unresolved native CPU crash and disk-floor violation; see ../h3d/REVIEW_PAINT.md' >&2
exit 1
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/preflight.py
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/download.py
node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File tools/char/h3d-paint/run.ps1
for character in N1_Nam N1_Nu; do
  node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File tools/char/h3d-paint/export.ps1 -Character "$character"
done
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/compare.py
node tools/char/h3d-paint/preview.mjs
