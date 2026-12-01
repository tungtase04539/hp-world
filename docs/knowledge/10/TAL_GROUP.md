# 26/10/2026 — TAL-GROUP

Nhánh `d-tal-group`, nền tonghop `5f4ac3b5`; chỉ module mới thuộc GROUP. Không sửa KNOWLEDGE.md gốc, clubs/LIFE/recipe authority, main/registry/loader hoặc migrations.

- `content/talent/group/catalog.js`: bốn nhiệm vụ12–20 phút, vai t3+, bản đủ4 người khác nhau, bản thường2/3 người chia việc không bonus, bản tập1–3 người với NPC không công trạng/xếp hạng/bonus. Nội dung VI/EN tự viết, không asset mới.
- `server/src/game/talent/group/index.js`: module nhận q của CORE; server snapshot xác minh vai, ordered act/inventory/checkpoint/photo, floor thời lượng riêng nhiệm vụ mới. Reservation consume ở chặng nấu/dựng thành công; không consume lại khi finish. Rời nhóm có60s thay cùng bảng; quá hạn chuyển tập. Hai người rời vẫn giữ deadline đến khi thay đủ. Xoá tài khoản trả phần chưa dùng và giải phóng cả bạn cùng phiên.
- `store.js`: adapter dùng bảng talent_instances/members/steps migration192 của CORE, không nền tảng Hội hay bảng riêng. SQL/PGlite kiểm rollback, phục hồi snapshot từ DB, uniqueness phiên và release khi terminal.
- `js/talent/group/rank.js`: tính bảng bằng điểm đã kiếm, power liên quan và rankFloor; max của đội, batch/pose4→5 là25%. Đỉnh liên quan được suy từ nodes server. Chess216/360, timing216/300, no-hints/no-cash và không tăng tốc phố là cấu hình phải nối vào authority gốc.
- `view.js`: panel catalog/create và phiên nhận vai/assign/ready/chặng/finish/leave nhúng vào app hiện có; chỉ cập nhật qua ACK/refresh CORE, ảnh dùng picker D4. Mount/destroy dọn listener, nút52px, dùng pc-kit/pc-panel/pc-card/pc-btn, solo chỉ xem. Không mở app Hội thứ hai.

53 kiểm unit/contract/PGlite đạt ở bước chốt mã. Fixture chỉ trong `phaseD/talent/impl/GROUP/fixtures.mjs`, đánh dấu testOnly, không đi vào runtime/Pages. Manifest tĩnh và hướng dẫn adapter ở cùng thư mục; bản bàn giao chung ngoài worktree được cập nhật cho CORE. Command trả projection công khai; store erasure còn xoá UUID của người đã xoá khỏi receipt GROUP của peer, giữ nguyên reward/revision/hash của peer. Maintenance ngoài tick còn phát hiện mất/cũ STATE và mở cửa sổ thay người60s.

`createGroupTalentAdapter` nối snapshot q-local/effects/observe CORE: ghi base rồi fact group_bonus riêng cùng q; không trả thêm fact thời gian để nhân XP, không thưởng gap AFK. CORE development hiện chấp nhận completion prefix; A/B đã commit trả delta% thống nhất, kiểm CPU40 nút và hạng cooking20%/crafting-shuttle25% đạt. Không sửa key/API đóng băng. Chưa coi kiểm CPU catalog là nghiệm thu CORE/ROLES online.

+25% phải được CORE áp vào hợp interval gốc, đúng bucket ngày VN và cap720; D10 adapter cap24/12 theo account/ngày, dedupe cùng hợp đồng. Module chuyển metadata/canonical source qua cùng q, không tự tạo ví/công trạng, không ACK khi adapter cần dùng bị thiếu. Những gate này cùng4-client/2-client+NPC/online UI còn cần bản ghép; không dùng fixture để tuyên bố đã nghiệm thu tích hợp.

QA browser chỉ qua `tools/qa/tal_group.sh` dưới gpulock iGPU, listener10450. Server QA mới đọc đúng hai blob horizon từ ASSETS_SHA để tránh404 nền, không sửa/chép asset. Bằng chứng base game + preview chứa __hp.tier/__hp.gpu; không đo hay chứng nhận hiệu năng phố. Kết quả cuối và gate còn đỏ nằm trong `phaseD/talent/TAL_GROUP_REPORT.md`.
