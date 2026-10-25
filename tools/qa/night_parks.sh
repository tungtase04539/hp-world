#!/usr/bin/env bash
set -euo pipefail
cd /c/Users/Admin/hp-world-work/phaseD/d-fixlc
out=/c/Users/Admin/hp-world-work/phaseD/night-parks
mkdir -p "$out"
server_pid=
if ! curl -fsS -o /dev/null http://127.0.0.1:9920/index.html; then
  python ../fix-lc-ref/serve.py --port 9920 > "$out/server.log" 2>&1 &
  server_pid=$!
  sleep 1
fi
trap 'if [[ -n "$server_pid" ]]; then kill "$server_pid" 2>/dev/null || true; fi' EXIT
for quality in full lite; do
  HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- \
    node tools/qa/night_parks.mjs --port 9920 --quality "$quality" --out "$out" \
    > "$out/$quality.log" 2>&1
done
