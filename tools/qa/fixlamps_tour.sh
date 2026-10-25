#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/fix-lamps-ref/after"
python tools/qa/fixlamps_server.py 10088 > "$out/http-tour.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
node tools/tour.mjs --port 10088 --quality lite --out "$out/tour" > "$out/tour.log" 2>&1
