# LD-LIFE1 — Đời sống phố Hải Phòng

Ngày 25/10/2026. Worktree `phaseD/d-ld-life1`, base `tonghop`. Không push/phát hành.

## Nội dung

- **Cà phê vỉa hè:** tám điểm dùng bàn thấp và ghế nhựa D1 tại vườn hoa Nhà hát, Bưu điện, Tam Bạc, chợ Sắt, Ga Hải Phòng, Lạch Tray, chùa Hàng, Nhà thờ lớn. Bốn đồ uống có giá máy chủ. Nút ngồi dùng chính giao thức SIT, tư thế và kênh chat Ghế đá; giữ nguyên ma trận tuổi/quyền chat. NPC lớn tuổi có câu chuyện ngắn tự soạn.
- **Cờ tướng:** hai bàn tại vườn hoa/Tam Bạc; hai người online hoặc ông cụ NPC, ba mức chiến thuật. Luật xe, pháo có ngòi, mã cản chân, tượng cản mắt/không qua sông, sĩ/tướng trong cung, tốt qua sông, tự chiếu/lộ mặt tướng, chiếu bí, hết nước đều kiểm trên server. Đồng hồ không giới hạn/3/5 phút mỗi bên. Chiếu dai lặp ba lần bị xử thua; lặp thế khác hoặc 120 nước không ăn quân xử hoà. Người đứng gần xem được. Danh hiệu nhỏ, không cược hoặc thưởng tiền.
- **Thể dục sáng:** hai nhóm, một người đi bộ gần nhóm, tư thế tập tự dựng; nhịp 1 giây, cửa sổ đúng nhịp ±180 ms, thành tích mỗi 16 nhịp đúng. Giai điệu tám nốt tự sáng tác bằng Web Audio, chỉ phát khi người chơi bật. Vòng Tam Bạc đi qua 15 điểm có thứ tự, tự đếm khi đến và đổi điểm Bản đồ; kiểm vị trí/chế độ đi bộ/correction epoch/kênh và khoảng gián đoạn. Thành tích chỉ sau đủ vòng; dùng xe/gián đoạn phải về điểm đầu.
- **Đá cầu:** vòng online tối đa sáu người, một người có NPC đỡ cầu; kiểm đúng lượt và thời điểm ±240 ms. Snapshot phóng cầu chứa thời điểm, người chuyền/nhận; mọi client dựng cùng quỹ đạo parabol 1,6 giây. Thành tích chuỗi 10 lần chuyền.
- **Điện thoại:** app `activities`, `solo:true`; chỉ đường bằng `map2.setDestination()` rồi mở `maps`, không viết lại tìm đường. VI/EN, UI kit, nút tối thiểu 44 px. Bàn cờ cho cuộn ngang ở màn hẹp để giữ kích thước chạm.

## Tích hợp

`js/life.js` gắn vào hook frame/tương tác/tư thế hiện có. Props, chữ và nhân vật là hình học/canvas tự dựng; không tải asset mới, không đổi ASSETS_SHA. Đã tham khảo catalog `meshy/docs/animation-library-live.json`; bản này chọn rig/tư thế tự dựng thay vì gán clip sai giới/tuổi. N4 đang bật có thể tham gia tư thế khi đứng gần hoạt động; không dời anchor hoặc đổi danh tính N4. Không tự cấp công trạng/quỹ Hội D10.

`POST /v1/life` dùng JWT, quyền chơi, giới hạn tần suất, vị trí STATE mới được chấp nhận; bàn/vòng cách ly theo kênh. Chỉ server chọn giá, luật, thời gian và thành tích. `economy.debitTx()` dùng sổ cái D1 và tổng hợp chi tiêu dương theo ngày VN. Account lock, debit, tiến trình, thành tích và receipt cùng transaction. Client giữ request ID sau lỗi mạng, kể cả tải lại trang; replay kiểm đúng intent và không yêu cầu quay về điểm mua.

Migration **160_street_life.sql** qua runner chung: `life_rooms`, `life_progress`, `life_achievements`, `life_receipts`. Production dùng schema `game`; D14 áp RLS/FORCE RLS/server-only policy, thu hồi anon/authenticated. FK tài khoản CASCADE; nhánh xóa bia mộ xóa dữ liệu tay, trigger cũng dọn account reference trong room khi tài khoản bị xóa trực tiếp. Receipt giữ bảy ngày, phòng cũ dọn sau một ngày. Database chỉ ở HTTP/bảo trì; timer theo dõi đi bộ 500 ms chỉ đọc RAM phiên đã qua kiểm chứng, không truy vấn database trong tick.

PUBLIC_SOLO dùng NPC và `hp3d.life.solo.v1`, ví thử cục bộ ban đầu 100.000 đ, lưu riêng thành tích/receipt; không nhập module net và không đồng bộ tiền cục bộ lên server.

