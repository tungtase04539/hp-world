# LD-HOME — Nhà của tôi và ghé nhà bạn

Ngày 25/10/2026. Nhánh làm việc dựa trên `tonghop`. Không push hoặc phát hành.

## Phần đã triển khai

- Mỗi tài khoản có đúng một căn, tạo lười bằng khoá tài khoản; không có kho lô đất, phí nhận nhà hoặc trần số căn toàn thế giới. 80 cửa dùng footprint nhà thật RB01 còn được dựng trong phố; nhiều tài khoản dùng cùng cửa. Điện thoại → Nhà cũng luôn cho vào căn của mình; có chỉ đường đến cửa gần nhất.
- Mọi nhóm tuổi được phép vào game (12–13, 14–15, 16–17, 18+) đều nhận căn; không dùng điều kiện tuổi của Ví D1 để chặn nhà. Quyền mua đồ D1 vẫn do dịch vụ Ví hiện có quyết định. Chat giữ chính sách preset/quyền đọc theo tài khoản.
- Cảnh nội thất thủ tục riêng 12 × 10 ô, dùng renderer sẵn có; khi ở trong nhà bỏ lượt vẽ phố và hậu kỳ phố. Không tải GLB, ảnh hoặc âm mới. Hình và tên đồ tự sáng tác. Avatar trong nội thất là hình học nhẹ, danh tính nằm trong bảng người trong phòng.
- Ví D1 có mục Nội thất: chậu lá 12.000, ghế 18.000, thảm 24.000, bàn 35.000, kệ 55.000, ghế dài 90.000 tiền game. So với khởi điểm 150.000 và nhịp Vừa của D1, bộ đồ có tiến độ mua ngắn; đồ không sinh tiền. Mỗi mẫu sở hữu một món; cất đồ giữ quyền sở hữu. Máy chủ quyết giá, ghi sổ cái và receipt trong transaction D1 hiện có.
- App Nhà chọn món/ô, xoay 90°, đặt lại hoặc cất; máy chủ kiểm sở hữu, biên, va chạm, cửa ra, revision và idempotency. Không nhận giá hoặc số dư từ client. Mở Trang trí giữ chủ và khách trong phòng; chuyển/cất đồ cho người đang ngồi đứng lên, không đuổi khách. Solo cập nhật cảnh ngay khi sửa.
- Danh bạ bạn bè/Hội có Ghé nhà và Mời tới nhà. Lời mời 10 phút hiện trong app Nhà của người nhận; chủ nhà phải đang ở nhà. Quyền: bạn bè, cùng Hội, công khai hoặc khoá. Mời không vượt khoá/chặn. Đổi quyền thu hồi lease khách; chủ nhà vào lại luôn được, kể cả giới hạn khách bằng 0.
- Tối đa 8 khách ngoài chủ. Chủ có Mời ra (chặn quay lại 30 giây), Chặn và Bỏ chặn. Ghế có độc quyền chỗ ngồi, tư thế gập chân theo hướng ghế. Khách thấy nhau qua snapshot phòng, đi từng ô và chat trong 6 ô. Chat dùng bộ kiểm duyệt, preset, mute/shadow, sổ báo cáo và chặn hai chiều hiện có; không vượt quyền đọc chữ tự do. Nút Chào nhanh dùng được ngay cho tài khoản mới.
- Avatar trong nhà không xuất hiện ở AOI phố; chat gần và proximity voice phố không lọt vào nhà. Không có voice nội thất trong gói này. Điện thoại/DM hiện có vẫn dùng chính sách riêng của chúng.
- Solo công khai không import thêm module mạng: lưu `hp3d.home.solo.v1` tại máy, thử nội thất tự do, ẩn khách/chat/mời. Không gộp dữ liệu solo vào tài khoản online.
- Không có điều kiện sở hữu nhà trong nhiệm vụ/truyện hiện tại. `game.home.hasHome()` luôn đúng; thêm điều kiện tương lai phải dùng quyền có căn, không dùng số cửa/lô trống.

## Dữ liệu và vận hành

