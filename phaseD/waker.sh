#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# waker.sh — bộ đánh thức gom của Claude (Monitor chạy lệnh này). 06/11 (§8e #38): vị trí đọc LƯU ở waker.off — trước đây mỗi lần đặt lại
# Monitor bắt đầu từ dòng hiện tại ⇒ mất các dòng ghi trong ≤ 10 phút cuối của lần trước (SPEC_R1 NO-GO 12:42 bị bỏ sót).
L=${HPW_WORK}/phaseD/final_gate.log; O=${HPW_WORK}/phaseD/waker.off
P='^(BOXQ_DONE|HOSTQ_DONE) \S+ rc=([2-9]|[1-9][0-9])|REFUSED|ADV_DONE \S+ rc=[1-9]|^STALL (specq|selfcheck|contract|logsync|9router|reject|boxfail|nobranch|maint|jobinvalid)|^VPS_BASE_|STATUS: NO-GO|^APINEW_LOW|^REDO_NEEDED |^BOXQ_BAD |^SERVER_(DOWN|UP) |^APINEW_FLOOR |^CI_(FAIL|FIXJOB|SKIP|GIVEUP|STILL) |^STALL ci '
n0=$(cat $O 2>/dev/null); [ -n "$n0" ] || n0=$(wc -l < $L)
# 07/11 (§8e #53): Monitor hết hạn KHÔNG giết tiến trình trên Windows ⇒ 38 vòng waker mồ côi chạy song song. Tự thoát sau ~30 phút.
END=$(( $(date +%s) + 1680 ))   # 08/11: thoát TRƯỚC khi Monitor 30 phút hết hạn ⇒ không đọc dòng nào sau khi không còn ai nghe (§8e #65)
while true; do
  [ $(date +%s) -ge $END ] && exit 0
  n1=$(wc -l < $L)
  if [ $n1 -gt $n0 ]; then tail -n +$((n0+1)) $L | head -n $((n1-n0)) | grep -E "$P" | cut -c1-200; n0=$n1; echo $n0 > $O; fi
  s=$(( END - $(date +%s) )); [ $s -gt 300 ] && s=300; [ $s -gt 0 ] && sleep $s
done
