# TUT-A — Cư dân mới đến Phố Cảng

Chủ dự án duyệt ngày 25/10/2026. Mục tiêu đầy đủ: **58 phút, 56 thao tác, 6 chương**. Thời lượng là ngân sách thiết kế, chưa phải số đo phiên người mới. TUT-A cung cấp bộ chỉ dẫn và nối tính năng có sẵn; TUT-B nối các nhánh còn thiếu rồi chạy nghiệm thu trọn giờ đầu.

**Cập nhật TUT-B:** thêm hai thao tác vào cửa hàng và TTTM thật sau Nhà; catalog hiện là **58 thao tác, 60 phút thiết kế**. Các ID cũ giữ nguyên. Mục tiêu thực nghiệm vẫn 45–65 phút; chưa được thay ngân sách thiết kế bằng số đo QA có replay/đặt vị trí. Báo cáo TUT-B ghi riêng tình trạng từng phần còn thiếu và bằng chứng thực chạy.

Linh — hướng dẫn viên có sẵn (`guide`, x=10,z=14) ở quảng trường Nhà hát — đón người chơi trực tiếp. “Mới đến à? Lại đây Linh chỉ một vòng nhé.” Sau phần đầu, Linh giao việc qua thông báo điện thoại và cuộc gọi NPC trong Danh bạ. Cuộc gọi không dùng mic thật. Câu ngắn, thân thuộc; không buộc người chơi chọn cách xưng hô hoặc giới tính.

Luôn chỉ dẫn một việc. Người chơi được đi bất cứ đâu, mở bất cứ tính năng nào, bỏ qua một bước/cả chương hoặc Làm sau. Không khoá tính năng, không tự chi tiền, không ép quay trả phí hoặc xin quyền mic. Mỗi dòng dưới đây chỉ có một điều kiện hoàn thành. Những đường đi dài được tính vào ngân sách bước đó; không kéo dài bằng đồng hồ chờ giả.

## Phạm vi và nguồn

Đã đọc `CLAUDE.md`, `KNOWLEDGE.md` (kiến trúc, hệ toạ độ, QA, kinh tế và §10), `content/dot3q/tutorial.json`, reducer/client/server Đợt 3 và `phaseD/C1B_REPORT.md`. T0–T13 là 14 bước thực thi; “T14/tốt nghiệp” là trạng thái kết thúc, không phải ID trong reducer. Không thay đổi biên nhận xe, epoch, kiểm vị trí hoặc cấp thưởng Đợt 3.

Đối chiếu `tonghop` và báo cáo LD-LIFE1/LIFE2; đọc báo cáo HOME/QUAN từ nhánh tương ứng và CLOCK/LOAD tại thư mục bàn giao `C:/Users/Admin/hp-world-work/phaseD/ld/`. CLOCK đã có nền UTC+7 trong tonghop; HOME/QUAN chưa có ở worktree này. LOAD báo FAIL mục tiêu tối ưu, không lấy đó làm chứng nhận hiệu năng. FIX-FEET/đèn/xe/nền đọc qua các mục tích hợp §10; TUT không sửa hình học hay phép đo của chúng. Không có báo cáo INTERIOR riêng trong cây hiện tại: nội thất theo hợp đồng LD-HOME, không dựng hệ thứ hai.

`js/coach/catalog.js` là danh sách ID/sự kiện/thời lượng dùng chung. `connected:false` không được tự hoàn thành; Cẩm nang ghi “Chờ nối tính năng”. Tính năng cần online như Ví/nghề/Hội không được hiện như đang dùng được ở solo. Những bước xã hội có mục tự đánh dấu **Mở khi chơi trực tuyến**. Bước đời thường đã nối bàn cà phê → ngồi ghế D1 thành công → mua trà sau ACK; không lấy click làm chứng cứ mua. LIFE2 check-in phát sự kiện sau dấu được ghi. TUT-A chưa được coi là nghiệm thu toàn bộ 58 phút.

## Phần thưởng — Gói khởi nghiệp (hợp đồng TUT-B)

