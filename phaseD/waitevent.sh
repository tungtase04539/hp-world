#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# waitevent.sh — đánh thức Claude CHỈ khi có sự kiện cần xử lí (08/11/2026, tiết kiệm token: thay Monitor 30 phút phải nạp lại ~40 lần/ngày).
# Chạy như tác vụ nền (run_in_background): đọc final_gate.log từ vị trí lưu ở waker.off (dùng CHUNG với waker.sh — chỉ chạy MỘT trong hai),
# mỗi 60 s; có dòng khớp mẫu P của waker.sh ⇒ in các dòng đó (gom 90 s để không đánh thức lẻ tẻ), lưu vị trí, THOÁT (Claude được báo một lần).
# Không có gì ⇒ chạy mãi (không hết hạn). Một người đọc duy nhất: thoát ngay sau khi in ⇒ không mất dòng nào.
# Chống lặp (08/11 21h): depsd/stallwatch nhắc lại cùng một STALL mỗi giờ ⇒ bỏ dòng đã báo (so sau khi bỏ giờ ở cuối), nhớ trong waker.seen.
# EXTRA (tuỳ chọn): mẫu thêm cho lần chờ này, vd EXTRA='^ADV_DONE X0eS ' bash waitevent.sh
L=${HPW_WORK}/phaseD/final_gate.log; O=${HPW_WORK}/phaseD/waker.off
S=${HPW_WORK}/phaseD/waker.seen; touch $S
P=$(grep -m1 "^P=" ${HPW_WORK}/phaseD/waker.sh | sed -E "s/^P='(.*)'$/\1/")
[ -n "$EXTRA" ] && P="$P|$EXTRA"
key() { sed -E 's/ [0-9]{1,2}:[0-9]{2}( \([^)]*\))?$//; s/^(STALL [a-z0-9]+ [^:]*):.*/\1/'; }
n0=$(cat $O 2>/dev/null); [ -n "$n0" ] || n0=$(wc -l < $L)
while true; do
  n1=$(wc -l < $L)
  if [ $n1 -gt $n0 ]; then
    new=$(tail -n +$((n0+1)) $L | head -n $((n1-n0)) | grep -E "$P")
    fresh=""
    while IFS= read -r ln; do
      [ -n "$ln" ] || continue
      k=$(printf '%s\n' "$ln" | key)
      if ! grep -qxF "$k" $S; then fresh="$fresh$ln"$'\n'; echo "$k" >> $S; fi
    done <<< "$new"
    if [ -n "$fresh" ]; then
      sleep 90; n2=$(wc -l < $L)                       # gom các dòng đến liền nhau
      more=$(tail -n +$((n1+1)) $L | head -n $((n2-n1)) | grep -E "$P")
      printf '%s%s\n' "$fresh" "$more" | cut -c1-220
      echo $n2 > $O; exit 0
    fi
  fi
  n0=$n1; echo $n0 > $O
  tail -n 400 $S > $S.tmp && mv $S.tmp $S
  sleep 60
done
