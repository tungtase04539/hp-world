#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# vpssync2.sh — bản của vpssync.sh cho VPS2 (05/11/2026: EPYC 7J13 24 vCPU / 64 GB, 160.22.106.84:6032). Hàng laptop: queue-vps2/; dòng nhật ký gắn (vps2). Chạy nền: bash vpssync2.sh
# Mỗi 60 s:
#   1) đẩy mọi nhánh (trừ box/*) sang kho VPS (/srv/hp/repo) — base của việc (noibo, rv/*, fix/*) luôn mới;
#   2) chép final_gate.log của laptop sang VPS (final_gate.laptop.log) cho WAIT_LOG;
#   3) việc mới trong queue-vps/*.job (queue2 = hàng hộp laptop, 2 hộp, việc nặng CPU)
#      → chép spec (--task-file) + thư mục --attach, đổi đường dẫn laptop → VPS, đặt vào hàng VPS; bản laptop thành queue-vps/<job>.sent;
#   4) kéo trạng thái việc VPS (.running/.done/.rc) về queue-vps/ (đổi đường dẫn VPS → laptop) — advwatch đọc .done/.log ở đây;
#   5) việc VPS vừa xong: lấy nhánh box/* (không --force: nhánh trùng tên mà khác nội dung bị từ chối), kéo .log và thư mục lượt hộp
#      (hp-world-work/box/<lượt>, bằng chứng của relay = dữ liệu CHƯA TIN: chỉ nhận tệp thường/thư mục, không đường dẫn tuyệt đối/'..', không link);
#   6) nối các dòng mới của nhật ký VPS vào final_gate.log — dừng trước BOXQ_DONE của việc chưa kéo xong, để advwatch luôn thấy đủ tệp.
# Không gửi khoá nào ngoài kho khoá apinew (đã chép tay một lần), không chạy mã của hộp trên laptop.
set -o pipefail
H=160.22.106.84; PORT=6032; KEY=${HPW_SSH_KEY}
SSH=(ssh -p $PORT -i $KEY -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=30 root@$H)
W=${HPW_WORK}; WU=${HPW_WORK}; PD=$W/phaseD; L=$PD/final_gate.log
QV=$PD/box/queue-vps2; Q2=$PD/box/queue2; ST=$WU/phaseD/box/vpssync2.state; REPO=${HPW_REPO}   # 05/11: ST dạng /c/… vì tar của Git Bash hiểu "C:" là máy từ xa
VQ=/srv/hp/work/phaseD/box/queue; VL=/srv/hp/work/phaseD/final_gate.log
export GIT_SSH_COMMAND="ssh -p $PORT -i $KEY -o BatchMode=yes"; URL=ssh://root@$H/srv/hp/repo
mkdir -p $QV $ST; touch $ST/off
to_vps(){ sed -E -e "s#--repo [^ )]+#--repo /srv/hp/repo#g" -e "s#${HPW_WORK}/phaseC/wt#/srv/hp/repo#g" -e "s#${HPW_WORK}#/srv/hp/work#g" \
  -e 's/--cpus (9|[1-9][0-9])/--cpus 8/g' -e 's/^CPUS=(9|[1-9][0-9])$/CPUS=8/' \
  -e '/^ARGS=\(/{/box-attach\/primer/!s#\)[[:space:]]*$# --attach /srv/hp/work/box-attach/primer)#}'; }   # VPS có 8 lõi: docker từ chối --cpus > 8; 05/11: mọi việc kèm PRIMER
