#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# openGame owns each GPU lease separately; never hold an outer lock over all tiers.
export HPW_GPU="${HPW_GPU:-dgpu}"
node tools/qa/perf_next.mjs
