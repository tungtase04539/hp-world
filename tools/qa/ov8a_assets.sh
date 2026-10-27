#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
hp_out=C:/Users/Admin/hp-world-work/phaseD/qa/ov8a
hp_http_pid=''
trap 'if [[ -n "$hp_http_pid" ]]; then kill "$hp_http_pid" 2>/dev/null || true; wait "$hp_http_pid" 2>/dev/null || true; fi' EXIT INT TERM
for hp_site in phocang haiphong3d; do
 hp_dist="C:/Users/Admin/AppData/Local/Temp/hp-online-verify-${hp_site}-ov8a"
 python tools/qa/ov5_http.py 13243 "$hp_dist" > "$hp_out/scan-http-${hp_site}.log" 2>&1 &
 hp_http_pid=$!
 sleep 2
 kill -0 "$hp_http_pid"
 node tools/qa/fin_assets_scan.mjs "$hp_dist" 13243 "$hp_out/scan-${hp_site}.json"
 kill "$hp_http_pid"
 wait "$hp_http_pid" 2>/dev/null || true
 hp_http_pid=''
done
export ONLINE_VERIFY_OUT="$hp_out" ONLINE_VERIFY_IMAGE=hp-ov8a:local
export ONLINE_VERIFY_BUILD_FILE="$hp_out/build/build-ov8a.json"
node tools/qa/ov6_snapshot.mjs
