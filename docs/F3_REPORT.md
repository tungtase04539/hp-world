# F3 — Gói nội dung nền tảng ngày demo

Ngày 04/11/2026. Nền trong hộp: `26df685a08da844e689c6d97378772bd256b0099`, commit gốc duy nhất từ bản lưu `noibo` (mốc ngoài hộp `3c347219`). Mọi số dòng dưới đây được đọc từ commit gốc, không từ kế hoạch của chủ dự án. Đầu vào kế hoạch: `/work/attach/F3-in/DEMO_DECISIONS.md`; dùng để chọn chủ đề, không dùng làm bằng chứng tính năng.

Gói `content/platform/demo_day.json` có 21 mục VI/EN: 15 Hỏi đáp, 1 Có gì mới, 4 Lỗi đã biết và 1 thông báo **tắt**. Tất cả là đoạn văn thuần, tự viết. Chỉ nhắc tên game, địa danh và Google trong ngữ cảnh liên kết tài khoản. Không tạo asset, không thay bộ lọc, mã game hay trang quản trị. Bảng thông báo vẫn chưa có mục hoạt động sau nhập mới: đây là quy tắc an toàn chủ dự án yêu cầu, không phải nhập thiếu.

Bằng chứng lưu dần tại `/work/evidence/f3/`: `claims_refs.json`, `claims_at_base.txt`, nhật ký kiểm thử nền/ứng viên, `base_red_*.log`, `import_runs.txt`, `import_first_rows.json`, `import-proof.mjs`, `payment_search.txt`, `visit_ui_search.txt`. Các trích đoạn có tên tệp và số dòng đầy đủ; không chứa dữ liệu người chơi hoặc thông tin đăng nhập.

## Kiểm thử đỏ trên nền

Trước khi tạo tệp mới, hai lệnh không tìm thấy bài kiểm tra (`base_missing_root.log`, `base_missing_server.log`):

```text
Could not find 'tests/f3_platform_content.test.mjs'
Could not find 'server/test/f3_platform_content.test.js'
```

Để chứng minh lỗi do thiếu sản phẩm, đã xuất **chỉ mã nguồn cần nạp** từ commit gốc sang `/work/evidence/f3/base_test_tree/`, thêm đúng hai bài kiểm tra mới, không thêm gói/importer, không sao chép phụ thuộc. Chạy bài root ở gốc cây này, bài máy chủ từ thư mục `server`, cả hai trả mã thoát 1:

```text
Error: ENOENT: no such file or directory, open '/work/evidence/f3/base_test_tree/content/platform/demo_day.json'
  code: 'ENOENT',
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/evidence/f3/base_test_tree/server/scripts/platform-content-import.mjs' imported from /work/evidence/f3/base_test_tree/server/test/f3_platform_content.test.js
  code: 'ERR_MODULE_NOT_FOUND',
```

Nhật ký nguyên vẹn: `base_red_root.log`, `base_red_server.log`. Đây là cây nguồn của commit gốc, không giả lập thiếu tệp bằng cách sửa mã ứng viên.

## Bảng đối chiếu từng mục

Mỗi hàng bao quát toàn bộ mệnh đề thực tế trong cả VI và EN của một mục. Lời chào, lời mời góp ý và lời khuyên không được coi là bảo đảm vận hành. Số dòng trong bảng là điểm bắt đầu đoạn chứng minh; `claims_at_base.txt` lưu cả đoạn đã đọc.

