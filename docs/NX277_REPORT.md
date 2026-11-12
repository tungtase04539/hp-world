# NX277 — Quán: vòng đời theo tài khoản lúc mở

Báo cáo của hộp (jobs-out/NX277/mac/NX277_REPORT.md) kết thúc `STATUS: NO-GO: Codex failed (exit=0, timeout=true)`; mã và test trên nhánh là kết quả đã được kiểm lại lúc soát.

## NX277 (2026-11-12)
- Bài học: một màn hình đã đóng (`ctx.close()`) hoặc đã đổi tài khoản không được phép ghi DOM, phát tín hiệu hay gửi lệnh nữa. Mọi callback bất đồng bộ (GET, minigame, settle) phải kiểm `current()` (chủ sở hữu lúc mở) trước khi chạm vào trạng thái; `clearPending` chỉ xoá đúng `requestId` của chính nó. Thắng minigame sau `ctx.close()` vẫn gửi đúng một lệnh nếu tài khoản không đổi; sau khi đổi tài khoản thì bị từ chối.
- Khi đã có khoá chờ (`pendingKey`) của lượt chưa chắc chắn, thắng minigame không gửi lượt mới mà báo "Mở Quán để gửi lại cùng lượt" (vòng soát, kết quả không im lặng).

## Lệnh và kết quả
- `node --test tests/v2/nx277_quan_account_lifetime.test.mjs` → 58/58, 0 skip/todo (cả trên nhánh và sau sửa nhỏ ở rev/NX277).
- Chứng cứ của hộp (jobs-out/NX277/mac/evidence/): base-red-final.tap (nền đỏ ≥10 ca, gồm 2 ca bắt buộc), final.tap (58/58), regressions.tap (24/24), i18n-compare.txt (growth js/lm/index.js 3→4 và js/phone/house.js: kế thừa từ nền, không nằm trong diff này; quanFingerprintParity=true).
- Selector (`test_select.mjs --base noibo --run`): các lần chạy của hộp (selector-attempt1-timeout, attempt2-intermediate, selector-run) không có kết quả cuối rõ ràng; đã chạy lại một lần trên rev/NX277 — xem dòng cuối mục này.
