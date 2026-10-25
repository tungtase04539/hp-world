#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
failed=0
bash tools/qa/d16_final.sh || failed=1
bash tools/qa/d16_stress.sh || failed=1
bash tools/qa/d16_closeups.sh || failed=1
exit "$failed"
