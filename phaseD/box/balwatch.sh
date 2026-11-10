#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Canh TỔNG số dư mọi khoá apinew (kho .apinew/key + .apinew/keys/) mỗi 15 phút: < 150 USD → ghi APINEW_LOW (1 lần mỗi mốc); < 20 USD → tạo queue/PAUSE (nội dung "balance").
# Có tiền lại (≥ 50 USD, ví dụ chủ dự án nạp) → gỡ PAUSE do mình tạo và ghi APINEW_TOPUP.
# 06/11 (§8e #29): (a) báo theo GIỜ CÒN LẠI, không chỉ theo mốc 150 USD — tốc độ thật ~115–170 USD/giờ ⇒ 150 USD chỉ còn ~1 giờ để chủ dự án nạp;
# nay APINEW_LOW khi số dư / tốc độ 2 giờ gần nhất < LOW_H giờ (mặc định 8). (b) lowsent chỉ được đặt lại khi đã PAUSE ⇒ sau lần nạp 02:10 và gói
# 5000 lúc 08:00 không bao giờ báo lại; nay số dư TĂNG ≥ 100 USD giữa hai lần đọc = nạp ⇒ ghi APINEW_TOPUP, đặt lại lowsent, xoá lịch sử tốc độ.
L=${HPW_WORK}/phaseD/final_gate.log; Q=${HPW_WORK}/phaseD/box/queue
H=${HPW_WORK}/phaseD/box/balwatch.hist; LOW_H=${LOW_H:-8}
lowsent=0; paused=0; prev=
while :; do
  rem=$(node --import file:///${HPW_WORK}/astra-cmp/pin.mjs ${HPW_WORK}/astra-cmp/apinew_pool.mjs 2>/dev/null | grep -o '"remaining":[0-9.]*' | cut -d: -f2 | awk '{s+=$1} END {if (NR) printf "%d", s}')   # 01/11: TỔNG mọi khoá trong kho
  if [ -n "$rem" ]; then
    now=$(date +%s)
    if [ -n "$prev" ] && [ "$rem" -ge $((prev + 100)) ]; then echo "APINEW_TOPUP $(date +%H:%M) remaining=${rem} (trước ${prev})" >> $L; lowsent=0; : > $H; fi
    echo "$now $rem" >> $H; tail -n 9 $H > $H.tmp && mv $H.tmp $H   # 9 lần đọc × 15 phút = 2 giờ
    # tốc độ USD/giờ từ lần đọc cũ nhất trong cửa sổ (cần ≥ 45 phút) ⇒ giờ còn lại
    read -r rate left <<< "$(awk -v n=$now -v r=$rem 'NR==1{t0=$1;r0=$2} END{d=n-t0; if (d>=2700 && r0>r) {k=(r0-r)*3600/d; printf "%d %.1f", k, r/k} else print "0 -"}' $H)"
    if [ $lowsent = 0 ] && { [ "$rem" -lt 150 ] || { [ "$rate" -gt 0 ] && awk -v x="$left" -v h="$LOW_H" 'BEGIN{exit !(x<h)}'; }; }; then
      echo "APINEW_LOW $(date +%H:%M) remaining=${rem} USD ≈ ${left} giờ ở ${rate} USD/giờ (báo khi < ${LOW_H} giờ)" >> $L; lowsent=1; fi
    if [ "$rem" -lt 20 ] && [ $paused = 0 ]; then [ -e "$Q/PAUSE" ] || echo balance > "$Q/PAUSE"; echo "APINEW_LOW $(date +%H:%M) remaining=${rem} → PAUSE hàng hộp" >> $L; paused=1; fi
    if [ "$rem" -ge 50 ] && [ $paused = 1 ]; then [ "$(cat "$Q/PAUSE" 2>/dev/null)" = balance ] && rm -f -- "$Q/PAUSE"; echo "APINEW_TOPUP $(date +%H:%M) remaining=${rem}" >> $L; paused=0; lowsent=0; fi
    prev=$rem
  fi
  sleep 900
done
