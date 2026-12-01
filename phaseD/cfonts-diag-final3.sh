#!/usr/bin/env bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
set -uo pipefail
cd "${HPW_WORK}/phaseC/wt"
out="${HPW_WORK}/phaseD/cfonts-diag-final3"
mkdir -p "$out"
status=0
HPW_QA_EXTRA='&assetsrc=pages' node tools/diag.mjs --port 15230 --quality lite --software >"$out/diag-lite.log" 2>&1 || status=1
HPW_QA_EXTRA='&assetsrc=pages' node tools/diag.mjs --port 15230 --quality full --software >"$out/diag-full.log" 2>&1 || status=1
printf 'status=%s\n' "$status" >"$out/status.txt"
exit "$status"