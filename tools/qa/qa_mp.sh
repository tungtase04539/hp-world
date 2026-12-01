#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/qa_mp_runner.mjs
