#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p C:/Users/Admin/hp-world-work/phaseD/qa/ov5/voice
node tools/qa/ov5_voice.mjs > C:/Users/Admin/hp-world-work/phaseD/qa/ov5/voice/run.log 2>&1
