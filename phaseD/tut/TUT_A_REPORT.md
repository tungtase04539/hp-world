# TUT-A — bàn giao 25/10/2026

Nhánh `d-tut`, worktree `phaseD/d-tut`. Làm một mình, không gọi tác tử con, không push/phát hành, không sửa khoá hoặc dịch vụ sản xuất.

## Kết quả

- [TUT_SPEC.md](TUT_SPEC.md): 56 thao tác, 6 chương, ngân sách 58 phút, câu chuyện Linh/cư dân mới, bảng sự kiện–thưởng–phụ thuộc; quy định gói khởi nghiệp theo kinh tế Vừa, receipt/sổ cái, bạn đồng khoá 2–4 và NPC dự phòng, tuổi/Google/mic, chuyển T0–T13 cũ.
- `js/coach/`: API chỉ dẫn UI/thế giới, rect theo VisualViewport, thở chậm/bàn tay, mờ nhẹ tuỳ chọn, reduced motion, mũi tên mép cho mục tiêu sau lưng/ngoài khung, cột/mũi tên 3D, lớp map/minimap dùng tuyến đường thật. `map2.previewRoute` không đổi đích người chơi. CSS tại `css/coach.css`, nằm trong allowlist Pages.
- Khoá ngữ nghĩa cho HUD, icon app, Danh bạ, Ví và nút tác vụ; nút cũ có ID dùng `control.<id>`, nút vô danh có đường cấu trúc trong container. Bước nhiệm vụ chỉ dùng khoá ngữ nghĩa, không phụ thuộc chữ dịch. HUD đang thu → chỉ nút mở; app chưa mở → chỉ điện thoại/Lùi trước. Cài đặt tắt/bật chỉ dẫn. Thẻ nhiệm vụ ẩn khi mở điện thoại để không che app; gợi ý xoay dọc được xử lý trước mục tiêu nằm dưới nó.
- Controller học theo sự kiện, một mục đang dẫn, bỏ qua bước/chương, Làm sau, tiếp tục, luyện lại qua Cẩm nang, thanh tiến độ và bảng trạng thái theo chương. Lời dẫn từng bước có VI/EN. Idle có nhắc nhẹ khoảng hai phút.
- Đã khai báo **42 bước có adapter**, 14 bước chờ TUT-B. Adapter hiện tại gồm NPC/đi bộ/camera/chạy, HUD, điện thoại/các app đã có, gọi Linh/xe máy, tìm đường/đi tới đích/đổi tuyến, đi xe đạp/xe máy/thuyền, nghề Đợt 3, thử đồ/vòng quay miễn phí/Gara, ăn, ngồi cà phê/mua trà, check-in, hộ chiếu và mở góp ý. Những bước Ví/nghề cần online; nghề còn cần chế độ Đợt 3 có catalog/capability. Không giả mở nghề Đợt 3 trên bản solo công khai.
- Tiến độ local riêng owner, đọc save cũ ngay cả ở cửa vào mặc định; `/v1/resident` xác thực máy chủ, rate/body limit, merge dưới khoá account, retry ngoài tick và chặn phản hồi/yêu cầu chéo tài khoản. Migration `180_resident_coach.sql` qua adapter D14/Supabase máy chủ, CASCADE khi xoá account. Docker bổ sung đúng catalog/progress thuần.
- Consent số liệu bước học riêng, tắt mặc định, người chơi chủ động bật trong Cẩm nang. Server chỉ ghi step/status và mốc đang học khi đồng ý; rút đồng ý xoá observations/active timestamp. Admin có thống kê bước chưa đổi ≥24 giờ. Không ghi đường đi/chat/mic. Tiến độ học không phải chứng cứ cấp tiền/đồ.

## Kiểm chứng

Ảnh và kết quả: [tờ xem nhanh](review/index.html). **Ảnh GAME** là phố/điện thoại thật; **ảnh FIXTURE** chỉ kiểm định vị theo từng khoá, không chứng nhận người chơi đã hoàn thành bước đó. Ảnh tĩnh không thể thể hiện cả chu kỳ animation; CSS animation và reduced-motion có kiểm trình duyệt.

