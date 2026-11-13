# Tour QA nq2011

Chạy từ gốc checkout, Node 24 và Chrome hệ thống với Apple GPU qua ANGLE Metal. `openGame` giữ lease GPU tới khi đóng browser. Runner mở server riêng tại `127.0.0.1:0`, đóng từng boot và server trong `finally`. Không cần máy chủ tài khoản; không bật dịch vụ đồng bộ.

```bash
node tools/qa/nq/tour_nq.mjs --record --variants t1,t2,t3,m1 --out "$OUT/rec"
node tools/qa/nq/tour_nq.mjs --check --variants t2 --out "$OUT/chk"
node tools/qa/nq/tour_nq.mjs --perf --pairs 2 --out "$OUT/perf"
node --test tests/nq/nq14_tour.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nq/nq14_tour.test.mjs
```

`--perf` đọc các dòng ON T1/T3 từ thư mục `rec` cạnh thư mục đầu ra perf. Mọi lệnh dài phải có deadline ngoài. Runner chờ tải 1 phút ≤ 1,5 × số CPU, tối đa 10 phút, và lưu `loadavg.jsonl`. Các lượt đo dùng quality full, seed 20111, ngày QA 20/11/2026 lúc 07:30, giờ cảnh 08:00 đóng băng và trời quang; kết quả không phụ thuộc ngày chạy. Thêm `--scenes gate,picker` để kiểm một phần; kiểm một phần không thay thế cổng 48 ảnh.

| Biến thể | qaTier | Khung CSS | Cảm ứng |
| --- | ---: | --- | --- |
| t1 | 1 | 1280 × 720 | không |
| t2 | 2 | 1280 × 720 | không |
| t3 | 3 | 1280 × 720 | không |
| m1 | 1 | 375 × 812 | có, DPR 2 |

12 cảnh: `gate`, `picker`, `uniform`, `yard_gather`, `yard_flag`, `yard_show`, `yard_confetti`, `nq_hanh_lang`, `nq_truyen_thong`, `nq_lop_hoc`, `nq_hoi_truong`, `wall`. Mỗi biến thể có bốn boot sạch: flag cho hành trình chính; gather/show/confetti cho sân. Bộ chọn vai xuất hiện từ lần vào cổng đầu tiên, chọn Học sinh qua UI rồi kiểm đồng phục. Vào D1 bằng KeyE; trong phòng dùng panel và nút bảng lời. `qa.walkTo` chỉ đến điểm bên trong phòng, mỗi lần ghi ở `taps.json`. Không dùng `qa.enter` để bỏ qua cửa. Lớp học phải nhận một lời mẫu được gửi trong lượt chạy; hội trường phải chạy bằng hành động `watch_show`. Tường dùng vị trí `nq20_wall_slot` trong hành lang.

SSIM dùng luma Rec.601, cửa sổ 8 × 8, bước 4, C1=(0,01×255)² và C2=(0,03×255)². Golden được giảm ngay trong trang xuống cạnh dài 192 px, tối đa 64 KB/ảnh và 3 MB cho 48 ảnh. Manifest giữ scene/variant/class/kích thước/SHA-256/số byte, không có đường dẫn máy. PNG đầy đủ và crop texture phóng 2× nằm riêng trong bằng chứng. Crop không tăng độ phân giải chữ gốc.

| Loại cảnh | Ngưỡng SSIM |
| --- | ---: |
| phòng, picker, wall | 0,92 |
| cổng, đồng phục | 0,85 |
| sân có hoạt ảnh, hội trường show | 0,80 |

Không hạ ngưỡng toàn bộ. Nếu một cảnh không đạt, đo thêm ba lượt, chỉ được hạ riêng cảnh đó tới min−0,03 và không dưới 0,70; ghi lý do cùng số đo tại đây trước khi dùng. Hiện chưa có ngoại lệ ngưỡng. NQ16 và lượt 16/11 dùng `--check`; chỉ ghi lại golden sau khi chủ dự án duyệt thay đổi hình ảnh cụ thể. Việc ghi golden ban đầu không phải duyệt hình ảnh.

