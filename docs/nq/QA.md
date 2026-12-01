# Tour QA nq2011

## NQ14R — 14/11/2026

NQ14R cho phép ghi lại một lần đủ 48 golden sau các bản sửa và sau khi cấp đúng asset. Lượt 16/11 dùng `--check`. Trước GPU, đọc `ASSETS_SHA` từ `js/assets.js`, kiểm object commit và quan hệ tổ tiên với ref assets-storage sẵn có; không fetch. Dùng cache theo SHA có `.complete`, chỉ nối các tệp còn thiếu và đã được Git ignore. Kiểm kích thước N1/N2/N2 split, các twin có trong cây và 19 đường từng 404. Golden mới bắt buộc có `assetsSha` đúng và `bootErrors: 0`; `manifestCheck` từ chối giá trị sai và metadata ngoài schema.

Sau `cleanUI`, tour đóng coach nền qua nút `.lean-coach-close` hoặc `[data-coach="resident.later"]` đang hiện và ghi từng lần bấm. Không dùng script ẩn DOM NQ. Mỗi ảnh giữ toàn bộ lỗi console/page và HTTP ≥400 của boot, `body.touch`, coach trước khi đóng, gợi ý phím đang hiện, title chip, vùng close và bbox focus được chiếu bằng camera phòng thật. Bảng đen đo mesh `nqChalk` cùng lời vừa gửi; hội trường đo backdrop + stage; phòng truyền thống đo cụm exhibit tại điểm đang xem; hành lang/tường đo slot. Focus phải nằm trong viewport với dung sai 0 px, không giao HUD đang hiện. Cảm ứng không được có gợi ý WASD/E; close tường tối thiểu 44×44 CSS px. Title phải bằng `strings.title.vi` của JSON phòng; thiếu khóa là finding, không đổi sang nhãn chuyển phòng để làm xanh.

Crop `flagpole` phóng 2× từ screenshot, giữ toàn bộ cột cờ được chiếu; đếm thành phần đỏ nối 8 hướng, r>150/g<90/b<90 và ít nhất 12 pixel nguồn. Không lọc mái đỏ hoặc tự suy số cờ từ số blob. Cổng NQ14R vẫn yêu cầu `cloths === 1`; khi pixel metric lẫn cảnh nền, phải báo giới hạn và không coi kiểm scene/ảnh là thay thế cổng đó. Crop bảng đen/backdrop giữ toàn bộ texture, không cắt mất cột chữ hoặc lời mới.

```bash
node tools/qa/nq/tour_nq.mjs --sync-proof --out "$OUT/sync"
node tools/qa/nq/ui_fit.mjs --root . --variants all --out "$OUT/uifit" --shots
node tools/qa/nq/tour_nq.mjs --capture --variants m1 --scenes picker,uniform,yard_flag,nq_hanh_lang,nq_truyen_thong,nq_lop_hoc,nq_hoi_truong,wall --viewport 390x844 --out "$OUT/owner390x844"
```

`--sync-proof` chạy hai boot t2 sạch, không có `server=`: mặc định và opt-in `nq2011sync=1`. Sau `nq.ready`, import flag trong trang, ghi hằng mặc định và kết quả `nqSyncEnabled(location.search)`, đếm `/v1/nq/` và request ngoài 127.0.0.1. Mặc định phải false/false và 0 request; control phải true. Solo không có WS live nên bằng chứng mạng còn phải dựa vào `tests/nq/nqsyncoff.test.mjs`, không dựng stub không thể tới được.

UI fit chỉ đọc chạy 375×812, 390×844, 430×932, 932×430, 1280×720 tại qaTier 1/3 (10 boot). Capture owner bổ sung đủ 390×844, 844×390, 430×932, 932×430, vẫn giữ golden m1 ở 375×812. Xem frame và crop 2×: hai cột bảng đen + lời mới, title phòng, backdrop đầy đủ, plaque, một lá cờ và wall reader/close. QA xem ảnh không phải owner approval.

Kết quả NQ14R và bằng chứng từng cổng nằm trong `docs/NQ14R_REPORT.md`. iOS Safari check stays with the owner: Chrome emulation does not catch iOS-only failures (iPhone 15 Pro Max).

| Cổng NQ14R | Kết quả |
| --- | --- |
| Exact assets | 2.798 ignored hard links; 88/88 size checks; 19 đường 404 cũ đều có |
| Golden / clean boot | 48/48, 1.482.593 bytes; 16 boot chính, 0 console/page và 0 HTTP ≥400 |
| A2 plain / preload | 11/11 mỗi mode, 0 fail/skip/todo; BASE đỏ đúng test mới |
| SSIM t2 | 12/12; min 0,977652; giữ nguyên ngưỡng |
| Sync proof | default false/false, opt-in true, 0 request ngoài loopback; net regression 6/6 cả hai mode |
| UI fit | 10/10 boot, 100/100 rows, 0 fail/overlap, minimum 44 CSS px |
| Phone captures | 32/32; 20 room focus trong viewport, 0 giao HUD, 0 key hints; wall close ≥48 CSS px |
| FPS / budgets | 10/10 windows; FPS ratio 0,997567; mọi room/yard budget PASS |
| A4 OFF isolation | FAIL: cả sáu boot OFF còn nạp nq/board/rules.js từ js/net/nametags.js:36 |
| Named / DESIGN regression | 569/569 + 42/42, không skip/todo |
| Selector | TEST_SELECT pass=994 fail=16 files=67 ms=912739 skip=10; full=false; 16/16 lỗi khớp BASE, 0 lỗi mới |

