#!/usr/bin/env bash
set -euo pipefail
cd C:/Users/Admin/hp-world-work/rel/wt
mkdir -p ../qa/solo
python -m http.server 9663 --bind 127.0.0.1 --directory C:/Users/Admin/hp-world-work/rel/dist-solo > ../qa/solo/http.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
HPW_GPU=dgpu node tools/qa/solo_public.mjs
