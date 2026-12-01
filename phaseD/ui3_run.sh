#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 28/10: chủ dự án "Chốt logo phương án 3, triển khai vào game luôn" — UI v3 (ngày Phượng Hạ / đêm Cảng Đêm).
# CORE trước → gộp → PHONE-A, PHONE-B, HUD, OUT song song (mỗi cái gộp ngay khi xong) → QA lặp tối đa 3 lượt → UI3_GO.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; L=$D/final_gate.log; C=$D/c2; U=$D/ui3; mkdir -p $U
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
merge1() { [ "$(git log --oneline tonghop..$1 2>/dev/null | wc -l)" -gt 0 ] && bash $D/merge_batch.sh $2 $3 $1 >> $C/merge_$2.log 2>&1; git merge-base --is-ancestor $1 tonghop && echo "MERGED_$2" >> $L || echo "MERGE_MISSING_$2" >> $L; }
section() { awk -v h="## $1 " 'index($0,h)==1{f=1;print;next} /^## /{if(f)exit} f' $U/UI3_TASKS.md; }
job() { tag=$1; wt=$2; ports=$3; mports=$4; tmo=$5; sec=$6; extra=$7; mk $wt
  printf '%s\n%s\n%s\n%s\n' "MODEL: gpt-6.1-sol (suy luận cao) · BASE: tonghop mới nhất · Worktree $D/$wt (nhánh $wt) · cổng $ports" "VIỆC $tag. $extra" "$(cat $U/UI3_COMMON.md)" "$(section $sec)" > $U/$tag.md
  node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag $tag --timeout-min $tmo --max-agents 6 --retries 3 --task-file $U/$tag.md > $U/$tag.run.json 2>&1
  echo "$tag $(grep -o 'STATUS: [A-Z-]*' $U/${tag}_REPORT.md 2>/dev/null | tail -1) commits=$(git log --oneline tonghop..$wt | wc -l)" >> $L
  merge1 $wt $(echo $tag | tr -d '-') $mports; }
echo "UI3_START $(date +%H:%M) $(git log --oneline -1 tonghop)" >> $L
# 0. bản sửa vận hành (tmpfs YAML, scripts prod) vào tonghop
merge1 golive-prep GOLIVEPREP 15200-15209
# 1. nền tảng
job UI3-CORE ui3-core 15000-15019 15210-15219 240 UI3-CORE "Nền tảng UI v3: token, chế độ ngày/đêm, font, icon, thành phần, logo. Các việc sau (PHONE-A, PHONE-B, HUD, OUT) chạy SAU khi việc này gộp và dùng lại những gì bạn tạo — đặt tên rõ, ghi cách dùng vào KNOWLEDGE.md."
git merge-base --is-ancestor ui3-core tonghop || { echo "UI3_STOP core-not-merged" >> $L; exit 1; }
# 2. bốn mảng song song
job UI3-PHONE-A ui3-phone-a 15020-15039 15220-15229 240 UI3-PHONE-A "Điện thoại trong game: vỏ, màn chính, điều hướng, gộp app, 5 app. Chạy song song với PHONE-B (9 app còn lại), HUD và OUT — chỉ sửa phần của bạn." &
job UI3-PHONE-B ui3-phone-b 15040-15059 15230-15239 240 UI3-PHONE-B "Điện thoại trong game: 9 app còn lại. Chạy song song với PHONE-A (vỏ/màn chính/5 app), HUD và OUT — chỉ sửa phần của bạn." &
job UI3-HUD ui3-hud 15060-15079 15240-15249 240 UI3-HUD "HUD PC + cảm ứng + hội thoại + lái xe. Chạy song song với PHONE-A/B và OUT — không sửa điện thoại hay trang ngoài." &
job UI3-OUT ui3-out 15080-15099 15250-15259 240 UI3-OUT "Ngoài game: trang giới thiệu, tạo nhân vật, màn tải, hàng chờ, trang phụ. Chạy song song với PHONE-A/B và HUD." &
wait
echo "UI3_PARTS_MERGED $(git log --oneline -1 tonghop)" >> $L
# 3. kiểm tổng, lặp tới khi GO (tối đa 3)
for r in 1 2 3; do
  job UI3-QA$r ui3-qa$r 15100-15139 15260-15269 220 UI3-QA "Lượt kiểm tổng $r sau khi gộp đủ CORE/PHONE-A/PHONE-B/HUD/OUT. Đọc báo cáo ${HPW_WORK}/phaseD/ui3/UI3-*_REPORT.md (cả lượt QA trước nếu có). SỬA mọi sai khác/lỗi tìm được trên nhánh này rồi kiểm lại; chỉ ghi NO-GO cho lỗi thật chưa sửa kịp."
  s=$(grep -o 'STATUS: [A-Z-]*' $U/UI3-QA${r}_REPORT.md 2>/dev/null | tail -1)
  [ "$s" = "STATUS: GO" ] && { echo "UI3_GO round=$r $(git log --oneline -1 tonghop)" >> $L; break; }
done
echo "UI3_DONE" >> $L