PRIMER=${HPW_WORK}/box-attach/primer   # 05/11: bản đồ dự án cho tác tử hộp (box_codex nhắc đọc trước khi có --attach …/primer)
to_lap(){ sed -e "s#/srv/hp/repo#${HPW_WORK}/phaseC/wt#g" -e "s#/srv/hp/work#${HPW_WORK}#g"; }
safe_tar(){ tar -tvf "$1" | awk '{ if (substr($1,1,1)!="-" && substr($1,1,1)!="d") bad=1; n=$NF; if (n ~ /^\// || n ~ /(^|\/)\.\.(\/|$)/) bad=1 } END { exit bad }'; }
send_paths(){ for p in "$@"; do rel=${p#$W/}; [ "$rel" = "$p" ] && { echo "VPS2_SKIP_PATH $p $(date +%H:%M)" >> $L; continue; }
  tar -cf - -C $WU "$rel" | "${SSH[@]}" "mkdir -p /srv/hp/work && tar -xf - -C /srv/hp/work --no-same-owner" || return 1; done; }
pull_done(){ # $1 = tên việc (NN-TAG)
  local b=$1
  "${SSH[@]}" "cat $VQ/$b.log" 2>/dev/null | to_lap > $QV/$b.log.tmp && mv $QV/$b.log.tmp $QV/$b.log
  git -C $REPO fetch -q $URL 'refs/heads/box/*:refs/heads/box/*' 2>>$ST/err.log
  local rd; rd=$(grep -oE "\"out\": \"${HPW_WORK}/box/[^\"/]+/out\"" $QV/$b.log | tail -1 | sed -E 's#.*/box/([^/]+)/out"#\1#')
  if [ -n "$rd" ] && [ ! -d $WU/box/$rd ]; then
    "${SSH[@]}" "tar --hard-dereference -cf - -C /srv/hp/work/box '$rd'" > $ST/run.tar && safe_tar $ST/run.tar && tar -xf $ST/run.tar -C $WU/box --no-same-owner --no-same-permissions \
      || { echo "VPS2_PULL_REFUSED $b $rd $(date +%H:%M)" >> $L; rm -rf "$WU/box/$rd"; }
    rm -f $ST/run.tar
  fi
  "${SSH[@]}" "cat $VQ/$b.rc" > $QV/$b.rc 2>/dev/null
  "${SSH[@]}" "cat $VQ/$b.done" | to_lap > $QV/$b.done.tmp && mv $QV/$b.done.tmp $QV/$b.done
}
echo "VPSSYNC_UP $(date +%H:%M)" >> $L
while :; do
  git -C $REPO push -q --force $URL 'refs/heads/*:refs/heads/*' '^refs/heads/box/*' 2>>$ST/err.log
  "${SSH[@]}" "cat > /srv/hp/work/phaseD/final_gate.laptop.log.tmp && mv /srv/hp/work/phaseD/final_gate.laptop.log.tmp /srv/hp/work/phaseD/final_gate.laptop.log" < $L
  for j in $QV/*.job; do   # 04/11 23h: hàng laptop (queue2) chạy lại 2 hộp — chỉ gửi queue-vps
    [ -e "$j" ] || continue; b=$(basename "$j")
    # 06/11 (§8e #46): việc thiếu NEED_MB/CPUS/ARGS ⇒ boxq trên VPS đổi thành .bad IM LẶNG (G3aFU nằm 8 giờ). Kiểm trước khi gửi.
    { grep -q '^NEED_MB=[0-9]' "$j" && grep -q '^CPUS=[0-9]' "$j" && grep -q '^ARGS=(' "$j"; } || { mv "$j" "$j.invalid"; echo "STALL jobinvalid $b: thiếu NEED_MB/CPUS/ARGS — bổ sung rồi đổi .invalid thành .job $(date +%H:%M)" >> $L; continue; }
    # 07/11 (§8e #55): --base box/<X> + --deps ⇒ box_codex từ chối (manifest nhánh relay không tin cậy). Dùng nền noibo + đính bản vá box/<X>.
    if grep -q -- "--base box/" "$j" && grep -qE -- "--deps (root|server|both)" "$j"; then mv "$j" "$j.invalid"; echo "STALL jobinvalid $b: --base box/* cùng --deps (deps-on-box-base) — đổi sang --base noibo + đính git diff của nhánh box làm bước 0 $(date +%H:%M)" >> $L; continue; fi
    tf=$(grep -oE -- '--task-file [^ )]+' "$j" | awk '{print $2}'); at=$(grep -oE -- '--attach [^ )]+' "$j" | awk '{print $2}')
    # 06/11 (§8e #30): việc có --base box/<X> (vòng sửa F của việc hộp) — nhánh box/* KHÔNG được đẩy theo vòng lặp (tránh đè nhánh VPS tự tạo),
    # nên VPS đích (nhất là khi overflow chuyển làn) không có nền ⇒ box_codex chết ngay "Needed a single revision" (E3bF, XB6F 05/11).
    # Đẩy đúng nhánh nền đó, KHÔNG --force (khác nội dung ⇒ từ chối, giữ việc lại và báo).
    bb=$(grep -oE -- '--base box/[^ )]+' "$j" | awk '{print $2}')
    if [ -n "$bb" ]; then
      if ! git -C $REPO rev-parse -q --verify "refs/heads/$bb" >/dev/null; then grep -q "^VPS_BASE_MISSING $b " $L || echo "VPS_BASE_MISSING $b $bb $(date +%H:%M)" >> $L; continue; fi
      git -C $REPO push -q $URL "refs/heads/$bb:refs/heads/$bb" 2>>$ST/err.log || { grep -q "^VPS_BASE_CONFLICT $b " $L || echo "VPS_BASE_CONFLICT $b $bb $(date +%H:%M)" >> $L; continue; }
    fi
    # 06/11 (§8e #31): sàn bộ nhớ ở RANH GIỚI gửi — việc do bộ soát (LLM) tự viết hoặc chép từ việc cũ vẫn mang --memory 6g (G3eFU5 rc=2 09:50)
    if grep -q -- '--assets lite' "$j" && grep -q -- '--deps' "$j"; then sed -i -E 's/--memory [56]g\b/--memory 6656m/; s/^NEED_MB=(5120|6144)$/NEED_MB=6656/' "$j"; fi
    # 06/11 (§8e #37): việc FU phải chờ gói cha GỘP (G4bFU chạy trước khi G4b vào noibo ⇒ BLOCKED, mất một lượt); bộ soát LLM hay để WAIT_LOG=''
    tg=$(grep -oE -- '--tag [A-Za-z0-9._-]+' "$j" | head -1 | awk '{print $2}')
    # + chờ "DEPS_OK <chính nó>" mà deps.json không có luật (G7FFU 15:22) cũng đổi sang chờ gộp cha
    if [ "${tg%FU}" != "$tg" ] && { ! grep -qE "^WAIT_LOG='[^']+'" "$j" || { grep -qE "^WAIT_LOG='\^DEPS_OK $tg '" "$j" && ! grep -q "\"$tg\":" $PD/deps.json; }; }; then sed -i '/^WAIT_LOG=/d' "$j"; echo "WAIT_LOG='^NOIBO_MERGED ${tg%FU} '" >> "$j"; fi
    send_paths $tf $at $PRIMER || { echo "VPS2_SEND_FAIL $b $(date +%H:%M)" >> $L; continue; }
    to_vps < "$j" | "${SSH[@]}" "cat > $VQ/$b.tmp && mv $VQ/$b.tmp $VQ/$b" && { cp "$j" "$QV/${b%.job}.sent"; rm -f "$j"; echo "VPS2_SENT $b $(date +%H:%M)" >> $L; }
  done
  # 07/11 (§8e #52): đặc tả sửa SAU khi gửi (REQUIRES của XB2b) — bản chép trên VPS vẫn cũ ⇒ cả hai hộp XB2b/XB2bB NO-GO sau 6 phút.
  # Việc đã gửi mà chưa xong: tệp đặc tả trên laptop khác lần chép trước (hoặc chưa có dấu) ⇒ chép lại lên VPS + ghi SPEC_RESYNC.
  mkdir -p $ST/specsha
  for s in $QV/*.sent; do [ -e "$s" ] || continue; sb=$(basename "$s" .sent); [ -e "$QV/$sb.done" ] && continue
    stf=$(grep -oE -- '--task-file [^ )]+' "$s" | awk '{print $2}'); [ -f "$stf" ] || continue
    sh1=$(sha1sum "$stf" | cut -c1-40); sk=$ST/specsha/$(basename "$stf").sha1
    if [ ! -e "$sk" ] || [ "$(cat "$sk")" != "$sh1" ]; then send_paths "$stf" && { [ -e "$sk" ] && echo "SPEC_RESYNC $sb $(basename "$stf") $(date +%H:%M)" >> $L; echo "$sh1" > "$sk"; }; fi
  done
  # trạng thái (.running/.done/.rc nhỏ) của hàng VPS
  st=$("${SSH[@]}" "cd $VQ && ls -1 *.running *.done 2>/dev/null")
  for f in $st; do
    b=${f%.*}
    case $f in
      *.running) [ -e $QV/$b.running ] || "${SSH[@]}" "cat $VQ/$f" | to_lap > $QV/$f ;;
      *.done) [ -e $QV/$b.done ] || { pull_done $b; rm -f $QV/$b.running; } ;;
    esac
  done
  # nhật ký VPS → laptop (dừng trước BOXQ_DONE của việc chưa kéo xong)
  off=$(cat $ST/off); off=${off:-0}
  "${SSH[@]}" "tail -n +$((off+1)) $VL" > $ST/new.log 2>/dev/null
  n=0; while IFS= read -r line; do
    # 05/11: rc=137 = Claude dừng tay (kill + xếp lại, .done đổi thành .killed-*) ⇒ không bao giờ có .done để kéo — cho qua, không chặn nhật ký
    if [[ $line =~ ^BOXQ_DONE\ ([^ ]+)\ rc=([0-9]+) ]] && [ "${BASH_REMATCH[2]}" != 137 ] && [ ! -e $QV/${BASH_REMATCH[1]}.done ]; then break; fi
    echo "${line% (vps)} (vps2)" >> $L; n=$((n+1))
  done < $ST/new.log
  echo $((off+n)) > $ST/off
  sleep 60
done
