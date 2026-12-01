# D1 — Ví, cửa hàng, tủ đồ, vòng quay và gara

Nhánh `d-econ`, migration **100_economy.sql** qua runner chung. Không push/phát hành, không áp vào Supabase thật ở lượt này. D14 dành 140–144; D11 dùng 090–092; D1 không sửa migration đã có. Mọi tên bảng không ghim `public`: runner D14 đặt search_path `game` và áp RLS/server-only. Test chạy cả search_path `game` bằng PGlite; chưa thay thế nghiệm thu role/TLS/Supabase thật của D14.

## Điểm nối C2 / D15

```js
import {registerWallet} from './js/phone/wallet.js';
import {registerPhoneApp} from './js/phone/registry.js';
registerWallet(registerPhoneApp); // id=wallet, solo=false, mount/unmount/onBack theo PHONE_API
```

Registry chưa có trong nhánh này. `initEconomy(gameCtx)` đã gắn nút **Ví / Wallet** và modal kit trong game; lối này vẫn dùng được khi chưa gộp D15. Khi gộp, C2 có thể chuyển nút sang `openPhone('wallet')`. App chỉ gọi `ctx.net.economy` / `economyVehicle`, dùng kit tokens, SVG và minh hoạ có sẵn; không lưu tiền/quyền sở hữu phía client. Pending request ID lưu theo tài khoản trong sessionStorage để thử lại khi timeout/đóng/mở app.

`gameCtx.vehicleApi` là adapter riêng vì `gameCtx.vehicles` hiện là **mảng xe**, không phải controller. `spawnApproved` dùng kiểm tra chỗ trống/cùng tầng/cầu của main, không đặt xe xuyên nhà; mỗi loại chỉ có một xe cá nhân trên client. Hai loại có trong catalog: xe máy phố và ô tô dạo cảng. Xe công cộng/xe thuê nghề hiện có vẫn theo xe2; D1 không đổi mô hình quyền lái của hệ xe công cộng. Xe cá nhân được kiểm quyền sở hữu/hạn thuê bằng HTTP trước khi lấy; thuê 24 giờ, hết hạn gỡ xe, server từ chối lấy lại.

## Giao dịch và dữ liệu giữ sang bản chính

- GET `/v1/economy`: ví, catalog, đang mặc, đồ sở hữu, xe/tầng/hạn thuê, pity, lượt miễn phí hôm nay, danh hiệu và 100 lượt quay gần nhất. `private, no-store`.
- POST `/v1/economy`: đúng `{action,item,requestId}`; action buy/rent/upgrade/spin/equip. Không nhận account, giá, số dư, RNG hay phần thưởng từ client.
- POST `/v1/economy/vehicle`: `{item}`, kiểm quyền và thời hạn bằng giờ máy chủ, trả tầng đã commit.
- Token phải xác minh; account active, tuổi 16+, phiên chơi thật còn đủ thời lượng. Xác minh qua quest3Authority, không coi client nói đang chơi là bằng chứng.
- Khóa **cùng account row** với jobs3/quest3 trước mọi giao dịch. Số dư lấy từ **wallet_ledger chung**, tiền/đồ/pity/free/nhật ký/receipt cùng transaction. ACK sau commit, không DB trong tick/frame. Có thể mất vài giây khi DB Mumbai RTT ~100 ms; UI chờ/thử lại cùng key.
- Receipt khóa `(account,requestId)`, payload khác cùng key trả 409. Phí quay trừ trước hoàn trùng; giao dịch thiếu tiền rollback cả RNG result, pity, item và log. Mua lại cùng món bằng key mới trả already_owned; nâng tầng luôn tuần tự và phải sở hữu.
- Mặc N2 dùng byte LOOK b4 **32–39**, 0–12 giữ nghĩa cũ. API commit `characters.rp_outfit` + tăng `rp_revision`, rồi phát LOOK theo AOI/kênh; reconnect đọc lại DB. ACTION OUTFIT cũ không được mặc N2. Flush tủ đồ cũ mang revision để không đè lên lựa chọn đã commit; saveRoleplay không thể tự ghi đồ trả phí.
- Đồ N2 nạp lười, nam/nữ, full/lite tại ASSETS_SHA hiện có, xương riêng mỗi avatar; xem thử là actor riêng, không đổi nhân vật thật hoặc gửi mua. Có slider 360°, vẫy và đi/đứng; unmount hủy RAF/WebGL. Động tác/đồ cầm không tương thích N1 vẫn theo fallback hiện có của dự án.
- Tầng xe chỉ thay vật liệu/sơn/ánh kim/viền và đèn emissive; không nguồn sáng động, không logo. Tham khảo nội bộ `imgc/E_contact.jpg`: teal → navy → ivory → navy/gold. Không phát hành ảnh concept trong thay đổi này. Bộ xe2 speed/accel/brake/steer/seat giữ nguyên, đã test chạy hết ga mọi tầng. **Skin xe cá nhân đang vẽ tại client; chưa thêm mã wire để người khác thấy đầy đủ viền/ánh kim/đèn mới.** Ngoại hình trang phục N2 đã có đồng bộ thật.
- Mã vật phẩm và các receipt/ledger/spin log không có TTL; catalog version ghi vào receipt/log. Khi đổi giá hay thêm món phải thêm version/migration, không reset tiến độ. Xóa tài khoản qua admin dọn cả bảy bảng D1; FK cascade hỗ trợ xóa Auth khi gộp D14.

