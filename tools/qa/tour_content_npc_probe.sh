#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="$PWD/../tour/TOUR-CONTENT"
if (echo >/dev/tcp/127.0.0.1/11099) 2>/dev/null;then exit 1;fi
python tools/qa/fixfeet_server.py 11099 > "$out/npc-probe-http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
sleep 2
HPW_FUNCTIONAL_ONLY=1 node tools/qa/tour_content_npc_probe.mjs > "$out/npc-probe.log" 2>&1
