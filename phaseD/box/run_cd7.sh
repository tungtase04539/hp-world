#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# TRAFFIC-CD7: gpt-6-astra (apinew) trong hộp cách ly, nền CD5 059b1d70, đính kèm công cụ/bằng chứng CD6
L=${HPW_WORK}/phaseD/final_gate.log; D=${HPW_WORK}/phaseD/box
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
echo "TRAFFIC-CD7_WAIT_RAM $(date +%H:%M)" >> $L
while :; do a=$(avail); [ -n "$a" ] && [ "$a" -ge 9000 ] && break; sleep 60; done
echo "TRAFFIC-CD7_START $(date +%H:%M) availMB=$a" >> $L
cd ${HPW_REPO} && node tools/ai/box_codex.mjs --repo ${HPW_WORK}/phaseD/traffic-cd --base 059b1d70 --task-file $D/TRAFFIC-CD7.md --tag TRAFFIC-CD7 --model gpt-6-astra --effort max --timeout-min 240 --cpus 12 --memory 8g --work-mb 4096 --exclude audit --attach ${HPW_WORK}/box-attach/CD7 > $D/TRAFFIC-CD7.log 2>&1
rc=$?; st=$(tail -c 4000 $D/TRAFFIC-CD7.log | grep -oE '"ok":(true|false)' | tail -1)
echo "TRAFFIC-CD7 BOX rc=$rc $st $(date +%H:%M)" >> $L
