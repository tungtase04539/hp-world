#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
export HPW_LIFE_FORCE=1
bash tools/qa/life_review.sh
