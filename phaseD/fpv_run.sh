#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h15: góc nhìn thứ nhất (chủ dự án: "phải làm thật cẩn thận") — dựng → soát/sửa → chơi thử độc lập + sửa → DỪNG (gộp ở bản cập nhật đầu tiên sau mở demo, Claude quyết)
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; F=$D/fpv; wt=d-fpv
git worktree add --no-checkout $D/$wt -b $wt tonghop >/dev/null 2>&1; (cd $D/$wt && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $wt)
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag FPV --timeout-min 360 --max-agents 4 --retries 3 --task-file $F/FPV.md > $F/FPV.run.json 2>&1
echo "FPV_BUILT $(grep -o '"ok":[a-z]*' $F/FPV.run.json | tail -1)"
bash $D/review_fix.sh $wt FPV fpv/FPV.md $F/FPV_REPORT.md gpt-6.1-sol gpt-6.1-sol 11120-11139
cat > $F/FPV_QA.md <<'EOT'
MODEL: gpt-6.1-sol · Worktree ${HPW_WORK}/phaseD/d-fpv (nhánh d-fpv) · cổng 11140–11159
VIỆC FPV-QA: CHƠI THỬ ĐỘC LẬP góc nhìn thứ nhất như người chơi khó tính (chủ dự án: "phải làm thật cẩn thận"). Đọc phaseD/fpv/FPV.md (yêu cầu) + FPV_REPORT.md + báo cáo soát R-FPV/F-FPV trong phaseD/.
Chơi 30 phút bằng trình duyệt thật (gpulock + .sh) trên PC + điện thoại giả lập: mọi ngữ cảnh ở mục 4 của FPV.md, góc hẹp/ngõ nhỏ/trong nhà, đổi chế độ liên tục, xe máy ở tốc độ cao, máy quay giới thiệu địa danh, hội thoại,
chụp ảnh, nhiều người (2 client). Tìm: xuyên mặt/tường, thấy bên trong đầu/tóc, rung/chóng mặt, mất điều khiển, kẹt pointer lock, tâm ngắm sai, nút cảm ứng chồng nhau, FPS tụt. Sửa mọi lỗi tìm thấy (test + commit),
ảnh trước/sau → phaseD/fpv/qa/. Báo cáo phaseD/fpv/FPV_QA_REPORT.md (dòng cuối "STATUS: SẴN-SÀNG-GỘP" hoặc "STATUS: CHƯA: <lý do>"). Luật: CLAUDE.md + KNOWLEDGE.md; không tạo tác tử con; không push/deploy. Trả lời ngắn.
EOT
node tools/ai/oa_codex_retry.mjs --cwd $D/$wt --tag FPV-QA --timeout-min 240 --max-agents 4 --retries 3 --task-file $F/FPV_QA.md > $F/FPV-QA.run.json 2>&1
echo "FPV_DONE $(grep -o 'STATUS: [^ ]*' $F/FPV_QA_REPORT.md 2>/dev/null | tail -1)"
