# QA-MP · 26/10/2026

**Trạng thái: NOT READY.** Kiểm trên nhánh `qa-mp`, baseline `d3f9fbf8` (trùng tonghop lúc bắt đầu). Không push/deploy. Bộ ảnh: [QA-MP/index.html](QA-MP/index.html).

## Phương pháp và giới hạn

- Đã đọc CLAUDE.md, các phần gpulock/harness và tích hợp mới trong KNOWLEDGE.md, PLAYTEST_GUIDE.md, cấu trúc/cờ/thời lượng TRUYEN_V2.md và C2A/B/C_REPORT.md. Giữ nguyên toàn bộ câu chữ truyện.
- Chrome hệ thống headless, WebGL ANGLE D3D11 thật, gpulock + `tools/qa/qa_mp.sh`; cổng 10740–10752. GPU ghi thực tế: NVIDIA GeForce RTX 4060 Laptop GPU; lite TIER1, full TIER3. Không dùng SwiftShader, không virtualize rAF.
- Truyện online bắt đầu với tài khoản guest mới, không seed tiến độ/tiền/truyện; harness gốc của tác giả đi bằng input, đọc 15 ký tự/giây, không bật SMOKE/skip xe. Ảnh từng cảnh là lúc hoàn tất cảnh, không phải video mọi khung tư thế.
- Bốn client là bốn browser context độc lập trong cùng một Chrome/GPU, HTTP/WS/PGlite chung. Đây là fixture người quay lại: vị trí, nhập môn, tuổi/tin cậy và ví được chuẩn bị trong DB cục bộ. Không coi là bốn người mới cùng chơi từ đầu; không chứng nhận đăng nhập Supabase production.
- Thiên phú/nội thất/đời sống/Trải nghiệm có lượt fixture riêng; teleport chỉ dùng ở các lượt được ghi là fixture. Không cộng các lượt đó thành một phiên người mới 60 phút liên tục. Không chứng nhận vi âm thanh người thật, mạng WAN, CCU, SLA hiệu năng hay quyền phát hành tài sản.
- Giữ `attempts-initial-multiplayer/` và log các lần harness lỗi. Lần đầu dùng sai API `__hp.net.social/voice`, matcher tên Hội quá dài; không tính các lỗi harness là lỗi sản phẩm. Hội đã tạo được trong ảnh ban đầu dù matcher thất bại. LIFE2 harness ban đầu tìm launcher Thú vui đã bị gộp; chạy lại theo Hoạt động.

## Các lượt đã xác minh

