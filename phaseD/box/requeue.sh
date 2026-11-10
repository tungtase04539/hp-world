#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# requeue.sh <lane: vps|vps2> <jobbase…> — xếp lại việc hộp đã xong (rc≠0) trên VPS: đổi .done/.rc/.log thành .failed-<ngày giờ>.* ở CẢ VPS lẫn laptop,
# rồi chép .sent của laptop thành .job để vpssync gửi lại (vpssync tự đẩy nhánh nền box/* nếu cần). 06/11: gom thao tác tay hay lặp (§8e #22, #30).
set -u
PD=${HPW_WORK}/phaseD; K=${HPW_SSH_KEY}; L=$PD/final_gate.log; S=failed-$(date +%m%d%H%M)
case "$1" in
  vps)  QV=$PD/box/queue-vps;  SSH=(ssh -i $K -o BatchMode=yes -p 26266 root@103.161.17.27) ;;
  vps2) QV=$PD/box/queue-vps2; SSH=(ssh -i $K -o BatchMode=yes -p 6032 root@160.22.106.84) ;;
  *) echo "lane: vps|vps2"; exit 2 ;;
esac
shift
for b in "$@"; do
  [ -f "$QV/$b.sent" ] || { echo "$b: không có $QV/$b.sent — bỏ qua"; continue; }
  "${SSH[@]}" "cd /srv/hp/work/phaseD/box/queue && [ ! -e $b.running ] && for x in done rc log; do [ -e $b.\$x ] && mv $b.\$x $b.$S.\$x; done; true" || { echo "$b: ssh lỗi"; continue; }
  for x in done rc log; do [ -e "$QV/$b.$x" ] && mv "$QV/$b.$x" "$QV/$b.$S.$x"; done
  # 06/11 (§8e #45): lượt cũ có thể đã NHẬP nhánh box/<tag> dù rc≠0 ⇒ lượt mới chết "nhánh box/<tag> đã có". Đổi tên nhánh cũ ở cả VPS lẫn laptop.
  tg=$(grep -oE -- '--tag [A-Za-z0-9._-]+' "$QV/$b.sent" | head -1 | awk '{print $2}')
  if [ -n "$tg" ]; then
    "${SSH[@]}" "git -C /srv/hp/repo rev-parse -q --verify refs/heads/box/$tg >/dev/null && git -C /srv/hp/repo branch -m box/$tg box/$tg-$S && echo VPS:box/$tg→box/$tg-$S; true"
    git -C ${HPW_REPO} rev-parse -q --verify refs/heads/box/$tg >/dev/null && git -C ${HPW_REPO} branch -m box/$tg box/$tg-$S && echo "laptop: box/$tg → box/$tg-$S"
  fi
  grep -v '^# LANE:' "$QV/$b.sent" > "$QV/$b.job" && rm -f "$QV/$b.sent"
  echo "REQUEUED $b $1 $(date +%H:%M) (requeue.sh: bản cũ → .$S.*)" >> $L; echo "$b: xếp lại"
done
