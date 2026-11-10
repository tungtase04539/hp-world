#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# NIGHTFIX-2: vòng sửa sau kiểm độc lập NIGHTFIX-1 (gpt-6-astra, apinew, hộp cách ly), nền box/NIGHTFIX-1 1b0ed963
L=${HPW_WORK}/phaseD/final_gate.log; D=${HPW_WORK}/phaseD/box
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
echo "NIGHTFIX-2_WAIT_RAM $(date +%H:%M)" >> $L
while :; do a=$(avail); [ -n "$a" ] && [ "$a" -ge 5500 ] && break; sleep 60; done
echo "NIGHTFIX-2_START $(date +%H:%M) availMB=$a" >> $L
cd ${HPW_REPO} && node tools/ai/box_codex.mjs --repo ${HPW_WORK}/phaseC/wt --base 1b0ed963 --task-file $D/NIGHTFIX-2.md --tag NIGHTFIX-2 --model gpt-6-astra --effort max --timeout-min 90 --cpus 4 --memory 3g --exclude audit > $D/NIGHTFIX-2.log 2>&1
rc=$?; st=$(tail -c 4000 $D/NIGHTFIX-2.log | grep -oE '"ok":(true|false)' | tail -1)
echo "NIGHTFIX-2 BOX rc=$rc $st $(date +%H:%M)" >> $L