| Phạm vi | Kết quả/bằng chứng |
|---|---|
| Truyện đủ 6 chương | `story/timed.json`: completed=true, 18/18 cảnh claimed trong DB, không SMOKE; tổng 1.636,836 giây (**27:16,8**, nằm trong 26–32 phút). Chương1–6: 341,600 / 226,574 / 236,403 / 276,882 / 195,024 / 360,353 giây. Hai chuyến sau xe 76,557 và75,630 giây; thao tác ngồi, ăn thật, lưu/chia sẻ ảnh, đi cùng, đá cầu và lựa chọn có ACK. Tin Linh mở lớp Trải nghiệm được assertion event bản đồ. 17 console409 đều khớp kết quả LIFE `missed`/`come_closer` đã được ứng dụng xử lý; **0 lỗi chưa xử lý**, không gọi raw console là0. `story-classification.json` kiểm lại18 cảnh và phân loại. |
| Trải nghiệm + bản đồ/chỉ đường | `jobs/browser.json`: desktop lite hoàn tất cafe-opera, chess-opera, shuttle-opera, photo-opera, shop-opera, mall-central; touch full kiểm lớp/lọc/đích và cà phê. Fixture, không đo chuyến đi liên tục. |
| Đời sống | `life/full.json`: cà phê (ngồi/đặt đồ bằng UI), cờ tướng có nước đi và đáp NPC, thể dục, đá cầu căn giờ được ghi nhận; errors=[]; ảnh full-cafe/chess/exercise/shuttle. |
| Thiên phú | `talent/*`: solo/full/lite và online/full/lite; chọn craft, học craft.t1, Quán có preview, đổi sang trade.t1, preview mất ngay; server xác nhận đúng phân bổ, đúng một khoản phí 30.000. Fixture XP/mốc truyện/ví; không phải tự kiếm đủ XP bằng chơi. 0 JS/HTTP lỗi. Ảnh cuối có lúc UI đang tải lại nên không dùng riêng ảnh cuối để khẳng định cây đã render xong. |
| Nội thất | `interior/results.json`: 14 checks; hai phiên authority cùng phòng và chat, sáu ô TTTM, mua/dùng ốp, arcade, đồ ăn NPC, nhà solo, preview quần áo, mua nội thất, quán chủ/khách, nấu/mua cùng phòng; game thật lite/full vào/ra shop/mall. errors=[]. Hai người dùng fixture nội thất và vị trí server chuẩn bị sẵn; không gọi đây là hai city client đi bộ tới phòng. |
| Diag | `diag-lite.log`, `diag-full.log`: đều exit0, 0 lỗi JS; TIER1/TIER3 RTX4060. Các bất biến traffic của mẫu này đều 0; không đóng lỗi kẹt xe đã biết của C2. |
| Pages + wave7 | Sau sửa client: `pages-wave7-final.log`, exit0; 80 bài, 79 pass, 1 skip, 0 fail; 1.018.972ms. Máy bận nên lượt cuối chậm hơn lượt đầu 279.809ms; không dùng thời gian này đánh giá game. |
| Truyện/cờ | `story-unit.log`: 8/8; đủ 512 tổ hợp cờ qua reload/đến kết thúc, staging trả NPC public, bữa cuối chỉ ACK bằng sự kiện ăn thật. Đây là kiểm CPU bổ sung, không phải 512 lượt browser. |
| Bốn city client | `multiplayer/result.json`: mỗi client có 3 peers; chat bốn chiều, redeem mã bạn và danh bạ hai chiều, Hội chủ+3 khách, bảy app điện thoại, hai người cùng roomId TTTM, ngày12:00/đêm21:00, thoại, reconnect đều đạt. Mã kết bạn/mời Hội dùng transport thật; ảnh xác nhận UI danh bạ/Hội, không chứng nhận mọi bước nhập mã bằng UI. Lượt cuối spawn gần cửa TTTM; **không gọi kết quả đó là đi bộ từ bàn cờ tới TTTM** dù tên check cũ có chữ walk. |
| Thoại | Mic tổng hợp, hai kết nối peer `connected`, RTP nhận 6.201 và 8.167 byte; provider thực tế Cloudflare. Không ghi âm, không chứng nhận chất lượng nghe người thật hay thoại Hội. Evidence chỉ giữ provider/trạng thái/số byte, bỏ cấu hình ICE và thông tin xác thực tạm. |
| Mất mạng | Context4 offline + `__hp.net.drop()`, thấy conn=lost và thông báo khám phá/tự nối lại; bật mạng lại thấy live, giữ account ID, có đủ3 peers. Ảnh `multiplayer/offline.png`, `reconnected.png`. Lượt trước đã live nhưng matcher3 peers sai vì hai người đi ra xa; giữ tại attempts-walk. |
| Câu cá / diều | `life2/result.json`:12 ảnh, errors=[] trên full/lite; mua cần+mồi ở chợ, thả mồi có đạo cụ, mua/thả/thu diều, lấy dấu và chế độ ảnh. Đây là fixture vị trí/giờ16:00/thời tiết; chưa chứng nhận bắt được cá và bán cá, hoặc tự đi bộ tới bờ kè. |
| Khựng hình | Bốn client lite/TIER1, RTX4060,120 mẫu rAF/client: p50≈33,2–33,3ms; p95≈33,5–49,9ms; max≈66,8–116,6ms. Có khung dài trong mẫu; đồng thời máy chạy QA khác và truyện ở Chrome thứ hai, **không suy thành SLA hay phép so hiệu năng yên máy**. JSON giữ số đo từng client. |
| Sửa khảo sát | `survey/result.json`: deferred=true khi panel truyện mở, shownAfterClose=true khi đóng truyện, errors=[]. Một tick deadline tổng hợp trong game online thật để kiểm lịch bật hộp, không phải phép đo20 phút hay FPS. Hồi quy `survey-regression-final.log`10/10. Commit `0e58d6a0`. |

## Bảng lỗi/quan sát nhìn thấy