Migration mới `150_homes.sql` đi qua runner D14: `game.homes`, `home_blocks`, `home_invites`, `home_presence`, `home_receipts`; mọi FK tài khoản CASCADE. Hook xoá tombstone dọn cả hai đầu quan hệ. Quyền riêng tư và dữ liệu bền dùng Postgres/Supabase adapter hiện có, không dùng API client Supabase. Runner bật FORCE RLS và policy chỉ `hp_game`, thu hồi quyền client. Không sửa migration cũ.

HTTP `/v1/homes`, `/edit`, `/room`, `/chat` kiểm access token, tài khoản active, tuổi và quyền chơi. Khoá tài khoản theo thứ tự ổn định trước khi thay đổi; khoá chủ căn tuần tự hoá nhập phòng và giới hạn khách. Rate limit 4 yêu cầu/giây, burst 12/tài khoản, giới hạn body. Lease phòng 15 giây, heartbeat 1 giây; mất mạng đóng cảnh và lease tự hết. Không có truy vấn DB trong tick; bảo trì chạy timer riêng. Chat phòng giữ tối đa 30 dòng/60 giây trong RAM, bằng chứng kiểm duyệt theo dịch vụ chat hiện có. Khởi động lại server kết thúc phiên khách; căn, đồ và quyền vẫn bền.

## Kiểm chứng

Kết quả cuối và ảnh được ghi sau lượt QA tại `home_review/results.json`, `home_review/quick_review.html`. Runner: `tools/qa/home_review.sh`, gpulock và cổng 10010–10014, tự đóng Chrome/server. Bộ mới `server/test/homes.test.js` và `homes_http.test.js` kiểm DB, RLS, giao dịch, quyền, cạnh tranh, ghế, lease và HTTP/WS thật.

Lượt online dùng hai trang trình duyệt với app Nhà/Danh bạ/Ví thật và máy chủ HTTP + hai session WebSocket thật trong fixture nội bộ nhẹ; không coi đó là phép đo hai thế giới phố cùng lúc. Lượt solo và diagnostics chạy game thật. Không kết nối hoặc thay đổi Supabase sản xuất trong việc này.

| Kiểm tra | Kết quả |
|---|---|
| `node --check` | 20 tệp JavaScript đạt; `git diff --check` đạt |
| Test mới nhà riêng + HTTP/WS | 7/7 đạt, gồm cạnh tranh đủ 8 khách, nhóm tuổi 12–13 nhận nhà và client anon/authenticated bị từ chối đọc/ghi schema game |
| Pages + wave7 | Chạy lại trên commit có tệp Nhà mới: 79 đạt, 1 bỏ qua, 0 lỗi |
| Máy chủ `npm test` | 736 test: 732 đạt, 3 bỏ qua, duy nhất SO-9 trượt (ngoại lệ được giao) |
| Net | Hai lượt tuần tự đều 420/421: một lượt trượt ngưỡng `roadprobe` 2 µs, lượt sau roadprobe đạt nhưng allocation nametags trượt. Roadprobe chạy riêng đạt 12/12; nametags có lượt đạt khi chạy cùng roadprobe, các lượt sau vẫn có trượt allocation. Chưa có lượt tổng thể xanh hoàn toàn. Không sửa mã/threshold/skip của hai benchmark không đổi này |
| E2E trình duyệt | 11 ca đạt, `errors=[]`, kiểm cả HTTP 404: Ví mua, đặt/xoay, Danh bạ mời/ghé, chủ và khách nhìn thấy nhau, chat, ghế, chặn, ra nhà khi còn phản hồi mạng, E trong nhà không lên xe ngoài phố, cảnh đủ đồ/người, solo lưu qua tài liệu mới |
| Diagnostics | lite/TIER1 và full/TIER3 trên RTX 4060: 0 lỗi JS, exit 0 |
| Cảnh phòng đo được | Online: 25 draw calls, 288 tam giác; solo game thật: 19 draw calls, 216 tam giác; 6 món + 9 người: 67 draw calls, 792 tam giác. Tất cả TIER1/Radeon 890M |
| Thời gian vào phòng | Online local fixture 17,5 ms; solo game thật 4 ms; ra cảnh tháo UI/cảnh ngay trước khi chờ ACK HTTP |

