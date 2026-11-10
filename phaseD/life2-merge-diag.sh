source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
﻿#!/usr/bin/env bash
set -uo pipefail
cd ${HPW_WORK}/phaseC/wt
out=${HPW_WORK}/phaseD
python tools/qa/fixfeet_server.py 10068 > "$out/life2-merge-http.log" 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
sleep 2
failed=0
for quality in lite full; do
 node tools/qa/gpulock.mjs run -- node tools/diag.mjs --port 10068 --quality "$quality" > "$out/life2-merge-diag-$quality.log" 2>&1 || failed=1
done
exit "$failed"
