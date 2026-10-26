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
| Mắt | Lấy xương Head đang thực sự hiển thị, cộng 0,09 m và dịch trước 0,12 m. Đi bộ khoá ngang vào gốc thân để bù lắc; ngồi/lái giữ độ lệch ngang thật của đầu khi thân cúi. Không kế thừa rotation đầu; lọc cao độ hằng số thời gian 100 ms. |
| Góc nhìn | FOV **dọc** mặc định PC 65° (khoảng97° ngang ở16:9), cảm ứng 68°, chỉnh 55–95°. Giảm mặc định PC từ75° sau lượt đo đầu để bớt méo và bớt vật thể ngoại vi; vẫn cho người chơi tự chọn. Đây là lựa chọn UI theo thiết bị nhập; chất lượng vẫn theo TIER. Nội suy cả FOV trong 180 ms. Near 0,06 m; hệ chân trời giữ near này. |
| Nhìn | 0,0022 rad/pixel × độ nhạy 0,2–3; giới hạn pitch ±1,40 rad (±80,2°); lọc quay 35 ms, bỏ lọc khi giảm chuyển động. Vuốt phải chỉ nhận pointer của canvas, không lấy pointer joystick/nút. |
| Chống say | Bob mặc định tắt; bật thì biên độ 0,008 m, chỉ đi/chạy trên đất. Tôn trọng prefers-reduced-motion và tuỳ chọn riêng. Không phát FOV tốc độ xe khi ở FPV. |
| Đầu/thân/bóng | Clone geometry/material của riêng người chơi; thuộc tính trọng số xương đầu, fragment discard ở lượt màu. Không đổi customDepthMaterial, skeleton hoặc vật liệu dùng chung; giữ thân/tay, bóng đầu và mô hình người mạng. Đồ gắn xương đầu dùng cùng cơ chế. |
| Va chạm | Dùng footprint thật đang vẽ; bước thăm dò ngắn 0,025 m cho mắt, 0,05 m khi vào FPV. Mặc định boom thứ ba 0,45 m/1,2 m không đổi. |
| Tương tác | Tia giữa màn hình giao cầu mục tiêu; loại phía sau/quá tầm/che bởi footprint. NPC, xe, biển; bổ sung target cho cửa, ghế, hoạt động, bàn tin, xin đi nhờ. Thao tác đứng dậy/xuống xe vẫn luôn dùng được. |
| Nội thất | Camera scene riêng nhận vị trí tài khoản cục bộ/tầng thật; ẩn phần đầu của riêng người đó, giữ thân. Nhà dùng cao mắt ngồi 1,35 m/đứng 1,62 m; không chuyển vị trí hoặc quyền máy chủ. |
| Ngữ cảnh | Camera thứ ba tạm khi UI/điện thoại/hội thoại chặn; lựa chọn FPV không bị ghi đè. Cặp sự kiện window `hp3d:landmark-intro`/`-done` treo/trả FPV. Chụp ảnh dùng bản chụp camera mắt trước lúc mở điện thoại. |
| Chi phí | Không thêm mesh, lượt render hay bóng. Clone tài nguyên chỉ người cục bộ; giải phóng bản clone của N1/N2 đã tháo. Thuộc tính mask 4 byte/vertex. Không thêm trường network. |

## Kiểm tra

- Unit FPV + horizon: **10/10**, gồm tia tương tác, mask xương, short sweep trước tường và near/khôi phục camera thứ ba (`fpv-horizon.log`).
- Context FPV/horizon/LIFE: **27/27** (`context-supported-final.log`).
- N1/remote/nội thất/disposal: **7/7** (`character-interior-final.log`).
- Input/voice/wheel/ride: **33 pass, 1 skip** (`input-final.log`); riêng wheel **17/17**. Phím **V = camera, B = câu nói nhanh, Shift+V = giữ mic**; đã sửa nhãn VI/EN. Phát hiện xung đột V từ ảnh và siết QA để khẳng định lựa chọn sau từng lần bấm, thay vì chỉ đặt lại chế độ sau vòng lặp.
- Pages + wave7 + FPV: **85 pass, 1 skip, 0 fail** (`unit-pages-wave7.log`). Lượt đầu thiếu esbuild, sau `npm ci --prefix tools/qa` đã chạy lại thành công; không thay lockfile.
- PC **1366×768**, điện thoại **390×844** và **844×390**: **0 lỗi JS ở cả ba**, mỗi viewport đổi bằng V/nút thật **20 lần** và khẳng định trạng thái sau từng lần. Kiểm pointer lock/di chuyển chuột thật ở PC; vuốt phải riêng pointer; đi phố; xe máy/xe đạp; quán/nhà; ghế; mua món bằng ví solo và ăn khi đang ngồi; hội thoại; bản đồ; sự kiện intro/done; tải PNG FPV. Kiểm khoảng cách camera tới Head khi lái <0,35 m. Log: `browser-final.log`, `browser.json`; ảnh và PNG tải thực tế trong index.
- Diag thường **lite/full: 0 lỗi JS**. Diag với **`--fpv` bật thật và kiểm near0,06: lite/full đều 0 lỗi JS** (`diag-fpv-lite.log`, `diag-fpv-full.log`).
- Mọi lượt trình duyệt dùng gpulock trên Radeon 890M, cổng11120; Chrome đóng trong finally, server tắt trong trap. Đã kiểm cổng11120 không còn listener và không còn tiến trình QA/server của lượt này.

