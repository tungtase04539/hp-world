#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out='C:/Users/Admin/hp-world-work/phaseD/merge-npc4prod-evidence'
mkdir -p "$out"
port=10570
if (echo >/dev/tcp/127.0.0.1/$port) 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
export HPW_FUNCTIONAL_ONLY=1 HPW_GPU=dgpu
failed=0
for quality in lite full; do
  node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