| ID | Mức | Tái hiện / thực tế | Ảnh | Xử lý |
|---|---|---|---|---|
| MP-V01 | P2 | Tài khoản mới, làm xong cảnh 1.1–1.3 bằng hành động truyện. Hướng dẫn vẫn nhắc “Xoay nhìn Nhà hát” ở cả đầu và cuối màn hình; truyện đã cho nhận thưởng. Hai hệ tiến độ chưa thống nhất. | `story/online-story.1.1.png`, `online-story.1.2.png`, `online-story.1.3.png` | Chưa sửa; cần chủ nhập môn/truyện xác định hành vi. Liên quan giới hạn S30/C2-A đã biết, không tạo vé trùng cho adapter xe/chìa khóa. |
| MP-V02 | P2 | Desktop online 1280×720, cụm điều khiển bên phải mở: nút Ví / Wallet bị bó hẹp, chữ xuống dòng và bị nút chia sẻ che; trạng thái Trực tuyến cũng bị cắt. | `story/online-story.1.2.png` | Chưa sửa; cần xác minh bố cục/hit target cùng các cụm HUD. Không suy là không bấm được chỉ từ ảnh. |
| MP-V03 | P2 | Vào mall/shop ở game solo lite/full khi chưa đóng panel truyện. Panel truyện ngoài phố và nhắc nhập môn vẫn nổi trên cảnh trong nhà, kể cả nhắc đi bộ quanh quảng trường. | `interior/game-lite-mall.png`, `game-full-mall.png`, `game-lite-shop.png` | Chưa sửa; ảnh thật tái hiện, luồng vào/ra vẫn qua. Cần quy định pause/ẩn hướng dẫn khi vào phòng. |
| MP-V04 | P3 | Fixture nội thất, tạo/đi vào quán chủ: góc trên lộ “Cannot read properties of null (reading 'rows')”. Harness vẫn đạt các lệnh authority và errors=[] vì thông báo được bắt; cần kiểm UI lỗi nghiệp vụ riêng. | `interior/player-quan.png` | Chưa sửa; chỉ xác nhận trong fixture hiện tại, chưa kết luận lỗi DB người chơi thật. Không giấu vì JSON errors rỗng. |
| MP-V05 | P3 | City client gần bàn cờ, camera mặc định: tán cây và biển Trải nghiệm lớn che avatar/tên người đối diện; đọc danh sách peers không thay thế nhìn thấy rõ người. | `attempts-initial-multiplayer/client-2.png`, `client-4.png` | Chưa sửa; kiểm camera/biển ở mật độ nhiều người, chưa kết luận xuyên cây/tường. |
| MP-V06 | P2 | Sau20 phút trong cảnh5.3, khảo sát “Trước khi kết thúc buổi chơi” tự mở, chặn lựa chọn thoại. Bỏ qua vẫn tiếp tục được; lượt đầu harness timeout, không phải bằng chứng mất tiến độ. | `attempts-timed-survey/failure.png`; sau sửa `survey/deferred-during-story.png`, `survey-after-close.png` | **Đã sửa** `js/demo_feedback.js`: tự khảo sát đợi đóng truyện/ride/modal/nhà/nội thất. Không đổi khảo sát chủ động hay câu chữ truyện. |
| MP-V07 | P2 | Trong phòng TTTM, nhãn/biển Trải nghiệm ngoài phố vẫn vẽ lên khoảng trống trên phòng. | `multiplayer/shared-mall-a.png`, `shared-mall-b.png` | Chưa sửa; cần quản lý visibility các overlay khi vào nội thất. |
| MP-V08 | P3 | Mua cần/mồi, thả câu ở Tam Bạc, full và lite: cần câu nằm cao, lệch khỏi tay/avatar đang ngồi. | `life2/full-fish.jpg`, `life2/lite-fish.jpg` | Chưa sửa; cần kiểm tra anchor và tư thế cầm đạo cụ. Không kết luận lỗi vật lý chỉ từ ảnh. |
| MP-V09 | P2 | Mở chế độ ảnh ở Nhà hát: biển Trải nghiệm hình sao lớn vẫn chiếm phần trên khung hình chụp ở cả full/lite. | `life2/full-photo-scene.jpg`, `life2/lite-photo-scene.jpg` | Chưa sửa; cần ẩn hoặc xử lý biển trong chế độ ảnh; liên quan MP-V05/V07. |
| MP-V10 | P2 | Touch390×844/full, mở bản đồ lớp Trải nghiệm khi coach nhập môn còn hoạt động: hộp “Đi vài bước quanh quảng trường…” che tiêu đề Bản đồ và vùng đầu điện thoại. | `jobs/map-full.png` | Chưa sửa; cần ưu tiên bố cục coach khi điện thoại mở, liên quan MP-V01/V03. Bộ lọc/chỉ đường vẫn qua assertion; không suy nút hỏng chỉ từ ảnh. |
| MP-I01 | Cần điều tra | Đi bằng input theo route preview từ bàn cờ tới TTTM, hai client dừng trong khe giữa hai nhà quá180s. Screenshot cũng cho thấy panel truyện đã mở lại; chưa tách được route/collision/auto-open để quy lỗi. | `attempts-walk-multiplayer/failure-1.png`, result.json | Chưa sửa; không chứng nhận tuyến này đi thông. Lượt phòng chung sau đó chỉ seed điểm spawn gần cửa, không dùng để đóng mục này. |
| MP-K01 | P1 · đã biết | Nhiệm vụ nhóm đủ vai và phần thưởng: có catalog/view riêng nhưng phone Thiên phú chỉ nối tree/respec/profile; API bootstrap cố ý thiếu adapter authority/inventory/clubs, trả service_unavailable. | `multiplayer/group-entry.png` và JSON khi lượt cuối hoàn tất; nguồn `server/src/api/talents.js` | Chưa sửa; thuộc khoảng trống GROUP/ROLES của TAL-INTEGRATE. Không chứng nhận đủ bốn vai hay thưởng chung. |

