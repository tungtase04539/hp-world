#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence
python tools/qa/fixfeet_server.py 10901 > "$out/game-server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
export HPW_FUNCTIONAL_ONLY=1
export HPW_GPU=igpu
node tools/qa/gpulock.mjs run -- node tools/qa/fix_content_game.mjs
