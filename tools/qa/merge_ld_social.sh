#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export LD_SOCIAL_OUT='C:/Users/Admin/hp-world-work/phaseD/social-merge-logs'
export LD_SOCIAL_PORT=9964
export NODE_PATH="$PWD/tools/qa/node_modules"
mkdir -p "$LD_SOCIAL_OUT"
git rev-parse HEAD > "$LD_SOCIAL_OUT/checked-sha.txt"
python tools/qa/fixfeet_server.py "$LD_SOCIAL_PORT" > "$LD_SOCIAL_OUT/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
node tools/qa/ld_social_browser.mjs > "$LD_SOCIAL_OUT/browser.log" 2>&1
for quality in full lite; do
  node tools/diag.mjs --port "$LD_SOCIAL_PORT" --quality "$quality" > "$LD_SOCIAL_OUT/diag-$quality.log" 2>&1
done
