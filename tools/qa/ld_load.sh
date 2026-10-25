#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Invoke through: node tools/qa/gpulock.mjs run -- bash tools/qa/ld_load.sh ...
child=''
trap 'if [[ -n "$child" ]]; then kill "$child" 2>/dev/null || true; wait "$child" 2>/dev/null || true; fi' EXIT INT TERM
node tools/qa/ld_load.mjs "$@" &
child=$!
wait "$child"
child=''
