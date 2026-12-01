# OV10-A2 — điện thoại online 390×844 cảm ứng

Ngày kiểm: 28/10/2026. **ĐẠT toàn bộ 7 mục A2.** Phán quyết chỉ xét A2 theo phân công lượt 10; phần A/B/C có báo cáo riêng. Không push/deploy, không ghi production, không tác tử con.

Mã sản phẩm dựng hai site: `2782c265f33b29939f842676c4fc23f945f96487`; HEAD đối soát: `6e1961f4730d298a4db7355c585052d9552bb0f4`. Image `sha256:fd33a0aec65f33cd6760c7905f44593857511e66f0d2f6494cc59fe653c52db3`, đối chiếu đủ 329 tệp nguồn, không sai khác. Các commit sau build chỉ sửa QA/tài liệu. [Đối chiếu mã](ov10a2/product-equivalence.json), [hai bản buildPages](ov10a2/build/build-ov10a2.json).

## Hành trình và bằng chứng

| Mục A2 | Kết quả | JSON + ảnh |
|---|---|---|
| 1. TOUR đủ 7 điểm, 18 cảnh tới story.6.3, bưu thiếp | ĐẠT; 18.46 phút, ≤33 phút; một lượt liền mạch, không ghép lượt | [hành trình](ov10a2/phone-final/real-online-phone.json); [bưu thiếp](ov10a2/phone-final/real-postcard.png) |
| 2. Tem + sổ tay qua mất mạng/vào lại, reload giữa chuyến và restart máy chủ | ĐẠT; nội dung sổ tay, progress và tem trước/sau bằng nhau; cuối chuyến đủ 18 claim + đúng 7 tem, còn sau restart cuối | [đối chiếu trình duyệt](ov10a2/phone-final/browser.json); [PG chỉ đọc](ov10a2/phone-final/progress-after-restart.json); [tem giữa chuyến](ov10a2/phone-final/mid-tour-stamps-reloaded.png); [7 tem](ov10a2/phone-final/seven-stamps-reloaded.png) |
| 3. Thiên phú chọn/học/đổi áp ngay | ĐẠT; craft.t1 có preview, đổi trade.t1 bỏ preview ngay; phí30.000 đúng1lần; hai client tap | [receipt/preview](ov10a2/talents-final/talents.json); [học](ov10a2/talents-final/talent-learn-3.png); [đổi](ov10a2/talents-final/talent-respec-3.png) |
| 4. Bốn cách tiêu tiền + vòng quay | ĐẠT; mua/mặc, mua/thuê xe, gara nâng3tầng, vòng quay; peer nhận outfit32; replay không trừ lại | [giao dịch](ov10a2/places-final/world-wallet.json); [vòng quay](ov10a2/places-final/world-wallet-wheel.png); [gara](ov10a2/places-final/world-wallet-garage.png) |
| 5. 63 nhiệm vụ tùy chọn + chơi thật mỗi loại, ngày/tuần | ĐẠT;19phụ+30ngày+8tuần+6sự kiện; người giao/đích/reward hợp lệ, toàn bộ geometry có route; bốn nhiệm vụ thật đủ goto/talk/collect/deliver/photo, thưởng7.500 giữ qua reload | [63 catalog/route](ov10a2/optional-strict/optional-catalog.json); [authority63/63](ov10a2/catalog-authority.log); [chơi thật](ov10a2/optional-strict/optional-real.json); [sau reload](ov10a2/optional-strict/optional-reloaded.png) |
| 6. Ứng dụng điện thoại | ĐẠT;≥20app/client, VI/EN; service worker cache GLB991.468byte vẫn đọc khi offline | [app/PWA](ov10a2/places-final/phone-apps.json); [Ví trên điện thoại](ov10a2/places-final/app-3-wallet.png) |
| 7. ≥4 Trải nghiệm | ĐẠT; TTTM/arcade, quán ăn, check-in, câu cá đủ mua cần/mồi→cá cắn→giật/kéo→bán; đi đường bằng joystick thật | [4 loại/receipt](ov10a2/places-final/browser.json); [đi đường](ov10a2/places-final/real-feature-walks.jsonl); [TTTM](ov10a2/places-final/mall-complete.png); [bán cá](ov10a2/places-final/fish-sale.png) |

