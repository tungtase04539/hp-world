#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10: sau TAL-SPEC → mọi việc TAL_* chạy SONG SONG (không gộp lẻ) → gộp chung vào d-talent → SOÁT MỘT LẦN toàn hệ → sửa → gộp tonghop.
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; T=$D/talent
until grep -q TAL_SPEC_DONE $T/talent_run.log 2>/dev/null; do sleep 60; done
git worktree add --no-checkout $D/d-talent -b d-talent tonghop >/dev/null 2>&1; (cd $D/d-talent && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q d-talent)
BRS=""
for f in $T/TAL_*.md; do b=$(basename $f .md); [ "$b" = "TAL_SPEC" ] && continue; code=${b#TAL_}; lc=$(echo $code | tr A-Z_ a-z-); wt=d-tal-$lc; BRS="$BRS $wt"
  ( git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
    node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag TAL-$code --timeout-min 360 --max-agents 4 --retries 3 --task-file $f > $T/TAL-$code.run.json 2>&1
    echo "BUILT TAL-$code $(grep -o '"ok":[a-z]*' $T/TAL-$code.run.json | tail -1)" ) &
done
wait
echo "ALL_TAL_BUILT:$BRS"
cat > $T/TAL_INTEGRATE.md <<EOT
VIỆC (gpt-6.1-sol) TAL-INTEGRATE: GHÉP HỆ THIÊN PHÚ. Worktree ${HPW_WORK}/phaseD/d-talent (nhánh d-talent từ tonghop). Gộp lần lượt các nhánh:$BRS (git merge --no-ff), giải xung đột theo
phaseD/talent/TALENT_SPEC.md + TALENT_API.md (hợp đồng chung), nối các phần cho chạy trọn: cấp nhân vật → điểm → cây (8 nhánh, trần, đổi bằng tiền game + chờ 7 ngày) → hiệu ứng → vai độc quyền đỉnh nhánh → nhóm/Hội đủ vai → thi đấu
chia bảng → nhập môn (Linh "thử việc", chọn nhánh đầu) + chương 1–6 mở nhánh → app điện thoại "Thiên phú" + hồ sơ/biểu tượng vai. Kiểm: node --check; tests/pages + wave7; tests/net; npm test máy chủ (chỉ SO-9); test của từng việc;
e2e trình duyệt (gpulock + .sh, cổng 10480–10489): người mới đi nhập môn → chọn nhánh → lên cấp → cộng điểm → thấy hiệu ứng → đổi thiên phú (chờ) → nhóm 2 người đủ vai nhận thưởng → thi đấu đúng bảng; solo công khai; diag lite + full
0 lỗi JS. Không đo hiệu năng. Luật: CLAUDE.md + KNOWLEDGE.md; chủ dự án đã duyệt; không tạo tác tử con; không push/phát hành; mỗi gói 1 commit. Báo cáo phaseD/talent/TAL_INTEGRATE_REPORT.md.
EOT
node tools/ai/oa_codex_retry.mjs --cwd $D/d-talent --tag TAL-INTEGRATE --timeout-min 300 --max-agents 4 --retries 3 --task-file $T/TAL_INTEGRATE.md > $T/TAL-INTEGRATE.run.json 2>&1
bash $D/review_fix.sh d-talent TALENT talent/TAL_INTEGRATE.md $T/TAL_INTEGRATE_REPORT.md gpt-6.1-sol gpt-6.1-sol 10480-10489
bash $D/merge.sh d-talent TALENT 10480-10489
echo TALENT_DONE; touch $D/TALENT.done
