# NQOE — phiếu thử iPhone 15 Pro Max trên LAN riêng

Pin đã đăng ký: `9a994e2034d4d00d24049d52f73cdf63b73a698e` (8 bộ, 16 GLB). Cột T1 có thể chạy sau khi pin này vào checkout. Chứng nhận phát hành vẫn xem `docs/NQOE_REPORT.md`; giả lập Chrome không chứng minh Safari/WebKit trên máy thật.

`iphone15promax-lan`: máy Mac có IP LAN riêng `192.168.1.125` (en1). Dùng cùng Wi-Fi trên iPhone. URL phiên xem riêng và cổng cấp động được ghi ở cuối phiếu; không dùng địa chỉ công khai. Bộ mở LAN: `node /Users/macstudio/hp-world-work/jobs-out/NQOEF/iphone15promax-lan.mjs`; lệnh in URL thực đang lắng nghe, có `?qa=1&nq2011=1&qaTier=1&quality=lite&bench=1&time=10&timefreeze=1&weather=clear`. Không dùng placeholder IP/cổng để đánh dấu đã thử.

| Bộ | Giới | Vai được chọn trong game | T1 giả lập | iPhone thật |
|---|---|---|---|---|
| Đồng phục hè hs | Nam | Học sinh / Cựu HS | Chạy được, iPhone UA, CPU×4 | ☐ Owner thử |
| Đồng phục hè hs, nơ bật/tắt | Nữ | Học sinh / Cựu HS | Chạy được | ☐ Owner thử |
| Đồng phục mùa đông hsw | Nam | Học sinh / Cựu HS | Chạy được | ☐ Owner thử |
| Đồng phục mùa đông hsw | Nữ | Học sinh / Cựu HS | Chạy được | ☐ Owner thử |
| Cử nhân cn, mũ/tua | Nam | Học sinh / Cựu HS | Chạy được | ☐ Owner thử |
| Cử nhân cn, mũ/tua | Nữ | Học sinh / Cựu HS | Chạy được | ☐ Owner thử |
| Vest le | Nam | Cựu HS | Chạy được | ☐ Owner thử |
| Áo dài le | Nữ | Cựu HS | Chạy được | ☐ Owner thử |

Mỗi ô Owner cần thực hiện cùng chuỗi sau:

1. Chọn vai và giới thật, mở selector D2, chọn bộ. Vai Học sinh không được chọn le; chuyển Cựu HS để thử hai bộ le.
2. Đứng 3 giây, đi 4 giây, chạy 4 giây, dừng; vẫy tay và mở/đóng điện thoại. Quan sát bàn tay, chân, vạt áo và chuyển động của mũ/nơ.
3. Ngồi rồi đứng dậy ở ghế lớp học NQ và ghế đá thành phố. Chân ở trên sàn, hông ở mặt ghế, nhân vật không tụt/mất bộ khi vào phòng.
4. Đi ra phố cách trường trên 300 m; vào sân trường và phòng NQ; lên xe máy, đi một đoạn, xuống xe. Tắt/bật đồ và tải lại trang; lựa chọn phải còn.
5. Máy thứ hai vào cùng máy chủ test có `NQ_LOOK_ENABLED=true`: thấy bộ đúng ở quảng trường, sân trường, trên xe, gần và xa. Phiên khám phá solo chỉ kiểm local; không đánh dấu đồng bộ khi server chưa bật.
6. Xem logo chỉ trên tay áo phải hs/hsw; nữ hs có patch/navy và chữ THPT NGÔ QUYỀN, nam hs không bảng tên/dải navy ngực. hsw có sọc liên tục; cn/le không logo trường.
7. Chơi liên tục ít nhất 10 phút, đổi đồ nhiều lần. Safari không văng về màn hình Home/landing. Dùng `?bench=1` ghi fps, thời gian, nhiệt máy và kết quả; chưa có dữ liệu không đánh dấu PASS.

Ghi ngày/giờ, iOS, Safari, vai, bộ/giới, lỗi và ảnh từ máy thật ở thư mục owner ngoài Git. Chỉ kiểm riêng trong LAN; không push/deploy hoặc yêu cầu mở dịch vụ công khai.

VISUAL_REVIEW: CLAUDE_PENDING
IPHONE_CHECK: OWNER_PENDING

Phiên LAN NQOEF đang chạy: http://192.168.1.125:55377/?qa=1&nq2011=1&qaTier=1&quality=lite&bench=1&time=10&timefreeze=1&weather=clear&server=off

Mở lúc 2026-11-14T17:54:42.568Z, tự đóng lúc 2026-11-14T18:24:42.569Z (UTC). Đây là preview solo riêng; hết hạn chạy lại lệnh iphone15promax-lan ở trên để nhận cổng0 mới. Chưa có owner thử máy thật.
