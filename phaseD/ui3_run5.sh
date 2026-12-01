#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 12h15: chủ dự án "tăng tốc lên tối đa". Nút thắt = gộp tuần tự (~25 phút/nhánh). Đổi sang:
#  - GỘP THEO LÔ: điều phối gộp mọi nhánh đã xong vào MỘT lần merge_batch, lặp tới hết.
#  - KIỂM THEO MẢNG: Q-PHONE chạy khi 5 nhánh điện thoại đã vào tonghop; Q-HUD khi 2 nhánh HUD vào; Q-GLOBAL khi tất cả vào.
# Các tác tử P-*/H-*/O-ALL/C-BRAND đang chạy sẵn (từ ui3_run4) — chỉ chờ chúng xong.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; R=$U/ready; mkdir -p $G $R; rm -f $G/*
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
agent_alive() { hpw_sys count --type "node" --match "--tag $1( |\$)" | tr -d '\r'; }
merging() { hpw_sys count --type "bash" --match "merge_batch\.sh" | tr -d '\r'; }
inmain() { git merge-base --is-ancestor $1 tonghop 2>/dev/null; }
mkb() { wt=$1; base=${2:-tonghop}
  if git show-ref --verify --quiet refs/heads/$wt; then
    [ -d $D/$wt ] || git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1
    (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q $base >/dev/null 2>&1)
  else git worktree add --no-checkout $D/$wt -b $wt $base >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt); fi; }
# chờ một tác tử đang chạy xong → ghi trạng thái → đánh dấu sẵn sàng gộp
await() { tag=$1; wt=$2; while [ "$(agent_alive $tag)" != "0" ]; do sleep 60; done
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; echo $wt > $R/$wt; }
# chạy một việc mới (kiểm) → đánh dấu sẵn sàng gộp
runjob() { tag=$1; wt=$2; ports=$3; tmo=$4; extra=$5; sec=${tag%-R*}; mkb $wt tonghop
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3, chạy SONG SONG với các việc khác — chỉ sửa đúng phạm vi; trước khi kết thúc \`git merge tonghop\` rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L; echo $wt > $R/$wt; }
waitmain() { for b in "$@"; do until inmain $b; do sleep 60; done; done; }
rm -f $U/merge.stop $R/*
echo "UI3_RUN5_START $(date +%H:%M)" >> $L
# 1) chờ các tác tử đang chạy
for p in "P-SHELL u3-pshell" "P-APPS1 u3-papps1" "P-APPS2 u3-papps2" "P-APPS3 u3-papps3" "P-APPS4 u3-papps4" "H-PC u3-hpc" "H-TOUCH u3-htouch" "O-ALL u3-oall" "C-BRAND u3-brand"; do set -- $p; await $1 $2 & done
# 2) điều phối gộp theo lô (chạy nền tới khi hết việc)
( n=0; while true; do
    BRS=""; for f in $R/*; do [ -f "$f" ] || continue; b=$(cat $f); if inmain $b || [ "$(git log --oneline tonghop..$b | wc -l)" = "0" ]; then rm -f $f; else BRS="$BRS $b"; fi; done
    if [ -n "$BRS" ] && [ "$(merging)" = "0" ]; then n=$((n+1)); echo "UI3_BATCH$n start:$BRS" >> $L
      bash $D/merge_batch.sh UI3B$n $((15900+n*10))-$((15909+n*10)) $BRS >> $C/merge_UI3B$n.log 2>&1
      for b in $BRS; do inmain $b && echo "MERGED_$b" >> $L || echo "MERGE_MISSING_$b" >> $L; done; fi
    [ -f $U/merge.stop ] && [ -z "$BRS" ] && break; sleep 45; done ) &
MERGER=$!
# 3) kiểm theo mảng, mỗi phần tự lặp tới GO (≤3 lượt); lượt sau chờ lượt trước đã vào tonghop
qloop() { p=$1; base=$2; shift 2; waitmain "$@"; echo "UI3_QSTART $p $(date +%H:%M)" >> $L
  for r in 1 2 3; do wt=u3-$(echo $p | tr 'A-Z' 'a-z')-r$r
    runjob $p-R$r $wt $((base+r*20))-$((base+r*20+19)) 200 "Lượt kiểm $r. Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md của mọi việc UI3 trước đó. SỬA mọi sai khác/lỗi tìm được rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
    s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R${r}_REPORT.md 2>/dev/null | tail -1); waitmain $wt
    [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=$r" >> $L; return; }; done; echo "UI3_PART_GAVEUP $p" >> $L; }
qloop Q-PHONE 15600 u3-pshell u3-papps1 u3-papps2 u3-papps3 u3-papps4 &
qloop Q-HUD 15700 u3-hpc u3-htouch &
qloop Q-GLOBAL 15800 u3-pshell u3-papps1 u3-papps2 u3-papps3 u3-papps4 u3-hpc u3-htouch u3-oall u3-brand u3-tokens u3-icons u3-fonts &
wait $(jobs -p | grep -v "^$MERGER$")
touch $U/merge.stop; wait $MERGER
[ -f $G/Q-PHONE ] && [ -f $G/Q-HUD ] && [ -f $G/Q-GLOBAL ] && echo "UI3_GO $(git log --oneline -1 tonghop)" >> $L
echo "UI3_DONE" >> $L
