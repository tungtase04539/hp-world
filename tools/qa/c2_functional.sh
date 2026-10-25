#!/usr/bin/env bash
set -u
cd /c/Users/Admin/hp-world-work/phaseC/wt
out=../c2
python -m http.server 9950 --bind 127.0.0.1 > "$out/logs/http-functional.log" 2>&1 &
http_pid=$!
trap 'kill "$http_pid" 2>/dev/null || true' EXIT
sleep 2
run() { local name="$1"; shift; "$@" > "$out/logs/$name.log" 2>&1; echo "$?" > "$out/logs/$name.exit"; }
run diag-lite node tools/diag.mjs --port 9950 --quality lite
run diag-full node tools/diag.mjs --port 9950 --quality full
export HPW_PHONE_PORT=9950 HPW_PHONE_OUT=C:/Users/Admin/hp-world-work/phaseC/c2/phone HPW_PHONE_FUNCTIONAL=1
run phone node tools/qa/d15_phone.mjs
run reroute node tools/qa/d15_reroute.mjs
export HPW_PHONE_CLOSED=1
run reroute-stowed node tools/qa/d15_reroute.mjs
run tour node tools/tour.mjs --port 9950 --out ../c2/tour
run video node tools/qa/c2_video.mjs
