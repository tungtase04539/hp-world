#!/usr/bin/env bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
set -euo pipefail
cd "${HPW_WORK}/rel/dist-merge"
out="${HPW_WORK}/phaseD/fx-route-diag"
mkdir -p "$out"
python -m http.server 14320 --bind 127.0.0.1 > "$out/http-pages.log" 2>&1 &
pid=$!
cleanup(){ kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
for i in $(seq 1 50); do curl -fsS http://127.0.0.1:14320/index.html >/dev/null && break; sleep .2; done
node ${HPW_WORK}/phaseC/wt/tools/diag.mjs --port 14320 --quality lite > "$out/diag-lite.log" 2>&1
node ${HPW_WORK}/phaseC/wt/tools/diag.mjs --port 14320 --quality full > "$out/diag-full.log" 2>&1