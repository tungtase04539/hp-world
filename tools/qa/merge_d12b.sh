#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export D12B_PORT=9834
export D12B_OUT="C:/Users/Admin/hp-world-work/phaseD/d12b-merge-logs"
python -m http.server "$D12B_PORT" --bind 127.0.0.1 > "$D12B_OUT/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for i in $(seq 1 20); do
 if curl -fsS "http://127.0.0.1:$D12B_PORT/" >/dev/null 2>&1; then break; fi
 sleep 1
done
if [[ "${1:-}" == "--hud-only" ]]; then
 node tools/qa/merge_d12b_browser.mjs > "$D12B_OUT/hud-browser.log" 2>&1
 exit "$?"
fi
node tools/diag.mjs --port "$D12B_PORT" --quality lite > "$D12B_OUT/diag-lite.log" 2>&1
node tools/diag.mjs --port "$D12B_PORT" --quality full > "$D12B_OUT/diag-full.log" 2>&1
node tools/qa/d12b_chat.mjs > "$D12B_OUT/chat.log" 2>&1
node tools/qa/merge_d12b_browser.mjs > "$D12B_OUT/hud-browser.log" 2>&1
