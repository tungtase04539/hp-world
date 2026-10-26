#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/tour/TOUR-CAM
mkdir -p "$out"
port=11020
if [[ "${1:-}" == diag ]]; then port=11024; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http-$port.log" 2>&1 &
pid=$!
solo_pid=''
if [[ "${1:-}" != diag ]]; then
  python tools/qa/tour_camera_server.py > "$out/solo-http.log" 2>&1 &
  solo_pid=$!
fi
cleanup(){ kill "$pid" 2>/dev/null || true; if [[ -n "$solo_pid" ]]; then kill "$solo_pid" 2>/dev/null || true; fi; }
trap cleanup EXIT INT TERM
sleep 2
if [[ "${1:-}" == diag ]]; then
  status=0
  for quality in lite full; do
    node tools/diag.mjs --port "$port" --quality "$quality" > "$out/diag-$quality.log" 2>&1 || status=1
  done
  exit "$status"
fi
node tools/qa/tour_camera.mjs > "$out/browser.log" 2>&1
