#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/tal-b-evidence"
mkdir -p "$out"
python tools/qa/tal_b_server.py > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
node tools/qa/tal_b_game.mjs > "$out/game.log" 2>&1
