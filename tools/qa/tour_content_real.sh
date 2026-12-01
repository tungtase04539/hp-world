#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=../tour/TOUR-CONTENT
port=${TOUR_HTTP_PORT:-11080}
label=${TOUR_RUN_LABEL:-standalone}
if (echo >/dev/tcp/127.0.0.1/"$port") 2>/dev/null;then exit 1;fi
python tools/qa/fixfeet_server.py "$port" > "$out/http-$port.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
HPW_FUNCTIONAL_ONLY=1 node tools/qa/tour_content_real.mjs "$@" > "$out/real-$label.log" 2>&1
