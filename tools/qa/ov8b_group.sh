#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GROUP_E2E_OUT="${GROUP_E2E_OUT:-$PWD/phaseD/qa/ov8b/group}"
export GROUP_E2E_PORT_BASE=13284
export GROUP_E2E_IMAGE=hp-ov8b:local
export GROUP_E2E_SKIP_BUILD=1
export GROUP_E2E_VOICE_MOUNT=1
bash tools/qa/group_e2e/run.sh
