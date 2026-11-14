# NQOE — chủ dự án kiểm trên iPhone

Trạng thái: OWNER_PENDING. Chưa có chứng nhận tám trang phục cuối. Cột T1 là giả lập Chrome, không thay việc thử Safari trên iPhone thật.

Dùng công thức **iphone15promax-lan** trong [hướng dẫn LAN](gfx/perf_harness.md): lấy URL LAN riêng do chủ dự án cấu hình, dạng `http://<IP-LAN-riêng>:<cổng-LAN>/?qa=1&nq2011=1&qaTier=1&bench=1&timefreeze=1`. Phục vụ thư mục build/allowlist đã có tài sản được duyệt; không phục vụ gốc repo. Hai máy cùng Wi-Fi riêng, mở Safari trên iPhone 15 Pro Max. Điền địa chỉ/cổng thật từ phiên LAN hiện hành; không dùng tên miền công khai, tunnel, URL production hoặc tự mở dịch vụ mới. Không ghi thông tin đăng nhập vào ảnh/báo cáo.

Trước khi thử: xác nhận receipt Q2, pin S, 16 hash/byte và `check_assets` đã đạt; chủ dự án bật máy chủ thử với `NQ_LOOK_ENABLED=true`. Nếu chưa có pin/receipt, giữ checklist ở PENDING. Ghi phiên bản iOS, kiểu máy, pin client, giờ bắt đầu, viewport và `__hp.tier`/`__hp.gpu` ở phiên giả lập.

| Bộ / giới | Học sinh (Safari thật) | Cựu HS (Safari thật) | T1 430×932, DPR3, CPU×4 |
| --- | --- | --- | --- |
| HS mùa hè / nam | ☐ | ☐ | ☐ |
| HS mùa hè / nữ | ☐ | ☐ | ☐ |
| HS mùa đông / nam | ☐ | ☐ | ☐ |
| HS mùa đông / nữ | ☐ | ☐ | ☐ |
| Cử nhân / nam | ☐ | ☐ | ☐ |
| Cử nhân / nữ | ☐ | ☐ | ☐ |
| Lễ / nam | Kiểm không xuất hiện trong lựa chọn HS | ☐ | ☐ |
| Lễ / nữ | Kiểm không xuất hiện trong lựa chọn HS | ☐ | ☐ |

Với mỗi ô được phép chọn, thực hiện đủ chuỗi này và lưu kết quả theo bộ, giới, vai, thiết bị:

1. Chọn đồ qua menu thật; đứng 3 giây, đi 4 giây, chạy 4 giây, dừng. Quan sát trượt chân, chân nổi/chìm và động tác nam/nữ.
2. Vẫy tay, gọi điện; ngồi ghế lớp NQ rồi đứng dậy; lặp lại trên ghế đá thành phố. Không chìm người, chân trên sàn, không bật tư thế khi chuyển clip.
3. Đi ra phố cách trường ít nhất 300 m, vào sân rồi vào các phòng NQ. Kiểm actor trong phòng vẫn cùng trang phục và chiều cao.
4. Lên xe máy, chạy, xuống xe; trang phục còn đúng, mũ/chi tiết không kẹt. Cử nhân có mũ và tua đỏ đô; nơ chỉ cho HS nữ, thử cả bật và tắt.
5. Tắt/bật đồng phục, đổi bộ, tải lại trang; kiểm lựa chọn khôi phục đúng. Đổi giới rồi kiểm lại lựa chọn và nơ.
6. Máy thứ hai nhìn thấy cùng bộ ở quảng trường, sân, khi cưỡi xe và lúc đứng xa khoảng 40 m; di chuyển xa hơn để kiểm màu áo dạng instanced. Máy chủ thử phải đang ON.
7. Nhìn cả trái/phải/trước/sau: logo chỉ bắp tay phải HS hè/đông; nữ HS hè có bảng tên ngực trái `THPT NGÔ QUYỀN` đủ dấu; nam không có bảng tên hay dải xanh ở ngực. Chụp cận 2× bảng tên, túi áo, sọc mùa đông, tà/vạt khi đi/chạy/ngồi.
8. Chơi liên tục ít nhất 10 phút; đổi đủ tám bộ, đi xe, vào/ra phòng. Safari không tự thoát về màn hình chính; không mất WebGL context. Ghi FPS từ `?bench=1`, thời điểm khựng và các bước tái hiện.

| Ghi nhận | Safari thật | T1 giả lập |
| --- | --- | --- |
| Ngày/giờ, iOS, máy, pin S, URL LAN đã che thông tin riêng | Chưa thử | Chưa chạy: thiếu receipt/S |
| Hoàn tất từng bộ/giới/vai và chuỗi 1–8 | OWNER_PENDING | BLOCKED |
| 10 phút không thoát về Home | OWNER_PENDING | Không chứng minh lỗi iOS |
| FPS, lỗi, PNG và bước tái hiện | Chưa có | Chưa có |

T1 phải có **0 request full `assets/n2/nq_*`**, 0 lỗi NQ/console/page và dùng bản lite. Nếu Safari lỗi, ghi bộ/giới/địa điểm/thao tác và thời gian; không đánh dấu đạt bằng kết quả giả lập. Chỉ chủ dự án điền kết quả thiết bị thật; việc phát hành thuộc NQO-F.
