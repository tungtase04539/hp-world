#!/usr/bin/env bash
set -euo pipefail
# One GPU lease for the whole batch; all Chrome/server teardown is in the runner.
case "${1:-all}" in
  dgpu-remote) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n1int_qa.mjs --quality full --remote-only ;;
  igpu-remote) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n1int_qa.mjs --quality lite --remote-only ;;
  dgpu) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n1int_qa.mjs --quality full ;;
  igpu) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n1int_qa.mjs --quality lite ;;
  dgpu-followup) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n1int_qa.mjs --quality full --followup ;;
  igpu-followup) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n1int_qa.mjs --quality lite --followup ;;
  dgpu-ui) node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/char/n1int_ui.mjs --quality full ;;
  igpu-ui) node tools/qa/gpulock.mjs run --gpu igpu -- node tools/char/n1int_ui.mjs --quality lite ;;
  all) bash tools/char/n1int_qa.sh dgpu; bash tools/char/n1int_qa.sh igpu ;;
  *) echo 'Usage: n1int_qa.sh [all|dgpu|igpu]' >&2; exit 2 ;;
esac
