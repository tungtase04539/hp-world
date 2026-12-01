#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 12h10: chủ dự án "tăng tốc, 9router có nhiều quota" (+2 tài khoản). Không chờ gộp chính thức token/icon (mỗi lần gộp ~25 phút, xếp hàng):
# Pha 2 chạy NGAY trên nhánh nền u3-base = tonghop + u3-tokens + u3-icons (gộp sạch, đã kiểm merge-tree). Các lệnh gộp CTOKENS/CICONS/CFONTS đang xếp hàng vẫn tự chạy.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; mkdir -p $G; rm -f $G/*
merge1() { [ "$(git log --oneline tonghop..$1 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $3 $1 >> $C/merge_$2.log 2>&1; git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
agent_alive() { hpw_sys count --type "node" --match "--tag $1( |\$)" | tr -d '\r'; }
# worktree từ BASE (mặc định tonghop); nhánh đã có thì gộp BASE vào
mkb() { wt=$1; base=${2:-tonghop}
  if git show-ref --verify --quiet refs/heads/$wt; then
    [ -d $D/$wt ] || git worktree add --no-checkout $D/$wt $wt >/dev/null 2>&1
    (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt && git merge --no-edit -q $base >/dev/null 2>&1)
  else
    git worktree add --no-checkout $D/$wt -b $wt $base >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
  fi; }
job() { tag=$1; wt=$2; ports=$3; mports=$4; tmo=$5; extra=$6; base=${7:-tonghop}; sec=${tag%-R*}; mkb $wt $base
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: $base · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3, chạy SONG SONG với nhiều việc khác — chỉ sửa đúng phạm vi của bạn; trước khi kết thúc chạy \`git merge tonghop\` để nhận phần các việc khác đã gộp rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
  merge1 $wt $(echo $tag | tr -d '-') $mports; }
echo "UI3_RUN4_START $(date +%H:%M)" >> $L
# nhánh nền u3-base
mkb u3-base tonghop; (cd $D/u3-base && git merge --no-edit -q u3-tokens && git merge --no-edit -q u3-icons) || { echo "UI3_STOP base-merge-failed" >> $L; exit 1; }
echo "UI3_BASE_READY $(git log --oneline -1 u3-base)" >> $L
# logo vẫn đang chạy: chờ xong rồi ghi + gộp
( while [ "$(agent_alive C-BRAND)" != "0" ]; do sleep 60; done
  s=$(grep -o 'STATUS: [A-Z-]*' $U/C-BRAND_REPORT.md 2>/dev/null | tail -1); echo "C-BRAND $s commits=$(git log --oneline tonghop..u3-brand | wc -l)" >> $L
  merge1 u3-brand CBRAND 15240-15249 ) &
# Pha 2
X="Token/theme/thành phần (C-TOKENS) và icon (C-ICONS) ĐÃ có trong nhánh của bạn (nền u3-base) — dùng chúng (đọc KNOWLEDGE.md mục UI v3 + css/ui3/, js/ui3/, assets/ui3/). Font (C-FONTS) đã ở tonghop; logo (C-BRAND) có thể vẫn đang chạy: đừng làm phần của họ."
job P-SHELL u3-pshell 15100-15119 15300-15309 200 "$X" u3-base &
job P-APPS1 u3-papps1 15120-15139 15310-15319 200 "$X" u3-base &
job P-APPS2 u3-papps2 15140-15159 15320-15329 200 "$X" u3-base &
job P-APPS3 u3-papps3 15160-15179 15330-15339 200 "$X" u3-base &
job P-APPS4 u3-papps4 15180-15199 15340-15349 200 "$X" u3-base &
job H-PC u3-hpc 15400-15419 15350-15359 200 "$X" u3-base &
job H-TOUCH u3-htouch 15420-15439 15360-15369 200 "$X" u3-base &
job O-ALL u3-oall 15440-15459 15370-15379 200 "$X" u3-base &
wait
for b in u3-tokens u3-icons u3-fonts u3-brand; do until git merge-base --is-ancestor $b tonghop 2>/dev/null; do sleep 60; done; done
echo "UI3_PARTS_MERGED $(git log --oneline -1 tonghop)" >> $L
# Pha 3: 3 phần kiểm, mỗi phần tự lặp tới GO
qloop() { p=$1; base=$2; for r in 1 2 3; do
  job $p-R$r u3-$(echo $p | tr 'A-Z' 'a-z')-r$r $((base+r*20))-$((base+r*20+19)) $((15500+r*30+$3))-$((15509+r*30+$3)) 200 "Lượt kiểm $r. Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md của mọi việc UI3 trước đó. SỬA mọi sai khác/lỗi tìm được rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
  s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R${r}_REPORT.md 2>/dev/null | tail -1); [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=$r" >> $L; return; }; done; echo "UI3_PART_GAVEUP $p" >> $L; }
qloop Q-PHONE 15600 0 & qloop Q-HUD 15700 10 & qloop Q-GLOBAL 15800 20 &
wait
[ -f $G/Q-PHONE ] && [ -f $G/Q-HUD ] && [ -f $G/Q-GLOBAL ] && echo "UI3_GO $(git log --oneline -1 tonghop)" >> $L
echo "UI3_DONE" >> $L
