#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GROUP_E2E_OUT="$PWD/phaseD/qa/ov7b/group"
export GROUP_E2E_PORT_BASE=12543
export GROUP_E2E_IMAGE=hp-ov7b:local
export GROUP_E2E_SKIP_BUILD=1
export GROUP_E2E_VOICE_MOUNT=1
bash tools/qa/group_e2e/run.sh
