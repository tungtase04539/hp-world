#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-C:/Users/Admin/hp-world-work/phaseD/qa/ov5/voice}"
mkdir -p "$ONLINE_VERIFY_OUT"
node tools/qa/ov5_voice.mjs > "$ONLINE_VERIFY_OUT/run.log" 2>&1
