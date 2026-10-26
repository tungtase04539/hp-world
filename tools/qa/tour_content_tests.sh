#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
out=${TOUR_QA_OUT:-../tour/TOUR-CONTENT}
mkdir -p "$out"
export HPW_FUNCTIONAL_ONLY=1
hook=$(cygpath -m "$PWD/tools/qa/tour_content_ports.mjs")
export NODE_OPTIONS="${NODE_OPTIONS:-} --import=file:///$hook"
if [[ "${1:-}" == server ]];then
 npm --prefix server test > "$out/server.log" 2>&1
 rc=$?;echo "$rc" > "$out/server.exit";exit "$rc"
fi
node --test tests/pages/*.test.mjs tests/wave7*.test.mjs > "$out/pages-wave7.log" 2>&1
pages_rc=$?
echo "$pages_rc" > "$out/pages-wave7.exit"
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs > "$out/net.log" 2>&1
net_rc=$?
echo "$net_rc" > "$out/net.exit"
if (( pages_rc != 0 || net_rc != 0 )); then exit 1; fi
