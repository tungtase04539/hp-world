#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export FINAL_REG1_OUT="${FINAL_REG1_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/final-reg1}"
export HPW_GPU="${HPW_GPU:-dgpu}"
case "${1:-}" in
 group|scan) node tools/qa/gpulock.mjs run -- node tools/qa/final_reg1.mjs "$1" ;;
 build|gates|pc) node tools/qa/final_reg1.mjs "$1" ;;
 *) echo 'Expected build, gates, pc, group, or scan' >&2; exit 2 ;;
esac
