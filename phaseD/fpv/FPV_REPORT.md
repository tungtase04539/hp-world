# FPV — nhánh d-fpv, sau bản demo

BASE: `d6a1be2a` (tonghop tại lúc nhận việc). Không gộp phát hành tối 26/10; không push/deploy.

## Bước 0 — nghiên cứu và nguồn

Đã đọc tài liệu chính chủ trực tiếp qua HTTPS, ngày 26/10/2026:

- [three.js PerspectiveCamera](https://threejs.org/docs/pages/PerspectiveCamera.html): FOV là góc dọc; near phải dương và nhỏ hơn far, thay projection cần cập nhật ma trận.
- [MDN Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API): yêu cầu thao tác người dùng, dùng movementX/Y, xử lý việc thoát lock. Không tự giành lại lock khi đóng menu.
- [Microsoft XAG 117 — Visual distractions and motion settings](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117): cho chỉnh FOV, độ nhạy, tránh hoặc cho tắt rung/nhún và tự xoay camera. Tài liệu công khai dùng ví dụ Minecraft, Sea of Thieves, Cyberpunk 2077, Assassin’s Creed Valhalla. Đây là cơ sở tham khảo hành vi trong game thế giới mở; không sao chép giao diện, mã hoặc asset.

Các URL Minecraft/Sea of Thieves thử riêng bị timeout/HTTP lỗi; không dùng chúng làm bằng chứng đã đọc.

## Kỹ thuật đã chọn

| Hạng mục | Lựa chọn và lý do |
|---|---|
| Chuyển chế độ | Nội suy vị trí + quaternion smoothstep 180 ms; reduced-motion bỏ nội suy. Giữ nguyên yaw/pitch/dist của camera thứ ba. V/nút cảm ứng, lưu `hp3d.fpv.v1` cục bộ. |
| Mắt | Lấy cao độ xương Head, cộng 0,09 m; khoá dịch ngang vào gốc thân và dịch trước 0,12 m. Không kế thừa rotation đầu; lọc cao độ hằng số thời gian 100 ms để giảm lắc hoạt ảnh. |
| Góc nhìn | FOV **dọc** mặc định PC 75°, cảm ứng 68°, chỉnh 55–95°. Đây là lựa chọn UI theo thiết bị nhập; chất lượng vẫn theo TIER. Near 0,06 m; hệ chân trời phải giữ near này. |
| Nhìn | 0,0022 rad/pixel × độ nhạy 0,2–3; giới hạn pitch ±1,40 rad (±80,2°); lọc quay 35 ms, bỏ lọc khi giảm chuyển động. Vuốt phải chỉ nhận pointer của canvas, không lấy pointer joystick/nút. |
| Chống say | Bob mặc định tắt; bật thì biên độ 0,008 m, chỉ đi/chạy trên đất. Tôn trọng prefers-reduced-motion và tuỳ chọn riêng. Không phát FOV tốc độ xe khi ở FPV. |
| Đầu/thân/bóng | Clone geometry/material của riêng người chơi; thuộc tính trọng số xương đầu, fragment discard ở lượt màu. Không đổi customDepthMaterial, skeleton hoặc vật liệu dùng chung; giữ thân/tay, bóng đầu và mô hình người mạng. Đồ gắn xương đầu dùng cùng cơ chế. |
| Va chạm | Dùng footprint thật đang vẽ; bước thăm dò ngắn 0,025 m cho mắt, 0,05 m khi vào FPV. Mặc định boom thứ ba 0,45 m/1,2 m không đổi. |
| Tương tác | Tia giữa màn hình giao cầu mục tiêu; loại phía sau/quá tầm/che bởi footprint. NPC, xe, biển; bổ sung target cho cửa, ghế, hoạt động, bàn tin, xin đi nhờ. Thao tác đứng dậy/xuống xe vẫn luôn dùng được. |
| Nội thất | Camera scene riêng nhận vị trí tài khoản cục bộ/tầng thật; ẩn phần đầu của riêng người đó, giữ thân. Nhà dùng cao mắt ngồi 1,35 m/đứng 1,62 m; không chuyển vị trí hoặc quyền máy chủ. |
| Ngữ cảnh | Camera thứ ba tạm khi UI/điện thoại/hội thoại chặn; lựa chọn FPV không bị ghi đè. Cặp sự kiện window `hp3d:landmark-intro`/`-done` treo/trả FPV. Chụp ảnh dùng bản chụp camera mắt trước lúc mở điện thoại. |
| Chi phí | Không thêm mesh, lượt render hay bóng. Clone tài nguyên chỉ người cục bộ; giải phóng bản clone của N1/N2 đã tháo. Thuộc tính mask 4 byte/vertex. Không thêm trường network. |

## Kiểm tra

Đang chạy bộ xác minh cuối. Chỉ các kết quả có log dưới đây mới là bằng chứng nghiệm thu; không suy từ code thành kết quả đã kiểm.

- Unit FPV: 4/4 ở lượt đầu.
- Hồi quy nhân vật/nội thất N1/remote/disposal: 7/7.
- Pages + wave7: lượt đầu thiếu esbuild; đã cài bằng `npm ci --prefix tools/qa`, đang chạy lại.
- QA trình duyệt: gpulock, cổng 11120, Chrome đóng bằng finally và server tắt bằng trap. Có PC 1366×768, 390×844 dọc, 844×390 ngang; các cảnh dùng dịch chuyển QA/adapter rõ ràng, không phải chứng nhận hành trình truyện hoàn chỉnh.
- Máy quay địa danh hiện chưa có module của nhánh song song trong worktree này; kiểm hợp đồng bằng sự kiện thật, không gọi đó là kiểm phim giới thiệu đã gộp.

Ảnh, ảnh PNG tải xuống, JSON và log ở `review/`; `review/index.html` là trang xem. Số liệu FPS ở `review/performance.json`, luôn ghi tier/gpu. Các kết quả cuối và giới hạn còn lại được cập nhật sau các lượt chạy.
