#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# approach_ok.sh — tự ghi "APPROACH_OK <ID>" vào final_gate.log khi (1) bản nháp đặc tả xong (HOSTQ_DONE SPEC_<ID> rc=0) VÀ
# (2) phaseD/jobs/APPROACH_<ID>.md đã chốt (có dòng "<!-- APPROACH_FINAL -->", do bước soát chéo Opus thêm vào cuối).
# Gỡ chờ cho SPECCHK_<ID> (AFTER='^APPROACH_OK <ID> ') mà không cần Claude thức dậy. (05/11/2026) Chạy nền: bash approach_ok.sh G3 G4 ...
PD=${HPW_WORK}/phaseD; L=$PD/final_gate.log
FIXED="$*"
# 06/11 (§8e #36): không đối số ⇒ chạy MÃI, mỗi vòng lấy danh sách từ việc SPECCHK còn chờ trong hàng host (AFTER='^APPROACH_OK <ID> ')
# — trước đây phải chạy tay theo từng ID nên đặc tả mới (G12c, R1) không bao giờ qua cổng. selfcheck canh tiến trình này.
while :; do
  if [ -n "$FIXED" ]; then IDS=$FIXED; else IDS=$(grep -hoE "^AFTER='\^APPROACH_OK [A-Za-z0-9]+ " $PD/jobs/queue/*.job 2>/dev/null | awk '{print $2}' | sort -u); fi
  left=0
  for id in $IDS; do
    grep -qE "^APPROACH_OK $id " $L && continue
    left=1
    f=$PD/jobs/APPROACH_$id.md
    [ -f "$f" ] && grep -q '<!-- APPROACH_FINAL -->' "$f" || continue
    # 06/11: chỉ qua khi nháp GO; NO-GO (vd G15 152≠151) phải chờ Opus sửa rồi ghi "SPEC_RESOLVED <ID>"
    grep -qE "^HOSTQ_DONE SPEC_$id rc=0 STATUS: GO|^SPEC_RESOLVED $id " $L || continue
    echo "APPROACH_OK $id $(date +%H:%M) (approach_ok.sh: nháp xong + hướng Opus đã chốt)" >> $L
  done
  [ $left = 0 ] && [ -n "$FIXED" ] && exit 0
  sleep 60
done
