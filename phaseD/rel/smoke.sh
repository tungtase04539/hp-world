#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export HPW_FUNCTIONAL_ONLY=1 HPW_STORY2_SMOKE=1 HPW_STORY2_PORT=10620 HPW_QA_EXTRA='&assetsrc=pages'
for mode in ${HPW_REL_MODES:-solo online}; do
 export HPW_STORY2_ONLY=$mode
 dist=$(node -e "const b=require('./phaseD/rel/smoke/build.json');console.log(b.results.find(r=>r.project===(process.env.HPW_STORY2_ONLY==='solo'?'haiphong3d':'phocang')).out)")
 if [[ "$mode" == online ]]; then
  python phaseD/rel/qa_server.py "$dist" > "phaseD/rel/smoke/http-$mode.log" 2>&1 &
 else
  python -m http.server 10620 --bind 127.0.0.1 --directory "$dist" > "phaseD/rel/smoke/http-$mode.log" 2>&1 &
 fi
 pid=$!
 trap 'kill "$pid" 2>/dev/null || true' EXIT INT TERM
 sleep 2
 set +e
 node phaseD/rel/smoke.mjs > "phaseD/rel/smoke/browser-$mode.log" 2>&1
 result=$?
 set -e
 echo "$result" > "phaseD/rel/smoke/$mode.exit"
 if [[ "$result" != 0 ]]; then exit "$result"; fi
 kill "$pid" 2>/dev/null || true
 wait "$pid" 2>/dev/null || true
 trap - EXIT INT TERM
done
echo 0 > phaseD/rel/smoke/wrapper.exit