| id | claim (ngắn, VI) | evidence file:line at base | how verified |
|---|---|---|---|
| announcement.welcome | Có Hỏi đáp, Lỗi đã biết và nút góp ý trong game; lời chào không hứa lịch mở hay quà. | `js/ui/platform.js:83`; `js/demo_feedback.js:82` | Đọc vòng render bốn mục và nút mở góp ý; cờ inactive được kiểm bằng schema và DB. |
| whats_new.demo_launch | Có đi dạo, xem trang phục trong Ví & cửa hàng; online có lập Hội, mời nhóm và gửi góp ý. | `js/input.js:75`; `js/phone/wallet.js:80`; `js/club_app.js:141`; `js/ui/platform.js:49`; `js/demo_feedback.js:66`; `js/demo_feedback.js:82` | Lần theo điều khiển, danh mục trang phục, nút lập Hội, lời mời và cổng online của góp ý; không hứa tất cả hoạt động đều mở. |
| faq.controls | WASD/mũi tên di chuyển, cách nhảy, E tương tác; có cần/nút cảm ứng và đổi phím. | `js/input.js:16`; `js/input.js:45`; `js/input.js:75`; `js/ui/touch.js:164`; `js/ui/touch.js:223`; `js/ui/platform.js:163` | Đọc bindings, recompute, hàm touch và lưu settings; không chép phím cũ từ chú thích khác. |
| faq.age16 | Demo từ 16 tuổi; xét năm sinh thận trọng; chỉ lưu nhóm tuổi. | `js/demo.js:8`; `server/src/api/operations.js:9`; `server/src/api/supabase.js:77`; `server/src/api/supabase.js:93` | Công thức trừ thêm một tuổi vì chưa biết sinh nhật; INSERT accounts chỉ có age_band, không có birth_year. Cổng này là đăng ký demo hiện tại, không tuyên bố mọi route legacy đều cấm dưới 16. |
| faq.solo_online | Solo không có kết nối game, đồ cửa hàng ở trình duyệt; online có người khác/nhóm, vòng quay và gara. | `js/main.js:218`; `js/interior/solo-shop.js:3`; `js/interior/solo-shop.js:20`; `js/phone/wallet.js:27`; `js/phone/wallet.js:34`; `js/phone/wallet.js:41`; `js/ui/platform.js:49` | Đọc nhánh nạp net, kho solo, chặn tab wheel và chỉ thêm gara khi online; không nói solo chuyển toàn bộ tiến độ sang tài khoản. |
| faq.saving | Nhân vật/đồ online theo tài khoản; chơi khách rồi liên kết Google; đổi thiết bị dùng cùng nhân vật, khách mất kho phiên có thể mất truy cập; không gộp tiền/đồ hai tài khoản. | `js/net/supabase.js:12`; `js/net/supabase.js:55`; `server/src/api/supabase.js:60`; `server/src/api/supabase.js:75`; `server/src/api/linked-identity.js:17`; `server/src/game/persist.js:195`; `server/src/game/economy.js:25`; `js/net/session.js:395`; `js/demo_content_online.js:13` | Kho phiên bền trên trình duyệt, linkIdentity giữ danh tính; máy chủ tìm đúng account, từ chối identity_conflict; nhân vật/ví/đồ đọc ghi theo account. Không hứa giữ tiến độ cho bản phát hành tương lai. |
| faq.guest_chat | Khách chưa liên kết chỉ có câu nhanh, không mic; liên kết không bỏ điều kiện tuổi, tin cậy, kiểm duyệt. | `server/src/social/trust.js:89`; `server/src/social/trust.js:113`; `server/src/social/trust.js:210`; `js/shared/trust.js:185`; `js/shared/trust.js:212`; `server/src/chat/index.js:752`; `server/src/game/voice.js:11` | Tài khoản chưa liên kết bị cap mức tin cậy; chat từ chối câu tự do, voice kiểm full/age/trust/sanction. |
| faq.economy | Hoàn tất hợp đồng có lương tiền game; nhịp tích luỹ phụ thuộc hợp đồng, thời gian làm và tiền trong ngày; xem giá trước mua. | `js/shared/jobs3.js:27`; `server/src/game/jobs3.js:26`; `server/src/game/jobs3.js:118`; `server/src/game/jobs3.js:139`; `js/phone/wallet.js:79`; `js/phone/wallet.js:83`; `phaseD/more/ECON_BAL_REPORT.md:15`; `phaseD/more/ECON_BAL_REPORT.md:33` | Đọc công thức và ghi lương; báo cáo kinh tế phân biệt mô phỏng với thời gian thực. Không biến mục tiêu 2–3 giờ hoặc một tuần thành cam kết cho mọi người. |
| faq.spend4 | Bốn lựa chọn: trang phục/tủ đồ, mua/thuê xe, quay chủ đề, nâng tầng xe sở hữu; chỉ tiền game, không mua số dư bằng tiền thật hay rút ra tiền thật. | `js/phone/wallet.js:79`; `js/phone/wallet.js:80`; `js/phone/wallet.js:89`; `js/phone/wallet.js:96`; `server/src/game/economy.js:11`; `server/src/game/economy.js:36`; `server/src/game/economy.js:53`; `server/src/game/economy.js:78`; `js/demo_content_online.js:14` | Xem từng nhánh buy/rent/upgrade/spin/equip và sổ cái; mọi khoản trừ lấy giá server. Đọc toàn bộ API kinh tế và tìm luồng thanh toán trong mã runtime/phụ thuộc; không có đường nạp/rút tiền thật. Bốn lựa chọn này không được mô tả là bốn tab hiện tại của Ví. |
| faq.wheel | Một free/ngày dùng chung chủ đề; giá 60.000; cơ bản 98/2; sau 49 trượt cùng chủ đề lượt 50 hiếm; trúng hiếm đặt lại; trùng trả tiền theo mức hiện trên vòng quay. | `js/shared/economy.js:4`; `js/shared/economy.js:16`; `js/shared/economy.js:31`; `js/shared/economy.js:33`; `server/src/game/economy.js:53`; `server/src/game/economy.js:66`; `js/phone/wallet.js:97`; `js/phone/wallet.js:101` | Kiểm random 0–9999, ngưỡng 200, PITY=50, misses theo theme, daily_free theo account/day và refund theo món. Bài root đối chiếu các con số với hằng số và drawPrize thật. Ngày free theo giờ Việt Nam trong mã; pack chỉ nói mỗi ngày. |
| faq.garage | Thuê 24 giờ hoặc mua sở hữu; chỉ xe mua được nâng tầng; sơn/ánh kim/đèn đổi, tốc độ theo loại; có giá trước chọn. | `server/src/game/economy.js:82`; `server/src/game/economy.js:88`; `server/src/game/economy.js:94`; `js/phone/wallet.js:89`; `js/economy.js:21`; `js/vehicles.js:162`; `js/vehicles.js:293` | Thời hạn now+86400000; nâng đòi owned; cosmetic chỉ sửa hiển thị, tốc độ từ template loại xe. |
| faq.club | Lập/xin vào/nhận lời mời; dùng công trạng đổi món theo cấp Hội; đồ gắn tài khoản, không trao đổi. | `js/club_app.js:141`; `js/club_app.js:148`; `js/club_app.js:203`; `server/src/game/clubs.js:91`; `server/src/game/clubs.js:118`; `server/src/game/clubs.js:134`; `server/src/game/clubs.js:225` | UI gọi lệnh thật; apply tạo đơn, buy kiểm cấp và trừ merit, kho theo account; allowlist không có trao đổi vật phẩm. Không dùng báo cáo cũ để nói trụ sở chưa có nội thất. |
| faq.group_join | Mời bạn đã kết bạn, nhận lời, tối đa 4; chưa có nút đến chỗ bạn tại màn này; dùng bản đồ đến hồ/quảng trường. | `js/ui/platform.js:49`; `js/ui/platform.js:53`; `js/ui/platform.js:58`; `js/ui/platform.js:65`; `server/src/api/platform.js:128`; `server/src/api/platform.js:142`; `server/src/api/platform.js:200` | Đọc trọn party UI; tìm nhãn/visit call trong js không có kết quả. API visit có nhưng không đưa thành hướng dẫn nút chưa tồn tại. Lộ trình routeTo thật dùng landmarks và bản đồ. |
| faq.mic | Cần điều kiện tuổi/tin cậy, dịch vụ sẵn sàng, chủ động Bật mic và quyền trình duyệt; giữ V/nút nói; 16–17 tự chọn xung quanh, 18+ đủ điều kiện có lựa chọn sẵn nhưng không tự thu mic. | `server/src/game/voice.js:11`; `server/src/game/voice.js:187`; `js/voice/client.js:13`; `js/voice/client.js:20`; `js/voice/client.js:33`; `js/voice/client.js:90`; `js/ui/voice.js:16`; `js/ui/voice.js:22` | defaultProximity không gọi enableMicrophone; getUserMedia nằm trong hành động bật. Giữ điều kiện dịch vụ vì cần cấu hình thật. Không hứa mic mặc định phát giọng. |
| faq.metrics_consent | PLAYDATA1 20/11/2026: ghi dữ liệu chơi không bắt buộc; bật sẵn cho tài khoản tạo mới, tài khoản cũ giữ lựa chọn; chỉ vị trí/sự kiện, không video/chat/voice; tắt dừng local ngay, xoá phiên khi server xác nhận. | `js/play_data.js:39`; `js/demo_feedback.js:31`; `js/demo_feedback.js:212`; `js/demo_feedback.js:246`; `server/src/api/demo_feedback.js:74`; `server/src/api/demo_feedback.js:78`; `server/src/api/demo_feedback.js:84` | Queue khởi tạo false; quyết định bật mặc định ở playDataDecision; cổng consent, DELETE demo_sessions trong giao dịch; giữ điều kiện xác nhận để không hứa xoá server khi mất mạng. |
| faq.report_block | Bấm tên trong chat mở menu báo cáo/lý do/chặn; có chặn trong Bạn bè và riêng tư; báo cáo gửi để xét, chặn ẩn tin chat. | `js/ui/chat.js:349`; `js/ui/chat.js:392`; `js/ui/chat.js:440`; `js/ui/chat.js:449`; `js/ui/platform.js:67`; `server/src/chat/index.js:905` | Kiểm handler msgRef, lựa chọn lý do, lọc blocked và INSERT reports; không hứa báo cáo sẽ tự khoá người bị báo. |
| faq.feedback | Nút online, loại/mô tả/bước tái hiện; ảnh tuỳ chọn; có vị trí/hướng/diagnostics; có thể bỏ ảnh để gửi chữ. | `js/demo_feedback.js:28`; `js/demo_feedback.js:66`; `js/demo_feedback.js:82`; `js/demo_feedback.js:100`; `js/demo_feedback.js:109`; `js/demo_feedback.js:125`; `js/demo_feedback.js:138`; `server/src/api/demo_feedback.js:31`; `server/src/api/demo_feedback.js:88` | Đọc form, payload, nhánh image_failed và điều kiện gửi; không mô tả tải file góp ý offline như gửi máy chủ. |
| known_issue.graphics_lite | Vài điện thoại mặc định nhẹ, ít hiệu ứng; đổi Quality tải lại; khi tăng gây gián đoạn thì về Thấp. | `KNOWLEDGE.md:9856`; `KNOWLEDGE.md:9858`; `js/device.js:79`; `js/device.js:89`; `js/device.js:98`; `js/graphics_settings.js:35`; `index.html:142` | Nguồn lỗi tải lại/giới hạn bộ nhớ vẫn ghi cần đo máy thật; nhánh TIER1 và post/AO theo tier vẫn có. Không nêu nhãn thiết bị/hãng, không kết luận hiệu năng trong hộp. |
| known_issue.outer_areas | Cảnh xa trung tâm đơn giản hơn, nhà/cầu có xấp xỉ; không phải đo đạc từng công trình. | `docs/perf/HORIZON_REPORT.md:20`; `docs/perf/HORIZON_REPORT.md:65`; `docs/perf/HORIZON_REPORT.md:158`; `js/horizon_city.js:7`; `js/horizon_city.js:49` | Đối chiếu giới hạn dữ liệu với lớp địa hình/nhà gộp và chuyển mức xa; không nói mọi khu ngoài trung tâm đều trống hoặc không đi được. |
| known_issue.feedback_image | Chụp ảnh có thể lỗi, chữ vẫn còn; thử lại/bỏ ảnh, đóng mở vẫn giữ nháp trong phiên. | `KNOWLEDGE.md:9924`; `js/demo_feedback.js:28`; `js/demo_feedback.js:74`; `js/demo_feedback.js:103`; `js/demo_feedback.js:109`; `js/demo_feedback.js:138`; `js/demo_feedback.js:143` | Nháp RAM ở ngoài open(), chỉ xoá chữ khi sent; image_failed giữ nháp. Không hứa nháp sống qua reload. |
| known_issue.feedback_retry | Mất phản hồi khiến kết quả chưa rõ; gửi lại có thể trùng, UI yêu cầu người chơi chọn. | `KNOWLEDGE.md:9927`; `js/demo_feedback.js:26`; `js/demo_feedback.js:51`; `js/demo_feedback.js:115`; `server/src/api/demo_feedback.js:88` | Nhánh uncertain và nút repeat; endpoint INSERT không có receipt idempotency. Không tự sửa API trong F3. |

