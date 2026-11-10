#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# advwatch_restart_idle.sh — khởi động lại advwatch (nạp mã mới) CHỈ khi không còn lượt soát nào chạy (bài học 05/11: khởi động lại giữa lúc soát
# ⇒ lượt soát chết, state/<tag>.running mồ côi). Chờ advreview/state/*.running rỗng 2 lần liền (cách 60 s), dừng các advwatch theo PID đúng,
# rồi chạy MỘT advwatch --n 8 ở tiền cảnh (tác vụ nền giữ nó). 06/11/2026.
ST=${HPW_WORK}/advreview/state; L=${HPW_WORK}/phaseD/final_gate.log
idle=0
while [ $idle -lt 2 ]; do
  if ls $ST/*.running >/dev/null 2>&1; then idle=0; else idle=$((idle+1)); fi
  sleep 60
done
hpw_sys kill-match --type "node" --match "advwatch\.mjs"
echo "ADVWATCH_RESTART $(date +%H:%M) (rảnh soát — nạp mã mới: giữ MODEL/CODEX khi chạy tiếp)" >> $L
cd ${HPW_WORK}/advreview && exec node advwatch.mjs --n 8