Đo trước mỗi ảnh: cleanUI, fonts ready, hai rAF, ổn định 1,5 giây rồi cửa sổ stats 3 giây. Nếu stats không có frame trong phòng, lấy 30 lần render scene có actor `nq-player`; ghi rõ nguồn và mẫu thô. Calls phòng = main + other P95, không có biên dung sai; shadow phải bằng 0. Tier 1: 55 calls/20.000 tris; tier 2: 70/35.000; tier 3: 90/50.000. Mọi dòng có tier và GPU thực đo. Kiểm font, NFC cho chữ DOM NQ và không có chữ Việt trong SVG text/tspan.

Hiệu năng T2 dùng ABBA ×2: A tắt cờ, B bật pha confetti, cùng camera từ điểm chụp ảnh về cột cờ. Tỷ lệ FPS = offP50ms/onP50ms, đạt từ 0,95. T1/T3 mỗi tier có thêm một boot OFF, so với ON của record. Ngân sách tăng calls sân T1/T2/T3 lần lượt 23/47/63, cộng dung sai max(2, độ trải của bốn dòng T2 OFF); tăng shadow không vượt dung sai. Báo cả tăng triangles. Chỉ được chạy lại một lần khi độ trải tỷ lệ cặp >10%.

`--check` thêm `nq2011sync=1`; ở solo/offline vẫn phải không có request `/v1/nq/`, không lỗi và giữ lời cục bộ. Các boot OFF chỉ được nạp `/js/nq/flag.js` trong cây NQ, không nạp `content/nq`.

| Cổng | Kết quả |
| --- | --- |
| Contract base | 21/21 đạt |
| Failing-first | đúng assertion tám cảnh thiếu trên base |
| Thư viện thuần Node | 8/8 đạt trước khi chụp |
| Record | 0/48 ảnh: load đạt, lease Apple GPU timeout 180 giây trước khi mở Chrome |
| Check | 0/12 SSIM: chưa có manifest golden |
| Perf | 0/10 cửa sổ: T2 OFF timeout tại lease; chưa có tỷ lệ FPS hay dung sai |
| Test mới (plain/preload) | mỗi mode 8 đạt / 1 hỏng / 0 skip/TODO; lỗi là golden chưa được tạo |
| Hồi quy bắt buộc | 518 đạt / 1 hỏng (golden mới), 0 skip/TODO |
| Hồi quy bổ sung DESIGN | 42/42 đạt |
| Selector | 55/1691 file, full=false; 781 đạt / 21 hỏng / 10 skip cũ; chi tiết đối chứng trong báo cáo |
| Sync mặc định OFF | không đạt: `js/nq/flag.js:2` hiện đặt true, chủ sở hữu NQ15 |

Checklist chủ dự án 15/11:

- Mở `?nq2011=1`, đi qua cổng, chọn vai; xem đồng phục và thử các nút trên điện thoại.
- Vào D1, xem mốc lịch sử và nguồn, gửi lời mẫu ở lớp, xem tiết mục hội trường, xem tường niên khóa.
- Mở `?nq2011=1&nq2011date=2026-11-20T19:30` để xem buổi lễ tối; soát dấu tiếng Việt, bố cục, tiếng trống và nhạc thủ tục.
- Duyệt riêng lời đề tặng, bố cục theo ảnh và mọi thay đổi hình ảnh. Ghi người duyệt/ngày cùng phản hồi; QA tự động không thay thế bước này.
- Trước bản 17/11 xác minh sync OFF và không lỗi còn mở; chỉ chủ dự án quyết định cờ phát hành.

Kết luận job: **NO-GO**. Còn finding sync mặc định bật, thiếu golden/SSIM và phép đo native; NX265 còn timeout chưa có đối chứng lỗi khớp. Các số đếm admission và dòng CSV chỉ có header không phải dữ liệu FPS. Xem `docs/NQ14_REPORT.md`.