Ngân sách tiền mới: chương 1/2/3/4/5/6 lần lượt **2.000 / 2.000 / 3.000 / 3.000 / 2.000 / 3.000 đồng**, tổng 15.000. Lương nghề và tiền món ăn giữ đúng D1, không nhân đôi; 150.000 tiền đầu vào cũ không cộng lại. Thưởng từng chương chỉ tại dòng cuối của chương; các dòng khác thưởng 0. Không thưởng cho thao tác quay trả phí, mời bạn, chat tự do hay mở mic.

Kết thúc tại Nhà hát: Linh trao chìa khoá, xe máy cơ bản gắn tài khoản (ID mới dự kiến `resident_motorbike`; starter Đợt 3 hiện chỉ có jacket/helmet/bag/ticket), bộ “Cư dân mới”, một chậu lá nội thất, danh hiệu “Cư dân Phố Cảng” và khung chụp chung Linh. Xe gắn tài khoản, không bán/chuyển thành tiền; không đổi thành xe D1 400.000 để tránh bán chênh lệch. Chậu lá đối chiếu LD-HOME 12.000; trang phục/danh hiệu mỹ thuật, không chỉ số. Tổng tiền mặt 15.000 tương đương 3% nhịp nghề Vừa ~500.000/ngày; đồ là tiện ích dùng thử lâu dài, không nguồn sinh lời. D1 duyệt lại mô phỏng trước khi bật cấp thưởng mới.

**Thẩm quyền:** TUT-A chỉ ghi tiến độ học, tuyệt đối không dùng `resident_progress` làm chứng cứ cấp tiền/đồ. TUT-B phải dùng sự kiện đã xác minh từ dịch vụ nghề/nhà/quán/xe và sổ cái `ledger()` trong cùng transaction khoá account; khoá idempotency `resident:v1:<account>:chapter:<n>` và `resident:v1:<account>:starter`. Receipt kiểm intent/version, ACK sau commit, retry cùng receipt sau reconnect. Bỏ qua được học tiếp và được quyền vào nhà; không sinh bằng chứng hoàn thành hay tiền thưởng bước. Bộ starter cũ đã cấp phải được ánh xạ từng món, chỉ bổ sung phần chênh lệch, không cấp xe/đồ thứ hai. Replay chỉ luyện thao tác, không reset receipt. Việc cấp gói và lễ nhận chìa khoá chờ TUT-B vì Nhà chưa gộp; không giả cấp tại client.

## Hướng dẫn UI và thế giới

API `coach.point(target, {text,key,pulse,world,dim})`, `coach.clear()`. Có `setEnabled(bool)` và `destroy()` để Cài đặt/lifecycle dùng. Khoá được khai báo bằng `data-coach`, không tìm theo chữ dịch. HUD: `hud.left/right/top/map/bottom`, điện thoại `hud.phone`; icon **bên trong** điện thoại `app.<id>`, Danh bạ `contact.guide.call`, Ví `wallet.shop/try/wheel/free-spin/garage`, bản đồ `map.search/result/route`. Nút cũ có ID nhận `control.<id>`; nút động có khoá theo action/item hoặc app/container. Các bước chỉ tham chiếu khoá ngữ nghĩa tường minh.

Khi nút nằm trong HUD đang thu, vòng sáng chỉ nút mở cụm trước. Khi cần app mà điện thoại đang cất, chỉ nút điện thoại; khi đang ở app khác, chỉ Lùi rồi icon app. Không tự mở/cướp focus/click. Vòng vàng thở chậm 1,5 giây + bàn tay; `dim:true` chỉ mờ nhẹ, lớp phủ luôn `pointer-events:none`. `prefers-reduced-motion` bỏ animation; thông tin vẫn có vòng tĩnh và chữ. Tooltip dùng textContent và giới hạn độ dài, không nhận HTML từ sự kiện. Cài đặt điện thoại có công tắc chỉ dẫn, lưu ở máy.

