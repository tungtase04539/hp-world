#!/bin/bash
source "${HPW_ENV_SH:-$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/env.sh}" || exit 1
[ "${BASH_VERSINFO[0]}" -ge 4 ] || exec "$HPW_BASH" "$0" "$@"
# 26/10 ~10h: chủ dự án đổi truyện chính → CHUYẾN LÀM QUEN PHỐ CẢNG. 4 gói tính năng song song → (chờ kịch bản Claude + MERGED_FIXGO) → CONTENT ghép + nội dung → soát/sửa → gộp → TOUR.done
cd ${HPW_REPO}
D=${HPW_WORK}/phaseD; T=$D/tour; L=$D/final_gate.log
mk() { git worktree add --no-checkout $D/$1 -b $1 tonghop >/dev/null 2>&1; (cd $D/$1 && git sparse-checkout set --no-cone '/*' '!/audit/' && git checkout -q $1); }
task() { t=$(cat $T/TOUR_PART.md); t=${t//__WT__/$1}; t=${t//__TAG__/$2}; t=${t//__PORTS__/$3}; t=${t//__SCOPE__/$4}; t=${t//__BASE__/$5}; printf '%s\n' "$t" > $T/$2.task.md; }
part() { task $1 $2 $3 "$4" "tonghop mới nhất"; mk $1
  node tools/ai/oa_codex_retry.mjs --cwd $D/$1 --tag $2 --timeout-min 240 --max-agents 4 --retries 3 --task-file $T/$2.task.md > $T/$2.run.json 2>&1
  echo "TOUR_PART $2 $(grep -o '"ok":[a-z]*' $T/$2.run.json | tail -1) commits=$(git log --oneline tonghop..$1 | wc -l)" >> $L; }
part tour-engine TOUR-ENGINE 11000-11019 "Phần TOUR-ENGINE trong TOUR_CONTRACT.md: bộ máy truyện chạy ONLINE và SOLO liền mạch (lỗi online không tiến sau mở truyện ở story.1.1; thẻ ngồi sau xe rideCard không hiện; gỡ/tắt hẳn tàn dư nhập môn 58 bước moto-ride/keys), loại bước mới intro/stamp/fact/postcard/chờ sự kiện theo hợp đồng, công cụ e2e đo thời lượng truyện. Không viết nội dung truyện." &
part tour-cam TOUR-CAM 11020-11039 "Phần TOUR-CAM trong TOUR_CONTRACT.md: hệ máy quay giới thiệu địa danh qua sự kiện hp3d:landmark-intro, bỏ qua được bằng phím/chạm, nạp trước không khựng, khoá điều khiển khi quay, ẩn HUD khi quay, TIER thấp giảm chuyển động; đường quay đẹp cho Nhà hát lớn, Quán Hoa, tượng Nữ tướng Lê Chân, hồ Tam Bạc, Chợ Sắt/bến sông, cảng (content/tour/intros.json); ảnh từng cảnh quay." &
part tour-stamps TOUR-STAMPS 11040-11059 "Phần TOUR-STAMPS trong TOUR_CONTRACT.md: Sổ tem Phố Cảng trong điện thoại theo PHONE_API, tem vẽ thủ tục tự thiết kế (canvas/SVG, mỗi địa danh một hình + màu, không ảnh có bản quyền), hiệu ứng đóng tem, lưu tiến độ online máy chủ + solo cục bộ, thẻ Bạn có biết? qua hp3d:fact-card; schema content/tour/stamps.json + facts.json + dữ liệu mẫu." &
part tour-postcard TOUR-POSTCARD 11060-11079 "Phần TOUR-POSTCARD trong TOUR_CONTRACT.md: hệ chụp ảnh phát hp3d:photo-taken (bổ sung nếu chưa có), trình ghép bưu thiếp qua hp3d:postcard-open từ ảnh tag tour (khung tự vẽ, tiêu đề, tên người chơi, số tem; mẫu content/tour/postcard.json), xem trước, lưu ảnh về máy, chia sẻ bằng Web Share nếu có; ảnh không rời máy nếu không chọn chia sẻ." &
wait
until [ -f $T/SCRIPT_READY ] && [ -s $T/TOUR_SCRIPT.md ]; do sleep 60; done
for i in $(seq 1 45); do grep -q MERGED_FIXGO $L 2>/dev/null && break; sleep 60; done
task tour-content TOUR-CONTENT 11080-11099 "Phần TOUR-CONTENT trong TOUR_CONTRACT.md. BƯỚC 0: git merge lần lượt các nhánh tour-engine, tour-cam, tour-stamps, tour-postcard vào nhánh này (giải xung đột theo hợp đồng). Rồi THAY truyện V2 bằng chuyến làm quen đúng TOUR_SCRIPT.md + TOUR_NOTES.md (câu chữ là bản chốt — chỉ sửa khi không dựng được, ghi lý do): quest/dialogue/npc/i18n VI+EN, người dẫn từng nơi với preset người dân kiểu mới, điền content/tour/*.json, nối sự kiện, thưởng mỗi chương giữ tổng, ID cuối chương story.N.3. E2E trọn 7 điểm ONLINE + SOLO, bảng thời lượng (mục tiêu 27–33 phút), xuất kịch bản đã dựng phaseD/tour/TOUR_DUNG.md." "tonghop mới nhất (sau MERGED_FIXGO nếu đã có)"
mk tour-content
node tools/ai/oa_codex_retry.mjs --cwd $D/tour-content --tag TOUR-CONTENT --timeout-min 300 --max-agents 4 --retries 3 --task-file $T/TOUR-CONTENT.task.md > $T/TOUR-CONTENT.run.json 2>&1
echo "TOUR_CONTENT $(grep -o '"ok":[a-z]*' $T/TOUR-CONTENT.run.json | tail -1)" >> $L
bash $D/review_fix.sh tour-content TOUR tour/TOUR-CONTENT.task.md $T/TOUR-CONTENT_REPORT.md gpt-6.1-sol gpt-6.1-sol 11080-11099
grep -q MERGED_ALL $L && { until grep -q PIPE_DONE $L 2>/dev/null; do sleep 60; done; }
bash $D/merge_batch.sh TOUR 11100-11109 tour-content
git merge-base --is-ancestor tour-content tonghop && { echo "TOUR_MERGED $(git -C ${HPW_WORK}/phaseC/wt log --oneline -1)" >> $L; touch $D/TOUR.done; } || echo TOUR_NOT_MERGED >> $L
