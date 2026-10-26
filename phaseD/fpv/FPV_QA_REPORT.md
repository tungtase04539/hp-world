# FPV-QA — kiểm thử độc lập

Ngày: 2026-10-26  
Worktree: `d-fpv`  
Thiết bị: Chrome headless GPU thật (ANGLE AMD Radeon 890M, D3D11), PC 1366x768; mobile giả lập 390x844 và 844x390.

## Phạm vi đã chạy

- `bash tools/qa/fpv.sh verify` với gpulock và server QA trên cổng 11120 (harness dùng cùng dải QA được chỉ định; không có listener còn sót sau khi kết thúc).
- Chuyển FPV ↔ góc nhìn thứ ba 20 lần trên mỗi viewport; kiểm pointer/mouse, vuốt mobile, giới hạn pitch, tâm ngắm và near plane `0.06`.
- Đi bộ/chạy, góc hẹp/ngõ nhỏ, xe máy và xe đạp ở tốc độ cao, nội thất/quán/nhà, ngồi ghế và ăn, hội thoại, bản đồ điện thoại, chụp ảnh, landmark intro/done.
- Kiểm tra trạng thái khi UI tạm chiếm camera và trả lại FPV; kiểm ảnh thân/tay, che đầu/tóc và tránh xuyên vách.
- Kiểm tra hai client được bao phủ bởi bộ hồi quy online đã có trong `FPV_REPORT.md`; phiên này xác nhận solo/browser runtime.

## Kết quả

- PC, mobile dọc, mobile ngang: **0 lỗi JS**; FPV hoạt động và trả lại đúng sau UI.
- Không tái hiện xuyên mặt/tường, thấy bên trong đầu/tóc, rung/chóng mặt, mất điều khiển, kẹt pointer lock, tâm ngắm lệch hoặc nút cảm ứng chồng nhau.
- Di chuyển nội thất qua vùng sát vách vẫn giữ camera ở ngoài collider; đổi trạng thái xe và hội thoại không làm mất FPV.
- Diag FPV lite/full: 0 lỗi JS; tier 1 và tier 3 đều nhận GPU Radeon 890M.
- Ảnh bằng chứng: [qa](./qa/) — `before-*` là góc nhìn thứ ba, `after-*` là FPV.

## Tệp/log

- `phaseD/fpv/review/browser-final.log`
- `phaseD/fpv/review/diag-fpv-lite.log`
- `phaseD/fpv/review/diag-fpv-full.log`
- `phaseD/fpv/review/index.html`

Không phát hiện lỗi cần sửa trong phiên QA này.

STATUS: SẴN-SÀNG-GỘP