Vị trí được đọc lại theo VisualViewport/rect trong rAF nên đổi cỡ, xoay máy, bàn phím ảo và thay thiết bị nhập không giữ rect cũ. PC hiện phím, chạm hiện “Chạm”; HUD lấy phím F1–F5 hiện hành (F6 ẩn/hiện tất cả, F7 đi dạo; không chiếm phím F tương tác hiện có). Mục tiêu thế giới: một cột sáng + mũi tên 3D không bóng/va chạm, camera đang chơi chiếu ra NDC; ngoài khung hoặc sau lưng có mũi tên mép màn hình. Lớp `coach` trên map/minimap vẽ dấu vàng và tuyến có sẵn từ map2; không dựng đường thẳng xuyên sông/nhà thay tuyến thật, không thay đích tự người chơi chọn. Bước đổi tuyến tạo lại đích Linh chỉ khi tuyến trước đã kết thúc.

## Tiến độ, chuyển đổi và số liệu

Lưu cục bộ `hp3d.resident.v1.<owner>`, phân biệt solo/tài khoản; JSON sai hoặc storage quota báo lỗi và không cấp thưởng. API `/v1/resident` dùng access token hiện có, account active/tuổi được chơi, rate limit và body limit; Postgres/Supabase qua máy chủ D14, không mở quyền bảng cho client Supabase. Migration `180_resident_coach.sql`, FK CASCADE; runner D14 áp FORCE RLS. Docker chép đúng hai module thuần catalog/progress, không DOM/Three vào server.

Merge tiến độ không xoá bước đã có khi reconnect/tab cũ. Mỗi sự kiện chỉ được controller nhận cho bước đang dẫn; khác bước/replay không mở thưởng. Rời trang vẫn có local; online gửi gom ngoài tick truy vấn DB, thử lại sau lỗi. Khi đổi account phải nạp save riêng, không nhập dữ liệu solo vào account. Làm lại trong Cẩm nang dùng con trỏ luyện riêng; không xoá bản hoàn thành máy chủ.

T0–T13 cũ: map các thao tác đã học sang trường `legacy` trong catalog (đi bộ T0, chạy T2, camera T3, map T4, NPC T5, xe đạp T7, xe máy T9, nghề T10, ăn T11, hộ chiếu T13). Lưu nguyên save/receipt cũ; các thao tác mới chưa biết tiếp tục từ mục đầu chưa học. Người đã tốt nghiệp/bỏ qua hoặc người chơi cũ chỉ có tiến độ bản cũ không bị ép bắt đầu lại; Cẩm nang vẫn cho tập từng mục.

Số liệu bước học **tắt mặc định**, checkbox đồng ý riêng trong Cẩm nang, chỉ gửi step/status; không vị trí/đường đi/chat/âm thanh. Server giữ `active_step/active_at` chỉ khi consent=true và quan sát done/skipped một lần; admin đọc số tài khoản chưa đổi bước ≥24 giờ theo bước. Đây là chỉ số ngừng học, không khẳng định người chơi thoát game. Tắt consent xoá quan sát và active timestamp trong transaction. Bảng tiến độ cần để chơi tiếp không phải telemetry. Xoá account xoá cả hai bảng. Không dùng consent cho tính năng xã hội hoặc cấp thưởng.

## Bạn đồng khoá và các điểm nối TUT-B

Chỉ khi online và policy hiện tại cho phép: ghép cùng giai đoạn nhập môn, nhóm 2–4, kiểm chặn hai chiều/tuổi/quyền chơi trước khi gợi ý, không tự kết bạn hay tự vào Hội. Có nút đồng ý từng lời mời. Không có người phù hợp: Linh/NPC đóng vai ở màn tập (ghi rõ NPC), đánh dấu “đã tập với NPC”, nhắc thử lại với bạn thật, không giả tin nhắn người thật. Mic chỉ xin quyền sau thao tác chủ động, online + đủ tuổi + đã liên kết Google + server policy; từ chối không chặn tốt nghiệp. Những thao tác này chưa có cohort service trong tonghop nên chưa bật trong TUT-A.

