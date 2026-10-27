#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export ONLINE_VERIFY_OUT="${ONLINE_VERIFY_OUT:-$PWD/phaseD/qa/ov8b/online}"
export ONLINE_VERIFY_PORT_BASE=13280
export ONLINE_VERIFY_PROJECT=hp-online-verify-ov8b
export ONLINE_VERIFY_IMAGE=hp-ov8b:local
export ONLINE_VERIFY_VOICE_MOUNT=1
export ONLINE_VERIFY_DIST=C:/Users/Admin/AppData/Local/Temp/hp-online-verify-phocang-ov8b
export ONLINE_VERIFY_BARE_URL=1
export ONLINE_VERIFY_LOST_REFRESH=1
bash tools/qa/online_verify.sh
