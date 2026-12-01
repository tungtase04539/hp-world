#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# archive_to_mac.sh — chuyển tệp NẶNG + CŨ của jobs-out/ và box/ sang Mac Studio (~/hp-archive/<cùng đường dẫn>) để ổ C laptop không đầy
# (10/11/2026, chủ dự án duyệt: "sau có thể dùng lại hoặc kiểm tra lại … tất cả các ảnh nữa").
#  - Chỉ tệp > 200 KB và cũ hơn AGE_MIN phút (mặc định 2 ngày); báo cáo .md/.json nhỏ ở lại laptop (người soát/việc khác vẫn đọc được).
#  - Chỉ xoá bản laptop SAU KHI Mac xác nhận đủ số tệp + tổng byte; mỗi thư mục một dòng vào phaseD/archive/INDEX.tsv.
#  - Lấy lại: bash phaseD/archive_fetch.sh <đường dẫn tương đối, vd jobs-out/X0eS>.
W=${HPW_WORK}; IDX=$W/phaseD/archive/INDEX.tsv; AGE_MIN=${AGE_MIN:-2880}; L=$W/phaseD/final_gate.log
mkdir -p $W/phaseD/archive; [ -f $IDX ] || printf "ngay\tduong_dan\tso_tep\tbyte\tnoi_luu\n" > $IDX
cd $W || exit 1
tot_f=0; tot_b=0
for d in ${DIRS:-jobs-out/* box/*}; do
  [ -d "$d" ] || continue
  # giữ lại đầu vào mà việc sau còn đọc (đặc tả, host-inputs, kế hoạch, kiểm toán) và thư mục của việc còn chờ/chạy
  case "$d" in jobs-out/SPEC_*|jobs-out/SPECCHK_*|jobs-out/PLAN_*|jobs-out/AUDIT*|jobs-out/LMAUDIT*|jobs-out/OPS*|jobs-out/MACKIT*) continue;; esac
  t=${d#*/}; ls $W/phaseD/jobs/queue/ $W/phaseD/box/queue-vps/ $W/phaseD/box/queue-vps2/ 2>/dev/null | grep -qE "^[0-9a-z]+-${t}(c|F|B|FU)*\.(job|running|sent)$" && continue
  list=$(mktemp); find "$d" -type f -size +200k -mmin +$AGE_MIN > "$list" 2>/dev/null
  n=$(wc -l < "$list"); [ "$n" -gt 0 ] || { rm -f "$list"; continue; }
  bytes=$(tr '\n' '\0' < "$list" | xargs -0 stat -c %s | awk '{s+=$1} END{print s+0}')
  if ! tar  -cf - -T "$list" | ssh -o BatchMode=yes hp-mac 'mkdir -p ~/hp-archive && tar -xf - -C ~/hp-archive'; then echo "ARCHIVE_FAIL $d (tar/ssh)"; rm -f "$list"; continue; fi
  rb=$(sed 's#^#hp-archive/#' "$list" | ssh -o BatchMode=yes hp-mac 'cd ~ && tr "\n" "\0" | xargs -0 stat -f %z 2>/dev/null | awk "{s+=\$1;n++} END{print n+0, s+0}"')
  if [ "$rb" = "$n $bytes" ]; then
    tr '\n' '\0' < "$list" | xargs -0 rm -f
    printf "%s\t%s\t%s\t%s\thp-mac:~/hp-archive/%s\n" "$(date +%F_%H:%M)" "$d" "$n" "$bytes" "$d" >> $IDX
    tot_f=$((tot_f+n)); tot_b=$((tot_b+bytes))
  else echo "ARCHIVE_MISMATCH $d laptop=$n/$bytes mac=$rb — giữ nguyên bản laptop"; fi
  rm -f "$list"
done
echo "ARCHIVE_DONE chuyển $tot_f tệp, $((tot_b/1048576)) MB sang Mac ~/hp-archive (INDEX phaseD/archive/INDEX.tsv) $(date +%H:%M)" | tee -a $L