TOUR: máy quay giới thiệu, thẻ Bạn có biết?, sổ tem và tải bưu thiếp đều chạy trong lượt trên; ảnh từng cảnh/hoạt động cùng thư mục. Không teleport, thay đồng hồ, bơm quest/tem/thưởng hoặc chèn ACK để vượt hành trình.

Compose production image, PG17 disposable/schema game, CAPACITY=100, hàng chờ bật; người101 vào queue rồi vào khi có chỗ. Auth/JWKS/Google và Turnstile khóa thử; transport URL trần được proxy về loopback, không gọi game production. Voice bật với credential chỉ mount read-only, live SFU bị chặn theo phạm vi kiểm lúc mở. Cổng13020–13039 chỉ bind127.0.0.1.

Riêng kiểm Thiên phú/Ví/Trải nghiệm dùng tài khoản cư dân thử có vốn (Ví20triệu), level/unlock và quán làm tiền điều kiện. Đây là dữ liệu kiểm tính năng, không là bằng chứng nhịp kiếm tiền hoặc mở khóa tự nhiên. Việc đi đường của các lượt mới vẫn dùng touch liên tục từ spawn; không dùng fixture vị trí. TOUR và nhiệm vụ phụ dùng tiến độ/thưởng thật độc lập, không dùng các dữ liệu tiền điều kiện này.

Metadata scope của world-wallet.json kế thừa chuỗi “2PC/2emulated phones” từ helper cũ; contexts thực tế của lượt places-final là bốn điện thoại390×844 theo browser.json, các viewport và dữ liệu đi đường. Giao dịch Ví thực hiện trên client3 bằng tap. Không dùng chuỗi metadata cũ để khẳng định có PC trong lượt A2 này.

## 16 quyết định demo

Đối chiếu `phaseD/DEMO_DECISIONS.md`; chỉ chốt phần A2, không suy kết quả A2 thành chứng nhận cả A/B/C.

| # | Quyết định | Đối chiếu |
|---|---|---|
|1|Từ16tuổi|Contract local có trong cổng C; Auth/tuổi thật kiểm lúc mở.|
|2|Link vào, anonymous, không trần account, queue/chống bot|URL trần phocang online mặc định; CAPACITY100/queue101 đạt local; Turnstile/Google thật kiểm mở.|
|3|PC + điện thoại|A2 cảm ứng390×844 đạt; PC thuộc A. Máy vật lý kiểm mở.|
|4|Hai tuần24/7|Vận hành sau mở theo quyết định chủ dự án, không chặn A2.|
|5|Máy nhà/restart/backup/alert/status|Restart local giữ dữ liệu; watchdog/status/backup ngoài máy kiểm mở.|
|6|Đủ4cách tiêu, chỉ tiền game|Đạt A2 qua UI/HTTP/PG; không có nạp tiền thật.|
|7|Kinh tế nhịp Vừa|Bộ mô phỏng/cổng C phụ trách; vốn thử không chứng nhận nhịp kiếm tiền.|
|8|Odds/pity≤50/free/ngày/trùng đổi tiền|UI odds98%/2%, pity50 và free/trả phí đạt A2; tính toán/reset thuộc C.|
|9|Giữ tiến độ|Sổ tay/7tem/18claim giữ qua reload/mất mạng/restart; migration/backup production kiểm mở.|
|10|Mở hết ngày đầu,6chương/phụ/ngày/tuần/sự kiện|TOUR18cảnh và63catalog đạt; chơi thật5loại+ngày/tuần; không suy TOUR thành3giờ đọc truyện.|
|11|Mic gần/gọi, theo tuổi, ẩnIP, Cloudflare|Compose bật; TURN/SFU hai mạng thật kiểm mở, không chặn A2.|
|12|Góp ý/ảnh/vị trí/cộng đồng/khảo sát|App mở được trong A2; link cộng đồng/đích gửi thật kiểm mở, chức năng sâu thuộc C.|
|13|Analytics có đồng ý, không giữ chat/voice thường|Cổng bảo mật C phụ trách; collector/retention thật kiểm mở.|
|14|Tự kiểm duyệt + admin10phút/ngày|Admin/alert thuộc C; lịch vận hành sau mở.|
|15|VI/EN + giọng Việt/phụ đềAnh|App VI/EN đạt; âm thanh toàn bản thuộc C. V13/V14 đang làm lại/tạm phụ đề theo chỉ thị.|
|16|Mọi cổng + owner chơi thử|A2 đạt; toàn bộ cổng chỉ C chịu trách nhiệm. Owner chơi1–2h là việc sau mở, không chặn A2.|