## Những lời hứa đã bỏ hoặc viết lại

- **“18+ mic mặc định bật”**: không có trong mã dưới nghĩa tự thu âm → đã nói đúng như mã: “tuỳ chọn xung quanh được chọn sẵn, nhưng vẫn cần chủ động bật mic và cấp quyền”. `server/src/game/voice.js:17`, `js/voice/client.js:90`, `js/ui/voice.js:16`. Báo cáo cũ `phaseD/c2/G3-VOICE_REPORT.md:5` nói client tự xin quyền, nhưng client ở nền này không làm vậy; ưu tiên mã hiện tại.
- **“IP luôn ẩn”**: không có trong mã như bảo đảm mọi cấu hình → đã bỏ câu này khỏi pack. Đường cuộc gọi có relay-only ở `js/voice/client.js:69`; đường giọng xung quanh dùng kết nối tới máy chủ chuyển tiếp (`js/voice/cloudflare.js:32`, `js/voice/cloudflare.js:43`), xoá địa chỉ trong `server/src/game/voice.js:7` và lọc signal tại `server/src/game/voice.js:139`; tuy vậy chế độ kiểm thử cục bộ có đường trực tiếp (`server/src/game/voice.js:189`). Không có kiểm cuộc gọi/hạ tầng thật trong F3 để nâng thành lời bảo đảm vận hành.
- **“Đến chỗ bạn” như nút hiện có**: không có trong mã UI → đã nói đúng: “Màn này hiện chưa có nút đến chỗ bạn”, tiếp theo hướng dẫn hai điểm hẹn thật. API có consent, kiểm cùng kênh, hồi chiêu và teleport (`server/src/api/platform.js:200`), nhưng không suy từ API thành nút. Không sửa UI của việc khác.
- **Mốc trang phục 2–3 giờ, xe một ngày, tầng cao một tuần**: đó là mục tiêu/mô phỏng, không thời gian code bảo đảm cho từng người. Pack nói lương phụ thuộc hợp đồng, thời gian và tiền đã kiếm trong ngày; thời gian đủ tiền phụ thuộc cách chơi/chi tiêu. `phaseD/more/ECON_BAL_REPORT.md:69` còn chỉ rõ độ nhạy thời lượng.
- **Giữ tiến độ tới bản chính, lịch mở hai tuần và mọi nội dung mở ngay**: không có bảo đảm tương lai thực thi được trong mã → đã bỏ. Chỉ mô tả lưu hiện tại và liên kết tài khoản.
- **Không thanh toán tiền thật**: kiểm được trong phạm vi bản demo này bằng danh sách hành động khép kín tại `server/src/game/economy.js:36`, mọi chi phí vào wallet_ledger tại `server/src/game/economy.js:11`, API nhận đúng hành động tại `server/src/api/economy.js:29`, các nút ví và lời giải thích tại `js/phone/wallet.js:79`. Tìm toàn bộ mã runtime/phụ thuộc không thấy luồng cổng thanh toán; các hit “stripe” chỉ vạch/sọc đồ hoạ, không SDK thanh toán. Đây là kết luận về cây mã nền, không về phiên bản tương lai.