## Vòng quay N3

Bốn chủ đề, mỗi chủ đề hai bộ N2: Sắc phượng, Biển đêm, Nhịp phố, Ngày hội. Công khai từng món 98% thường / 2% hiếm. Món hiếm bảo hiểm **lượt thứ 50 liên tiếp chưa hiếm**, bộ đếm riêng từng chủ đề và reset khi hiếm, kể cả hiếm trùng. 1 lượt miễn phí **chung cả bốn chủ đề** mỗi ngày thực, reset 00:00 Asia/Ho_Chi_Minh. Trả phí 60.000 tiền trong game. Không tiền thật, chuyển tiền, mua bán hoặc trao đổi người chơi.

Trùng thường → 6.000, trùng hiếm → 18.000; không thêm bản sao inventory. `economy_spins` giữ roll 0–9999, món, guaranteed/free/duplicate, refund, misses_after, catalog version và thời gian. Log DB đầy đủ; UI chỉ tải 100 gần nhất. `node tools/economy_audit.mjs` chạy 100.000 mẫu crypto RNG mỗi chủ đề; [odds-audit.json](odds-audit.json) ghi số cụ thể. Base hiếm 1,965–2,032%; effective ~3,12–3,16% do bảo hiểm, khoảng cách hiếm tối đa 50. Kiểm seed cố định và duyệt đủ 10.000 giá trị còn nằm trong test để tránh thống kê che lỗi biên.

Đối chiếu dữ liệu thật (chỉ server/admin có quyền, không mở bảng cho client):

```sql
SELECT theme, count(*) AS spins,
 count(*) FILTER (WHERE roll<200) AS natural_rare_rolls,
 count(*) FILTER (WHERE guaranteed) AS pity_spins,
 count(*) FILTER (WHERE duplicate) AS duplicates,
 sum(refund) AS refund, max(misses_after) AS max_misses
FROM economy_spins GROUP BY theme;
```

## Cân bằng và quà demo

[Bảng và đồ thị 21 ngày](BALANCE.md), [dữ liệu từng ngày](simulation.json). Nhịp Vừa 120 phút nghề/ngày: bộ đầu 2,67 giờ nghề; Thường ngày 1, Khá ngày 4, VIP ngày 7, Đại gia ngày 20. Giá bộ thường 600.000, hiếm 1.200.000; xe 400.000; nâng lần lượt 900.000 / 1.500.000 / 6.100.000. Giá mua/nâng không gắn sức mạnh. Mua trang phục và mua xe là lựa chọn tiêu cạnh tranh: bảng tính lộ trình xe liên tiếp, không giả định vừa mua bộ đầu vừa mua xe bằng cùng khoản tiền.

