#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
HPW_GPU=igpu node tools/qa/gpulock.mjs run -- node tools/qa/ld_guide_browser.mjs
