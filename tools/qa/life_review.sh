#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_LIFE_FORCE=1
if [ "${1:-}" = "capture" ]; then export HPW_LIFE_CAPTURE_ONLY=1; fi
bash tools/qa/life.sh
