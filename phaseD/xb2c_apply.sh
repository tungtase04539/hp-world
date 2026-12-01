#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# Apply step XB2cHFUFU: merge + backlog + log lines
cd ${HPW_WORK}/phaseD || exit 1
OUT=xb2c_merge.out
exec >"$OUT" 2>&1
for i in $(seq 1 120); do mkdir noibo.lockdir 2>/dev/null && break; sleep 30; done
echo "lock taken"
cd noibo
git status --short | head -5
git merge --no-ff box/XB2cHFUFU -m "merge(XB2cHFUFU): làm cứng đo sáng T3 + chẩn đoán cache vào noibo (báo cáo NO-GO một phần, còn backlog)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>" | tail -15
echo "merge rc=${PIPESTATUS[0]}"
git diff --name-only --diff-filter=U
SHA=$(git rev-parse --short HEAD)
echo "HEAD=$SHA"
cd ..
rmdir noibo.lockdir
echo "NOIBO_MERGED XB2cHFUFU $SHA $(date +%H:%M)" >> final_gate.log
cat >> jobs/BACKLOG_FU.md <<'EOF'
- XB2cHFUFU: T3 ROI — đo độ chói T3 ON/OFF tại C2_night 19:30 (shopsLeft/signsLeft/shopsRight/signsRight, cổng ON>=0.8xOFF) bằng GPU thật qua gpulock; in uSignGlow/material key T3; điền bảng báo cáo (đang 'pending'); nếu ROI <0.8 sửa đường biển hiệu của kit T3, không đổi độ sáng toàn cục.
- XB2cHFUFU: branch r2 — chạy lần lặp OFF thứ 2 của nhánh để hoàn tất so sánh flag-off identity (mới có r1; C4_night lệch 1 điểm ảnh [2,2,4], giữ tuỳ chọn nhiễu --allow-swiftshader-c4-noise mặc định TẮT).
- XB2cHFUFU: cache timeout cause — phân tích nguyên nhân timeout cache (lát rảnh) + thử tải lần 2 sau streaming; mới chỉ thêm sự kiện chẩn đoán trong cache.js.
- XB2cHFUFU: tests + report — liệt kê test theo tên, chạy world-health 40 phút trên hp-box:2, secscan nhánh, rồi đổi STATUS khỏi NO-GO trong docs/XB2cHFU_REPORT.md.
EOF
echo "| 09/11 | C: gộp box/XB2cHFUFU vào noibo ($SHA), không FU mới (độ sâu FU đã 2) | Không hồi quy; phần làm cứng (ENV skip, undoSignFace, log URL) đạt; T3 ROI, r2, nguyên nhân cache, báo cáo đầy đủ chưa xong → 4 dòng BACKLOG_FU.md; máy treo nên chưa chạy test/ảnh GPU, dựa vào noibo CI sau gộp |" >> jobs/QUYET_DINH_DEM.md
echo DONE
