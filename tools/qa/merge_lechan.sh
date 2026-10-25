#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/lechan-merge-logs"
mkdir -p "$out"
python tools/qa/fixfeet_server.py 9924 > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
export HPW_FUNCTIONAL_ONLY=1
for quality in full lite; do
  node tools/diag.mjs --port 9924 --quality "$quality" > "$out/diag-$quality.log" 2>&1
done
for quality in lite full; do
  node tools/qa/lc2_night.mjs --port 9924 --quality "$quality" --out "$out/lechan" > "$out/lechan-$quality.log" 2>&1
  node tools/qa/night_parks.mjs --port 9924 --quality "$quality" --out "$out/parks" > "$out/parks-$quality.log" 2>&1
done
