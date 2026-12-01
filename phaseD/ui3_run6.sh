#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 13h45: chủ dự án lại "tăng tốc lên tối đa" — kiểm tổng tách 7 phần song song theo phạm vi tệp (thay 3 phần). Gộp theo lô giữ nguyên.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; R=$U/ready; mkdir -p $G $R; rm -f $G/* $U/merge.stop
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
merging() { hpw_sys count --type "bash" --match "merge_batch\.sh" | tr -d '\r'; }
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
mkb() { wt=$1; base=${2:-tonghop}
  if git show-ref --verify --quiet refs/heads/$wt; then
    [ -d $D/$wt ] || git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1
    (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q $base >/dev/null 2>&1)
  else git worktree add --no-checkout $D/$wt -b $wt $base >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt); fi; }
runjob() { tag=$1; wt=$2; ports=$3; tmo=$4; extra=$5; sec=${tag%-R*}; mkb $wt tonghop
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3, chạy SONG SONG với 6 phần kiểm khác — chỉ sửa đúng phạm vi tệp của bạn; trước khi kết thúc chạy git merge tonghop rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; echo $wt > $R/$wt; }
waitmain() { for b in "$@"; do until inmain $b; do sleep 60; done; done; }
echo "UI3_RUN6_START $(date +%H:%M)" >> $L
# 8 mảng + logo đã xong; lô gộp UI3B1 có thể đang chạy — điều phối bên dưới tự nhận nhánh nào còn thiếu
for b in u3-pshell u3-papps1 u3-papps2 u3-papps3 u3-papps4 u3-hpc u3-htouch u3-oall u3-brand; do inmain $b || echo $b > $R/$b; done
# điều phối gộp theo lô
( n=1; while true; do
    BRS=""; for f in $R/*; do [ -f "$f" ] || continue; b=$(cat $f); if inmain $b || [ "$(git log --oneline tonghop..$b | wc -l)" = "0" ]; then rm -f $f; else BRS="$BRS $b"; fi; done
    if [ -n "$BRS" ] && [ "$(merging)" = "0" ]; then n=$((n+1)); echo "UI3_BATCH$n start:$BRS" >> $L
      bash $D/merge_batch.sh UI3B$n $((15900+(n%9)*10))-$((15909+(n%9)*10)) $BRS >> $C/merge_UI3B$n.log 2>&1
      for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done; fi
    [ -f $U/merge.stop ] && [ -z "$BRS" ] && break; sleep 45; done ) &
MERGER=$!
# kiểm 7 phần song song, mỗi phần tự lặp tới GO (≤3 lượt)
qloop() { p=$1; base=$2; shift 2; waitmain "$@"; echo "UI3_QSTART $p $(date +%H:%M)" >> $L
  for r in 1 2 3; do wt=u3-$(echo $p | tr 'A-Z' 'a-z')-r$r
    runjob $p-R$r $wt $((base+r*20))-$((base+r*20+19)) 200 "Lượt kiểm $r. Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md của mọi việc UI3 trước đó (kể cả các lượt Q trước). SỬA mọi sai khác/lỗi tìm được trong phạm vi rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
    s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R${r}_REPORT.md 2>/dev/null | tail -1); waitmain $wt
    [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=$r" >> $L; return; }; done; echo "UI3_PART_GAVEUP $p" >> $L; }
P5="u3-pshell u3-papps1 u3-papps2 u3-papps3 u3-papps4"; H2="u3-hpc u3-htouch"; ALL="$P5 $H2 u3-oall u3-brand u3-tokens u3-icons u3-fonts"
qloop Q-PHONE-A 16000 $P5 &
qloop Q-PHONE-B 16100 $P5 &
qloop Q-PHONE-C 16200 $P5 &
qloop Q-HUD-PC 16300 $H2 &
qloop Q-HUD-TOUCH 16400 $H2 &
qloop Q-OUT 16500 u3-oall u3-brand &
qloop Q-GATES 16600 $ALL &
for j in $(jobs -p); do [ "$j" != "$MERGER" ] && wait $j; done
touch $U/merge.stop; wait $MERGER
[ "$(ls $G | wc -l)" -ge 7 ] && echo "UI3_GO $(git log --oneline -1 tonghop)" >> $L
echo "UI3_DONE" >> $L
