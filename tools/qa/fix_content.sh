#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
export HPW_GPU=igpu
node tools/qa/gpulock.mjs run -- node tools/qa/fix_content.mjs
