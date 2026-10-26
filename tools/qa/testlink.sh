#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1
export TESTLINK_OUT="${TESTLINK_OUT:-C:/Users/Admin/hp-world-work/phaseD/rel/testlink-evidence}"
mkdir -p "$TESTLINK_OUT"
node tools/qa/testlink_browser.mjs > "$TESTLINK_OUT/browser.log" 2>&1