**Đồng hồ (cập nhật F-LD-LIFE1):** lịch hoạt động dùng `gameCtx.dayNight.activityHour(epochMs)` và server LIFE dùng `vnHour(now())`. Cùng module `js/game_time.js` lấy nguyên bản từ LD-CLOCK; lịch 5–7 giờ Việt Nam thực độc lập với ngày nén hoặc giờ hiển thị cá nhân. Client online áp độ lệch epoch do HTTP server trả về. Khi gộp LD-CLOCK phải giữ API lịch này, không đổi lại sang `hours`/`worldclock.dayT()`. Capture đặt giờ hệ thống trình duyệt về 06:00 VN và để thời gian tiếp tục chạy; tham số mặt trời chỉ điều khiển ánh sáng.

## Kiểm chứng

| Kiểm tra | Kết quả |
|---|---|
| `node --check` các JS thay đổi và bản nén release của bốn module mới | Đạt |
| Luật cờ, solo/reload, nhịp/cầu, toàn tuyến hồ khô ráo | 8/8 |
| Server hoạt động + kinh tế D1 + e2e HTTP/2 WebSocket | 13/13; lượt cuối luật/solo + server hoạt động + HTTP/WS: 14/14 |
| Pages + wave7 | 79 đạt, 1 bỏ qua, 0 lỗi |
| Net, chạy theo thứ tự | 421/421 |
| Toàn bộ `npm test` server | 735: 731 đạt, 3 bỏ qua, duy nhất SO-9 trượt (`bao-ve-bi-mat.ps1`, có sẵn, không sửa) |

Lượt net chạy đồng thời ban đầu có hai phép đo thời gian/cấp phát trượt do tải máy; chạy toàn bộ theo thứ tự đạt 421/421, không nới ngưỡng hoặc sửa test.

**GPU/ảnh:** RTX 4060 Laptop, ANGLE D3D11; ghi trực tiếp `__hp.gpu` trong JSON. Full `__hp.tier=3`, lite `__hp.tier=1`, viewport1280×800. Mỗi điểm lấy120 mẫu rAF sau khi cất điện thoại:

| Hoạt động | Full p50 / p95 (ms) | Lite p50 / p95 (ms) |
|---|---:|---:|
| Cà phê | 16,7 / 17,1 | 16,7 / 16,8 |
| Cờ tướng | 16,7 / 16,8 | 16,7 / 16,9 |
| Thể dục | 16,7 / 16,9 | 16,7 / 16,8 |
| Đá cầu | 16,7 / 16,8 | 16,7 / 16,9 |

Đây là nhịp rAF giới hạn gần60Hz, không phải GPU timer hoặc FPS tối đa. Ảnh đủ tám cảnh tại [tờ xem nhanh](C:/Users/Admin/hp-world-work/phaseD/ld-life1-evidence/quick_review.html). Đã xem ảnh, sửa màu quân cờ bị selector `#phone button` ghi đè; assertion kiểm màu Đỏ/Đen đúng ở cả full/lite. Cả hai lượt capture:0 lỗi JS/console,0 module `/js/net/` trong solo. UI thật đã ngồi/gọi nước, bấm quân và ô đến để NPC đáp lại, bấm đúng nhịp và đá cầu có ghi điểm.

**Diag:** full và lite đều `TẤT CẢ THỰC THỂ OK — 0 lỗi JS`.

**E2e online trình duyệt:** hai context game được render, JWT/HTTP/WebSocket thật; fixture vị trí nhân vật quay lại gần bàn cờ, không giả kết quả hoạt động hoặc vị trí STATE được chấp nhận. Hai người vào cùng bàn, server từ chối sai lượt, hai phía nhận cùng nước hợp lệ, xin thua cấp đúng danh hiệu;0 lỗi JS. `evidence/online.json` lưu kết quả. Test HTTP/WS riêng còn kiểm SIT D1, không ngồi thì không mua, mua/replay chỉ trừ tiền một lần, chặn giá do client gửi. Test vòng hồ đi đủ15 điểm và test NPC đỡ quả thứ10 cấp thành tích đúng một lần đều đạt.

Lệnh tái lập: `HPW_LIFE_FORCE=1 HPW_GPU=igpu node tools/qa/gpulock.mjs run -- C:/PROGRA~1/Git/bin/bash.exe tools/qa/life.sh`. Có thể chọn `dgpu`; khóa chống chạy trùng giữa hai hàng đợi. Cổng10050 cho web,10051/10052 cho e2e online,10053/10054 cho test HTTP/WS. Script và finally đóng Chrome/server; không dùng cổng9600–9699. Đã kiểm không còn listener tại10050–10054 sau QA.

Ảnh và số liệu được giữ ngoài worktree tại `C:/Users/Admin/hp-world-work/phaseD/ld-life1-evidence/` (14 tệp), đồng thời có bản cục bộ tại `phaseD/ld/evidence/`; log nằm cùng thư mục báo cáo và được gitignore. Lượt đầu phát hiện thiếu texture chân trời nền ở worktree; `life_server.py` đọc đúng asset SHA đã ghim để QA, không thay asset phát hành. Harness đã sửa để rời ghế D1 trước khi dịch chuyển QA sang điểm kế; không sửa luật vị trí để làm test qua.

