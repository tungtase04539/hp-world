#!/usr/bin/env bash
set -euo pipefail
case "${1:-igpu}" in
  igpu) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n1int_ui.mjs --quality lite ;;
  dgpu) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n1int_ui.mjs --quality full ;;
  *) exit 2 ;;
esac
