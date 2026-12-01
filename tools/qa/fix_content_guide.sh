#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1 HPW_GPU=igpu
export HPW_GUIDE_PORT=10902 HPW_GUIDE_ALL_VIEWPORTS=1
export HPW_GUIDE_OUT=C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence/guide
node tools/qa/gpulock.mjs run -- node tools/qa/ld_guide_browser.mjs
