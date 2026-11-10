#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10 11h35 (sửa: chờ C-TOKENS + C-ICONS THẬT SỰ gộp; nhánh mới tạo luôn là tổ tiên tonghop nên điều kiện cũ sai)
# 28/10 11h25: chủ dự án "tăng tốc lên, 9router có nhiều quota lắm" — chia nhỏ UI v3 để chạy song song tối đa.
# Pha 1: 4 việc nền tảng song song; Pha 2: 8 việc giao diện song song ngay khi C-TOKENS + C-ICONS đã gộp; Pha 3: 3 phần kiểm tổng song song, mỗi phần tự lặp tới GO (≤3 lượt).
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; G=$U/go; mkdir -p $G; rm -f $G/*
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$1 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $3 $1 >> $C/merge_$2.log 2>&1; git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS2.md; }
running() { hpw_sys count --type "bash" --match "$1" | tr -d '\r'; }
# job TAG worktree ports mergeports timeout extra
job() { tag=$1; wt=$2; ports=$3; mports=$4; tmo=$5; extra=$6; sec=${tag%-R*}; mk $wt
  printf '%s\n%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag (UI v3, chạy SONG SONG với nhiều việc khác — chỉ sửa đúng phạm vi của bạn; trước khi kết thúc chạy \`git merge tonghop\` để nhận phần các việc khác đã gộp rồi chạy lại test liên quan). $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" "Mục được nhắc (UI3-CORE/UI3-PHONE-A/…): đọc ở ${HPW_WORK}/phaseD/ui3/UI3_TASKS.md." > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 14 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
  merge1 $wt $(echo $tag | tr -d '-') $mports; }
echo "UI3_RUN3_START $(date +%H:%M)" >> $L
# Pha 1 (đang chạy sẵn từ ui3_run2 — chỉ chờ xong rồi ghi trạng thái + gộp)
agent_alive() { hpw_sys count --type "node" --match "--tag $1( |\$)" | tr -d '\r'; }
finish() { tag=$1; wt=$2; mports=$3; while [ "$(agent_alive $tag)" != "0" ]; do sleep 60; done
  s=$(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1); echo "$tag $s commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
  merge1 $wt $(echo $tag | tr -d '-') $mports; }
finish C-TOKENS u3-tokens 15210-15219 &
finish C-ICONS u3-icons 15220-15229 &
finish C-FONTS u3-fonts 15230-15239 &
finish C-BRAND u3-brand 15240-15249 &
until grep -q -E "^MERGED_CTOKENS|^MERGE_MISSING_CTOKENS" $L && grep -q -E "^MERGED_CICONS|^MERGE_MISSING_CICONS" $L; do sleep 60; done
grep -q -E "MERGE_MISSING_CTOKENS|MERGE_MISSING_CICONS" $L && { echo "UI3_STOP core-merge-missing" >> $L; exit 1; }
[ "$(git log --oneline tonghop..u3-tokens | wc -l)" = "0" ] && [ "$(git log --oneline u3-tokens~0 ^4fb24f50 | wc -l)" != "0" ] || { echo "UI3_STOP core-empty" >> $L; exit 1; }
echo "UI3_CORE_READY $(git log --oneline -1 tonghop)" >> $L
# Pha 2
X="C-TOKENS (token/theme/thành phần) và C-ICONS (icon) ĐÃ gộp vào tonghop — dùng chúng (đọc KNOWLEDGE.md mục UI v3). C-FONTS, C-BRAND có thể vẫn đang chạy: đừng làm phần của họ."
job P-SHELL u3-pshell 15100-15119 15300-15309 200 "$X" &
job P-APPS1 u3-papps1 15120-15139 15310-15319 200 "$X" &
job P-APPS2 u3-papps2 15140-15159 15320-15329 200 "$X" &
job P-APPS3 u3-papps3 15160-15179 15330-15339 200 "$X" &
job P-APPS4 u3-papps4 15180-15199 15340-15349 200 "$X" &
job H-PC u3-hpc 15400-15419 15350-15359 200 "$X" &
job H-TOUCH u3-htouch 15420-15439 15360-15369 200 "$X" &
job O-ALL u3-oall 15440-15459 15370-15379 200 "$X" &
wait
echo "UI3_PARTS_MERGED $(git log --oneline -1 tonghop)" >> $L
# Pha 3: 3 phần kiểm, mỗi phần tự lặp
qloop() { p=$1; base=$2; for r in 1 2 3; do
  job $p-R$r u3-$(echo $p | tr 'A-Z' 'a-z')-r$r $((base+r*20))-$((base+r*20+19)) $((15500+r*30+${3}))-$((15509+r*30+${3})) 200 "Lượt kiểm $r. Đọc ${HPW_WORK}/phaseD/ui3/*_REPORT.md của mọi việc UI3 trước đó. SỬA mọi sai khác/lỗi tìm được rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
  s=$(grep -o 'STATUS: [A-Z-]*' $U/$p-R${r}_REPORT.md 2>/dev/null | tail -1); [ "$s" = "STATUS: GO" ] && { touch $G/$p; echo "UI3_PART_GO $p round=$r" >> $L; return; }; done; echo "UI3_PART_GAVEUP $p" >> $L; }
qloop Q-PHONE 15600 0 & qloop Q-HUD 15700 10 & qloop Q-GLOBAL 15800 20 &
wait
[ -f $G/Q-PHONE ] && [ -f $G/Q-HUD ] && [ -f $G/Q-GLOBAL ] && echo "UI3_GO $(git log --oneline -1 tonghop)" >> $L
echo "UI3_DONE" >> $L
