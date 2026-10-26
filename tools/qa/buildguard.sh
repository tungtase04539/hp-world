#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/buildguard-evidence
python -m http.server 11160 --bind 127.0.0.1 --directory "$out/solo" > "$out/solo-http.log" 2>&1 &
a=$!
python -m http.server 11161 --bind 127.0.0.1 --directory "$out/online" > "$out/online-http.log" 2>&1 &
b=$!
trap 'kill "$a" "$b" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$a" "$b"
node tools/qa/buildguard.mjs > "$out/smoke.log" 2>&1
