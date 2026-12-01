#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
if [[ "${1:-}" == '--print-root' ]]; then
  git rev-parse --show-toplevel
  git rev-parse HEAD
  exit 0
fi
export LD_SOCIAL_SHA="$(git rev-parse HEAD)"
export LD_SOCIAL_OUT='C:/Users/Admin/hp-world-work/phaseD/ld/evidence-social'
export LD_SOCIAL_PORT=9960
mkdir -p "$LD_SOCIAL_OUT"
if [[ "${1:-}" == '--tour' ]]; then
  printf '%s\n' "$LD_SOCIAL_SHA" > "$LD_SOCIAL_OUT/tour-checked-sha.txt"
  export NODE_PATH='C:/Users/Admin/hp-world/tools/qa/node_modules'
  python -m http.server 9962 --bind 127.0.0.1 --directory "$LD_SOCIAL_OUT/pages-dist" > "$LD_SOCIAL_OUT/tour-http.log" 2>&1 &
  tourserver=$!
  trap 'kill "$tourserver" 2>/dev/null || true' EXIT
  node tools/tour.mjs --port 9962 --quality lite --out "$LD_SOCIAL_OUT/tour" > "$LD_SOCIAL_OUT/tour.log" 2>&1
  exit
fi
printf '%s\n' "$LD_SOCIAL_SHA" > "$LD_SOCIAL_OUT/checked-sha.txt"
python -m http.server "$LD_SOCIAL_PORT" --bind 127.0.0.1 --directory "$PWD" > "$LD_SOCIAL_OUT/http.log" 2>&1 &
server=$!
distserver=''
cleanup(){ kill "$server" 2>/dev/null || true; if [[ -n "$distserver" ]]; then kill "$distserver" 2>/dev/null || true; fi; }
trap cleanup EXIT
node tools/qa/ld_social_browser.mjs > "$LD_SOCIAL_OUT/browser.log" 2>&1
export NODE_PATH='C:/Users/Admin/hp-world/tools/qa/node_modules'
export HPW_NO_DEPLOY=1
node tools/build_pages.mjs --out "$LD_SOCIAL_OUT/pages-dist" --json > "$LD_SOCIAL_OUT/build-pages.log" 2>&1
python -m http.server 9961 --bind 127.0.0.1 --directory "$LD_SOCIAL_OUT/pages-dist" > "$LD_SOCIAL_OUT/dist-http.log" 2>&1 &
distserver=$!
node tools/diag.mjs --port 9961 --quality full > "$LD_SOCIAL_OUT/diag-full.log" 2>&1
node tools/diag.mjs --port 9961 --quality lite > "$LD_SOCIAL_OUT/diag-lite.log" 2>&1