TUT-B nối LD-HOME (`home:entered/placed` sau ACK), LD-QUAN (`quan:opened/cooked`), D4 (`photo:saved` sau tải ảnh), xe ôm tới đích, dừng đèn đỏ đã xác minh và cohort/chat/Hội/mic. Chế độ chụp, nghề và social hiện có vẫn mở tự do; giai đoạn chưa có adapter không được lấy click nút làm bằng chứng tiền/đồ.

## Điều kiện nghiệm thu

Unit: rect/tooltip ở 1366×768, 1920×1080, 390×844, 360×740 và xoay ngang; HUD thu/mở, app chưa mở, node bị thay; NDC ngoài màn/sau lưng ra đúng mép, clear/destroy không còn marker. Trình duyệt: chuỗi đã nối bằng input thật ở solo và máy chủ test online, kiểm reload và consent/revoke. Ảnh ghi rõ bước thực/fixture, có vòng sáng hoặc mũi tên; tờ xem nhanh tại `review/index.html`. Diag lite/full, tests/pages + wave7, tests/net, không đổi ngưỡng benchmark để lấy xanh. QA chỉ dùng 10130–10139, gpulock + shell wrapper, finally/trap đóng đúng Chrome/server của lượt này. Chưa chạy được kiểm nào phải ghi rõ, không coi harness sẵn có là PASS.

## Bảng thao tác

Thưởng trong bảng là ngân sách **chờ sổ cái TUT-B**, không phải tiền client đang cấp. “tonghop” chỉ adapter đã bật; mục khác ghi nhánh cần nối.

<!-- STEP_TABLE -->

