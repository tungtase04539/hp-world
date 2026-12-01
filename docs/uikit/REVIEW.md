# D12a — bàn giao và kiểm tra, 24/10/2026

Đã có token CSS/JSON, Be Vietnam Pro đủ tập con tiếng Việt, thư viện JS/CSS thuần, 65 SVG gốc, 23 minh hoạ alpha với PNG/WebP 256/128/64 và hai trang mẫu kit/HUD. Không sửa màn game ở các nhánh khác; không nối dữ liệu hoặc hành động thật. D12b áp dụng sau khi gộp.

Đã xem tờ phong cách GPT, tờ toàn bộ minh hoạ, HUD desktop, portrait 390, chữ to 320 và landscape 844. Giữ 8 nghề + 4 POI nhóm C vì cùng phong cách; bổ sung 11 minh hoạ mới. Không thấy chữ lạ, nhãn hiệu bên ngoài, viền bẩn hoặc vật thể lỗi đáng kể. Chi tiết rất nhỏ ở huy hiệu/nhà là trang trí; tên và số liệu luôn bằng HTML. Alpha dưới 4/255 được làm sạch, crop theo alpha và thêm lề 8% mỗi cạnh. Không khẳng định ảnh là bản đo kiến trúc.

12 request GPT Image `gpt-image-2.5-sunburst`, gồm tờ phong cách. Ước tính bảo thủ **0,658410 USD** theo toàn bộ token vào/ra × $30/M, dưới trần 5 USD; đây không phải hoá đơn nhà cung cấp. Không tạo bù. Nguồn/prompt/usage/hash và nguồn ảnh CDE trong `provenance.json`. Raw ảnh ngoài nhánh code ở `phaseD/art-source/d12a/`. Dẫn xuất minh hoạ tổng 3.396.844 byte (cả PNG và WebP); không tải cả bộ trong HUD.

Các kiểm tra thư viện: 4/4 đạt, gồm tương phản AA chữ thường, viền điều khiển ≥3:1, registry SVG/ảnh và tính độc lập với màn game. Browser QA kiểm 1440×900, 390×844, 320×740, 844×390: chữ 125%, đích chạm ≥44, không tràn viewport, dialog trả focus/Escape, tab/radial bằng bàn phím, mic mẫu, đi dạo gọn, ẩn/hiện HUD. Chạy reduced-motion, không lỗi JS/request trong báo cáo mẫu. Tờ tổng chụp từ HTML tại `phaseD/uikit_contact.jpg`.

Diag full/lite đạt, 0 lỗi JS và bất biến thực thể đạt. GPU ANGLE AMD Radeon 890M D3D11; full TIER 3 hpReady 7.108 ms, lite TIER 1 hpReady 6.392 ms (đó là 7,108 và 6,392 giây; không phải benchmark hiệu năng UI). Tác vụ dùng gpulock + `.sh`, server 9652, đóng Chrome trong finally và server trong trap. Bản checkout ban đầu thiếu keep metadata và hai GLB flowerbed_a/lechan; đã chép từ repo chính để kiểm cục bộ, không commit/đổi asset hoặc ASSETS_SHA.

Pages/wave7: bản chạy trước khi chốt phát hiện test chưa nhận diện 6 ảnh fullbleed D7b đã có ở HEAD. Đã bổ sung hash dẫn xuất D7b và kiểm tra nguồn gốc cho ảnh D12a, giữ yêu cầu allowlist đích danh và byte/hash khớp Git HEAD. Kết quả sau commit được cập nhật ở cuối tài liệu này.

Kết quả chốt: **Pages + wave7: 70 đạt, 1 bỏ qua, 0 lỗi (71 bài)**; chạy với Wrangler giả, không phát hành. Log riêng tại `phaseD/art-source/d12a/qa/pages-wave7.log`. Bộ kiểm thư viện **4/4 đạt**. Lượt browser cuối bổ sung kiểm không vùng chạm nào chồng nhau và không nút nào bị lớp khác che tâm: cả bốn kích thước, chữ thường/chữ to đều đạt, 0 lỗi JS. Capture đã chụp lại sau chỉnh bố cục; server 9652 và Chrome của tác vụ đã đóng. Kiểm Pages từng chặn câu ghi chú nhắc tên nhà cung cấp trong LICENSE; đã sửa thành ghi chú trung tính, không mở ngoại lệ bộ quét.

Hạn chế: HUD dùng tranh nền D7b, minimap minh hoạ, avatar chữ; joystick/nút xe chỉ thể hiện trạng thái. Mic không thu, chat không gửi, Google không đăng nhập, giá/số dư/tiến độ là fixture. Không thay cấu hình production, không push/phát hành.