## Nguồn Lỗi đã biết và biên tập chữ

Bốn vấn đề lấy từ nguồn còn đúng tại nền: bộ nhớ điện thoại/đồ hoạ nhẹ (`KNOWLEDGE.md:9856`), dữ liệu cảnh xa còn xấp xỉ (`docs/perf/HORIZON_REPORT.md:158`), ảnh góp ý thất bại và gửi lại có thể trùng (`KNOWLEDGE.md:9924`). Hai vấn đề góp ý có cách xử lý cụ thể trong UI. Chúng là giới hạn/nhánh lỗi hiện hành, không tuyên bố đã tái hiện trên thiết bị thật trong F3. Không đưa các lỗi hình ảnh lịch sử đã có bản sửa sau đó vào pack.

Bộ lọc gốc nhận dấu chấm trước “Online”/“Club” như tên miền có khoảng trắng, cụm “một số điện thoại” như dữ liệu liên lạc và cụm phủ định “không nạp tiền thật” như lời mời nạp. Đã đổi câu/ngắt câu, dùng “Trên vài điện thoại” và “Bạn không thể dùng tiền thật để mua số dư”. Không thêm ngoại lệ. Bản cuối kiểm cả `filterChat(...,{maxChars:4000}).action === 'pass'`, hits rỗng, isBrand, denylist bổ sung, danh sách dịch vụ cục bộ, không URL/e-mail/emoji/xuống dòng/markup, đúng độ dài, VI có dấu. Bài root còn khoá các con số theo mã và kiểm mỗi ID có đúng một hàng dẫn chứng.