Nhiệm vụ ngày/tuần hiện chỉ XP, nên nguồn tiền từ đó là 0. Thời gian hợp đồng giả định 10 phút; thực tế phụ thuộc quãng đường và người chơi. Mô phỏng không chứng minh nguồn/tiêu thực tế bằng nhau: người chăm còn ~9,6 triệu ngày 21; cần theo dõi economy_daily sau mở demo. Không có thị trường P2P nên giá cố định không tăng theo số dư; tích lũy số dư nếu không tiêu vẫn có thật.

Đặt `DEMO_START` và `DEMO_END` trong cấu hình server bằng timestamp ISO có timezone theo cửa sổ demo thật. Để trống: không cấp mới (chưa tự đoán ngày mở). Admission thật, đọc ví hoặc giao dịch trong cửa sổ sẽ cấp duy nhất `demo_pioneer`, nhãn **Người khai phá Phố Cảng**, vĩnh viễn; hết demo không thu hồi. Đây là cấu hình vận hành cần C2 đặt trước mở, không phải migration reset.

## Kiểm tra đã chạy

- `node --test --test-concurrency=1 server/test/economy.test.js server/test/economy_http.test.js` — 8/8: giao dịch, tranh chấp/lặp, rollback, schema game, expiry, title, xác thực và LOOK thật qua HTTP/WS, reconnect.
- `node --import ./tests/net/register.mjs --test tests/net/economy_vehicle.test.mjs tests/net/roleplay_wardrobe.test.mjs tests/net/n1_rig.test.mjs tests/net/n1_remote.test.mjs` — 12/12; test vehicle chạy lại sau sửa vật liệu vẫn đạt.
- Regression jobs3/N1 18/18; emote/erase/N1 WS 9/9; remote look/wardrobe/N1 15/15 ở các lượt trước. Không coi đây là toàn bộ test suite.
- `node tools/check_assets.mjs` — đủ full/lite, gồm 16 N2; không đổi ASSETS_SHA.
- `node tools/economy_sim.mjs`, `node tools/economy_audit.mjs` — xuất bảng/SVG/JSON; đối soát nguồn − tiêu = số dư từng hàng.
- `node tools/qa/economy.mjs` — fixture UI thật + GLB N2 thật, SwiftShader, VI/EN, 390×844 / 1280×800, chữ lớn, 360°/vẫy/unmount; 0 page errors/asset 404. [UI_QA.json](UI_QA.json) và ảnh trong thư mục này. Fixture không phải bằng chứng đã chơi toàn cảnh thành phố hay hiệu năng GPU thật.
- Máy chủ D1 HTTP/WS mới dùng 9707–9709 và đóng trong finally; đã kiểm không còn listen các cổng này. Không push hoặc phát hành.

Chưa nghiệm thu Supabase thật sau gộp D14, toàn game trên điện thoại vật lý, và skin xe mới qua wire tới người khác; không đánh dấu các phần này là đã đạt.

## S?a sau so?t F-D1

?? s?a BLOCKER Pages N2 full b?ng chia ph?n nguy?n byte v? t?i/gh?p tr??c parse; lite gi? t?i nguy?n t?p. Pending t?ch theo net/account, ki?m danh t?nh c? sau accessToken v? khi ph?n h?i v?; ??i t?i kho?n ??ng state c?. Fallback ?n ? solo v? c?p nh?t khi chuy?n online. Sync quy?n xe c?p nh?t t?ng/timer tr?n xe ?? l?y, mua ??t h?y timer thu?. Test h?i quy: `node --test tests/net/economy_review.test.mjs` (5/5).
