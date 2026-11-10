#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Chờ RAM rảnh (CD6 đang chạy ma trận nặng) rồi chạy NIGHTFIX-1 bằng gpt-6-astra trong hộp cách ly apinew
L=${HPW_WORK}/phaseD/final_gate.log; D=${HPW_WORK}/phaseD/box
avail(){ hpw_sys free-mb 2>/dev/null | tr -d '\r'; }
echo "NIGHTFIX-1_WAIT_RAM $(date +%H:%M)" >> $L
while :; do a=$(avail); [ -n "$a" ] && [ "$a" -ge 6500 ] && break; sleep 60; done
echo "NIGHTFIX-1_START $(date +%H:%M) availMB=$a" >> $L
cd ${HPW_REPO} && node tools/ai/box_codex.mjs --repo ${HPW_WORK}/phaseC/wt --base tonghop --task-file $D/NIGHTFIX-1.md --tag NIGHTFIX-1 --model gpt-6-astra --effort max --timeout-min 240 --cpus 4 --memory 4g --exclude audit > $D/NIGHTFIX-1.log 2>&1
rc=$?; st=$(tail -c 4000 $D/NIGHTFIX-1.log | grep -oE '"ok":(true|false)' | tail -1)
echo "NIGHTFIX-1 BOX rc=$rc $st $(date +%H:%M)" >> $L