| Kiểm tra | Kết quả / bằng chứng |
|---|---|
| TUT tập trung + điện thoại/HUD/LIFE + DB/HTTP | **33/33 đạt**, `review/tut-focused.log`; gồm legacy save, quota/JSON hỏng, owner isolation, merge cạnh tranh, consent/revoke, cascade, từ chối sửa tiền/accountId và auth |
| Projection 3D thật + hồi quy controller Đợt 3/net adapter | **7/7 đạt**, `review/adapters-final.log`; gồm resident không cần capability quest cũ, token đã resolve, từ chối account khác |
| Hình học | 1366×768, 1920×1080, 390×844, 360×740, 844×390, 740×360; tooltip không ra ngoài; mục tiêu ngoài khung/sau lưng ra mép |
| Trình duyệt solo | **10 ca đạt**, `review/browser-results.json`, `errors=[]`: đi bộ bằng bàn phím hoàn thành bước, replay qua Cẩm nang, phone thật ở 5 viewport, reduced motion, tắt/bật gợi ý |
| Trình duyệt online | **2 chặng đạt**, `review/online-results.json`, `errors=[]`: game + HTTP/WebSocket/PGlite thật; sáu bài điện thoại có input thật → lưu DB; consent/revoke; reload khôi phục tiến độ. Chặng vật lý và cuộc gọi chưa gặp NPC được bỏ qua bằng nút công khai trong lượt rút gọn này |
| Fixture bộ chỉ dẫn | **45 ca đạt**, `review/fixture-results.json`: ảnh 42 bước đã khai báo adapter; HUD thu/mở, node thay mới, clear; điện thoại cất → launcher → icon; context touch hiện “Chạm” |
| Diag lite/full | **0 lỗi JS, exit 0**, `review/diag-lite.log`, `review/diag-full.log`; TIER1/TIER3, RTX 4060, không dùng làm phép đo hiệu năng |
| Pages + wave7 | **79 đạt, 1 skip, 0 lỗi**, `review/pages-wave7-final.log`; đã stage module mới để bộ dựng nhìn thấy tệp mới |
| Net toàn bộ | **428/430 đạt**, `review/net-final.log`. Còn benchmark roadprobe ≤2 µs và mô phỏng giao thông trung tâm 10 phút; không sửa ngưỡng/test/skip để lấy xanh |
| Net kiểm riêng | Roadprobe **12/12 đạt** khi chạy riêng (`review/roadprobe-final.log`). Mô phỏng giao thông vẫn báo **40 xe không tiến đủ 1 m trong >150 s** khi chạy riêng (`review/world-traffic.log`); các tệp mô phỏng/traffic/đồ thị không đổi trong gói này |
| Hồi quy mở rộng xe nhập môn | **54/55 đạt**, `review/unit-final.log`; còn một ca `ride_route_unavailable` ở tuyến cố định (`tests/tutorial3_ride.test.mjs`). Mã tuyến/roadgraph/mapdata không đổi; giữ lỗi để chủ tích hợp xử lý, không sửa biên nhận C1b |
| Cú pháp/whitespace | `node --check` các JS/MJS đổi và `git diff --check` đạt |

Lượt đầu có 404 asset chân trời do worktree thiếu asset. Đã hydrate cục bộ `assets/horizon` + `assets_lite/horizon` từ SHA đang ghim `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`, không đổi SHA/asset, không đưa asset vào commit. Lượt diag cuối và kết quả browser được ghi lại sau đó. Dependencies QA/server cài bằng `npm ci`.

## Giới hạn và nối tiếp

**Chưa chứng nhận cả chuỗi 58 phút hoặc toàn bộ 42 bước qua gameplay E2E.** Lượt game thật kiểm các chặng nêu trên; ảnh của từng adapter còn dùng fixture. Các tác vụ nghề/xe/Ví/đời sống có unit/adapter hiện có và điểm nối mới, chưa có hành trình hoàn chỉnh đi qua tất cả trong một phiên. Không có kiểm Supabase sản xuất; online dùng PGlite qua cùng dịch vụ máy chủ.

TUT-B còn phải nối và nghiệm thu: dừng đèn đỏ bằng bằng chứng hợp lệ; xe ôm tới đích; Nhà/nội thất; Quán/nấu; mở/lưu ảnh; ghép bạn đồng khoá/NPC dự phòng, kết bạn/nhóm/tham gia Hội/chat/mic; lễ nhận chìa khoá và toàn bộ cấp thưởng mới. Những mục chưa có adapter hiện rõ “Chờ nối tính năng”, không tự đánh dấu hoàn thành. Hội chỉ mới nối bước xem app, chưa tự tham gia. Nhóm tuổi/quyền Ví/Hội/mic vẫn do API hiện có quyết định; không nới policy.

**Chưa cấp Gói khởi nghiệp mới.** TUT-A cố ý không nối tiến độ do client khai báo vào ledger; đặc tả đã chốt ngân sách/receipt và yêu cầu ánh xạ starter cũ để không cấp đúp. C2/TUT-B cần dùng sự kiện có thẩm quyền và giao dịch D1 sau khi gộp HOME/QUAN, đồng thời hợp nhất lối vào Cẩm nang với LD-GUIDE. Không tuyên bố ngân sách đề xuất đã được mô phỏng D1 lại.

## Chạy lại và dọn tài nguyên

```sh
HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/tut_review.sh
```

Shell trap đóng HTTP 10130; từng browser `finally` đóng Chrome và nhả khoá; online `finally` gọi `app.stop()` cho 10131/10132. Test HTTP dùng 10133/10134 và cũng `app.stop()`. Không dùng 9600–9699, không tắt tiến trình/khóa của việc khác. Hai script sinh lại bảng/tờ xem nhanh: `node tools/qa/tut_spec.mjs`, `node tools/qa/tut_index.mjs`. Cuối việc kiểm lại listener và tiến trình do chính lượt này mở; kết quả lưu tại `review/cleanup.json`.
