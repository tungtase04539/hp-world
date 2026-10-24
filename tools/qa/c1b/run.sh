#!/usr/bin/env bash
set -euo pipefail
export HPW_GPU=dgpu
node tools/qa/c1b/browser_online_full.mjs full --human
