#!/usr/bin/env bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
set -euo pipefail
port="${UI3B5_DIAG_PORT:-15954}"
out="${UI3B5_DIAG_OUT:-${HPW_WORK}/phaseD/ui3b5-diag-merged}"
mkdir -p "$out"
node "${HPW_WORK}/phaseD/ui3b5-serve.mjs" > "$out/http.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
sleep 2
kill -0 "$pid"
node "${HPW_WORK}/phaseC/wt/tools/diag.mjs" --port "$port" --quality lite > "$out/diag-lite.log" 2>&1
node "${HPW_WORK}/phaseC/wt/tools/diag.mjs" --port "$port" --quality full > "$out/diag-full.log" 2>&1