## Sửa và kiểm lại

- Đã merge tonghop/FX-NOTE trước bản dựng cuối; không sửa trùng game.
- Lỗi runner: overlay xoay màn hình chặn touch; đã dùng nút bỏ qua thật. Đích4,18m bị trusted adapter từ chối vì giới hạn4m; sửa offset/tolerance của bộ điều khiển, kiểm arrival<3,8m, không nới authority. Lượt optional cuối hoàn tất với mọi HTTP200.
- TOUR dở tại6.1 do hook thẻ lưu tài khoản cố bấm dưới lớp chuyến xe. Đã hoãn hook khi ride/dialog/camera đang chiếm lớp tương tác; hồi quy Chrome HTML/CSS cảm ứng đạt, rồi chạy lại TOUR từ đầu. Lượt dở giữ tại phone-ride-handler-failed, không ghép vào lượt đạt.
- Lượt feature đầu dừng chủ động khi phát hiện replay receipt dùng token gốc15phút sau đi đường dài. Sửa sang API của phiên trình duyệt đang refresh bình thường, không kéo dài TTL; chạy mới toàn bộ. Lượt dừng giữ tại places-token-preflight-aborted, không tính PASS.
- Bộ feature cũ dùng relocation: lượt cuối thay bằng đi bộ touch; giữ nguyên kết quả/receipt từ game. Không ghép hành trình TOUR hoặc dùng ảnh của lượt lỗi để nhận đạt.
- Lượt optional có browser exit0/JSON PASS/Compose cleaned=true; Bash báo EOF ở phần cuối vì launcher bị sửa lúc đang chạy. Đã kiểm lại bash -n đạt và giữ launcher ổn định ở các lượt sau. Không chạy lại hành trình đã đạt trên cùng mã; [ghi nhận lỗi wrapper](ov10a2/optional-wrapper-note.json) giữ nguyên sự cố để truy vết.
- npm ci gốc đã thử và lưu log: repo không có manifest/lock gốc; npm ci server/ và tools/qa đạt, audit0. Không bỏ kiểm vì thiếu phụ thuộc.
- Hồi quy liên quan: navigation/runner/resume/arrival16/16; patch feature2/2; thứ tự lớp ride/dialog/camera1/1; authority catalog2/2 (thực thi63quest và30nhánhngày thay thế). Không chạy cổng toàn bộ của phần C. [hồi quy](ov10a2/harness-regression.log), [lớp tương tác](ov10a2/ride-reminder-regression.log), [catalog](ov10a2/catalog-authority.log).

Không còn lỗi chặn A2 sau lượt kiểm cuối. Các lượt cũ/thất bại giữ trong thư mục bằng chứng để truy vết, không tính PASS. [Kiểm chứng độc lập7/7](ov10a2/certification.json), [hash bằng chứng](ov10a2/EVIDENCE_INDEX.json).

## Danh sách kiểm5phút lúc mở — Claude phụ trách

1. Phút0–1: đúng version/SHA, HTTPS/WSS/tunnel; URL trần vào online; anonymous/Turnstile thật và chặn<16.
2. Phút1–2: Google link giữ account; hai thiết bị thật cùng phố; reload giữ tem/tiền.
3. Phút2–3: mic gần/gọi hai mạng qua SFU/TURN TLS443, mute/block và quyền theo tuổi; từ chối mic vẫn chơi.
4. Phút3–4: Storage ảnh/consent, VAPID cho phép/từ chối, feedback tới admin; kiểm link cộng đồng.
5. Phút4–5: watchdog/status/alert, pool/WS/queue, backup ngoài máy và kết quả restore cách ly gần nhất; nếu kiểm thật hỏng thì lùi mở.

Tài nguyên thử đã dọn: Chrome của lượt, HTTP/server, Compose và volume riêng; không còn listener/container thuộc lượt. [Kiểm dọn cuối](ov10a2/cleanup-final.json).

STATUS: GO-ONLINE
