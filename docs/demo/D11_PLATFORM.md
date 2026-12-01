# D11 — Nền vận hành Phố Cảng

## Phạm vi và dữ liệu

Migration `090_platform.sql`–`092_platform_party_chat.sql` chạy bằng `server/src/db/migrate.js`. Dữ liệu mới ở schema `game`; các FK nối tài khoản hiện có của runner. Không có truy vấn Postgres trong vòng tick. Cấu hình đọc từ RAM và chỉ đổi sau một bản ghi revision thành công; khi khởi động đọc revision cuối. D14/C2 cần kiểm tra lại search path khi chuyển các bảng tài khoản nền sang `game`, không sửa migration đã áp dụng.

`server/src/api/platform.js` là service `platform`. D1 gắn `economy.grantTx(q, accountId, key, amount)` nếu có; fallback dùng `wallet_ledger` của nhiệm vụ Đợt 3 trong cùng transaction. Quà trang trí/danh hiệu ở `game.platform_grant` với `(account_id,grant_key)` duy nhất; D1/C2 đọc ID này để hiện đồ sở hữu trong tủ. Khoản tiền dùng idempotency key `mail:<mailId>:<accountId>:<index>` hoặc `party:<eventId>:<accountId>` và khóa hàng account trước khi tính balance.

Thư có `draft → sent`, người nhận chỉ được chốt khi duyệt từ trang quản trị. Mỗi người có một `mail_receipt`, `claimed_at` và quà ghi trong cùng transaction. Người duyệt có thể xem/hủy bản nháp; mọi lệnh quản trị ghi `admin_audit`. `audience.kind`: `all`, `accounts` (UUID), `party` (UUID). Thư quá hạn không nhận quà. Nội dung VI/EN và đính kèm giới hạn độ dài/số lượng ở server. Thông báo toàn server có bản ghi `announcement` cho bảng/băng HUD, gửi chat hệ thống ngay khi bật; client đọc lại mỗi 30 giây.

`platform.config()` là adapter cấu hình nóng cho D1/D10: `{revision,value:{prices,rates,flags,event}}`. `setConfig` tạo revision mới; `rollback` cũng tạo revision mới và giữ lịch sử, không sửa dòng cũ. `platform.content(kind)` trả `whats_new`, `faq`, `known_issue`, `announcement`. `js/ui/platform.js` chỉ hiện ghi chú cập nhật đầu lần cho mỗi `id+revision` trên thiết bị; văn bản dùng `textContent`.

## Nhóm, giải đấu, hồ sơ

`platform.partyOf(accountId)` trả `{id,members:[{account_id,display_name}]}`. Mời cần tình bạn trong CSDL, không bị chặn, còn chỗ trong nhóm 4 người; chấp nhận có khóa hàng party. Có lời mời hết hạn 10 phút, rời nhóm chuyển trưởng cho thành viên tiếp theo. `rewardParty(eventId,actorId,amount,radius)` là lời gọi **chỉ dành cho server nghề/nhiệm vụ**: hiện diện phải là session đang hoạt động cùng kênh và nằm trong bán kính server; số tiền chia theo ID ổn định, chênh lệch tối đa 1; `party_reward` + ledger chống lặp. D1/C2 gọi phương thức này sau khi nghề/nhiệm vụ hoàn tất; client không có API tự trả thưởng.

Đến chỗ bạn: đích đồng ý cho đúng account 60 giây, người tới là bạn/hội viên cùng nhóm, không bị chặn, cùng kênh, đang online; hồi chiêu 120 giây. `platformTeleport` trong gateway đặt pose và gửi CORRECT để máy khách bỏ dự đoán cũ. D10 đặt `session.raceActive` bằng `raceGuardFactory.start/finish` khi vào/ra giải; lúc đó lệnh đến chỗ bạn bị từ chối.

`raceGuardFactory(opts)` lấy **mẫu vị trí đã được gateway chấp nhận**, giới hạn tốc độ theo loại xe, nhảy vị trí, thứ tự checkpoint và thời gian tối thiểu giữa hai checkpoint. Kết quả/elapsed do server trả; cờ nghi vấn ghi bất đồng bộ vào `game.race_flag`, trang quản trị đọc hàng chờ. D10 gọi factory từ luồng giải hội; không gọi DB trên tick. Giới hạn xe/checkpoint do D10 đưa vào, không nhận từ người chơi.

Hồ sơ đọc tên, danh hiệu đã sở hữu, cấp nghề, dấu hộ chiếu, thành tựu đã claimed; `guild.profileName(accountId)` là adapter D10. Ảnh chụp từ canvas game, server giải mã bằng sharp, bỏ metadata, nén WebP 384×216, tối đa 20 ảnh/người; chọn ảnh chỉ nếu chính tài khoản sở hữu. Nút kết bạn dùng mã bạn bè hiện có; mời nhóm và báo cáo dùng API máy chủ. Không có input chọn tệp ảnh ngoài trong UI.

Kênh chữ nhóm cần online, Google link và tuổi ≥16; bộ lọc chat, mute/ban/shadow và giới hạn 1,5 giây được áp trên server, giữ tối đa 14 ngày. `partyChannel.members`, `partyChannel.partyOf` và `voiceEligible` là adapter cho D10 mic. `voiceEligible` **đóng** nếu chưa có `micPolicy.canUse(id,'party')`; C2 ghép dịch vụ mic theo luật D10. Không bật mic chỉ dựa trên liên kết Google.

