#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
dist="${HPW_NPC4_DIST:-C:/Users/Admin/AppData/Local/Temp/npc4prod-pages}"
port="${HPW_NPC4_PORT:-10560}"
python -m http.server "$port" --bind 127.0.0.1 --directory "$dist" > /tmp/npc4prod_http.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
sleep 1
HPW_GPU="${HPW_GPU:-dgpu}" node tools/qa/gpulock.mjs run -- node tools/qa/npc4prod_smoke.mjs
HPW_GPU="${HPW_GPU:-dgpu}" node tools/qa/gpulock.mjs run -- node tools/qa/npc4prod_fallback.mjs
HPW_GPU="${HPW_GPU:-dgpu}" node tools/qa/gpulock.mjs run -- node tools/qa/npc4prod_perf.mjs
node tools/qa/npc4prod_index.mjs