NQ14R **NO-GO**: actor trong phòng mặc áo teal khi state uniform=true (`js/nq/interior/controller.js:37`, `js/nq/glue/install.js:115`); thiếu `strings.title.vi` ở hành lang/lớp học; raw red-component gate không đạt 1; OFF isolation không đạt. Raw blobs gồm mái đỏ và mép mặt vải, không chứng minh có nhiều lá cờ. Frame/crop được QA xem, không phải owner approval; sản phẩm giữ chỉ đọc.

Final review sửa thiếu sót `--sync-proof` còn ở điểm spawn: nay teleport tới gate, ghi vị trí thực và distance=0 m trong cả hai boot. Correction ở T+66,54 nên cổng feature stop T+40 được ghi FAIL; không che bằng kết quả kiểm thử. Sau correction, plain/preload vẫn 11/11 và named regression 569/569. Hai boot gate mới đều false/false mặc định, true khi opt-in, 0 lỗi/HTTP. Bằng chứng spawn ban đầu giữ riêng; chỉ có hai invocation selector.

## Lịch sử NQ14F

Chạy từ gốc checkout, Node 24 và Chrome hệ thống với Apple GPU qua ANGLE Metal. `openGame` giữ lease GPU tới khi đóng browser. Runner mở server riêng tại `127.0.0.1:0`, đóng từng boot và server trong `finally`. Không cần máy chủ tài khoản; không bật dịch vụ đồng bộ.

```bash
node tools/qa/nq/tour_nq.mjs --record --variants t1,t2,t3,m1 --out "$OUT/rec"
node tools/qa/nq/tour_nq.mjs --check --variants t2 --out "$OUT/chk"
node tools/qa/nq/tour_nq.mjs --perf --pairs 2 --out "$OUT/perf"
node tools/qa/nq/tour_nq.mjs --capture --variants m1 --viewport 390x844 --scenes gate,picker,nq_lop_hoc,wall --out "$OUT/mobile390"
node tools/qa/nq/tour_nq.mjs --capture --variants t2 --scenes gate --sync default --out "$OUT/default-sync"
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

`--record`, `--perf` và `--capture` mặc định thêm `nq2011sync=0`; `--check` thêm `nq2011sync=1`. `--sync default` bỏ hẳn query này để kiểm đúng mặc định sản phẩm. Trên base NQ14F, `NQ_SYNC_DEFAULT=true`: yêu cầu mặc định OFF vẫn FAIL/UNMET kể cả khi solo không có network host nên không phát request `/v1/nq/`. Không dùng kết quả solo để chứng nhận mặc định OFF. Các boot OFF chỉ được nạp `/js/nq/flag.js` trong cây NQ, không nạp `content/nq`.

`--capture` chỉ ghi bằng chứng, không ghi hoặc so golden. Chỉ mode này cho phép `--viewport`, với một biến thể. Lượt 390×844 bổ sung việc xem chữ trên điện thoại; golden m1 vẫn giữ đúng 375×812 theo hợp đồng. Mọi lỗi console/HTTP được giữ nguyên trong JSON và mã thoát; không lọc asset thiếu để làm xanh cổng.

| Cổng | Kết quả NQ14F |
| --- | --- |
| Contract base | 21/21 |
| A2 plain/preload | 10/10 mỗi mode; 0 fail/skip/todo |
| Golden | 48/48 thật; 1569172 bytes; max 48494 bytes |
| SSIM t2 | 12/12; min 0.994001; không hạ ngưỡng |
| Room budgets | 20/20; shadow 0 |
| Perf | 10/10 windows; ratio 1.006024; yard Δcalls 16/26/37, tol 2 |
| Console/page | FAIL: record 132 lỗi asset; base/env control khớp |
| Mobile 390×844 | Picker/wall reader đọc được; bảng đen FAIL do cắt/che |
| Named regression | 521/521; DESIGN 42/42 |
| Selector | TEST_SELECT pass=883 fail=16 files=60 ms=1270113 skip=10; full=false |
| Sync default OFF | FAIL/UNMET: NQ_SYNC_DEFAULT=true, owner NQ15 |

Checklist chủ dự án 15/11:

- Mở `?nq2011=1`, đi qua cổng, chọn vai; xem đồng phục và thử các nút trên điện thoại.
- Vào D1, xem mốc lịch sử và nguồn, gửi lời mẫu ở lớp, xem tiết mục hội trường, xem tường niên khóa.
- Mở `?nq2011=1&nq2011date=2026-11-20T19:30` để xem buổi lễ tối; soát dấu tiếng Việt, bố cục, tiếng trống và nhạc thủ tục.
- Duyệt riêng lời đề tặng, bố cục theo ảnh và mọi thay đổi hình ảnh. Ghi người duyệt/ngày cùng phản hồi; QA tự động không thay thế bước này.
- Trước bản 17/11 xác minh sync OFF và không lỗi còn mở; chỉ chủ dự án quyết định cờ phát hành.

Kết luận NQ14F: **NO-GO** vì sync mặc định ON, bảng đen mobile bị cắt/che và cổng 0 lỗi console chưa đạt. Golden, SSIM, room/yard budgets và phép đo FPS native đã có thật; không có owner approval. Xem `docs/NQ14_REPORT.md` và bằng chứng được giao.

Lưu ý baseline golden (review NQ14F): `goldens/m1/nq_lop_hoc.png` đang ghi lại khung bảng đen bị cắt ở phải (lỗi camera/HUD di động, chủ NQ01/NQ13) — là baseline đã biết, KHÔNG phải ảnh đã duyệt; ghi lại sau khi sửa camera. Các golden ngoài trời cũng được chụp khi 7 asset cục bộ (GLB nhân vật Lê Chân, horizon, âm thanh) 404; ghi lại một lần khi bộ asset đầy đủ và chủ dự án đồng ý.
