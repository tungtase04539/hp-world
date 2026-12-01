#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${TAL_BAL_OUT:=C:/Users/Admin/hp-world-work/phaseD/tal-bal-evidence}"
export TAL_BAL_OUT
: "${TAL_BAL_GAME_ROOT:=$PWD}"
export TAL_BAL_GAME_ROOT
mkdir -p "$TAL_BAL_OUT"
server_pid=''
probe_pid=''
cleanup() {
  for p in "$probe_pid" "$server_pid"; do
    if [[ -n "$p" ]]; then
      # Only this wrapper's children and their Chrome descendants.
      winpid=$(ps -p "$p" 2>/dev/null | awk 'NR==2 {print $4}' || true)
      if [[ -n "$winpid" ]]; then MSYS_NO_PATHCONV=1 taskkill.exe /PID "$winpid" /T /F >/dev/null 2>&1 || true; fi
      kill "$p" 2>/dev/null || true
    fi
  done
}
trap cleanup EXIT INT TERM
python "$TAL_BAL_GAME_ROOT/tools/qa/fixfeet_server.py" 10470 > "$TAL_BAL_OUT/http.log" 2>&1 &
server_pid=$!
sleep 2
if ! kill -0 "$server_pid" 2>/dev/null; then
  echo 'BAL static listener failed; see http.log. No browser will be opened.' >&2
  exit 1
fi
for attempt in 1 2 3 4 5; do
  if curl --silent --fail http://127.0.0.1:10470/index.html >/dev/null; then break; fi
  if [[ "$attempt" == 5 ]]; then echo 'BAL static listener not ready' >&2; exit 1; fi
  sleep 1
done
status=0
if [[ "${TAL_BAL_CAPTURE_ONLY:-0}" != 1 ]]; then
for quality in lite full; do
  node tools/diag.mjs --port 10470 --quality "$quality" > "$TAL_BAL_OUT/diag-$quality.log" 2>&1 &
  probe_pid=$!
  wait "$probe_pid" || status=1
  probe_pid=''
done
fi
node tools/qa/tal_bal_capture.mjs > "$TAL_BAL_OUT/capture.log" 2>&1 &
probe_pid=$!
wait "$probe_pid" || status=1
probe_pid=''
exit "$status"
