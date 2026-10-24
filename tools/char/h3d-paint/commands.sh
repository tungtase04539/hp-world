#!/usr/bin/env bash
# Run from char-n1 worktree, using Git Bash. Local artifacts stay outside Git.
set -euo pipefail
# Setup (once): powershell.exe -NoProfile -File tools/char/h3d-paint/install-cuda.ps1
node tools/qa/gpulock.mjs run --gpu dgpu -- powershell.exe -NoProfile -File tools/char/h3d-paint/build.ps1
../h3d/venv/Scripts/python.exe tools/char/h3d-paint/preflight.py
# Paint generation and preview are gated on a successful native build and on
# enough disk for the complete pinned official Paint + delight checkpoint.
# No projection fallback is allowed to masquerade as a Paint result.
