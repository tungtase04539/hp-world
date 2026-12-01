#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${TAL_GROUP_QA_OUT:-C:/Users/Admin/hp-world-work/phaseD/talent/impl/GROUP/evidence}"
mkdir -p "$out"
python -u tools/qa/tal_group_server.py > "$out/http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
if [[ "${HPW_GROUP_SESSION_ONLY:-0}" == "1" ]]; then
  node tools/qa/tal_group_session.mjs
else
  node tools/qa/tal_group_browser.mjs
fi
