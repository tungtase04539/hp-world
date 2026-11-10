#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# TRAFFIC-CD9 (bản c): như bản b + chờ cờ BOXFIX_HOLD (sửa hộp sau soát) được gỡ
L=${HPW_WORK}/phaseD/final_gate.log; D=${HPW_WORK}/phaseD/box
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
echo "TRAFFIC-CD9_WAIT $(date +%H:%M)" >> $L
while ! grep -q '^TRAFFIC-RELG STATUS' $L; do sleep 60; done
while [ -e ${HPW_WORK}/box/BOXFIX_HOLD ]; do sleep 60; done
while :; do a=$(avail); [ -n "$a" ] && [ "$a" -ge 9500 ] && break; sleep 60; done
X=""; grep -q "arg('assets'" ${HPW_REPO}/tools/ai/box_codex.mjs && X="--assets lite"
echo "TRAFFIC-CD9_START $(date +%H:%M) availMB=$a extra=[$X]" >> $L
cd ${HPW_REPO} && node tools/ai/box_codex.mjs --repo ${HPW_WORK}/phaseD/relg --base 86a1055e --task-file $D/TRAFFIC-CD9.md --tag TRAFFIC-CD9 --model gpt-6.1-sol --effort max --timeout-min 300 --cpus 12 --memory 8g --work-mb 4096 --exclude audit --attach ${HPW_WORK}/box-attach/CD9 $X > $D/TRAFFIC-CD9.log 2>&1
rc=$?; st=$(tail -c 4000 $D/TRAFFIC-CD9.log | grep -oE '"ok":(true|false)' | tail -1)
echo "TRAFFIC-CD9 BOX rc=$rc $st $(date +%H:%M)" >> $L
