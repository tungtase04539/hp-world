#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 14h35: phần kiểm thứ 8 Q-ONLINE (hành trình online thật trên UI v3) chạy song song với 7 phần của ui3_run6.sh.
# Dùng chung thư mục ready/ (bộ gộp theo lô của run6 gộp nhánh) và go/; nếu run6 đã xong thì tự gộp.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; R=$U/ready; mkdir -p $G $R
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
merging() { hpw_sys count --type "bash" --match "merge_batch\.sh" | tr -d '\r'; }
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
mkb() { wt=$1; base=${2:-tonghop}
  if git show-ref --verify --quiet refs/heads/$wt; then
    [ -d $D/$wt ] || git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1
    (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q $base >/dev/null 2>&1)
  else git worktree add --no-checkout $D/$wt -b $wt $base >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt); fi; }
runjob() { tag=$1; wt=$2; ports=$3; tmo=$4; extra=$5; sec=${tag%-R*}; mkb $wt tonghop
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3, chạy SONG SONG với 7 phần kiểm khác — chỉ sửa đúng phạm vi; trước khi kết thúc chạy git merge tonghop rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; echo $wt > $R/$wt; }
selfmerge() { until inmain $1; do
    if [ -f $U/merge.stop ] && [ "$(merging)" = "0" ] && [ "$(git log --oneline tonghop..$1 | wc -l)" -gt 0 ]; then bash $D/merge_batch.sh QONL$(date +%H%M) 16790-16799 $1 >> $C/merge_QONL.log 2>&1; fi
    [ "$(git log --oneline tonghop..$1 | wc -l)" = "0" ] && break; sleep 60; done; }
echo "UI3_QONLINE_START $(date +%H:%M)" >> $L
p=Q-ONLINE; base=16700
for r in 1 2 3; do wt=u3-q-online-r$r
  runjob $p-R$r $wt $((base+r*20))-$((base+r*20+19)) 200 "Lượt kiểm $r. Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md của mọi việc UI3 trước đó (kể cả các lượt Q trước). SỬA mọi lỗi tìm được trong phạm vi rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
  s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R${r}_REPORT.md 2>/dev/null | tail -1); selfmerge $wt
  [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=$r" >> $L; break; }
  [ $r = 3 ] && echo "UI3_PART_GAVEUP $p" >> $L
done
echo "UI3_QONLINE_DONE" >> $L