Ảnh và JSON/log: [review/index.html](review/index.html). Các cảnh dùng dịch chuyển QA/adapter được ghi rõ, không phải chứng nhận một hành trình truyện liên tục. Bộ ảnh/PNG tải xuống cũng được chép ra `C:/Users/Admin/hp-world-work/phaseD/fpv/review/` để điều phối xem ngoài worktree.

## Số đo trước/sau

Baseline là `js/main.js` tại `d6a1be2a`, phục vụ bằng route chỉ đọc; sau là FPV. Cùng seed42, 1366×768, pinQuality, GPU lock; mỗi cửa sổ đo4s sau ổn định3s. TIER ép bằng qaTier chính thức, không giả renderer. Các tên `market/lake` trong JSON là alias cũ của điểm đo B/C, **không phải toạ độ địa danh Chợ Sắt/hồ**; dùng chính xác toạ độ bên dưới để tái lập.

`__hp.gpu` ở mọi hàng: `ANGLE (AMD, AMD Radeon(TM) 890M Graphics (0x0000150E) Direct3D11 vs_5_0 ps_5_0, D3D11)`.

| __hp.tier | Điểm (x,z) | FPS trước → FPV | Draw calls/khung trước → FPV | Δ calls |
|---|---|---|---|---|
| 1 | (-11,72) | 54,1 → 56,2 | 462,9 → 482,3 | +4,2% |
| 1 | (-450,300) | 57,5 → 58,2 | 468,1 → 503,1 | +7,5% |
| 1 | (-180,420) | 57,2 → 46,4 | 666,2 → 693,5 | +4,1% |
| 2 | (-11,72) | 47,2 → 40,5 | 397,8 → 403,3 | +1,4% |
| 2 | (-450,300) | 56,4 → 51,6 | 371,2 → 394,3 | +6,2% |
| 2 | (-180,420) | 51,3 → 40,7 | 525,7 → 534,9 | +1,7% |
| 3 | (-11,72) | 50,4 → 35,8 | 409,1 → 409,7 | +0,1% |
| 3 | (-450,300) | 56,7 → 50,8 | 376,4 → 398,3 | +5,8% |
| 3 | (-180,420) | 42,7 → 46,9 | 530,8 → 539,4 | +1,6% |

Không thêm mesh/lượt render cho FPV. Số vật thể nhìn thấy thay đổi theo cao độ/góc/FOV, nên số calls toàn cảnh vẫn tăng0,1–7,5%. FPS giảm ở một số điểm, tối đa khoảng29%; **chưa chứng nhận không suy giảm hiệu năng**. Một lượt ngắn trên máy dùng chung không tách được nhiễu tải và chi phí góc nhìn thấp/độ phủ pixel. Raw: `performance.json`; giữ cả `performance-initial.*` của lượt đầu để truy vết. Counter lượt đầu chỉ đọc lượt hậu kỳ cuối ở TIER2/3, nên không dùng các số calls=1 ấy để nghiệm thu.

## Giới hạn nghiệm thu còn lại

- Module phim địa danh đang làm ở nhánh song song chưa có trong worktree; đã kiểm cặp sự kiện window thật, cần kiểm lại khi gộp phim thực tế.
- Bộ kiểm này có N1 remote và ride regression, không thay thế chứng nhận đi nhờ với hai người online hoặc thiết bị điện thoại/GPU thật. Không thêm trạng thái FPV vào protocol.
- N1/N2 dùng chung cơ chế mask theo skin weights và attachment; chưa có ảnh nghiệm thu mọi biến thể trang phục N2.
- Bộ mở rộng `content4.test.mjs` có **3 lỗi có sẵn** do catalog hiện là live và các bước wait cũ không còn. Test, toàn bộ file import và `content/dot3q` không khác baseline (diff rỗng ở `content4-baseline-diff.txt`). Giữ lỗi trong `context-final.log`; không sửa catalog truyện ở nhánh FPV.
- Giữ nhánh này ngoài bản phát hành tối nay. Không push/deploy.