Kiểm Pages từ commit mới phát hiện bộ quét biển hiệu nhận nhầm nhãn sông trên bàn cờ. Đã bỏ nhãn chữ này, giữ dải sông trống trên mặt bàn; không nới bộ lọc hoặc allowlist. Ảnh chụp trước chỉnh sửa chữ trang trí nhỏ này, luật và UI không đổi.


## Đã sửa

F-LD-LIFE1, 25/10/2026 — sửa đủ 4 HIGH; không có BLOCKER/NOTE cần bỏ lại.

- **Người xem rời bàn:** chỉ tài khoản trong `room.seats` được kết thúc ván bằng `leave`. Hồi quy kiểm winner và toàn bộ trạng thái ván không đổi sau người xem leave; hai người tiếp tục đi cờ được.
- **Mua nước qua mất mạng:** giữ nguyên pending/requestId và sessionStorage qua `offline`, lỗi mạng, HTTP 5xx, giới hạn tần suất và exception của transport. Hồi quy mô phỏng đã debit nhưng mất response → offline → tải lại → retry; chỉ một requestId, một debit, số dư 82.000 đ.
- **Ghế cà phê:** bỏ việc dùng `you` làm số ghế. Thử từng ghế vật lý qua D1 SIT, xử lý BUSY bằng thử ghế khác; hết ghế thì leave LIFE, giữ pending nếu hoàn tác chưa được xác nhận. Chặn poll/thao tác chen vào lúc chọn ghế. Hồi quy HTTP/WebSocket thật: A rời ghế 0, B vẫn ở ghế 1, C có `you=1` nhưng ngồi ghế 0 và mua nước thành công; thêm kiểm hết ghế/hoàn tác và BUSY.
- **Lịch sáng:** dùng nguyên module `js/game_time.js` từ nhánh LD-CLOCK, chung `vnHour(epochMs)` giữa server và API `dayNight.activityHour(epochMs)` của client. Lịch UTC+7 không phụ thuộc ngày nén hay tốc độ/giờ mặt trời cá nhân. Client online dùng độ lệch epoch do server trả. Khi gộp CLOCK phải giữ API này. Hồi quy đi trọn tuyến với epoch thật tăng mỗi 500 ms từ 06:00 VN, nhận thành tích trước 07:00; đúng 07:00 bị từ chối.

Kiểm hồi quy/luật: 18/18; HTTP + WebSocket + D1 thật: 1/1. `node --check` toàn bộ JS thay đổi đạt; Pages + wave7: 79 đạt, 1 bỏ qua, 0 lỗi. Net chạy trọn bộ hai lượt: 420/421 mỗi lượt, duy nhất test tốc độ `roadprobe` trượt khi máy có tải (lượt cuối pothole 2,282 µs > 2 µs); riêng `roadprobe` đạt 12/12. Không sửa code/threshold ngoài phạm vi để làm qua phép đo này.

GPU: gpulock dGPU + `.sh`, chỉ cổng 10050–10054; diag full/lite đều 0 lỗi JS, e2e hai trình duyệt online thành công (`online.json`: ok=true, errors=[]), solo full/lite đủ bốn hoạt động, không nạp module net. Capture cuối exit 0; dùng giờ VN tiến bình thường, giữ native rAF/performance. Đã xem ảnh full/lite. RTX 4060 Laptop, ANGLE D3D11; `__hp.tier=3/1`. p50/p95 rAF (ms), full và lite cùng làm tròn: cà phê 16,7/17,0; cờ, thể dục, đá cầu 16,7/16,8. Đây là nhịp rAF, không phải GPU timer. Ảnh + JSON + tờ xem nhanh: `C:/Users/Admin/hp-world-work/phaseD/ld-life1-review-evidence/quick_review.html`. Đã tự đóng Chrome/server; không còn listener 10050–10059 sau QA.

`npm test` server đã chạy đủ 738 ca: 733 đạt, 3 bỏ qua, 2 trượt ban đầu. Đã sửa lỗi đóng gói mới do server import `game_time.js`: thêm COPY và whitelist Docker; chạy lại toàn bộ `server/test/ops_static.test.js` đạt 10/10. Sau sửa Docker chỉ chạy lại bộ ops_static; số liệu npm ở trên là lượt trước chỉnh Docker. Lỗi còn lại là SO-9 (`bao-ve-bi-mat.ps1` thiếu bước giữ cửa sổ), tái hiện riêng và có sẵn từ báo cáo gốc. Không sửa SO-9 vì ngoài phạm vi LIFE1 và được đề gốc cho phép. Các test LIFE trong lượt npm đầy đủ đều đạt.

Không bỏ lại BLOCKER/HIGH/NOTE nào của báo cáo. Chưa xử lý hai vấn đề nền ngoài gói: SO-9 và độ ổn định ngưỡng microbenchmark roadprobe; không nới ngưỡng/đổi mã ngoài phạm vi. Không push/phát hành, không tạo tác tử con. KNOWLEDGE §10 và báo cáo trong repo đã được cập nhật cùng commit.
