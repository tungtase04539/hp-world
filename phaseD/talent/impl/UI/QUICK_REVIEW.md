# TAL-UI — tờ xem nhanh

Bằng chứng ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/talent/ui-evidence/quick_review.html`.

- `tree.png`, `tree-en.png`: tám nhánh, cây năm tầng, hiệu ứng gốc → mới, nút Học.
- `locked-360.png`, `locked-390.png`, `locked-740.png`, `locked-1366.png`: thiếu gate, chữ 125%, dọc/ngang.
- `respec.png`: phí 30.000 đ, chờ 168 giờ, giờ nhận UTC+7, cảnh báo quán thứ hai.
- `profile.png`: hồ sơ công khai, huy hiệu SVG tự vẽ; không hiển thị receipt/XP riêng.
- `forced-colors.png`: focus, forced-colors và reduced-motion.
- `world-lite.png`, `world-full.png`: app đăng ký động vào phone thật, phản hồi thiếu adapter. Không dùng fixture để chứng nhận gameplay/hiệu năng hay tích hợp online.

Kiểm tương tác: chọn nút chỉ xem trước; Học chờ ACK; offline/503 giữ UUID khi gửi lại; 409 tải lại; unmount bỏ ACK cũ; mount 12 lần chỉ gửi một command; solo không gọi online và chỉ lưu hp3d.talents.solo.v1. Mũi tên đi các tầng; Enter mở chi tiết. Bấm Tải lại tiến độ để lấy serverNow mới khi đến hẹn đổi cây.

Lệnh QA browser duy nhất: `node tools/qa/gpulock.mjs run --gpu igpu -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/tal_ui.sh`. Cổng10410, Chrome luôn đóng trong finally, server dọn bằng trap. CPU: `node --test tests/talent/ui/*.test.mjs`.

Các ảnh fixture và kết quả tương tác không thay cho nghiệm thu với CORE. Xem INTEGRATION.md cho export, dependency injection và các hook cần nối.
