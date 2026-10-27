#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-$PWD/phaseD/qa/ov7b/online}"
export ONLINE_VERIFY_PORT_BASE=12540
export ONLINE_VERIFY_PROJECT=hp-online-verify-ov7b
export ONLINE_VERIFY_IMAGE=hp-ov7b:local
export ONLINE_VERIFY_VOICE_MOUNT=1
export ONLINE_VERIFY_DIST=C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov7b
export ONLINE_VERIFY_BARE_URL=1
export ONLINE_VERIFY_LOST_REFRESH=1
if [[ "${OV7B_QUEUE_ONLY:-0}" == 1 ]]; then
  node tools/qa/online_verify_compose.mjs
else
  bash tools/qa/online_verify.sh
fi
