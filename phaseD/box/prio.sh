#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# prio.sh <tag:prio> … — đưa việc đường găng lên đầu hàng hộp VPS (06/11, §8e #43). boxq-vps.sh duyệt `ls *.job | sort` (so CHỮ) nên "09-…FU"
# chạy trước, "98-XB2a" chạy sau "253-G5g". Đổi tên việc CHƯA chạy thành "<prio>-<tag>" (prio 3 chữ số, vd 001) ở CẢ VPS (.job) lẫn laptop (.sent),
# ghi dòng PRIO. Không đụng việc đang chạy/đã xong. Chạy selfcheck sau khi dùng.
set -u
PD=${HPW_WORK}/phaseD; K=${HPW_SSH_KEY}; L=$PD/final_gate.log
for arg in "$@"; do
  tag=${arg%%:*}; p=${arg##*:}
  for lane in vps vps2; do
    if [ $lane = vps ]; then QV=$PD/box/queue-vps; SSH=(ssh -i $K -o BatchMode=yes -p 26266 root@103.161.17.27); else QV=$PD/box/queue-vps2; SSH=(ssh -i $K -o BatchMode=yes -p 6032 root@160.22.106.84); fi
    for s in $QV/*-$tag.sent; do
      [ -f "$s" ] || continue; b=$(basename "$s" .sent); [ "$b" = "$p-$tag" ] && continue
      [[ "$b" =~ ^[0-9]+[a-z0-9]*-$tag$ ]] || continue
      [ -e $QV/$b.done ] || [ -e $QV/$b.running ] && continue
      nb="$p-$tag"
      if "${SSH[@]}" "cd /srv/hp/work/phaseD/box/queue && [ -f $b.job ] && [ ! -e $b.running ] && [ ! -e $nb.job ] && mv $b.job $nb.job"; then
        mv "$s" "$QV/$nb.sent"; echo "PRIO $b -> $nb ($lane) $(date +%H:%M) (prio.sh)" >> $L; echo "$lane: $b -> $nb"
      else echo "$lane: $b bỏ qua (đang chạy/không có .job trên VPS)"; fi
    done
  done
done
