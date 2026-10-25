#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export TAL_ROLES_OUT="${TAL_ROLES_OUT:-C:/Users/Admin/hp-world-work/phaseD/talent/roles-evidence}"
mkdir -p "$TAL_ROLES_OUT"
python tools/qa/fixfeet_server.py 10440 > "$TAL_ROLES_OUT/http.log" 2>&1 &
roles_http=$!
trap 'kill "$roles_http" 2>/dev/null || true' EXIT INT TERM
node tools/qa/tal_roles_browser.mjs