Không thấy sai dấu tiếng Việt rõ trong các ảnh đã xem; không coi đây là OCR toàn bộ game. Không khẳng định không có lún/lơ lửng/xuyên tường ở toàn thành phố từ ảnh tĩnh đã chụp. Quan sát chưa chắc được giữ đúng mức, không thay nội dung truyện hay nới assertion để xanh.

### Những tiêu chí chưa được chứng nhận

- Nhiệm vụ nhóm đủ vai và thưởng chơi chung chưa chạy được: `group_create` trả HTTP503/service_unavailable. `multiplayer/result.json` có lỗi console503 tương ứng, vì vậy không gọi lượt multiplayer là 0 lỗi console. Đây là khoảng trống đã biết, không phải lỗi mới trùng C2/TAL-INTEGRATE.
- Thoại chỉ chứng minh RTP mic tổng hợp hai chiều; chưa nghe thử bằng người thật. Phòng chung xác nhận TTTM, chưa xác nhận một ngôi nhà riêng chung bốn người.
- Truyện browser chọn phương án đầu mỗi lần; chỗ gọi lại được đi theo nhánh đó. 512 tổ hợp cờ chỉ được kiểm tra CPU, không thay thế chơi từng nhánh trên browser.
- Ảnh ngày/đêm được chụp tại cùng chỗ; biển và avatar che tầm nhìn. Chưa đủ bằng chứng nghiệm thu toàn bộ lịch sinh hoạt/tương tác người dân kiểu mới, hay NPC không đứng giữa đường ở mọi khu vực.
- Các lượt chức năng dùng nhiều fixture riêng. Chưa hoàn thành một phiên liên tục toàn bộ 20 việc/60 phút với 3–4 người mới thật; không dùng các lượt PASS riêng để tuyên bố đạt tiêu chí đó.

Lượt truyện đầu bị khảo sát tự bật chặn ở5.3, lưu trong `attempts-timed-survey/`. Lượt đầy đủ09:43–10:11 vẫn dùng client đã nạp trước bản sửa, xử lý khảo sát bằng nút Bỏ qua thông thường để đi tiếp. Bản sửa được kiểm bằng một browser mới ở `survey/`, sau đó diag lite/full0JS và Pages+wave7 xanh. Thời gian27:16,8 bao gồm đi bộ và thao tác theo harness; máy có việc QA đồng thời. Không dùng một mẫu này để phủ định mẫu24:04 đã ghi trong F-STORY2, hay tự thêm chờ/đổi câu chữ nhằm đạt mục tiêu.

## Tái chạy

`QA_MP_JOBS=story QA_MP_PORT=10740 bash tools/qa/qa_mp.sh` chạy truyện online có chờ đọc; các job khác: multiplayer,talent,interior,life,life2,jobs,diag-lite,diag-full. Chọn base khác trong 10740–10757 khi chạy hai lô độc lập. Wrapper giữ khóa dGPU; từng lô chỉ mở một Chrome, nhiều context là client trong cùng browser. `python tools/qa/qa_mp_index.py` tạo index/contact sheets; đã xem ảnh bằng công cụ xem ảnh, không chỉ kiểm tệp tồn tại.

Các lỗi/điều kiện C2-B/C2-C về Auth production, restore/VPS, giấy phép và nội dung/EN còn mở được tham chiếu theo báo cáo gốc; lượt QA-MP không chứng nhận thay và không phát hành.

## Chốt bàn giao

- Bản sửa nhỏ: commit `0e58d6a0`; không đổi câu chữ truyện. Gói harness/báo cáo được commit riêng trên `qa-mp`, không push/deploy.
- Ảnh từng cảnh/ACK, ảnh hoạt động và các lần thử lỗi nằm trong index cục bộ; ảnh đã được xem trực tiếp và qua contact sheets. Không đưa ảnh hoặc cấu hình thoại vào Git.
- Các harness đóng browser/server trong `finally`. `cleanup.json` ghi kiểm tra cổng10740–10759 và tiến trình QA còn lại sau lượt cuối; không tắt Chrome/server của người khác.
- Báo cáo gốc này ở `C:/Users/Admin/hp-world-work/phaseD/qa/QA-MP_REPORT.md`; bản sao để review trong repo ở `docs/qa/QA-MP_REPORT.md`. Đường dẫn ảnh tương đối trong bảng tính từ thư mục bằng chứng QA-MP, không phải thư mục docs trong Git.
