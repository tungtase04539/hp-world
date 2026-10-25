# 26/10/2026 — TAL-UI (§10)

Module `js/talent/ui/index.js` cung cấp registerTalentPhone/renderTalentProfile/renderRoleBadge/destroy; chỉ dependency injection, không sửa registry/net/profile/main. CORE nhận manifest tại phaseD/talent/impl/UI/manifest.json và INTEGRATION.md. CSS riêng, chín SVG hình học nguyên gốc, catalog chữ talent.ui.*; không đổi token/font/icon registry chung.

Học chỉ áp snapshot sau ACK có cùng reqId; offline/503/phản hồi hỏng giữ nguyên request để người chơi kiểm lại. Mọi mã409 đã biết tải lại. Đổi tài khoản chặn replay ý định cũ. Unmount bỏ phản hồi trễ và dọn DOM handler; không timer/poll/world tick. Tier1 dùng unlockedBranches đã xác minh, không buộc trial khi đã mở bằng truyện. Các tầng sau kiểm gate từ catalog.

Solo khởi đầu0; bài thử20 điểm do người chơi chủ động mở, chỉ lưu hp3d.talents.solo.v1, không lấy snapshot online. Thiếu catalog/adapter báo service_unavailable. Local không giả giao dịch tiền/đổi cây/nhóm/xếp hạng. Respec online hiện30.000đ/168giờ, UTC+7, cảnh báo quán2, preview phân bổ và chỉ gửi intent.

QA riêng: tools/qa/tal_ui.sh dưới gpulock iGPU, listener mới10410, browser finally + trap server. Unit/contract tại tests/talent/ui; bằng chứng ảnh/log ngoài Git phaseD/talent/ui-evidence. Không dùng fixture UI làm chứng nhận phố/hiệu năng hoặc nghiệm thu tích hợp CORE. Kết quả chốt và gate đỏ tại phaseD/talent/TAL_UI_REPORT.md.
