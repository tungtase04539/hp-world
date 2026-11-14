# NQOE2 — kiểm tra iPhone của chủ dự án

Trạng thái: OWNER_PENDING. Chưa có pin NQO được chứng nhận: NQOE2 dừng ở cổng diff asset. Chỉ thực hiện bảng này sau khi báo cáo chứng nhận cho đúng pin đã đạt.

Mở bằng Safari trên iPhone 15 Pro Max, cùng Wi-Fi với máy chạy bản kiểm tra riêng. Theo profile **iphone15promax-lan** trong `tools/qa/gfx/phone_profiles.json`, người vận hành điền URL LAN của phiên đang chạy: `http://<IP-LAN-máy-chủ>:<cổng-tạm>/index.html?qa=1&nq2011=1&bench=1&timefreeze=1`. Lệnh `node tools/qa/gfx/perf_gate.mjs --phone iphone15promax-lan --out <thư-mục-bằng-chứng-riêng>` chỉ in mẫu URL, không khởi chạy máy chủ. Cổng phải do phiên kiểm tra cấp phát. Không dùng địa chỉ công khai; không phát hành để làm checklist. Ghi URL thực tế vào bằng chứng riêng, không đưa thông tin đăng nhập vào báo cáo.

Ghi model/iOS, thời điểm, pin asset, chất lượng tự chọn, tier, FPS hiện bằng `?bench=1`, thời gian chơi và tên ảnh/video. Giả lập T1 trên Mac không thay cho Safari/iOS thật. T1 quy định 430×932, DPR 3, cảm ứng, Safari UA, CPU ×4, `qaTier=1`; mọi hàng dưới đây hiện **CHƯA CHẠY**.

Mỗi hàng phải thử đi/chạy/dừng/ngồi/đứng dậy, vẫy tay/gọi điện; bật/tắt trang phục rồi tải lại; đi trên phố cách trường ít nhất 300 m, vào sân và phòng trường; lên xe máy rồi xuống. Dùng thiết bị thứ hai kiểm đúng bộ đồ/giới tính ở quảng trường, sân trường, khi cưỡi xe và ở xa. Chơi liên tục ít nhất 10 phút, không bị iOS đẩy về màn hình chính. Ghi FPS và lỗi hình ảnh thay vì chỉ đánh dấu đạt.

| Vai | Bộ đồ | Giới | Đi/chạy/dừng/ngồi, wave/phone | Bật/tắt + reload | Phố/xe/phòng | Thiết bị thứ hai | 10 phút + FPS iOS | T1 giả lập |
|---|---|---|---|---|---|---|---|---|
| Học sinh | HS mùa hè | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | HS mùa hè | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | HS mùa đông | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | HS mùa đông | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | Cử nhân | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | Cử nhân | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | Lễ phục | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Học sinh | Lễ phục | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | HS mùa hè | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | HS mùa hè | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | HS mùa đông | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | HS mùa đông | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | Cử nhân | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | Cử nhân | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | Lễ phục | Nam | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |
| Cựu học sinh | Lễ phục | Nữ | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy | Chưa chạy |

Nữ HS mùa hè: kiểm nơ bật/tắt, bảng tên ngực trái có dấu “THPT NGÔ QUYỀN”, logo chỉ trên bắp tay phải. Nam HS mùa hè: ngực trắng, thấy mép túi, không bảng tên. Áo mùa đông: logo bắp tay phải, sọc liền trước/sau. Cử nhân: mũ và tua; áo dài/áo choàng: xem kỹ xuyên chân và giãn tà lúc đi/chạy/ngồi. Chụp lỗi cả gần và ở khoảng cách chơi.

Map-wide cần máy chủ bật `NQ_LOOK_ENABLED=true`; người vận hành/chủ dự án xác nhận môi trường kiểm tra trước khi đánh dấu đồng bộ đạt. Ghi riêng câu hỏi chính sách dưới 18 tuổi của D4 để chủ dự án xử lý. Không ghi PASS nếu thiếu thiết bị thứ hai, thiếu 10 phút hoặc chỉ có T1 giả lập.
