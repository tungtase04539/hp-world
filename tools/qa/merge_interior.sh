#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
node tools/qa/interior_runner.mjs