Tự phản biện: FAQ về mic, quyền chat và số liệu hơi dài vì cần phân biệt điều kiện. Chủ dự án nên đọc lại hai bản ngôn ngữ ở ba mục này, nhất là “lựa chọn xung quanh” khác “thu mic”, xoá phiên chi tiết khác xoá tiến độ, và “khách” khác solo. Tên mục tiếng Anh giữ theo giao diện ở nền để dễ tìm; chữ “tiền trong game” không gắn đơn vị tiền thật. Nhịp kinh tế được nói định tính để tránh hiểu mô phỏng là cam kết. “Đến chỗ bạn” là giới hạn UI đã được ghi trung thực; cần cập nhật nội dung nếu UI khác được ghép vào sau.

## Importer và an toàn

Chạy tại gốc repo (đường dẫn gói mặc định cũng dùng được khi chạy từ thư mục khác):

```sh
node server/scripts/platform-content-import.mjs
node server/scripts/platform-content-import.mjs --file content/platform/demo_day.json --apply
```

Môi trường cung cấp `DB_URL` hoặc `DB_URL_FILE` cho DB máy chủ, hoặc `DB_DRIVER=pglite` và `PGLITE_DIR` cho DB cục bộ **đã migrate**. Dùng các cờ DB_SCHEMA/DB_CA_FILE có sẵn của loader khi cần; không tạo thông tin đăng nhập. Script gọi `loadConfig({envFile:null})`, không đọc/ghi `.env`, không khởi động server, không gọi migrate. Tham khảo cách `loadConfig` của script smoke hiện có và giao diện `createDb` chung; không thay script hiện có.

