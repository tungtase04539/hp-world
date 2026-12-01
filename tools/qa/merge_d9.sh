#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.."
logdir="C:/Users/Admin/hp-world-work/phaseD/d9-merge-logs"
result=0
bash tools/qa/d9.sh > "$logdir/browser-diag.log" 2>&1 || result=1
bash tools/qa/d9_solo.sh > "$logdir/solo-browser.log" 2>&1 || result=1
printf "MERGE_D9_EXIT=%s\n" "$result" > "$logdir/qa-exit.log"
exit "$result"