Động tác dùng mạng EMOTE hiện có: vòng chọn nhanh UI kit cho vẫy, vỗ tay, ngồi bằng tương tác ghế/bậc, cụng trà và tạo dáng; cụng trà do server đòi có người cách ≤2 m. N1 hiện có clip Meshy khác giới cho `Wave` và `Sit`; vỗ tay/trà/tạo dáng đang dùng animation procedural Đợt 1. Bộ asset Meshy N1 đầy đủ nằm ngoài repo ở `meshy/web` và đi qua `assets-storage`; C2 có thể ghép clip bổ sung vào GLB khi sẵn pipeline xuất asset, không tải Meshy mới trong gói này (0 credit).

## Push, mời bạn, tuỳ chỉnh

PWA giữ `manifest.json` và cache GLB theo SHA trong `sw.js`; code/HTML/CSS không cache. Service worker nhận Push, mở tab đang có khi chạm. VAPID sinh khi cần tại `%USERPROFILE%/.hp-world/platform-vapid.json` hoặc `HP_PLATFORM_VAPID_FILE`, ngoài repo. Subscription chỉ ghi sau khi nút trong game xin quyền trình duyệt; chủ động tắt sẽ xóa subscription. Server chỉ gửi tới endpoint provider đã biết, giới hạn 3 tin/ngày/endpoint bằng UPDATE nguyên tử. Admin gửi loại `event`, `guild_race`, `gift`.

Link mời chứa UUID người mời và HMAC code, không chứa bí mật. Người được mời phải là tài khoản mới ≤7 ngày, khác thiết bị identity của người mời; subject thiết bị lưu dưới HMAC, một thiết bị chỉ ghi một referral; mỗi người mời tối đa 20 lượt. Cả hai nhận `invite_frame` sau khi người mới hoàn thành nhập môn và có identity Google. `game.referral`/`platform_grant` chặn nhận lặp. Đây là chống lạm dụng mức demo; C2 có thể đưa thêm tín hiệu thiết bị/rủi ro từ D9 nếu được phép thu thập.

Thiết lập lưu trong `game.settings`: phím di chuyển/nhảy/tương tác, độ nhạy/đảo trục camera, cỡ chữ, phụ đề nền tối, bộ lọc màu bản đồ/biểu tượng, giảm chuyển động. UI dùng `css/uikit.css`, token, component, SVG trong `assets/uikit`; trang quản trị được server phục vụ cùng các tệp này, không thêm bộ giao diện riêng.

## Kiểm tra

- `node --test --test-concurrency=1 server/test/platform.test.js server/test/platform_http.test.js server/test/platform_party_http.test.js server/test/platform_erase.test.js`: kiểm PGlite, HTTP thật trên 9760/9761, ba WebSocket client và hồi quy xóa dữ liệu. Bài ba client gọi thưởng trực tiếp sau khi dịch chuyển bằng adapter; chưa chứng minh luồng nghề thật kết thúc qua giao thức nghề.
- `node --test --test-concurrency=1 tests/pages/*.test.mjs tests/wave7_*.test.mjs`: 77 đạt, 1 bỏ qua, 0 lỗi sau `npm ci` trong `tools/qa`.
- `tools/qa/d11.sh` dựng Pages đủ GLB rồi phục vụ game trên 9762, giao diện thử trên 9763; dùng `gpulock`, trap tắt cả hai server, diag full/lite, capture desktop/mobile VI/EN qua tám màn, và phát sự kiện Push vào service worker trên localhost bằng Chrome DevTools. Capture UI dùng dữ liệu mô phỏng để kiểm bố cục/ngôn ngữ; chưa chứng minh thao tác nhận quà, chụp ảnh, lưu thiết lập với server thật. Log và ảnh ở `%TEMP%/hp-d11-qa`.
- Bản Pages chạy thử qua SwiftShader trên 9764: diag full tier 3 và lite tier 1 đều `TẤT CẢ THỰC THỂ OK — 0 lỗi JS` (`full-software-dist.log`, `lite-software-dist.log`).
- Lượt `d11.sh` giữ khóa dGPU: bản Pages 731 tệp từ HEAD D11, full tier 3 và lite tier 1 trên RTX 4060 D3D11 đều `TẤT CẢ THỰC THỂ OK — 0 lỗi JS`; capture VI/EN trên desktop/mobile và sự kiện Push localhost đạt. Script thoát 0, cổng 9760–9769 sạch sau khi kết thúc.

### Kiểm sau soát 25/10

- D11 server 8/8; các test xóa tài khoản sẵn có 6/6. Pages/Wave7: 77 đạt, 1 bỏ qua do `audit/facade_fp.json` không có trong sparse checkout.
- `d11.sh` dưới `gpulock` dGPU: full tier 3 và lite tier 1 đều 0 lỗi JS; capture desktop/mobile VI/EN và Push localhost đạt, cổng 9762–9763 đã tắt.
- Đã chạy service economy thật từ nhánh D1 trên PGlite với migration 100 của D1: nhận thư 9 tiền, `economy.state()` trả số dư 9. Đây là kiểm adapter liên nhánh; luồng nghề thật nhiều client vẫn cần kiểm sau khi C2 gộp các nhánh.

Không push/phát hành. C2 cần ghép D1/D9/D10 và kiểm tra migration D14 trước khi bật dịch vụ ngoài demo.
