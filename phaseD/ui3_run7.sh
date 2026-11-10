#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 16h30: lượt 1 xong (6/8 GO). Không chờ hàng gộp (lô UI3B2 đã ~1 giờ): lượt 2 của Q-PHONE-A/B chạy NGAY trên nhánh tích hợp cục bộ
# u3-int2 = tonghop + gates/out/phone-c/hud-pc/phone-a/phone-b lượt 1 (gộp sạch); hud-touch + online có xung đột nhỏ → để tác tử gộp xử lý ở lô sau.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; R=$U/ready; mkdir -p $G $R; rm -f $U/merge.stop
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
merging() { hpw_sys count --type "bash" --match "merge_batch\.sh" | tr -d '\r'; }
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
mkb() { wt=$1; base=${2:-tonghop}
  if git show-ref --verify --quiet refs/heads/$wt; then
    [ -d $D/$wt ] || git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1
    (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q $base >/dev/null 2>&1)
  else git worktree add --no-checkout $D/$wt -b $wt $base >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt); fi; }
runjob() { tag=$1; wt=$2; ports=$3; tmo=$4; extra=$5; base=${6:-tonghop}; sec=${tag%-R*}; mkb $wt $base
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: $base · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3; chỉ sửa đúng phạm vi tệp; trước khi kết thúc chạy git merge tonghop rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; echo $wt > $R/$wt; }
waitmain() { for b in "$@"; do until inmain $b; do sleep 60; done; done; }
echo "UI3_RUN7_START $(date +%H:%M) base u3-int2=$(git rev-parse --short u3-int2)" >> $L
# hàng gộp: mọi nhánh lượt 1 chưa vào tonghop
for b in u3-q-out-r1 u3-q-phone-c-r1 u3-q-online-r1 u3-q-hud-pc-r1 u3-q-hud-touch-r1 u3-q-phone-a-r1 u3-q-phone-b-r1 u3-q-gates-r1; do inmain $b || echo $b > $R/$b; done
( n=2; while true; do
    BRS=""; for f in $R/*; do [ -f "$f" ] || continue; b=$(cat $f); if inmain $b || [ "$(git log --oneline tonghop..$b | wc -l)" = "0" ]; then rm -f $f; else BRS="$BRS $b"; fi; done
    if [ -n "$BRS" ] && [ "$(merging)" = "0" ]; then n=$((n+1)); echo "UI3_BATCH$n start:$BRS" >> $L
      bash $D/merge_batch.sh UI3B$n $((15900+(n%9)*10))-$((15909+(n%9)*10)) $BRS >> $C/merge_UI3B$n.log 2>&1
      for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done; fi
    [ -f $U/merge.stop ] && [ -z "$BRS" ] && break; sleep 45; done ) &
MERGER=$!
# phần đã GO lượt 1: đánh dấu khi nhánh đã vào tonghop
mark() { p=$1; wt=$2; waitmain $wt; touch $G/$p; echo "UI3_PART_GO $p round=1" >> $L; [ $p = Q-ONLINE ] && echo "UI3_QONLINE_DONE" >> $L; }
mark Q-OUT u3-q-out-r1 & mark Q-PHONE-C u3-q-phone-c-r1 & mark Q-ONLINE u3-q-online-r1 & mark Q-HUD-PC u3-q-hud-pc-r1 & mark Q-HUD-TOUCH u3-q-hud-touch-r1 &
# lượt 2 (và 3 nếu cần) cho 2 phần điện thoại
q23() { p=$1; base=$2; lp=$(echo $p | tr 'A-Z' 'a-z')
  runjob $p-R2 u3-$lp-r2 $((base+40))-$((base+59)) 200 "Lượt kiểm 2. Nền u3-int2 đã có bản sửa lượt 1 của gates/out/phone-c/hud-pc/phone-a/phone-b (hud-touch + online sẽ tới qua tonghop). Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md (đặc biệt $p-R1_REPORT.md và CLAUDE-REVIEW-*). SỬA hết mục còn lệch rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp." u3-int2
  s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R2_REPORT.md 2>/dev/null | tail -1); waitmain u3-$lp-r2
  [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=2" >> $L; return; }
  runjob $p-R3 u3-$lp-r3 $((base+60))-$((base+79)) 200 "Lượt kiểm 3 (cuối). Đọc $p-R2_REPORT.md và các báo cáo UI3. SỬA mục còn lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
  s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R3_REPORT.md 2>/dev/null | tail -1); waitmain u3-$lp-r3
  [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=3" >> $L; return; }; echo "UI3_PART_GAVEUP $p" >> $L; }
q23 Q-PHONE-A 16000 & q23 Q-PHONE-B 16100 &
for j in $(jobs -p); do [ "$j" != "$MERGER" ] && wait $j; done
touch $U/merge.stop; wait $MERGER
[ "$(ls $G | wc -l)" -ge 8 ] && echo "UI3_GO $(git log --oneline -1 tonghop)" >> $L
grep -q "^UI3_QONLINE_DONE" $L || echo "UI3_QONLINE_DONE" >> $L
echo "UI3_DONE" >> $L