| Quy tắc | Cách thực hiện | Kiểm chứng |
|---|---|---|
| Chạy thử mặc định | Không --apply thì chỉ SELECT và in kế hoạch/counts; kiểm gói trước config/DB. | DB trống giữ nguyên; CLI invalid với thư mục DB chưa tồn tại không tạo thư mục. |
| Chạy lại không đổi | So cả vi/en/active; chỉ insert/update gọi putContent thật. | Lần hai written=0, mọi action=same; so revision và timestamp nguyên chuỗi. |
| Thông báo không tự bật | validatePack từ chối active khác false; assert sát mỗi lệnh ghi; skip_owner_active ưu tiên trước so chữ, đọc lại trước ghi. | Chủ dự án bật và đổi chữ trực tiếp: không bị ghi đè; recorder thấy 0 broadcast dù stub test có sessions. CLI has luôn false. |
| Không xoá/deactivate hàng ngoài gói | Chỉ duyệt các cặp kind/id có trong gói, không DELETE hoặc quét tắt hàng khác. | Hàng owner.extra được giữ nguyên từng trường khi nhập bản cập nhật. |
| Không làm lộ bí mật | Env loader có sẵn, không in config, body, lỗi DB hay stack; lỗi validation chỉ vị trí/chính sách. | Sentinel trong JSON không bị in; lỗi parser và kết nối dùng thông báo cố định. |
| Thứ tự lần đầu | Ghi insert/update tuần tự ngược gói; không transaction cả lô vì now() sẽ trùng. | content('faq') trả đúng thứ tự FAQ trong gói trên PGlite, chỉ trả active. |

Giới hạn có chủ ý: đây là importer tuần tự, không phải công cụ đồng bộ xoá nội dung và không rollback nguyên lô khi DB lỗi. Nếu ngắt giữa chừng, chạy lại sẽ bỏ hàng đã giống. Thứ tự gói được bảo đảm cho lần nhập mới; sửa một phần sẽ đưa các hàng sửa lên trước đúng ORDER BY updated_at của API. Không chạy đồng thời với người đang sửa cùng hàng: lần đọc lại thông báo giảm khoảng đua nhưng API gốc không có compare-and-swap hoặc khoá chung với quản trị. Không tuyên bố bảo vệ nguyên tử trước một chỉnh sửa xảy ra giữa lần đọc cuối và UPSERT. F3 không sửa API quản trị do ngoài phạm vi.

## Kiểm chứng và số đếm

Kiểm nền đã chạy trước mọi thay đổi:

