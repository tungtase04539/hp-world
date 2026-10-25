#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/ld/guide_review"
cli="${LD_GUIDE_LIGHTHOUSE_CLI:-C:/Users/Admin/AppData/Local/Temp/ld-guide-lighthouse/node_modules/lighthouse/cli/index.js}"
test -f "$cli"
if (echo >/dev/tcp/127.0.0.1/10121) 2>/dev/null; then echo 'port 10121 in use' >&2; exit 1; fi
python -m http.server 10121 --bind 127.0.0.1 > "$out/lighthouse-server.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$server_pid"
HPW_GPU=igpu node tools/qa/gpulock.mjs run -- node "$cli" \
  http://127.0.0.1:10121/cam-nang/ \
  --chrome-path="C:/Program Files/Google/Chrome/Application/chrome.exe" \
  --chrome-flags='--headless --no-sandbox --disable-dev-shm-usage --force_low_power_gpu --hpw-slot=igpu' \
  --only-categories=performance,accessibility,best-practices \
  --output=json --output-path="$out/lighthouse-mobile.json" --quiet
