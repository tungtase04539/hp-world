#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-CONTENT
mkdir -p "$out"
port=${TOUR_HTTP_PORT:-11080}
if (echo >/dev/tcp/127.0.0.1/"$port") 2>/dev/null; then exit 1; fi
python tools/qa/fixfeet_server.py "$port" > "$out/http-$port.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
export HPW_FUNCTIONAL_ONLY=1
if [[ "${1:-}" == diag ]];then
 status=0
 for quality in lite full;do node tools/diag.mjs --port 11080 --quality "$quality" > "$out/diag-$quality.log" 2>&1 || status=1;done
 exit "$status"
fi
if [[ "${1:-}" == real ]];then
 shift
 node tools/qa/tour_content_real.mjs "$@" > "$out/real-browser.log" 2>&1
else
 node tools/qa/tour_content.mjs > "$out/browser.log" 2>&1
fi
