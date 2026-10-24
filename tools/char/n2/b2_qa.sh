#!/usr/bin/env bash
set -euo pipefail
case "${1:-full}" in
  full) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n2/b2_preview.mjs ;;
  lite) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n2/b2_preview.mjs --no-video ;;
  pilot) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n2/b2_preview.mjs --pilot ;;
  *) exit 2 ;;
esac
