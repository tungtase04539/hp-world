#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="C:/Users/Admin/hp-world-work/phaseD/talent/ui-evidence"
mkdir -p "$out"
python tools/qa/tal_ui_server.py > "$out/http.log" 2>&1 &
pid=$!
browserpid=""
cleanup(){
  if [[ -n "$browserpid" ]]; then kill "$browserpid" 2>/dev/null || true; wait "$browserpid" 2>/dev/null || true; fi
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
sleep 2
if [[ "${1:-all}" != "game" ]]; then
node tools/qa/tal_ui_browser.mjs > "$out/browser.log" 2>&1 &
browserpid=$!
wait "$browserpid"
browserpid=""
fi
node tools/qa/tal_ui_game.mjs > "$out/game.log" 2>&1 &
browserpid=$!
wait "$browserpid"
browserpid=""