| Lệnh | Nền | Ứng viên |
|---|---|---|
| `node --test tests/f3_platform_content.test.mjs` | Thiếu gói: ENOENT, exit 1 | 24/24 đạt, `root_final.log` |
| `cd server && node --test --test-concurrency=1 test/f3_platform_content.test.js` | Thiếu importer: ERR_MODULE_NOT_FOUND, exit 1 | 4/4 đạt, `server_final.log` |
| `cd server && node --test --test-concurrency=1 test/platform.test.js test/safety_filter.test.js` | 12 đạt, 1 lỗi tốc độ bộ lọc | 12 đạt, cùng 1 lỗi tốc độ bộ lọc, 0 lỗi mới (`candidate_server.log`) |
| `node --test tests/d5_brand.test.mjs tests/ui3_brand.test.mjs` | 13/13 đạt | 13/13 đạt, `candidate_brand.log` |

Lỗi kế thừa nguyên văn (`base_server.log`):

```text
test at test/safety_filter.test.js:24:1
speed: < 1 ms per message (p99), deterministic
AssertionError [ERR_ASSERTION]: p99 3.012 ms
```

Ứng viên vẫn trượt cùng bài tại cùng dòng, p99 1.656 ms; tổng 12 đạt/1 lỗi giống nền. Đây là ngưỡng thời gian chạy bộ lọc trên CPU hộp, không phải lỗi nội dung F3; không nới ngưỡng hoặc sửa test nền. Không chạy Chromium/GPU, không kết luận hiệu năng game.

Bằng chứng CLI thật dùng DB PGlite riêng đã migrate, đóng DB giữa mỗi subprocess; script tái lập là `/work/evidence/f3/import-proof.mjs`. Đã chạy lại đủ bốn subprocess sau khi chốt chữ; `import_runs.txt` chứa toàn bộ kế hoạch, counts và exit code 0 của mỗi lượt:

| Lượt | insert | update | same | skip_owner_active | written |
|---|---:|---:|---:|---:|---:|
| Chạy thử trước nhập | 21 | 0 | 0 | 0 | 0 |
| --apply lần đầu | 21 | 0 | 0 | 0 | 21 |
| --apply lần hai | 0 | 0 | 21 | 0 | 0 |
| Chạy thử sau nhập | 0 | 0 | 21 | 0 | 0 |

Ca riêng trong bài DB: chủ dự án bật welcome → 20 same, 1 skip_owner_active, written 0, 0 broadcast; cập nhật riêng VI, EN và active của ba FAQ → 3 update, written 3, hàng ngoài gói giữ nguyên. Tất cả thao tác ghi pack đều đi qua register/putContent thật; chỉ thiết lập fixture owner dùng SQL trực tiếp.

Kiểm phạm vi cuối (`scope_check.txt`, `diff_stat.txt`, `url_check.txt`): `git diff --stat 26df685a08da844e689c6d97378772bd256b0099` có đúng sáu đường dẫn: năm tệp mới được giao và `KNOWLEDGE.md`. Kiểm byte xác nhận KNOWLEDGE giữ nguyên tiền tố của nền, nối đúng một mục F3; `js/guide.js` cùng mọi tệp có sẵn khác không đổi. `git diff --cached --check` đạt. `git grep -nE "https?://|www\." -- content/platform` trả mã 1, không có dòng kết quả. Cả ba tệp mã mới qua `node --check`. Đã đối chiếu mọi dẫn chứng với tệp và số dòng tồn tại tại commit gốc. Bản chữ của 21 hàng trong bằng chứng CLI khớp chính xác JSON cuối.

Hoàn tất các mục nghiệm thu F3 trong khoảng 35 phút kể từ bắt đầu, trước mốc checkpoint 50 phút; không cần chờ mốc để commit. Giới hạn nguồn và vận hành dưới đây không phải phần importer còn thiếu.

## Còn mở

- Chưa áp gói vào DB vận hành: F3 cung cấp gói/script đã kiểm và bằng chứng DB thử. Để nhập thật, cung cấp cấu hình DB đã migrate rồi chạy lệnh --apply nêu trên.
- UI “đến chỗ bạn” chưa nối dù API đã có; thuộc việc UI, không sửa ở đây.
- Mic thật cần kiểm hạ tầng/quyền trình duyệt ngoài hộp; không suy từ bài DB thành đã gọi thật.
- Lỗi tốc độ bộ lọc nền và các giới hạn đồ hoạ/dữ liệu/góp ý nêu trên còn nguyên, ngoài phạm vi sửa.
- Chủ dự án đọc lại nhãn/đường dẫn giao diện khi ghép việc song song; mọi trích dẫn của gói này cố định theo nền nêu đầu báo cáo.

STATUS: GO
