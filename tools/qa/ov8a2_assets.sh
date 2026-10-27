#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2
for site in phocang haiphong3d; do
 dist="C:/Users/Admin/AppData/Local/Temp/hp-online-verify-$site-ov8a2"
 while [[ ! -f "$dist/index.html" ]]; do sleep 5; done
 python tools/qa/ov5_http.py 13278 "$dist" > "$out/scan-$site-http.log" 2>&1 &
 hp_http_pid=$!
 trap 'kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true' EXIT INT TERM
 sleep 2
 kill -0 "$hp_http_pid"
 node tools/qa/fin_assets_scan.mjs "$dist" 13278 "$out/scan-$site.json" > "$out/scan-$site.log" 2>&1
 kill "$hp_http_pid" 2>/dev/null || true
 wait "$hp_http_pid" 2>/dev/null || true
 trap - EXIT INT TERM
done
export ONLINE_VERIFY_OUT="$out" ONLINE_VERIFY_IMAGE=hp-ov8a2:local
export ONLINE_VERIFY_BUILD_FILE="$out/build/build-ov8a2.json"
node tools/qa/ov6_snapshot.mjs > "$out/product-equivalence.log" 2>&1