| Bước/chương | Phút | Một thao tác có ích | Sự kiện hoàn thành | Thưởng dự kiến | Phụ thuộc |
|---|---:|---|---|---|---|
| 1. `linh` · Chào phố Cảng | 1 | Lại chào Linh ở quảng trường Nhà hát nhé. | `talk:guide` | 0 | tonghop |
| 2. `walk` · Chào phố Cảng | 1 | Đi vài bước quanh quảng trường cho quen chân. | `move:8` | 0 | tonghop |
| 3. `camera` · Chào phố Cảng | 1 | Xoay nhìn Nhà hát một chút nhé. | `camera:45` | 0 | tonghop |
| 4. `run` · Chào phố Cảng | 1 | Chạy một đoạn ngắn tới chỗ thoáng. | `run:2` | 0 | tonghop |
| 5. `hud-left` · Chào phố Cảng | 0.4 | Mở cụm nhân vật và nhiệm vụ. | `hud:left` | 0 | tonghop |
| 6. `hud-right` · Chào phố Cảng | 0.4 | Mở cụm menu nhé. | `hud:right` | 0 | tonghop |
| 7. `hud-top` · Chào phố Cảng | 0.4 | Mở cụm giờ và thời tiết. | `hud:top` | 0 | tonghop |
| 8. `hud-map` · Chào phố Cảng | 0.4 | Chạm cụm bản đồ để xem phố. | `hud:map` | 0 | tonghop |
| 9. `hud-bottom` · Chào phố Cảng | 0.4 | Mở cụm trò chuyện và động tác. | `hud:bottom` | 2.000 đ/chương (TUT-B) | tonghop |
| 10. `phone` · Điện thoại của mình | 0.5 | Linh nhắn rồi. Mở điện thoại nào. | `phone:home` | 0 | tonghop |
| 11. `contacts` · Điện thoại của mình | 0.5 | Mở Danh bạ để tìm Linh. | `app:contacts` | 0 | tonghop |
| 12. `call-linh` · Điện thoại của mình | 1 | Gọi Linh. Có việc nhỏ cho mình đây. | `call:guide` | 0 | tonghop |
| 13. `notebook` · Điện thoại của mình | 0.5 | Xem việc đang làm trong Sổ tay. | `app:quests` | 0 | tonghop |
| 14. `wallet` · Điện thoại của mình | 0.5 | Mở Ví xem tiền của mình. | `app:wallet` | 0 | tonghop · online |
| 15. `settings` · Điện thoại của mình | 0.5 | Mở Cài đặt. Gợi ý tắt bật ở đây nhé. | `app:settings` | 0 | tonghop |
| 16. `guide` · Điện thoại của mình | 0.5 | Mở Cẩm nang. Muốn tập lại thì quay về đây. | `app:resident-guide` | 2.000 đ/chương (TUT-B) | tonghop |
| 17. `map` · Đi cho đúng đường | 0.5 | Mở Bản đồ tìm lối đi nhé. | `app:maps` | 0 | tonghop |
| 18. `search` · Đi cho đúng đường | 0.5 | Gõ Bưu điện vào ô tìm kiếm. Linh nhờ tìm đường nhé. | `map:search` | 0 | tonghop |
| 19. `destination` · Đi cho đúng đường | 0.5 | Chọn Chỉ đường tới địa danh vừa tìm. | `map:destination` | 0 | tonghop |
| 20. `follow` · Đi cho đúng đường | 3 | Đi theo vệt đường tới điểm hẹn. | `map:arrive` | 0 | tonghop |
| 21. `reroute` · Đi cho đúng đường | 1 | Rẽ sang phố bên cạnh. Bản đồ sẽ tìm lại lối. | `map:reroute` | 0 | tonghop |
| 22. `bicycle` · Đi cho đúng đường | 2 | Mượn xe đạp, đạp một vòng ngắn. | `ride:bicycle` | 0 | tonghop |
| 23. `motorbike` · Đi cho đúng đường | 2 | Lên xe máy, đi chậm cho quen tay. | `ride:motorbike` | 0 | tonghop |
| 24. `red-light` · Đi cho đúng đường | 1 | Dừng trước vạch khi đèn đỏ nhé. | `traffic:legal-stop` | 0 | tonghop |
| 25. `moto-call` · Đi cho đúng đường | 1 | Gọi xe ôm trong Danh bạ. | `moto:called` | 0 | tonghop |
| 26. `moto-ride` · Đi cho đúng đường | 1 | Ngồi xe ôm tới điểm hẹn. | `moto:arrived` | 0 | TUT-B/xeom |
| 27. `boat` · Đi cho đúng đường | 3 | Lên thuyền ngắm bến sông một đoạn. | `ride:boat` | 3.000 đ/chương (TUT-B) | tonghop |
| 28. `job-accept` · Tự kiếm đồng đầu | 1 | Nhận một việc giao hàng đầu tiên. | `job:accept` | 0 | tonghop · online |
| 29. `job-pay` · Tự kiếm đồng đầu | 3 | Giao đúng điểm, nhận đồng công đầu. | `job:paid` | 0 | tonghop · online |
| 30. `shop` · Tự kiếm đồng đầu | 0.5 | Mở cửa hàng, xem bộ đồ mình thích. | `wallet:shop` | 0 | tonghop · online |
| 31. `try-on` · Tự kiếm đồng đầu | 1 | Thử bộ đồ. Xoay xem vừa mắt chưa. | `wallet:preview` | 0 | tonghop · online |
| 32. `wheel` · Tự kiếm đồng đầu | 0.5 | Xem tỉ lệ công khai trước khi quay. | `wallet:wheel` | 0 | tonghop · online |
| 33. `free-spin` · Tự kiếm đồng đầu | 0.5 | Dùng lượt miễn phí. Hết lượt thì để mai nhé. | `wallet:free-spin` | 0 | tonghop · online |
| 34. `garage` · Tự kiếm đồng đầu | 0.5 | Mở Gara xem xe của mình. | `wallet:garage` | 3.000 đ/chương (TUT-B) | tonghop · online |
| 35. `home-enter` · Một mái nhà, một góc phố | 1.5 | Vào nhà mình, nghỉ chân một chút. | `home:entered` | 0 | tonghop |
| 36. `home-place` · Một mái nhà, một góc phố | 2 | Đặt chậu lá vào góc nhà nhé. | `home:placed` | 0 | tonghop |
| 37. `interior-shop` · Một mái nhà, một góc phố | 1 | Ra phố, ghé cửa hàng có cửa vào rồi bấm E nhé. | `interior:shop` | 0 | tonghop |
| 38. `interior-mall` · Một mái nhà, một góc phố | 1 | Ghé Trung tâm thương mại, xem các khu bên trong nhé. | `interior:mall` | 0 | tonghop |
| 39. `quan-open` · Một mái nhà, một góc phố | 2 | Mở quán nhỏ, chọn một món đất Cảng. | `quan:opened` | 0 | tonghop |
| 40. `quan-cook` · Một mái nhà, một góc phố | 2 | Nấu một phần bánh đa cua mời khách. | `quan:cooked` | 0 | tonghop |
| 41. `food` · Một mái nhà, một góc phố | 1 | Ăn một món Hải Phòng cho ấm bụng. | `food:eaten` | 0 | tonghop |
| 42. `leisure` · Một mái nhà, một góc phố | 1 | Mở Hoạt động, tìm bàn cà phê vườn hoa nhé. | `app:activities` | 0 | tonghop |
| 43. `cafe-seat` · Một mái nhà, một góc phố | 1 | Ngồi vào bàn cà phê, nghỉ chân một chút. | `life:cafe-seated` | 0 | tonghop |
| 44. `cafe-drink` · Một mái nhà, một góc phố | 1 | Gọi một cốc trà cho mát nhé. | `life:drink` | 0 | tonghop |
| 45. `check-in` · Một mái nhà, một góc phố | 1 | Check-in một góc phố mình vừa ghé. | `life:checkin` | 0 | tonghop |
| 46. `photo` · Một mái nhà, một góc phố | 1 | Mở chế độ ảnh, lưu một tấm kỷ niệm. | `photo:saved` | 0 | tonghop |
| 47. `clock` · Một mái nhà, một góc phố | 0.5 | Xem giờ Việt Nam và trời hôm nay. | `hud:top` | 0 | tonghop |
| 48. `landmark` · Một mái nhà, một góc phố | 1 | Đọc bảng địa danh ngay gần mình. | `landmark:read` | 0 | tonghop |
| 49. `passport` · Một mái nhà, một góc phố | 0.5 | Mở Sổ tay xem dấu hộ chiếu vừa nhận. | `app:quests` | 2.000 đ/chương (TUT-B) | tonghop |
| 50. `cohort` · Bạn đồng khoá · nhận chìa khoá | 1 | Tìm bạn đồng khoá. Vắng bạn thì tập cùng Linh. | `social:cohort` | 0 | tonghop · online |
| 51. `friend` · Bạn đồng khoá · nhận chìa khoá | 1 | Gửi lời kết bạn tới bạn đồng khoá. | `social:friend` | 0 | tonghop · online |
| 52. `group` · Bạn đồng khoá · nhận chìa khoá | 1 | Lập nhóm nhỏ cùng bạn mới nhé. | `social:group` | 0 | tonghop · online |
| 53. `club` · Bạn đồng khoá · nhận chìa khoá | 1 | Mở Hội, xem một Hội hợp với mình. | `app:club` | 0 | tonghop · online |
| 54. `club-join` · Bạn đồng khoá · nhận chìa khoá | 1 | Gửi đề nghị tham gia Hội mình chọn. | `club:joined` | 0 | tonghop · online |
| 55. `chat` · Bạn đồng khoá · nhận chìa khoá | 1 | Chào bạn bằng một câu trong trò chuyện nhóm. | `social:chat` | 0 | tonghop · online |
| 56. `mic` · Bạn đồng khoá · nhận chìa khoá | 0.5 | Đủ tuổi và đã liên kết tài khoản thì thử mic; không muốn nói thì Bỏ qua bước nhé. | `social:mic` | 0 | tonghop · online |
| 57. `feedback` · Bạn đồng khoá · nhận chìa khoá | 0.5 | Mở Góp ý. Có gì vướng cứ nói Linh nghe. | `feedback:open` | 0 | tonghop · online |
| 58. `keys` · Bạn đồng khoá · nhận chìa khoá | 3 | Về Nhà hát nhận chìa khoá cùng Linh nhé. | `starter:ceremony` | 3.000 đ/chương (TUT-B) + gói đồ + lễ ảnh | TUT-B/ledger |