Ảnh đã tự xem: chủ nhà, khách màn hình điện thoại và solo game thật. HUD phố được ẩn trong phòng, giữ nút điện thoại; ra phố trả lại HUD. Căn hộ dùng cùng mức chi tiết thấp cho mọi TIER (6 mẫu đồ, tối đa 9 hình nhân, không bóng động/texture), không suy số đo cục bộ thành SLA qua Internet hoặc Supabase sản xuất. Chưa kiểm hai thế giới phố đầy đủ cùng lúc do máy chia sẻ có ít RAM trống; bằng chứng hai khách dùng harness nhẹ với các app/HTTP/WS thật như mô tả ở trên.

Tất cả Chrome/server do lượt này mở đã được đóng. Runner Node giữ trực tiếp tiến trình Python do nó tạo và đóng đúng tiến trình đó; không quét/đóng listener của lượt chạy khác. Một lượt full từng bị mất listener giữa chừng đã bị loại, không dùng làm kết quả đạt. Asset chân trời thiếu ở worktree đã được hydrate cục bộ từ SHA ghim để QA, không đổi asset/SHA hoặc đưa asset vào commit.

Rà soát cuối bổ sung từ chối trường payload thừa trước khi ghi receipt, và dọn cả cache chat phòng khi xoá tài khoản. Ghi cache chat khoá tài khoản người gửi/chủ nhà theo thứ tự ổn định, ngăn yêu cầu đến muộn khôi phục dòng chat đã xoá; test HTTP kiểm tin của khách biến mất khỏi cache sau erasure. Mã phát hành của 8 module JS phía client và CSS mới đã được minify/kiểm cú pháp sau các sửa cuối.


## F-LD-HOME — sửa sau soát (25/10/2026)

Đã sửa HIGH duy nhất của REVIEW_LD-HOME.md: chat nội thất có ngữ cảnh căn hộ và snapshot người đủ quyền nhận tại lúc gửi. Người ngoài, khách đến sau và người ở căn khác không được dùng ref đoán hoặc tọa độ phố làm bằng chứng. Người nhận thật vẫn báo cáo không-ref hợp lệ sau khi rời nhà; context chỉ gồm tin cùng căn thuộc audience của người báo cáo, shadow chỉ thuộc người gửi.

Tin nhà không vào feed/context phố hoặc chat_log thiếu metadata phòng; ring RAM có giới hạn giữ metadata, snapshot báo cáo vẫn lưu bền. Giữ kiểm duyệt, rate limit, mute, xử lý tự hại. Chặn SAY phố không có ngữ cảnh khi session còn lease trong nhà, tránh gói WebSocket/UI cũ tạo bằng chứng cho tin chưa phát.

Hồi quy bổ sung trong server/test/homes.test.js và homes_http.test.js: người ngoài không tạo counted evidence/mute; ref đoán, context phố, căn khác, sửa audience bên gọi, người nhận rời phòng vẫn báo cáo hợp lệ, shadow, gói phố cũ và endpoint thật.

Kết quả cuối: node --check 21 tệp và diff check đạt; hồi quy 8/8; Pages/wave7 79 đạt + 1 skip; server 739 test, 735 đạt + 3 skip + duy nhất SO-9 trượt. Net lượt cuối 420/421 (roadprobe thời gian), hai nhóm benchmark nền chạy riêng 19/19. E2E 11/11; diag lite/full TIER1/TIER3 RTX 4060 đều 0 lỗi JS, đã tự đóng Chrome/server qua script giữ gpulock/cổng 10010–10014.

Ảnh/tờ xem nhanh và log hồi quy ở phaseD/ld/home_review/. Giới hạn harness nhẹ hai client và Supabase sản xuất giữ nguyên như báo cáo gốc. Không còn HIGH chưa sửa; SO-9 và benchmark nền được giữ nguyên với lý do tại mục “Đã sửa” cuối báo cáo soát.
