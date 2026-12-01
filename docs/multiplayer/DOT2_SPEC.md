# ĐỢT 2 — "1.000 người" (spec giao việc, 23/10/2026)

**Người viết:** Opus (người viết spec, KHÔNG cài đặt). **Người làm:** DeepSeek qua `tools/ai/ds_bestof.mjs` / `tools/ai/ds_cc.mjs`
(theo `docs/ai/PHOI_HOP.md`), CHỈ giờ thấp điểm (`ds_cc`/`ds_min` tự chờ qua `tools/ai/ds_offpeak.mjs`; KHÔNG đặt `HPW_DS_ALLOW_PEAK`).
**Người kiểm:** Opus, bằng kiểm thử chấp nhận viết MÙ NGOÀI repo (`C:/Users/Admin/hp-world-work/dot2/acceptance/`, biến môi trường
`DOT2_WT` trỏ tới cây cần kiểm) + bước Playwright/perf dưới khoá GPU (`acceptance/PLAYWRIGHT.md`) + bot thử tải (`server/bots`).
Fixer KHÔNG được đọc thư mục `dot2/`.
**Nhánh:** `dot2`, cắt từ `dot3` SAU khi Đợt 1 đã gộp (hiện `b6b3091`). Worktree `C:/Users/Admin/hp-world-work/dot2/wt`.

Quyết định gốc (đã duyệt, không bàn lại): `docs/research/NGHIEN_CUU_LOI_CHOI_2026-10.md` §0 (dòng "Kênh dự phòng: Đồng ý",
"Nền tảng: mở link là chơi", "Vật lý bổ sung: VL-H"), §3.1 VL-H, §3.7 NT-1, §4.1 hàng "2. Giai đoạn 2 — 1.000 người", §4.2;
`docs/multiplayer/KE_HOACH.md` §5 Giai đoạn 2 + cập nhật 21/10 ("Không chia lớp" NỚI: Kênh 2/3 chỉ khi quá tải, có "Theo bạn");
`DOT0_SPEC.md`, `DOT1_SPEC.md` (mọi hợp đồng ở đó là NỀN của đợt này — thang tin cậy, ma trận tuổi, luật nhận chữ, CAPS, link hẹn).

Phạm vi một câu: **một máy chủ gánh được 1.000+ người** (gửi nhiều luồng, nén snapshot theo trường, kênh dự phòng tự mở khi quá tải
có "Theo bạn"), **không mất nhân vật khi đổi máy** (liên kết Google chỉ lưu mã băm, tạo lại mã khôi phục, nhận ra trình duyệt trong
Zalo/Facebook, nhắc lưu sau 20 phút), **phát hành không làm hỏng tài khoản** (dời người kẹt trong nhà mới, huy hiệu từ tiến trình cũ),
**xe người khác trông mượt** (VL-H) và **mở link là chơi nhanh hơn** (nạp trước quanh điểm vào, báo dung lượng, đo thời gian vào game).

---

## 0. Luật chung cho mọi gói việc (đọc trước khi làm bất kỳ WP nào)

1. **Máy chủ là trọng tài** (giữ nguyên Đợt 0/1): ai ở kênh nào, ai được "Theo bạn", tài khoản nào gắn Google nào, ai được dời đi
   đâu, huy hiệu nào được cấp — máy chủ tự tính từ CSDL + đồng hồ + vị trí đã kiểm của nó. Client chỉ gửi YÊU CẦU.
2. **Đóng khi đầu vào lạ (fail closed).** Nhóm tuổi NULL = như dưới 16. Thiếu dịch vụ/lỗi CSDL = từ chối, không bao giờ mở. Bộ đếm/cache
   "chưa nạp" = đóng (bài học vòng sửa 1 Đợt 1). Kiểm chặn bằng PHIÊN khi có phiên, không bằng id.
3. **Không lùi an toàn trẻ em.** Mọi luật Đợt 0/1 giữ nguyên qua kênh: dưới 16 không đọc chữ tự do; tin riêng chỉ giữa bạn; link chính
   xác theo ma trận tuổi; chặn/báo cáo/chế tài có hiệu lực TOÀN MÁY CHỦ (mọi kênh). Liên kết Google **không** nâng mức tin cậy, **không**
   chứng minh tuổi, **không** đổi nhóm tuổi (ARCH §11 "mở khoá sớm khi liên kết Google" KHÔNG áp dụng).
4. **Dữ liệu tối thiểu.** Google: chỉ lưu **mã băm có khoá** của `sub` — KHÔNG lưu email, tên, ảnh, `sub` thô. Đo thời gian vào game:
   KHÔNG lưu tài khoản, IP, user-agent; chỉ gộp theo ô (tier, lớp GPU, lần đầu/không, thùng thời gian). Huy hiệu: chỉ mã huy hiệu + ngày.
   Thư viện Google (`accounts.google.com/gsi/client`) CHỈ nạp sau khi người chơi bấm "Liên kết Google"/"Đăng nhập Google" và đồng ý một câu
   báo trước; không bao giờ nạp lúc khởi động (không gửi IP trẻ em cho bên thứ ba khi chưa đồng ý — cùng lý do D0-10 tự host font).
   Mọi bảng mới của tài khoản: `REFERENCES accounts(id) ON DELETE CASCADE` **VÀ** xoá TAY trong `server/src/admin/erase.js`
   (hàng `accounts` ở lại làm bia mộ nên CASCADE không bao giờ chạy — bài học sóng G Đợt 1).
5. **Tương thích giao thức:** `PROTO_VERSION` giữ **1**. Trong `js/shared/codec.js` CHỈ được THÊM đường mã hoá/giải mã P2 sau cờ
   `SNAP_FLAG.DELTA_P2` (§2.3) — bố cục byte mọi tin hiện có KHÔNG đổi; `decodeS2C(buf)` KHÔNG có tham số trạng thái vẫn ném `UNSUP` khi
   gặp cờ P2 (client cũ). Chỉ THÊM giá trị mã (`ACTION`, `EVENT`, `CAPS`, `FRIEND_KIND`, `API_ERR`, `CHANNEL_REASON`). Cờ HELLO không thêm.
   **Bắt tay:** client mới gửi `ACTION CAPS arg = SOCIAL1|SNAP2|CHANNELS (= 7)`. Máy chủ Đợt 1 (đòi bit SOCIAL1) vẫn trả OK và bỏ qua bit lạ
   ⇒ client KHÔNG được suy "máy chủ hiểu SNAP2/CHANNELS" từ OK: P2 nhận ra bằng cờ trong chính snapshot, kênh nhận ra bằng `EVENT CHANNEL`.
   Máy chủ mới CHỈ gửi P2 cho kết nối có bit SNAP2, CHỈ gửi `EVENT CHANNEL`/`FRIEND_KIND.CHANNEL` cho kết nối có bit CHANNELS (bit gắn với
   KẾT NỐI, đặt lại mỗi lần attach/RESUME như Đợt 1). **Thứ tự triển khai:** client TRƯỚC, máy chủ SAU (như Đợt 0/1).
6. **Tệp của sóng khác — KHÔNG đụng:** tuyến đồ hoạ (`tools/process_buildings.mjs`, `tools/gen_facade_fp*.mjs`, `js/parcels.js`,
   `js/buildings_*.js`, `js/citygen.js`, `js/facade_atlas*.js`, `js/world.js`, `js/herokit*.js`, `js/models_kit.js`, `js/lm/**`, mọi shader),
   Đợt 6 pano (`tools/gen_roadmarks.mjs`, `js/roadmarks.js`, `js/props*.js`, `js/streetlife.js`, `js/trees.js`). `js/main.js` CHỈ được sửa ở
   D2-2 (móc). `js/assets.js` CHỈ được sửa ở D2-13 và chỉ đúng chỗ ghi ở §3 D2-13 (tâm nạp trước) — Opus kiểm `git log dot3 -- js/assets.js`
   trước khi giao, có sóng đồ hoạ đang sửa thì D2-13 chờ. `js/vehicles.js`, `js/vehfeel.js` KHÔNG sửa (VL-H chỉ ĐỌC `vehfeel.js`).
   Thấy cần sửa tệp ngoài danh sách của WP → DỪNG, ghi `specGaps`.
7. **Không bao giờ đọc/sửa `server/data/`, `.env*`, khoá.** Không gửi bí mật/dữ liệu người chơi cho DeepSeek. Google client ID là công khai
   (nằm trong cấu hình, không phải bí mật) nhưng spec/test KHÔNG chứa client ID thật.
8. **Mọi chữ cho người chơi:** tiếng Việt tự nhiên, đủ dấu + tiếng Anh, CHỈ trong `js/i18n_dot2.js` (D2-2 viết một lần theo §2.9; WP sau
   KHÔNG sửa — thiếu chuỗi → `specGaps`, Opus thêm). Tên huy hiệu, mẹo lúc tải: tự sáng tác, gắn Hải Phòng thật, không tên thương hiệu,
   không chép câu chữ/biểu tượng của game khác; tên gọi "Kênh", "Theo bạn" là từ chung.
9. **Chơi một mình không nạp `js/net/*`** (luật solo/online 23/10, KNOWLEDGE §10): mọi module chỉ có nghĩa online (`js/ui/account.js`,
   `js/ui/channel.js`) được `js/dot2.js` import ĐỘNG khi `ctxEarly.net` khác null. Phần dùng được khi solo (mẹo lúc tải, báo dung lượng,
   nạp trước quanh `#khu=`/vị trí cuối) không import `js/net`. `tools/qa/mp2_nonet.mjs` phải xanh.
10. **Chất lượng theo `TIER`, cảm ứng ≠ máy yếu.** Không WP nào hạ chất lượng hình ảnh. VL-H giống nhau ở mọi TIER (chỉ tần suất tính lại
    cho người XA có thể thưa hơn theo §2.8, không bao giờ tắt). Báo dung lượng/Wi-Fi chỉ ĐỔI THỨ TỰ và THỜI ĐIỂM tải, không bớt gì.
11. **Ngân sách Đợt 2** (đo A/B cùng phiên, cả RTX 4060 và iGPU 890M, `--quality full` và `lite`, ghi `__hp.tier` + `__hp.gpu`):

    | Chỉ số | Trần so với gốc `dot3` lúc cắt nhánh |
    |---|---|
    | draw call / tam giác (5 góc `tools/perf.mjs`) | **+0 / +0** (Đợt 2 không thêm hình; nhãn kênh là DOM) |
    | CPU luồng chính / khung, 96 người khác quanh mình, ½ đi xe máy (`mp2_int_ab.mjs`) | **+0,25 ms** p50, +0,5 ms p95 (VL-H) |
    | rác mỗi khung (CDP sampling, `mp_tags_declutter.mjs` cách đo) | **0 đối tượng mới / khung** trong `remote_feel` |
    | dung lượng JS tải (BẢN PHÁT HÀNH: `dot2/acceptance/jsbudget_release.mjs <gốc> HEAD`) | **≤ 30 KB gzip**; phần nạp khi chơi một mình ≤ 8 KB; **0 byte nhị phân mới**. KHÔNG thêm test "ngân sách gzip" vào repo (đo sai thứ) |
    | `hpReady` (thời gian vào game, `tools/qa/shoot.mjs --perf` 5 lượt xen kẽ) | không tệ hơn gốc quá 3 %; với `#khu=` ở xa trung tâm: **tốt hơn** (D2-13) |
    | Máy chủ, Docker/Linux, `NET_WORKERS=2`, bot `ramp` 1.200 | tick **p99 < 25 ms**, vòng sự kiện p99 < 40 ms, 0 CORRECT người trung thực |
    | Máy chủ, `SNAP_DELTA` bật, bot `ramp` 1.200 (bot nói SNAP2) | snapshot **p95 ≤ 400 B** (gốc 521–548 B), KB/s mỗi người giảm ≥ 25 % |
    | Máy chủ, bot `hotspot` 300 tại Nhà hát Lớn | ≤ `CHANNEL_HOT_CELL` người mỗi ô 128 m mỗi kênh; tick p99 < 25 ms |
    | Máy chủ, bot `burst_reconnect` 1.000 | 1.000/1.000 vào lại (RESUME cùng netId) trong **≤ 30 s** |
    | Máy chủ, `killrestart` | giết tiến trình giữa phiên rồi bật lại: 0 mất bạn bè/huy hiệu/liên kết Google; vị trí lệch ≤ 30 s ghi |

    Vượt trần → WP chưa xong. Hai GPU đo theo `tools/qa/gpulock.mjs` (mỗi GPU 1 Chrome); lệnh nhiều bước bọc tệp `.sh`.
12. **Test cũ phải xanh.** Mốc: `npm test` trong `server/` + `node --test tests/net/*.test.mjs` + `tests/pages` của `dot3` lúc cắt nhánh (Opus
    ghi số ở `acceptance/BASELINE.md`). Được THÊM khoá mới vào kỳ vọng `deepEqual` của enum cũ (không đổi giá trị cũ) và sửa helper test
    (`server/test/helpers/*`, `server/bots/lib/bot.mjs`) cho khớp hợp đồng mới; KHÔNG sửa kỳ vọng để che lỗi. Phát hiện đổi hợp đồng ⇒ đề phải
    liệt kê MỌI kỳ vọng cũ phải đổi (grep test repo + kiểm thử chấp nhận Đợt 0/1).
13. Mỗi WP ≤ ~7 tệp sửa, xong trong một lần `ds_cc`. Cuối WP: `npm test` trong `server/` nếu đụng máy chủ; `node --import
    ./tests/net/register.mjs --test tests/net/*.test.mjs` nếu đụng client; test riêng của WP. Kiến thức mới → 1–3 dòng ghi chú trong
    `specGaps`/`lessons` (Opus gom vào KNOWLEDGE §8d mục "Đợt 2" ở D2-17, cùng commit với KNOWLEDGE §10).

### 0.1 Quyết định thiết kế Opus chốt cho Đợt 2 (có lý do)

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| **Gửi nhiều luồng — kiến trúc** | Kết nối WebSocket sống trong **K luồng worker** (`worker_threads`, mỗi luồng một uWS App con nhận socket từ App chính qua `addChildAppDescriptor`). Luồng CHÍNH giữ nguyên toàn bộ mô phỏng, AOI, mã hoá snapshot (`encoder.js`) — không đổi `gateway.js`/`aoi.js`. Luồng chính ↔ worker qua **vòng đệm `SharedArrayBuffer` + `Atomics`** (một vòng VÀO chung cho tin C2S, một vòng RA cho mỗi worker), mỗi bản ghi `{connId u32, kind u8, len u16, bytes}`. Gateway thấy một đối tượng `Conn` y hệt hợp đồng `net/transport.js` hiện có (send/cork/close/terminate/bufferedAmount/closed/ip/origin/data). `NET_WORKERS=0` (mặc định cho tới khi đo đạt) = đường một luồng hiện nay, không đổi gì. `TRANSPORT=ws` → luôn 0 luồng (ghi cảnh báo). | KNOWLEDGE §8c: nút thắt đo được là `send()` 14–30 µs/lần trên Windows (1.200 người × 10 Hz ≈ 170–360 ms CPU/giây); mã hoá 500 B thì rẻ. Chỉ dời I/O sang worker là gỡ đúng nút thắt mà không phải viết lại AOI/gateway (bảng thực thể dùng chung = 3 tháng công, rủi ro cao). Hợp đồng `Conn` có sẵn nên mọi tính năng không biết mình chạy trên luồng nào. |
| **Nén snapshot** | Bản ghi UPDATE kiểu **P2** sau cờ `DELTA_P2` (§2.3): `slot, mask`, rồi chỉ những trường đổi; vị trí là hiệu i8 so với giá trị CHÍNH KẾT NỐI ĐÓ nhận lần trước (TCP giữ thứ tự nên không lệch tích luỹ); vượt ±127 thì gửi tuyệt đối. ENTER và phần đầu snapshot KHÔNG đổi. Chỉ cho kết nối có `CAPS.SNAP2`. | Người đi bộ/xe máy đổi vị trí vài đơn vị lượng tử mỗi snapshot ⇒ 9 B → 4–5 B. Băng thông lên của cáp quang nhà là trần thật (KE_HOACH 2b: 30–40 Mbps cho 1.000 người). Không cần tăng `PROTO_VERSION`. |
| **Kênh — ở đâu** | Kênh là **thế giới con trong CÙNG tiến trình** (lưới AOI, chỗ ngồi ghế đá, kênh chat 40 m, cử chỉ, bảng tên RIÊNG mỗi kênh). DÙNG CHUNG mọi kênh: đồng hồ, thời tiết, bạn bè, tin riêng, hiện diện, tin cậy, chế tài, báo cáo, giờ chơi, hàng chờ (`CAPACITY` là tổng mọi kênh). Có "khe cắm" để sau chuyển kênh sang tiến trình riêng (mọi truy cập kênh qua dịch vụ `channels`). | Van an toàn mà chủ dự án duyệt là cho **chỗ đông** (300 người dồn Nhà hát Lớn: không chơi nổi về xã hội lẫn hiệu năng AOI n²). Sức chứa CPU đã do gửi nhiều luồng lo. Cùng tiến trình thì bạn bè/tin riêng/chặn/chế tài giữ nguyên nghĩa mà không cần đồng bộ liên tiến trình. |
| **Kênh — khi nào mở** | Người VÀO MỚI (không phải RESUME/tiếp quản) được xếp bằng `pickChannel()` thuần (§2.4): kênh số nhỏ nhất đang mở mà (a) CCU < `CHANNEL_SOFT_CAP` (800) VÀ (b) ô AOI 128 m của điểm xuất hiện có < `CHANNEL_HOT_CELL` (150) người của kênh đó; không kênh nào đạt và số kênh < `CHANNELS_MAX` (3) → mở kênh mới. Hết chỗ thì vào kênh ít người nhất (vẫn trong `CAPACITY`). `CHANNELS_MAX=1` = tắt hẳn kênh (như hôm nay). | "Chỉ tự mở khi quá tải" — người chơi bình thường luôn ở Kênh 1. Ô nóng là tiêu chí thứ hai vì 300 người dồn một chỗ là quá tải dù tổng CCU thấp. |
| **Kênh — khi nào đóng** | Kênh > 1 có 0 người → đóng ngay. Kênh > 1 có < `CHANNEL_CLOSE_BELOW` (30) người suốt `CHANNEL_CLOSE_HOLD_S` (600 s) và các kênh nhỏ hơn còn chỗ → **"đang vãn"**: không nhận người mới, gửi `EVENT CHANNEL [k, n, DRAINING]`, client gợi ý nút "Về Kênh 1". **KHÔNG BAO GIỜ ép chuyển kênh** (đang nói chuyện, đang ngồi ghế). | Ép chuyển giữa cuộc trò chuyện là tệ; kênh vãn tự hết người. |
| **"Theo bạn"** | `ACTION FOLLOW target = fno` (số bạn của mình, Đợt 1): chỉ khi hai người LÀ BẠN (hai chiều), bạn đang online, `showOnline` bật, không ai chặn ai. Đạt → chuyển sang kênh của bạn, **GIỮ vị trí của mình** (không dịch chuyển tới chỗ bạn — tìm nhau bằng link hẹn như Đợt 1), bỏ qua `CHANNEL_SOFT_CAP`/ô nóng (vẫn trong `CAPACITY`). Không đạt (không phải bạn, offline, ẩn online, bị chặn) → `DENIED` — MỘT mã cho mọi lý do (không làm lộ "đang ẩn" hay "chặn mình"). Cách nhau ≥ 10 s (`RATE`). Cùng kênh → `ALREADY`. | Chủ dự án duyệt nút "Theo bạn". Giữ vị trí = không tạo đường dịch chuyển tới toạ độ chính xác của người khác ngoài link hẹn (link hẹn đã có ma trận tuổi). |
| **Tự đổi kênh** | `ACTION CHANNEL_MOVE arg = 1` (chỉ về Kênh 1, khi Kênh 1 còn dưới `CAPACITY`); arg khác → `DENIED`. Không có "nhảy sang Kênh k bất kỳ". | Nhảy kênh tự do là đường đuổi theo một người (kể cả trẻ) đã bỏ đi; chỉ cho về kênh chính hoặc theo BẠN. |
| **Link hẹn + kênh** | Link CHÍNH XÁC (Đợt 1, khi được dùng): người mở vào **kênh của người tạo** (nếu người tạo đang online; không thì `pickChannel` thường). Link khu (`place`/`#khu=`): `pickChannel` thường. | "Gặp tôi ở Chợ Sắt" phải gặp được thật; link khu là chỗ công cộng, ai cũng có thể ở kênh nào. |
| **Hiện diện bạn bè qua kênh** | Bạn ở kênh khác mình: `EVENT FRIEND [CHANNEL=6, fno, kênh]` (chỉ kết nối có bit CHANNELS, chỉ khi bạn `showOnline`); khu (AREA) giữ luật Đợt 1 (ẩn với dưới 16). Tin riêng, lời mời trà đá (cần ≤ 6 m — tức cùng kênh), mã kết bạn: không đổi. | Danh sách bạn hiện "Kênh 2 · Theo bạn". |
| **Liên kết Google — lưu gì** | `identities(provider='google', subject = 'g1:' + base64url(HMAC-SHA256(RECOVERY_PEPPER, 'google:' + sub)))`; `email` LUÔN NULL; không lưu `sub` thô ở bất kỳ đâu (kể cả nhật ký). | Tìm lại tài khoản chỉ cần so mã băm; lộ CSDL không lộ danh tính Google. Đổi `RECOVERY_PEPPER` làm mất liên kết (đã ghi ở VAN_HANH — không ai đổi pepper). |
| **Liên kết Google — luật** | "Liên kết, không gộp" (ARCH §10.1): Google đã gắn tài khoản KHÁC → 409 `google_conflict` (không gộp, không nói tài khoản kia là ai); tài khoản đã gắn Google KHÁC → 409 `google_already_linked` (gỡ trước rồi gắn). Đăng nhập Google trên máy mới **KHÔNG tạo tài khoản** (tạo tài khoản luôn qua cửa khách: mã mời + khai tuổi + chặn dưới 12) → không gắn thì 404 `google_not_linked`. Bị cấm → 403 `banned`; bia mộ → 404 như chưa gắn. Gỡ liên kết lúc nào cũng được (mã khôi phục vẫn còn). | Không để Google thành cửa lách mã mời/khai tuổi. Không gộp tiến trình (mở đường gian lận). |
| **Google không bật** | `GOOGLE_CLIENT_ID` rỗng (mặc định) → mọi route Google 404 `google_disabled`; `GET /v1/auth/options` trả `{google: null}` → client ẩn nút. | Chủ dự án phải tự tạo OAuth client (câu hỏi mở §7.1); mã chạy được trước. |
| **Mã khôi phục** | Đã có (12 ký tự, chỉ trả một lần). Thêm `POST /v1/auth/recovery/rotate` → mã MỚI (mã cũ hết hiệu lực ngay), ≤ 3 lần/ngày. | Người chơi hay làm mất mã; không có đường tạo lại thì chỉ còn Google. |
| **Trình duyệt trong ứng dụng** | `inAppBrowser(ua)` thuần nhận Zalo, Facebook, Messenger, Instagram, TikTok. Màn tiêu đề hiện dải báo "Đang mở trong Zalo — để giữ nhân vật lâu dài, mở bằng Chrome/Safari": Android có nút "Mở bằng Chrome" (`intent://…;package=com.android.chrome;end`), iPhone hướng dẫn "chạm ⋯ → Mở bằng Safari" + nút "Sao chép link". **Vẫn cho chơi** (không chặn). Nút Google ẩn trong trình duyệt ứng dụng (Google chặn đăng nhập ở đó), thay bằng câu giải thích. | KE_HOACH rủi ro 4: link lan qua Zalo; Google chặn trong webview; iPhone xoá dữ liệu sau 7 ngày. Chặn chơi thì mất lợi thế "mở link là chơi". |
| **Nhắc lưu nhân vật** | Sau **20 phút chơi online** (đếm ở client theo tài khoản, chỉ khi phiên `active`): nếu chưa gắn Google VÀ chưa bấm "Đã lưu mã" → một thẻ nhắc (Liên kết Google / Xem mã khôi phục / Để sau). "Để sau" hoãn 3 ngày; tối đa 3 lần/tài khoản. iPhone Safari không cài như app: thêm dòng "iPhone xoá dữ liệu trang sau 7 ngày không mở". | KE_HOACH GĐ2 "nhắc liên kết sau 20 phút". Không làm phiền mãi. |
| **Dời người kẹt trong nhà** | Lúc vào, vị trí đã lưu nằm TRONG hoặc cách footprint nhà thật (RB) / địa danh (`LM_POLY`, `LM_PARTS`) < 1 m → tìm điểm gần nhất trong `RELOCATE_RADIUS_M` (60 m) qua `spawnPointFree()` (§2.5: trên đất, không nước, cách mọi footprint ≥ 1 m), `spawnHint.id = 'relocated'`; không có → điểm xuất hiện thường (id của điểm đó). Kiểm ở MÁY CHỦ (`game/spawn.js`), dữ liệu footprint nạp một lần lúc khởi động (lưới chỉ mục 32 m). | KE_HOACH GĐ2 "sửa thành phố không làm hỏng tài khoản" + rủi ro 9. Hôm nay `savedSpawnOk` chỉ kiểm đất/nước. |
| **Huy hiệu từ tiến trình cũ** | `hp3d.progress.v1` (hoa, món ăn, địa danh) gửi lên MỘT lần mỗi tài khoản (`POST /v1/account/badges/import`), máy chủ tính huy hiệu bằng `badgesFromProgress()` thuần (§2.6) có kẹp trần, lưu `account_badges`. **Chỉ là trang trí**: không tiền, không đồ, không tin cậy, không hiện trên bảng tên (byte `badge` của NAMES giữ nghĩa cũ). Dữ liệu client sửa được — chấp nhận vì không có giá trị. | KE_HOACH GĐ2 "người chơi cũ không mất thành tích"; GAMEDESIGN §2.10 "không quy ra tiền". |
| **VL-H — lấy nghiêng từ đâu** | Không thêm trường vào snapshot. Client suy **tốc độ quay** từ `yaw` nội suy, **lái** = `atan(L·ω/v)`, **gia tốc dọc** từ `spd`, rồi chạy `stepFeel()` của `js/vehfeel.js` (cùng mô hình xe mình, VL-A) cho từng xe người khác → nghiêng dẫn trước, chúi khi phanh, ngóc khi ga; thuyền dùng `waveHeight` 4 phao. Nội suy giữ 120 ms (đã có), ngoại suy ≤ 250 ms (đã có). Xe xếp hạng > 40 theo khoảng cách: tính lại cảm giác cách 1 khung (vẫn nội suy vị trí mỗi khung). | Nghiên cứu §3.1 VL-H. Không đổi giao thức, không tăng băng thông; `vehfeel.js` được tách thuần ở Đợt 1 chính để dùng lại ở đây. |
| **"Mở là chơi" — làm gì ở Đợt 2** | (1) **Nạp trước quanh điểm vào**: tâm nạp trước GLB = điểm vào biết được TRƯỚC khi dựng thế giới (`#khu=<id>` → toạ độ `SPAWNS`; vị trí cuối của CHÍNH máy này `hp3d.lastPos` khi không có link; còn lại tâm cũ), thay vì luôn Nhà hát Lớn. (2) **Báo dung lượng lần đầu** (`js/assetsizes.js` SINH từ kích thước GLB theo chất lượng) + "nên dùng Wi-Fi" khi `navigator.connection` báo di động/tiết kiệm dữ liệu; bỏ qua khi đã có trong bộ nhớ đệm. (3) **Mẹo văn hoá** trên màn tải. (4) **Đo thời gian vào game** gửi ẩn danh lên máy chủ khi online. KHÔNG làm ở Đợt 2: tách thế giới thành ô tải dần (đụng `world.js`/`citygen.js` của tuyến đồ hoạ — §5). | Phần rẻ, không đụng tuyến đồ hoạ. Đo trước rồi mới quyết việc lớn. |
| **Telemetry vào game** | `POST /v1/telemetry/boot {tier, gpuClass, firstVisit, readyMs, fromLink}` → máy chủ CHỈ cộng vào bảng gộp ngày `boot_stats(day, tier, gpu_class, first_visit, bucket)` (thùng log2 của ms) — không dòng nào chứa tài khoản/IP/UA/thời điểm chính xác. 1 lần/phiên trang, 6 lần/10 phút/IP. Trang quản trị hiện p50/p95 ước từ thùng. Chơi một mình: không gửi. | Nghiên cứu §4.3 "thời gian tới lúc chơi được … ghi kèm tier/gpu"; dữ liệu tối thiểu. |
| **Vận hành máy nhà** | Diễn tập khôi phục **hằng tháng** tự động (lịch Windows, `khoi-phuc.ps1` chế độ diễn tập có sẵn) + báo Telegram kết quả; `trang-thai.ps1` cảnh báo khi "giờ hoạt động" Windows Update không phủ 18–24 h; tuỳ chọn tự mở máy chủ khi đăng nhập Windows. UPS, giới hạn kết nối theo IP: KHÔNG làm thêm (thiết bị/đã có `/probe` 8/IP — §5). | KE_HOACH GĐ2 "diễn tập khôi phục hằng tháng"; nghiên cứu §3.7 rủi ro máy nhà. |

---

## 1. Danh sách gói việc và thứ tự

| WP | Việc | Cách | Cỡ | Phụ thuộc | Tệp test chấp nhận |
|---|---|---|---|---|---|
| D2-1 | Hợp đồng dùng chung: mã giao thức mới (§2.1); `js/shared/channels.js` (xếp/mở/đóng kênh thuần); `js/shared/badges.js` (bảng huy hiệu + `badgesFromProgress`); `js/shared/inapp.js` (nhận trình duyệt trong ứng dụng); `server/src/config.js` TẤT CẢ khoá §2.7 | **F4** | M | — | `b1_shared_pure` |
| D2-2 | Khung client: `js/dot2.js` (bộ nạp, import động phần online), móc trong `js/main.js` (vị trí cuối `hp3d.lastPos`, sự kiện `channel`), `js/i18n_dot2.js` (mọi chuỗi §2.9), `css/dot2.css` rỗng có link | F1 | S–M | — | `b10_client_pure` (i18n, móc) |
| D2-3 | Máy chủ tài khoản: `api/google.js` (link/login/unlink/options), xác minh ID token (`jose` JWKS, tiêm được cho test), `POST /v1/auth/recovery/rotate`, migration 060, xoá tay trong `erase.js` | **F4** | M | D2-1 | `b2_google` |
| D2-4 | Client tài khoản: bảng "Tài khoản" (Google, mã khôi phục, huy hiệu), nạp GIS khi bấm, dải "mở trong Zalo/Facebook", nhắc 20 phút, nhập tiến trình cũ (`js/ui/account.js`, `js/net/session.js`, `css/account.css`) | F1 | M | D2-2, D2-3, D2-9 | `b10_client_pure` + Playwright P1–P3 |
| D2-5 | Gửi nhiều luồng: `server/src/net/workers.js` (vòng đệm SAB, worker uWS con), `net/transport.js` (`createTransport({workers})`), nối ở `main.js`, `/healthz` thêm `workers` | **F4** (k = 2) | L | D2-1 | `b5_workers` + bot `ramp` (perf) |
| D2-6 | Snapshot P2: `codec.js` (THÊM `beginP2/updateP2`, `SnapState`, `encodeSnapshot({p2})`), `game/aoi.js` + `game/encoder.js` (giữ giá trị đã gửi theo kết nối), `js/net/net_worker.js` (giải mã có trạng thái), `server/bots/lib/bot.mjs` (bot nói SNAP2) | **F4** | M | D2-1 | `b1_shared_pure` (codec), `b4_snap_delta` |
| D2-7 | Kênh phía máy chủ: dịch vụ `game/channels.js`, AOI/NAMES/chat 40 m/cử chỉ/ghế đá theo kênh, `ACTION FOLLOW/CHANNEL_MOVE`, `EVENT CHANNEL`, `FRIEND_KIND.CHANNEL`, link hẹn vào kênh người tạo | **F4** (k = 2) | L | D2-1, D2-6 | `b3_channels` + bot `hotspot` |
| D2-8 | Kênh phía client: nhãn "Kênh 2" trên HUD, thẻ "đang vãn → Về Kênh 1", nút "Theo bạn" trong danh sách bạn (`js/ui/channel.js`, `js/ui/friends.js` phần nút, `css/channel.css`, `js/net/net.js` phân phối EVENT 16 + FRIEND 6) | F1 | S–M | D2-2, D2-7 | `b10_client_pure` + Playwright P4 |
| D2-9 | Huy hiệu phía máy chủ: migration 061, `api/badges.js` (`import`, `GET`), xoá tay trong `erase.js` | F1 | S | D2-1 | `b7_badges` |
| D2-10 | Dời người kẹt trong nhà: `js/shared/footprints.js` (chỉ máy chủ dùng — thêm vào `exclude` của `tools/pages_manifest.json`), `game/spawn.js`, `api/join.js` (`relocated`), `/healthz` thêm `world` | F1 | M | — | `b6_relocate` |
| D2-11 | VL-H: `js/net/remote_feel.js` (thuần) + gắn vào `js/net/remote_avatars.js` (nghiêng/chúi/nhún/thuyền, tính thưa người xa) | F1 (k = 2) | M | — | `b9_remote_feel` + Playwright P5 + perf |
| D2-12 | Mở là chơi — dung lượng + mẹo + đo: `tools/gen_assetsizes.mjs` → `js/assetsizes.js` (SINH), `js/ui/firstload.js`, `js/boot.js` (mẹo), gửi telemetry khi online (`js/net/telemetry_boot.js`) | F1 | M | D2-2 | `b10_client_pure` + Playwright P6 |
| D2-13 | Mở là chơi — nạp trước quanh điểm vào: `js/assets.js` (CHỈ tâm `PRELOAD_RADIUS` + thứ tự `PRELOAD_HINT`), `js/entrypoint.js` (thuần) | F1 | S | D2-2 | `b10_client_pure` + perf `hpReady` |
| D2-14 | Máy chủ telemetry + trang quản trị: migration 062, `api/telemetry.js`; quản trị: CCU từng kênh, ép mở/vãn kênh, "Có Google: có/không", nhật ký thao tác lọc theo người, bảng thời gian vào game | F1 | S–M | D2-7, D2-3 | `b8_telemetry` + Opus kiểm tay |
| D2-15 | Vận hành máy nhà: `server/ops/cai-lich.ps1` (diễn tập tháng, tuỳ chọn tự mở), `khoi-phuc.ps1` (báo Telegram), `trang-thai.ps1` (giờ hoạt động WU) | F1 | S | — | Opus chạy chế độ thử (`-TestMode`) |
| D2-16 | Bot thử tải: kịch bản `burst_reconnect`, `channel_overflow`, `killrestart` trong `server/bots/scenarios.mjs` (+ bot nói CAPS 7) | F1 | S–M | D2-6, D2-7 | Opus chạy (perf §0 luật 11) |
| D2-17 | Tài liệu cuối đợt: `docs/multiplayer/SERVER.md` §12, `VAN_HANH.md` §20, `privacy.html` (Google chỉ mã băm, gỡ liên kết, telemetry ẩn danh, huy hiệu), KNOWLEDGE §8d + §10, GAMEDESIGN ghi chú | F1 | S | tất cả | Opus đọc |

**Sóng chạy song song (không đụng tệp nhau):**
- Sóng A = D2-1 ∥ D2-2 ∥ D2-10 ∥ D2-15 (D2-10 không dùng khoá cấu hình mới ngoài `RELOCATE_RADIUS_M` — đọc bằng `config.relocateRadiusM ?? 60` cho tới khi D2-1 gộp)
- Sóng B = D2-3 ∥ D2-6 ∥ D2-11 ∥ D2-12 ∥ D2-9 (D2-3 và D2-9 cùng sửa `erase.js` — vùng khác nhau, gộp `--3way`; D2-9 migration 061, D2-3 migration 060)
- Sóng C = D2-5 ∥ D2-7 ∥ D2-13 (D2-5 KHÔNG sửa `gateway.js`/`aoi.js`; D2-7 KHÔNG sửa `net/*`)
- Sóng D = D2-4 ∥ D2-8 ∥ D2-14 ∥ D2-16 (D2-4 và D2-8 cùng chạm `js/ui/friends.js`? KHÔNG: D2-4 không sửa friends.js)
- Sóng E = D2-17
Gộp theo thứ tự WP trong sóng; mỗi lần gộp chạy `npm test` + `tests/net` + kiểm thử chấp nhận + (sóng có client) Playwright + (sóng C, D) bot.
Tối đa 2 vòng sửa mỗi WP; lỗi nhỏ còn lại gom báo cáo cho chủ dự án.

**Kích cỡ:** XS < 50 dòng, S 50–200, M 200–500, L 500–900.
**F4** = Opus spec + kiểm thử chấp nhận mù, `ds_bestof --diverse --k 2` (F1 ∥ F1 + ghi chú v2), Opus đọc CẢ HAI diff (an toàn trẻ em / định
tuyến ai thấy ai / đồng thời). Đề F4 LUÔN có khối "ghi chú v2" (bẫy đã biết + hợp đồng chéo giữa WP song song) — đề có ghi chú thắng 7/7 lần
ở Đợt 1. **F1** = DeepSeek một mình với đoạn WP dưới đây; Opus vẫn chạy chấp nhận + Playwright và đọc diff. "F1 (k = 2)" = hai bản để
chọn theo test hành vi + ảnh (cảm giác xe).

---

## 2. Hợp đồng dùng chung (mọi WP và mọi test bám đúng tên này)

### 2.1 `js/shared/protocol.js` — chỉ THÊM (D2-1), sửa ngay trong khai báo `Object.freeze`
```js
// giữ nguyên: PROTO_VERSION = 1; bố cục byte codec.js không đổi (P2 chỉ THÊM, §2.3)
CAPS.SNAP2 = 2          // kết nối giải mã được UPDATE P2
CAPS.CHANNELS = 4       // kết nối hiểu EVENT CHANNEL + FRIEND_KIND.CHANNEL
ACTION.FOLLOW = 26      // target = fno (số bạn của mình) → sang kênh của bạn đó
ACTION.CHANNEL_MOVE = 27 // arg = kênh đích; Đợt 2 chỉ nhận 1
EVENT.CHANNEL = 16      // [channel (1..), openCount, CHANNEL_REASON]
FRIEND_KIND.CHANNEL = 6 // EVENT FRIEND [6, fno, channel] — bạn đang ở kênh khác mình (0 = cùng kênh với mình / không rõ)
export const CHANNEL_REASON = Object.freeze({ JOIN: 0, OVERFLOW: 1, FOLLOW: 2, MOVE: 3, DRAINING: 4, MEET: 5 });
API_ERR.GOOGLE_DISABLED = 'google_disabled'; API_ERR.GOOGLE_BAD_TOKEN = 'google_bad_token';
API_ERR.GOOGLE_CONFLICT = 'google_conflict'; API_ERR.GOOGLE_ALREADY_LINKED = 'google_already_linked';
API_ERR.GOOGLE_NOT_LINKED = 'google_not_linked'; API_ERR.BADGES_DONE = 'badges_done'; API_ERR.BAD_PROGRESS = 'bad_progress'
```
`SNAP_FLAG.DELTA_P2` (2) đã có — đổi chú thích thành "P2: UPDATE theo trường, chỉ cho kết nối có CAPS.SNAP2 (§2.3)".
Mã ACTION_RESULT dùng lại: OK 0, INVALID 3, DENIED 4, RATE 5, ALREADY 7.

### 2.2 Bắt tay và luồng sự kiện
- Client mới: sau READY và sau MỖI RESUMED gửi `ACTION CAPS (arg = 7)`. Máy chủ mới lưu `s.caps = arg & 7` (giữ luật Đợt 1: thiếu bit
  SOCIAL1 → INVALID).
- Ngay sau OK, máy chủ mới gửi cho kết nối có bit CHANNELS: `EVENT CHANNEL [kênh hiện tại, số kênh đang mở, lý do]` (lý do lần đầu =
  lý do lúc vào: JOIN/OVERFLOW/MEET; sau RESUME = lý do cũ), rồi mỗi khi kênh của mình đổi (FOLLOW/MOVE) hoặc kênh mình chuyển "đang vãn"
  (DRAINING). Số kênh đang mở đổi mà kênh mình không đổi: KHÔNG gửi.
- Hiện diện: với mỗi bạn đang online + `showOnline` mà ở kênh KHÁC → `EVENT FRIEND [6, fno, kênh bạn]`; bạn về cùng kênh → `[6, fno, 0]`.
  Gửi khi CAPS (mỗi bạn một tin), khi bạn đổi kênh, khi mình đổi kênh. Không bao giờ gửi cho kết nối thiếu bit CHANNELS.

### 2.3 Snapshot P2 (`js/shared/codec.js`, D2-6) — CHỈ THÊM
Khi cờ `DELTA_P2` bật, phần UPDATE dùng bản ghi P2 (LEAVE, ENTER, phần đầu: KHÔNG đổi):
```
slot u8, mask u8,
  mask & 64 ? (qx u16, qz u16)            // vị trí tuyệt đối (bit 1/2 phải = 0)
            : (mask & 1 ? dqx i8) (mask & 2 ? dqz i8),   // hiệu so với giá trị kết nối này nhận lần trước cho slot đó
  mask & 4 ? qy u8, mask & 8 ? qyaw u8, mask & 16 ? qspd u8, mask & 32 ? state u8
```
- "Giá trị nhận lần trước" của một slot = từ ENTER của slot đó hoặc UPDATE gần nhất (P1 hay P2) — bảng slot xoá khi KEYFRAME, LEAVE.
- Máy chủ KHÔNG gửi bản ghi khi không trường nào đổi (giữ luật hiện có "chỉ gửi khi đổi"). Hiệu vượt [−127, 127] → tuyệt đối.
- API (D2-6 viết, test dùng): `SnapshotBuilder.beginP2(tick, flags, qx, qz, qy, corrEpoch, lastSeq)` (đặt cờ DELTA_P2) và
  `updateP2(slot, qx, qz, qy, qyaw, qspd, state, pqx, pqz, pqy, pqyaw, pqspd, pstate)` → `false` khi đầy (255 bản ghi), `true` khi đã
  ghi HOẶC không có gì đổi (không ghi). `encodeSnapshot(w, s)` nhận `s.p2 = true` và mỗi `updates[i].prev = {x, z, y, yaw, spd, state}`
  (float, lượng tử hoá bên trong) — `prev` thiếu → tuyệt đối.
- Giải mã: `export class SnapState` (bảng 256 slot: qx, qz, qy, qyaw, qspd, state). `decodeS2C(buf, st)`: với `st` → giải mọi snapshot (P1
  lẫn P2), CẬP NHẬT `st`, trả `m.updates[]` cùng dạng P1 `{slot, x, z, y, yaw, spd, state}` (đã giải lượng tử). Không `st` + cờ P2 → ném
  `UNSUP` như hôm nay. Slot P2 không có trong `st` → ném `UNSUP` (lỗi máy chủ, client nối lại).
- Bản ghi P2 cho người đi bộ lệch vài đơn vị: **≤ 5 byte** (slot + mask + dqx + dqz + ≤ 1 trường).

### 2.4 `js/shared/channels.js` (D2-1) — ESM thuần, không import gì ngoài `./constants.js`
```js
export const CHANNEL_DEFAULTS = Object.freeze({ max: 3, softCap: 800, hotCell: 150, closeBelow: 30, closeHoldS: 600 });
// stats: [{id, ccu, open: bool, draining: bool, cellCount: number}]  (cellCount = số người CỦA KÊNH ĐÓ trong ô AOI chứa điểm xuất hiện)
// → {id, open: bool (true nếu phải MỞ kênh mới id), reason: CHANNEL_REASON.JOIN|OVERFLOW}
export function pickChannel(stats, cfg = CHANNEL_DEFAULTS)
//   kênh mở, không "đang vãn", số nhỏ nhất có ccu < softCap && cellCount < hotCell → {id, open:false, reason: id === 1 ? JOIN : OVERFLOW}
//   không có và số kênh mở < max → kênh mới id = số nhỏ nhất chưa mở (2..max) → {id, open:true, reason: OVERFLOW}
//   còn lại → kênh mở (kể cả đang vãn) có ccu nhỏ nhất (hoà → id nhỏ) → reason id === 1 ? JOIN : OVERFLOW
//   cfg.max <= 1 → luôn {id: 1, open: false, reason: JOIN}. stats rỗng/không hợp lệ → {id: 1, open: false, reason: JOIN}
// ch: {id, ccu, lowSinceMs|null}; lowerHasRoom: bool → 'close' | 'drain' | 'keep'   (kênh 1 luôn 'keep')
export function channelFate(ch, nowMs, lowerHasRoom, cfg = CHANNEL_DEFAULTS)
//   id === 1 → 'keep'; ccu === 0 → 'close'; ccu < closeBelow && lowSinceMs != null && nowMs − lowSinceMs ≥ closeHoldS·1000 && lowerHasRoom → 'drain'
// follow: {friends: bool, online: bool, showOnline: bool, blocked: bool, sameChannel: bool, sinceLastMs: number}
export function followVerdict(f)   // → ACTION_RESULT code: !friends||!online||!showOnline||blocked → DENIED(4); sinceLastMs < 10000 → RATE(5); sameChannel → ALREADY(7); còn lại OK(0)
//   thứ tự đúng như trên: DENIED trước RATE (không cho dò "đang ẩn" bằng nhịp gửi)
```

### 2.5 `js/shared/footprints.js` (D2-10) — chỉ máy chủ dùng (thêm vào `exclude` của `tools/pages_manifest.json`)
```js
export function createFootprints()        // nạp RB (decodeRB(RB_B64)) + LM_POLY + LM_PARTS một lần, lưới chỉ mục 32 m (bbox mỗi đa giác)
// fp.dist(x, z) → khoảng cách (m) tới footprint gần nhất; 0 khi ở TRONG; Infinity khi không có gì trong 40 m
// fp.free(x, z, clear = 1) → dist > clear
export function spawnPointFree(fp, x, z)  // inPlayDisc(x, z, −5) && landOk(x, z) && !isWater quanh 2 m && fp.free(x, z, 1)
export function relocate(fp, x, z, radius = 60)   // → {x, z} gần (x, z) nhất thoả spawnPointFree, dò vòng xoắn bước 2 m; không có → null
```
Chi phí: `dist` ≤ 20 µs trung bình, `relocate` ≤ 5 ms trường hợp xấu; dựng lưới ≤ 400 ms lúc khởi động, ≤ 40 MB RAM.

### 2.6 `js/shared/badges.js` (D2-1) — ESM thuần, không import gì
```js
export const BADGES = Object.freeze([   // id, ngưỡng, nhãn vi/en (tự sáng tác)
  { id: 'hoa_5',      vi: 'Người nhặt hoa phượng', en: 'Flame-flower picker' },     // ≥ 5 bông
  { id: 'hoa_10',     vi: 'Mùa phượng đỏ',          en: 'Red flame season' },        // đủ 10 bông
  { id: 'an_ngon',    vi: 'Đã ăn món Hải Phòng',     en: 'Tasted Hai Phong food' },  // food = true
  { id: 'dia_danh_5', vi: 'Dạo phố Cảng',            en: 'Port-city stroller' },      // ≥ 5 địa danh
  { id: 'dia_danh_15',vi: 'Thuộc đường Hải Phòng',   en: 'Knows Hai Phong streets' }, // ≥ 15 địa danh
  { id: 'tron_ven',   vi: 'Khám phá trọn vẹn',       en: 'Explored it all' },         // allDone hợp lệ
]);
export const BADGE_LIMITS = Object.freeze({ flowers: 10, discoveredMax: 200, idRe: /^[a-z0-9_]{2,32}$/ });
// p = nội dung JSON của hp3d.progress.v1 (không tin): {flowers, flowerIdx[], food, discovered[], allDone}
// → mảng id (thứ tự như BADGES), không trùng. Đếm hoa = số phần tử DUY NHẤT của flowerIdx là số nguyên 0..63 (thiếu flowerIdx →
//   min(flowers|0, 10)), kẹp ≤ 10. Địa danh = số chuỗi DUY NHẤT khớp idRe, kẹp ≤ discoveredMax. 'tron_ven' chỉ khi allDone === true VÀ
//   hoa = 10 VÀ food === true VÀ địa danh ≥ 15. Đầu vào không phải object / null / mảng → [] (không ném).
export function badgesFromProgress(p)
```

### 2.7 Cấu hình máy chủ mới (`server/src/config.js`, D2-1 thêm TẤT CẢ, đọc bằng `g.*`)
| Khoá | Mặc định | Ràng buộc | Đọc ở |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | `''` | chuỗi; rỗng = tắt Google | `config.google.clientId` |
| `GOOGLE_JWKS_URL` | `https://www.googleapis.com/oauth2/v3/certs` | https | `config.google.jwksUrl` |
| `NET_WORKERS` | `0` | int 0..8 | `config.net.workers` |
| `SNAP_DELTA` | `true` | bool | `config.net.snapDelta` |
| `CHANNELS_MAX` | `3` | int 1..8 | `config.channels.max` |
| `CHANNEL_SOFT_CAP` | `800` | int ≥ 2 | `config.channels.softCap` |
| `CHANNEL_HOT_CELL` | `150` | int ≥ 2 | `config.channels.hotCell` |
| `CHANNEL_CLOSE_BELOW` | `30` | int ≥ 0 | `config.channels.closeBelow` |
| `CHANNEL_CLOSE_HOLD_S` | `600` | int ≥ 1 | `config.channels.closeHoldS` |
| `RELOCATE_RADIUS_M` | `60` | int 0..200 (0 = tắt dời, như hôm nay) | `config.relocateRadiusM` |
| `BADGES_IMPORT` | `true` | bool (công tắc lúc chạy ở trang quản trị) | `config.badgesImport` |
| `TELEMETRY_BOOT` | `true` | bool | `config.telemetryBoot` |
Khoá sai miền → khởi động lỗi rõ ràng (như các khoá cũ). `bootTestServer` dùng mặc định thật.

### 2.8 HTTP API mới (auth = như Đợt 1: body `accessToken` cho `/v1/auth/*`, `Authorization: Bearer` cho phần còn lại)
| Route | Body | Trả | Lỗi |
|---|---|---|---|
| `GET /v1/auth/options` | — | `{google: clientId|null}` | — |
| `POST /v1/auth/google/link` | `{accessToken, idToken}` | `{linked: true}` | 404 `google_disabled`; 401 `google_bad_token` / `unauthorized`; 409 `google_conflict` / `google_already_linked` (cùng `sub` đã gắn chính mình → 200 `{linked:true, already:true}`); 429 (10/giờ/tài khoản) |
| `POST /v1/auth/google/login` | `{idToken, deviceId}` | như `/v1/auth/recover` (`{accessToken, refreshToken, account}`) | 404 `google_disabled` / `google_not_linked` (kể cả bia mộ); 401 `google_bad_token`; 403 `banned`; 429 (20/giờ/IP, 10/giờ/thiết bị) |
| `POST /v1/auth/google/unlink` | `{accessToken}` | `{linked: false}` | 404 `google_disabled`; 401 |
| `POST /v1/auth/recovery/rotate` | `{accessToken}` | `{recoveryCode}` (12 ký tự, mã cũ hết hiệu lực) | 401; 429 (3/ngày VN) |
| `POST /v1/account/badges/import` | `{progress}` (≤ 8 KB) | `{badges: [id…], imported: true}` | 409 `badges_done` (đã nhập); 400 `bad_progress` (không phải object); 403 khi `BADGES_IMPORT=false`; 401 |
| `GET /v1/account/badges` | — | `{badges: [{id, at}], importedAt: iso|null}` | 401 |
| `POST /v1/telemetry/boot` | `{tier 0..3, gpuClass ∈ {'igpu','dgpu','mobile','unknown'}, firstVisit bool, readyMs 500..600000, fromLink ∈ {'none','khu','meet'}}` | 204 | 400 sai miền; 404 khi `TELEMETRY_BOOT=false`; 429 (6/10 phút/IP) |
`GET /v1/auth/options` và `/v1/account/*` của tài khoản `deleted` → 401. Xác minh ID token: `aud === GOOGLE_CLIENT_ID`, `iss ∈
{'accounts.google.com','https://accounts.google.com'}`, `exp` tương lai (lệch ≤ 60 s), `sub` chuỗi 1–255. Dịch vụ xác minh tiêm được:
`startServer({ ..., googleVerify: async (idToken) => payload|null })` (test truyền qua tham số thứ hai của `bootTestServer`); không tiêm →
`jose.createRemoteJWKSet(GOOGLE_JWKS_URL)` + `jwtVerify`. Kiểm `aud/iss/exp/sub` LUÔN chạy trên payload mà bộ xác minh trả về (cả đường
tiêm lẫn đường jose — bộ xác minh tiêm chỉ thay phần kiểm chữ ký). Lỗi mạng tới JWKS → 503 `unavailable` (không bao giờ coi là hợp lệ).

### 2.9 Chuỗi giao diện `js/i18n_dot2.js` (D2-2 viết; `{X}` là chỗ trống)
| Khoá | vi | en |
|---|---|---|
| `acctTitle` | Tài khoản | Account |
| `acctGoogleLink` | Liên kết Google | Link Google |
| `acctGoogleLogin` | Đăng nhập bằng Google | Sign in with Google |
| `acctGoogleNotice` | Google sẽ biết bạn dùng Hải Phòng 3D. Máy chủ chỉ giữ một mã băm, không giữ email hay tên của bạn. | Google will know you use Hai Phong 3D. The server keeps only a hashed code, never your email or name. |
| `acctGoogleLinked` | Đã liên kết Google | Google linked |
| `acctGoogleUnlink` | Gỡ liên kết | Unlink |
| `acctGoogleConflict` | Tài khoản Google này đã gắn với một nhân vật khác. Hãy đăng nhập Google để dùng nhân vật đó. | This Google account is already tied to another character. Sign in with Google to use that one. |
| `acctGoogleNotLinked` | Chưa có nhân vật nào gắn với tài khoản Google này. | No character is tied to this Google account yet. |
| `acctGoogleInApp` | Đăng nhập Google không chạy trong trình duyệt của ứng dụng này. Hãy mở bằng Chrome hoặc Safari. | Google sign-in doesn't work in this app's browser. Open the game in Chrome or Safari. |
| `acctRecovery` | Mã khôi phục | Recovery code |
| `acctRecoveryNew` | Tạo mã mới | Make a new code |
| `acctRecoveryNewWarn` | Mã cũ sẽ không dùng được nữa. | The old code will stop working. |
| `acctRecoverySaved` | Tôi đã lưu mã | I've saved the code |
| `acctBadges` | Huy hiệu | Badges |
| `acctBadgesImported` | Đã chuyển {N} huy hiệu từ lần chơi trước trên máy này. | Moved {N} badges from your earlier play on this device. |
| `nagTitle` | Giữ nhân vật của bạn | Keep your character |
| `nagBody` | Bạn đã chơi được một lúc. Liên kết Google hoặc lưu mã khôi phục để không mất nhân vật khi đổi máy. | You've played for a while. Link Google or save your recovery code so you don't lose your character on a new device. |
| `nagIos` | iPhone xoá dữ liệu trang sau 7 ngày không mở. | iPhone clears site data after 7 days unused. |
| `nagLater` | Để sau | Later |
| `inAppBanner` | Bạn đang mở trong {APP}. Để giữ nhân vật lâu dài, hãy mở bằng Chrome hoặc Safari. | You're in {APP}'s browser. To keep your character for good, open in Chrome or Safari. |
| `inAppOpenChrome` | Mở bằng Chrome | Open in Chrome |
| `inAppIosHow` | Chạm ⋯ rồi chọn "Mở bằng Safari". | Tap ⋯ then "Open in Safari". |
| `inAppCopy` | Sao chép link | Copy link |
| `inAppCopied` | Đã chép link | Link copied |
| `chanLabel` | Kênh {N} | Channel {N} |
| `chanOverflow` | Thành phố đang đông, bạn được xếp vào Kênh {N}. Bạn bè ở kênh khác: bấm "Theo bạn". | The city is busy — you're in Channel {N}. Friends elsewhere: tap "Follow". |
| `chanDraining` | Kênh {N} đang vãn người. | Channel {N} is emptying out. |
| `chanBackMain` | Về Kênh 1 | Back to Channel 1 |
| `chanFollow` | Theo bạn | Follow |
| `chanFriendAt` | Kênh {N} | Channel {N} |
| `chanFollowDenied` | Chưa theo được bạn này lúc này. | Can't follow this friend right now. |
| `chanMoved` | Đã sang Kênh {N}. | Moved to Channel {N}. |
| `firstLoadSize` | Lần đầu tải khoảng {MB} MB. | First load is about {MB} MB. |
| `firstLoadWifi` | Nên dùng Wi-Fi. | Wi-Fi recommended. |
| `relocated` | Chỗ bạn đứng lần trước nay có nhà mới — bạn được đưa ra phố gần đó. | Where you last stood now has a new building — you've been moved to the street nearby. |
| `tip1`…`tip20` | 20 mẹo văn hoá ≤ 90 ký tự, tự viết, dữ kiện đã kiểm (ví dụ: "Hải Phòng thành lập ngày 19/7/1888.", "Hoa phượng đỏ là biểu tượng của thành phố Cảng.", "Bánh đa cua là món sáng quen thuộc của người Hải Phòng.") — không truyền thuyết viết như sự thật, không tên thương hiệu, không số liệu chưa kiểm | 20 bản tiếng Anh tương ứng |
`js/i18n_dot2.js` xuất `export const VI = {…}` và `export const EN = {…}` (cùng tập khoá, như `i18n_dot1.js`) và gộp vào `i18n.t()` như Đợt 1.
Chỉ dùng `{N}`, `{MB}`, `{APP}` (D2-2 thay bằng `tf()` trên chuỗi gốc — bẫy `t()` thay `{N}` = số địa danh ở MP-2, KNOWLEDGE §8c (4):
khoá Đợt 2 KHÔNG được đi qua `setVars`). Tên ứng dụng cho `{APP}`: "Zalo", "Facebook", "Messenger", "Instagram", "TikTok" (tên ứng dụng
được nêu để hướng dẫn người dùng, không phải biển hiệu).

### 2.10 CSDL — dải **060–069** dành cho Đợt 2 (không sửa migration đã áp)
```sql
-- 060_dot2_google.sql
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS google_linked_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS identities_google_one_per_account ON identities (account_id) WHERE provider = 'google';
-- (identities (provider, subject) đã UNIQUE từ 001; subject 'g1:…' 46 ký tự; email luôn NULL — CHECK:)
ALTER TABLE identities ADD CONSTRAINT identities_google_no_email CHECK (provider <> 'google' OR email IS NULL) NOT VALID;
-- 061_dot2_badges.sql
CREATE TABLE IF NOT EXISTS account_badges (account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  badge text NOT NULL CHECK (badge ~ '^[a-z0-9_]{2,32}$'), at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (account_id, badge));
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS badges_imported_at timestamptz;
-- 062_dot2_boot_stats.sql
CREATE TABLE IF NOT EXISTS boot_stats (day date NOT NULL, tier smallint NOT NULL, gpu_class text NOT NULL, first_visit boolean NOT NULL,
  from_link text NOT NULL, bucket smallint NOT NULL, n integer NOT NULL DEFAULT 0, PRIMARY KEY (day, tier, gpu_class, first_visit, from_link, bucket));
-- bucket = floor(log2(readyMs / 250)) kẹp 0..15; giữ 180 ngày (job dọn chạy cùng job netprobe)
```
Kiểu `account_id` theo đúng kiểu `accounts.id` hiện có (D2-3/D2-9 đọc migration 001). `eraseAccount` xoá TAY `identities` (đã có),
`account_badges`, đặt `google_linked_at/badges_imported_at = NULL` trên bia mộ.

### 2.11 Client: `js/dot2.js` + móc (D2-2)
- `js/dot2.js` được `js/dot1.js` import TĨNH ở cuối (một dòng — ngoại lệ được phép cho D2-2) hoặc `main.js` cạnh `dot1.js`; trong đó:
  phần solo (`js/ui/firstload.js`, `js/entrypoint.js`, mẹo lúc tải) import tĩnh; phần online (`js/ui/account.js`, `js/ui/channel.js`,
  `js/net/telemetry_boot.js`) import ĐỘNG khi `ctxEarly.net` khác null. Mọi tệp khung giữ `export function init() {}` rỗng tới khi WP điền
  (test `tests/net/gamehooks.test.mjs`).
- `js/main.js` (D2-2 duy nhất): ghi `localStorage hp3d.lastPos = {x, z, t}` mỗi 30 s và lúc `pagehide` (chỉ toạ độ của chính người chơi trên
  máy của họ; làm tròn 1 m; KHÔNG gửi đi đâu); emit `hooks.emit('channel', {id, open, reason})` khi `net` báo EVENT 16 (D2-8 nối).
- `net.social` thêm: `follow(fno) → Promise<code>`, `backToMain() → Promise<code>`, sự kiện `sOn('channel', {id, open, reason})`,
  `sOn('friendChannel', {fno, channel})` (D2-8 viết trong `net.js`).
- `session` thêm (D2-4): `authOptions()`, `googleLink(idToken)`, `googleLogin(idToken)`, `googleUnlink()`, `rotateRecovery()`,
  `importBadges(progress)`, `badges()` — cùng mẫu lỗi `post()` hiện có (401 → làm mới access MỘT lần rồi thử lại).

### 2.12 VL-H — `js/net/remote_feel.js` (D2-11) — ESM thuần, chỉ import `../vehfeel.js`
```js
export const REMOTE_FEEL = Object.freeze({ wheelbase: 1.3, steerMax: 0.6, yawRateTau: 0.08, accelTau: 0.15, farRank: 40 });
export function createRemoteFeel(type)       // type: 'moto' | 'cyclo' | 'boat' (tên loại như FEEL của vehfeel.js) → trạng thái (Float64Array bên trong, không cấp phát khi step)
// step(rf, yaw, spd, dt, wet = 0, t = 0, x = 0, z = 0) → ghi rf.lean, rf.pitch, rf.heave, rf.steer (rad, rad, m, rad); trả rf
//   ω = (Δyaw gói về [−π, π]) / dt lọc thấp τ = yawRateTau; steer = clamp(atan(wheelbase·ω / max(spd, 1)), ±steerMax)
//   accel = Δspd / dt lọc τ = accelTau; gọi vehfeel.stepFeel(st, {vel: spd, accel, steer, wet, …}, dt) → lean/pitch/heave
//   boat: heave/pitch/lean từ waveHeight 4 phao tại (x, z, t) như xe mình
export function step(rf, yaw, spd, dt, wet, t, x, z)
export function feelEvery(rank, tier)        // → 1 (mỗi khung) khi rank < farRank; 2 khi rank ≥ farRank (mọi TIER như nhau)
```
Bất biến (test): dấu nghiêng = dấu ω (rẽ trái nghiêng trái) và nghiêng DẪN TRƯỚC (đạt đỉnh trước khi ω đạt đỉnh trong cú bẻ lái bậc
thang — counter-steer của vehfeel); |lean| ≤ `FEEL.moto.leanMax`; phanh (spd giảm 6 m/s²) → pitch chúi (cùng dấu quy ước `v.feel.pitch`
của Đợt 1); đứng yên lâu → mọi giá trị về 0 ± 1e-3; tất định; mọi đầu ra hữu hạn với dt = 0, spd = 0, yaw nhảy ±2π.

---

## 3. Chi tiết từng gói việc

### D2-1 — Hợp đồng dùng chung (F4, M)
**Tệp:** `js/shared/protocol.js`, `js/shared/channels.js` (mới), `js/shared/badges.js` (mới), `js/shared/inapp.js` (mới),
`server/src/config.js`, `server/test/shared_dot2.test.js` (mới). Được thêm khoá mới vào kỳ vọng enum ở `server/test/shared_safety.test.js`
và test repo khác so nguyên object (KHÔNG đổi giá trị cũ).
**`inapp.js`:** `inAppBrowser(ua) → 'zalo'|'facebook'|'messenger'|'instagram'|'tiktok'|null` (Zalo: `/\bZalo/` — mọi token BẮT ĐẦU bằng "Zalo": iOS ghi `Zalo iOS/…`, Android ghi `ZaloTheme/… ZaloLanguage/…`; Messenger:
`/\b(FB_IAB\/MESSENGER|MessengerForiOS|Orca-Android)\b/i` — xét TRƯỚC Facebook; Facebook: `/\b(FBAN|FBAV|FB_IAB|FBIOS)\b/`; Instagram:
`/\bInstagram\b/`; TikTok: `/\b(musical_ly|BytedanceWebview|TikTok|trill)\b/i`; Chrome/Safari/Firefox thường → null; chuỗi rỗng/không phải
chuỗi → null). `chromeIntentUrl(href) → 'intent://<host><path><search><hash>#Intent;scheme=https;package=com.android.chrome;end'` (chỉ
https; href không phải https → null). `platformOf(ua, maxTouchPoints) → 'android'|'ios'|'other'` (iPadOS báo "Macintosh" + chạm > 1 → ios).
**Biên:** UA Zalo trên iPhone chứa cả "Safari" → vẫn 'zalo'; UA Chrome Android có "wv" (WebView thường, không rõ app) → null (không đoán).
**Xong khi:** `b1_shared_pure` xanh; `npm test` xanh (cấu hình production vẫn khởi động với mặc định mới).

### D2-2 — Khung client (F1, S–M)
**Tệp:** `js/dot2.js` (mới), `js/main.js` (móc §2.11), `js/i18n_dot2.js` (mới, §2.9 đủ 2 thứ tiếng), `css/dot2.css` (mới, rỗng),
`index.html` (link css), `js/dot1.js` (1 dòng import), tệp khung rỗng `js/ui/account.js`, `js/ui/channel.js`, `js/ui/firstload.js`,
`js/entrypoint.js`, `js/net/telemetry_boot.js`, `js/ui/accountmath.js` (mỗi tệp `export function init() {}`). Không thêm chuỗi ngoài `i18n_dot2.js`.
**Biên:** localStorage hỏng/hết chỗ → bỏ qua im lặng; `hp3d.lastPos` chỉ ghi khi đã vào thế giới (không ghi toạ độ điểm chờ).
`tools/qa/mp2_nonet.mjs` (solo) xanh: dot2.js không kéo `js/net/*` khi solo.
**Xong khi:** `b10_client_pure` phần i18n + móc xanh; `tests/net/gamehooks.test.mjs` xanh; diag full + lite 0 lỗi JS.

### D2-3 — Máy chủ tài khoản: Google + mã khôi phục (F4, M)
**Tệp:** `server/src/api/google.js` (mới: 4 route Google + `createGoogleVerifier`), `server/src/api/auth.js` (route `recovery/rotate`, dùng lại
`linkIdentity`/`generateRecoveryCode`/HMAC pepper sẵn có), `server/src/main.js` (đăng ký + nhận `opts.googleVerify`), migration
`060_dot2_google.sql`, `server/src/admin/erase.js` (đặt `google_linked_at = NULL`), `server/test/google.test.js` (mới).
**Luật:** §0.1 dòng Google + §2.8. Thứ tự xét `link`: tắt → token truy cập → giới hạn tốc độ → xác minh ID token → tra mã băm (của
người khác → 409 conflict; của mình → 200 already) → tài khoản đã có Google khác → 409 → ghi `identities` + `google_linked_at` trong MỘT giao
dịch (hai yêu cầu đồng thời cùng `sub` cho hai tài khoản → đúng một 200, một 409 — dựa vào UNIQUE, bắt lỗi trùng khoá). `login`: tra mã băm →
tài khoản `deleted` → 404 not_linked; `banned` (chế tài ban còn hiệu lực hoặc `status='banned'`) → 403; cấp token như `/recover`, gắn
`deviceId` vào `identities` thiết bị như `/recover` (giữ giới hạn thiết bị). `login` KHÔNG tạo tài khoản, KHÔNG hỏi tuổi (nhóm tuổi đi theo
tài khoản). Không ghi `sub`/ID token vào nhật ký (kể cả mức debug); nhật ký chỉ `google_link {account}`.
**Ghi chú v2 (bẫy):** (1) giới hạn tốc độ đặt SAU xác thực access token nhưng TRƯỚC gọi JWKS (không cho dùng máy chủ làm máy gọi Google
hàng loạt); 429 không bao giờ che `unauthorized`. (2) `aud` có thể là MẢNG trong JWT — chấp nhận khi chứa client ID. (3) `rotate` phải vô
hiệu mã cũ trong CÙNG câu UPDATE ghi mã mới (không có lúc hai mã cùng dùng được). (4) bia mộ (`status='deleted'`) được xử lý như không tồn tại
ở MỌI route.
**Xong khi:** `b2_google` xanh; `npm test` xanh; Opus đọc hai diff (không lưu sub/email, thứ tự cổng, đua INSERT).

### D2-4 — Client tài khoản (F1, M)
**Tệp:** `js/ui/account.js` (điền khung), `js/ui/accountmath.js` (điền khung), `js/net/session.js` (§2.11), `css/account.css` (mới), `index.html` (link css), `js/dot2.js`
(gọi `init`), `tests/net/account_ui.test.mjs` (mới, fetch giả).
**Hành vi:** nút 👤 cạnh 👥 trong ô chat (≥ 48 px) mở bảng "Tài khoản": trạng thái Google (nút Liên kết / Gỡ), "Mã khôi phục" (tạo mã mới
có xác nhận `acctRecoveryNewWarn`, hiện mã MỘT lần với nút sao chép + "Tôi đã lưu mã" → `localStorage hp3d.recoverySaved.<accountId> = 1`),
huy hiệu (`GET /v1/account/badges`). Màn tiêu đề: nút "Đăng nhập bằng Google" cạnh "Nhập mã khôi phục" khi `authOptions().google` khác null
và không trong trình duyệt ứng dụng. Nạp GIS: chỉ khi bấm + đã hiện `acctGoogleNotice` và người chơi bấm "Tiếp tục"; chèn `<script
src="https://accounts.google.com/gsi/client" async>` một lần; lỗi nạp/không mạng → thông báo, không treo. Trình duyệt ứng dụng: dải
`inAppBanner` ở màn tiêu đề (đóng được, nhớ theo phiên trang), Android có nút `chromeIntentUrl`, iOS có `inAppIosHow` + sao chép.
**Nhắc 20 phút:** đếm giây phiên `active` theo tài khoản (`hp3d.nag.<accountId> = {s, shown, until}`), ≥ 1200 s và chưa Google và chưa
"đã lưu mã" → thẻ `nagTitle/nagBody` (+ `nagIos` khi iOS Safari không standalone); "Để sau" → `until = now + 3 ngày`; tối đa 3 lần.
**Nhập huy hiệu:** lần đầu vào thành phố của tài khoản (`hp3d.badgesTried.<accountId>` chưa có) mà `hp3d.progress.v1` có dữ liệu → gọi
`importBadges` MỘT lần; 200 → toast `acctBadgesImported`; 409 → đánh dấu đã thử; lỗi mạng → thử lại lần vào sau. Không xoá tiến trình cũ.
**Pure để test (tệp `js/ui/accountmath.js`, không DOM, không import `js/net`, import được bằng node trần):** `nagDue(state, nowMs, {linked,
saved, isIosSafari}) → bool` (state = `{s, shown, until}` hoặc null), `formatRecovery(code) → 'XXXX-XXXX-XXXX'` (bỏ ký tự không phải chữ/số,
IN HOA; độ dài ≠ 12 → trả nguyên chuỗi đã làm sạch), `inAppView(ua, maxTouchPoints, href) → {app, platform, intent|null} | null` (dùng `js/shared/inapp.js`).
**Xong khi:** `b10_client_pure` + test repo xanh; Playwright P1–P3; mp2_nonet xanh; CSP `index.html` (nếu có) cho phép
`https://accounts.google.com` ở `script-src`/`frame-src`/`connect-src` — chỉ thêm đúng máy này.

### D2-5 — Gửi nhiều luồng (F4 k = 2, L)
**Tệp:** `server/src/net/workers.js` (mới), `server/src/net/worker_main.js` (mới — mã chạy trong worker), `server/src/net/transport.js`
(`createTransport({..., workers})`), `server/src/main.js` (truyền `config.net.workers`, `/healthz` thêm `workers: <số luồng thật>`),
`server/test/workers.test.js` (mới), `server/src/metrics.js` (đếm theo worker: socket, byte ra, độ đầy vòng đệm).
**Hợp đồng:** §0.1. `Conn` proxy y hệt hợp đồng transport; `send()` trả 1 (đã vào vòng RA) / 0 (vòng RA của worker > ¾ — coi như
backpressure, gateway đã xử lý mã 0) / 2 (đã đóng). `bufferedAmount()` = byte còn trong vòng RA của conn + số worker báo về gần nhất.
`close/terminate` qua vòng RA (bản ghi điều khiển). Sự kiện `open/message/drain/close` từ worker vào vòng VÀO, luồng chính xử lý
trong `setImmediate` theo lô (≤ 2 ms mỗi lô, giữ chia lát tick). `guard()` (Origin, giới hạn) chạy TRONG worker với cùng hàm (truyền
cấu hình, không truyền closure). HTTP vẫn ở App chính.
**Biên:** worker chết → mọi conn của nó đóng 1011, ghi cảnh báo Telegram `worker_down`, dựng lại worker (≤ 3 lần/10 phút, quá → tắt
máy chủ có kiểm soát để ops tự bật lại); vòng VÀO đầy → worker tạm ngưng đọc socket (uWS `pause`), không làm rơi tin; tắt máy chủ đóng
mọi worker sạch (test không treo). `NET_WORKERS > 0` mà `TRANSPORT=ws` → 0 luồng + cảnh báo một lần.
**Ghi chú v2 (bẫy):** (1) `bytes` từ uWS chỉ sống trong callback — chép vào vòng VÀO ngay. (2) thứ tự tin C2S của MỘT conn phải giữ
nguyên (một vòng VÀO chung là FIFO; đừng chia vòng theo loại tin). (3) `cork()` trên luồng chính không có nghĩa với worker — gom các
`send` trong cùng lượt tick thành một lần đánh thức worker (Atomics.notify một lần mỗi lô). (4) test cũ chạy với `NET_WORKERS=0`
(mặc định) — không đổi hành vi một luồng.
**Xong khi:** `b5_workers` xanh; `npm test` xanh với mặc định VÀ một lượt `NET_WORKERS=2` cho `server/test/integ*.test.js`, `resume*`,
`chat*` (Opus chạy); bot `ramp` 1.200 trên Docker đạt trần §0 luật 11 (Opus đo; không đạt → giữ mặc định 0, ghi số vào §7).

### D2-6 — Snapshot P2 (F4, M)
**Tệp:** `js/shared/codec.js` (§2.3 — THÊM), `server/src/game/aoi.js` (giữ `sentQ` theo slot theo kết nối: 6 giá trị lượng tử),
`server/src/game/encoder.js` (chọn P1/P2 theo `s.caps & SNAP2 && config.net.snapDelta`), `js/net/net_worker.js` (một `SnapState` mỗi
kết nối, đặt lại khi KEYFRAME/kết nối mới), `server/bots/lib/bot.mjs` (bot gửi CAPS 7 + giải mã có trạng thái), `server/test/snap_p2.test.js`
(mới), `tests/net/snap_p2.test.mjs` (mới).
**Biên:** chế độ giảm tải L3 (snapshot mỏng, cách một) — "giá trị đã gửi" chỉ cập nhật cho bản ghi THỰC SỰ đã gửi; slot bị đuổi khỏi
snapshot vì trần 96/1.100 B không được coi là đã nhận. KEYFRAME (RESUME) → bảng slot đặt lại cả hai phía. Bản ghi tuyệt đối khi
|Δ| > 127 hoặc slot mới tái dùng.
**Xong khi:** `b1_shared_pure` (codec) + `b4_snap_delta` xanh; `npm test` + `tests/net` xanh; bot `smoke` 50 với SNAP2 0 lỗi giải mã.

### D2-7 — Kênh phía máy chủ (F4 k = 2, L)
**Tệp:** `server/src/game/channels.js` (mới: dịch vụ `channels` — bảng kênh, `pickChannel`/`channelFate` từ `js/shared/channels.js`,
quét 10 s), `server/src/game/world.js` + `server/src/game/aoi.js` (lưới AOI/`countNear`/NAMES theo kênh), `server/src/game/gateway.js`
(gán kênh lúc admit, CAPS bit, `ACTION FOLLOW/CHANNEL_MOVE`, EVENT CHANNEL), `server/src/social/bench.js` (chỗ ngồi theo kênh),
`server/src/social/friends.js` (FRIEND_KIND.CHANNEL), `server/src/social/meet.js` + `api/join.js` (vào kênh người tạo).
Chat SAY 40 m và EMOTE: lọc người nhận thêm điều kiện cùng kênh — sửa ở chỗ đang chọn người nhận (`chat/index.js` hoặc gateway, tuỳ chỗ
Đợt 1 đặt; ≤ 7 tệp: nếu vượt, tách ghế đá + bạn bè thành D2-7b cùng sóng).
**Luật:** §0.1 các dòng Kênh/Theo bạn/Tự đổi kênh/Link hẹn/Hiện diện; §2.2; §2.4. Chuyển kênh = rời AOI kênh cũ (người kia nhận
LEAVE), đứng dậy khỏi ghế đá (BENCH LEFT), dừng cử chỉ lặp, giữ vị trí, KEYFRAME ở kênh mới, NAMES gửi lại. RESUME/tiếp quản giữ kênh.
Người bị chặn/ chế tài: không đổi luật. Báo cáo theo `targetNetId` chỉ nhận người CÙNG kênh (hoặc người trong cuộc DM/ghế đá như Đợt 1).
Trang quản trị (D2-14) cần `channels.stats()` → `[{id, ccu, open, draining, openedAt}]` và `channels.force(id, 'open'|'drain')`.
**Ghi chú v2 (bẫy):** (1) quyết định kênh của người vào mới đọc thống kê MỘT lần, giữ chỗ (tăng ccu) TRƯỚC mọi `await` (bài học
`queue.request/reserve` vòng sửa 1). (2) `followVerdict` dùng `social.blocked(sessA, sessB)` bằng PHIÊN, `showOnline` cache chưa nạp = ẩn
(đóng). (3) DENIED cho mọi lý do; không gửi FRIEND CHANNEL về bạn đang ẩn online. (4) link hẹn: kênh người tạo đọc LÚC VÀO (người tạo đổi
kênh sau khi tạo link vẫn đúng); người tạo offline → `pickChannel`. (5) mọi vòng lặp "người trong 40 m" hiện có phải lọc kênh — grep
`countNear`, `nearby`, `inRadius` toàn `server/src/` và liệt kê trong `specGaps` chỗ đã sửa.
**Xong khi:** `b3_channels` xanh; `npm test` xanh (mặc định `CHANNELS_MAX=3` nhưng `CHANNEL_SOFT_CAP` 800 nên test cũ không bao giờ mở
kênh 2); kiểm thử chấp nhận Đợt 1 (`dot1/acceptance`) xanh trên cây gộp; bot `hotspot` 300 đạt §0 luật 11.

### D2-8 — Kênh phía client (F1, S–M)
**Tệp:** `js/ui/channel.js` (điền khung), `js/net/net.js` (EVENT 16, FRIEND 6, `net.social.follow/backToMain`, CAPS 7), `js/ui/friends.js`
(nút "Theo bạn" + nhãn `chanFriendAt` trên dòng bạn ở kênh khác), `css/channel.css` (mới), `tests/net/channel_ui.test.mjs` (mới).
**Hành vi:** nhãn nhỏ `chanLabel` cạnh biểu tượng kết nối CHỈ khi kênh ≠ 1; vào bằng OVERFLOW → toast `chanOverflow` + dòng hệ thống chat;
DRAINING → thẻ có nút `chanBackMain`; FOLLOW OK → toast `chanMoved`; DENIED/RATE → `chanFollowDenied`. Máy chủ cũ (không EVENT 16) → không
hiện gì. Mọi nút ≥ 48 px; không che joystick/nút ngữ cảnh (kiểm 390×844, 844×390).
**Xong khi:** `b10_client_pure` (dữ liệu nhãn) + test repo xanh; Playwright P4.

### D2-9 — Huy hiệu phía máy chủ (F1, S)
**Tệp:** migration `061_dot2_badges.sql`, `server/src/api/badges.js` (mới), `server/src/main.js` (đăng ký), `server/src/admin/erase.js`
(xoá `account_badges`), `server/src/admin/index.js` (công tắc `BADGES_IMPORT` lúc chạy, như `CHAT_FREE_TEXT`), `server/test/badges.test.js`.
**Luật:** §0.1 dòng huy hiệu, §2.6, §2.8. Nhập = MỘT câu `UPDATE accounts SET badges_imported_at = now() WHERE id = $1 AND
badges_imported_at IS NULL RETURNING id` rồi INSERT huy hiệu trong cùng giao dịch (hai yêu cầu đồng thời → một 200, một 409). Body > 8 KB →
413. Danh sách rỗng vẫn tính là đã nhập (200, `badges: []`).
**Xong khi:** `b7_badges` xanh; `npm test` xanh.

### D2-10 — Dời người kẹt trong nhà (F1, M)
**Tệp:** `js/shared/footprints.js` (mới, §2.5), `server/src/game/spawn.js` (`chooseSpawn` dùng `relocate` khi vị trí lưu không `free`),
`server/src/api/join.js` (`spawnHint.id = 'relocated'`), `server/src/main.js` (dựng `createFootprints()` một lần lúc khởi động, `/healthz`
thêm `world: <WORLD_VERSION hoặc sha dữ liệu footprint 12 hex>`), `tools/pages_manifest.json` (`exclude` thêm `js/shared/footprints.js`),
`server/test/relocate.test.js` (mới). Câu `relocated` cho người chơi: D2-10 thêm ≤ 5 dòng trong `js/net/net.js` (`spawnHint.id ===
'relocated'` → toast + dòng hệ thống; khoá i18n có ở D2-2 — trước khi D2-2 gộp dùng `t('relocated')` vẫn an toàn vì thiếu khoá trả chính
khoá); D2-8 sửa `net.js` ở sóng D, gộp `--3way`.
**Biên:** `RELOCATE_RADIUS_M=0` → hành vi cũ; điểm xuất hiện `SPAWNS` luôn qua `spawnPointFree` (test kiểm cả 8); RESUME (`id 'resume'`)
và link hẹn (`'meet'`) KHÔNG dời (vị trí do máy chủ vừa kiểm / do người tạo đứng). Cầu, mặt nước: `landOk` sẵn có xử lý.
**Xong khi:** `b6_relocate` xanh; `npm test` xanh (thời gian khởi động `bootTestServer` tăng ≤ 0,5 s); `tests/pages` xanh.

### D2-11 — VL-H xe người khác mượt (F1 k = 2, M)
**Tệp:** `js/net/remote_feel.js` (mới, §2.12), `js/net/remote_avatars.js` (thay khối nghiêng `atan(v·ω/g)` dòng ~313–318 bằng
`remote_feel`; áp `lean/pitch/heave` vào ma trận xe + người lái như xe mình), `tests/net/remote_feel.test.mjs` (mới).
**Biên:** đổi chế độ đi bộ ↔ xe giữa hai mẫu → đặt lại trạng thái cảm giác (không văng nghiêng); người ngoài 250 ms ngoại suy (đứng
yên) → cảm giác về 0 mượt; `wet` lấy từ thời tiết như VL-A (Đợt 1 `wet`); rác 0/khung (khối `Float64Array`, bẫy V8 KNOWLEDGE §8c).
**Xong khi:** `b9_remote_feel` xanh; `tests/net/remote_avatars.test.mjs` xanh; Playwright P5 (ảnh 2 xe người khác vào cua ở 1280×720 +
so ảnh mắt) + perf §0 luật 11 (CPU, rác).

### D2-12 — Mở là chơi: dung lượng + mẹo + đo (F1, M)
**Tệp:** `tools/gen_assetsizes.mjs` (mới, generator: đọc kích thước tệp trong `assets/` + `assets_lite/` theo danh sách `tools/asset_urls.mjs`,
trừ IP_REMOVED, ghi `js/assetsizes.js` có dòng đầu "TỆP SINH TỰ ĐỘNG — chạy node tools/gen_assetsizes.mjs"), `js/assetsizes.js` (SINH:
`export const ASSET_MB = {full: n, lite: n, mobile: n}` làm tròn 1 MB), `js/ui/firstload.js` (điền khung), `js/boot.js` (mẹo đổi mỗi 6 s
trên màn tải, chỉ đọc khoá `tip1..tip20`), `js/net/telemetry_boot.js` (điền khung), `tests/net/firstload.test.mjs` (mới).
**Hành vi:** màn tiêu đề lần đầu (`hp3d.bootProfile.v1` chưa có VÀ `caches.has` không thấy GLB của chất lượng hiện tại — lỗi/không hỗ
trợ → coi là lần đầu) hiện `firstLoadSize` theo chất lượng sẽ dùng; thêm `firstLoadWifi` khi `navigator.connection.type === 'cellular'`
hoặc `saveData === true` hoặc `effectiveType ∈ {'2g','3g'}`. Không hỏi, không chặn — chỉ báo. Telemetry: sau `hpReady`, nếu online và chưa
gửi trong phiên trang → `POST /v1/telemetry/boot` (tier, lớp GPU từ `__hp.gpu`/renderer: có "Intel|AMD Radeon(TM) Graphics|Iris|UHD|890M"
→ igpu, "NVIDIA|RTX|GTX|Radeon RX" → dgpu, "Adreno|Mali|Apple GPU|PowerVR" → mobile, còn lại unknown), không gửi khi solo.
**Pure để test** (xuất từ `js/ui/firstload.js`, tệp import được bằng node trần — không chạm DOM ở cấp module): `firstLoadText(quality,
cachedOk, conn) → {mb, wifi} | null` (cachedOk → null; `mb = ASSET_MB[quality]`), `gpuClass(rendererString) → 'igpu'|'dgpu'|'mobile'|'unknown'`.
**Xong khi:** `b10_client_pure` + test repo xanh; generator chạy lại cho cùng byte; Playwright P6 (màn tiêu đề 390×844 có dòng dung lượng);
diag full + lite 0 lỗi; `tests/pages` xanh (bản dựng chứa `js/assetsizes.js`).

### D2-13 — Mở là chơi: nạp trước quanh điểm vào (F1, S)
**Tệp:** `js/entrypoint.js` (điền khung: `entryPoint(hash, lastPosJson, spawns) → {x, z, src: 'khu'|'last'|'center'}` thuần —
`#khu=<id>` hợp lệ → toạ độ SPAWNS; không có link và `hp3d.lastPos` hợp lệ (trong vùng chơi, < 30 ngày) → `last`; `#meet=` hoặc còn lại →
`center` (0, 0)), `js/assets.js` (CHỈ: tâm của phép so `PRELOAD_RADIUS` và thứ tự `PRELOAD_HINT` = theo khoảng cách tới `entryPoint`; bán
kính, số song song, danh sách mô hình KHÔNG đổi), `tests/net/entrypoint.test.mjs` (mới).
**Biên:** `assets.js` nạp lúc import module (PRELOAD_HINT chạy trước mọi await) → `entryPoint` phải đồng bộ, chỉ đọc `location.hash` +
`localStorage` (try/catch). Không đổi hành vi khi điểm vào = trung tâm (so A/B: danh sách request giống hệt gốc).
**Xong khi:** `b10_client_pure` (entrypoint) xanh; perf `hpReady` §0 luật 11 (gốc vs mới, `#khu=` khu xa nhất) dưới khoá GPU cả 2 GPU;
`tools/qa/pages_net.mjs` không có 404 mới.

### D2-14 — Telemetry máy chủ + trang quản trị (F1, S–M)
**Tệp:** migration `062_dot2_boot_stats.sql`, `server/src/api/telemetry.js` (mới; dọn > 180 ngày cùng job netprobe), `server/src/admin/index.js`
(API: `GET /admin/api/channels`, `POST /admin/api/channels/:id {op:'open'|'drain'}` + `admin_audit`; `GET /admin/api/boot?days=14` →
`[{tier, gpuClass, firstVisit, n, p50Ms, p95Ms}]` ước từ thùng; `GET /admin/api/audit?account=<uuid>`; `/players/:id` thêm `google: bool`
— KHÔNG trả mã băm), `server/admin/index.html` + `server/admin/admin.js` (thẻ Kênh, bảng Vào game, cột "Google"), `server/test/telemetry.test.js`.
**Xong khi:** `b8_telemetry` xanh; `npm test` xanh; Opus mở trang quản trị cục bộ kiểm tay (ảnh).

### D2-15 — Vận hành máy nhà (F1, S)
**Tệp:** `server/ops/cai-lich.ps1` (thêm tác vụ "HaiPhong3D-DienTap" ngày 1 hằng tháng 04:00 chạy `khoi-phuc.ps1` chế độ diễn tập; tham số
`-TuMoKhiDangNhap` thêm tác vụ mở máy chủ khi đăng nhập Windows — mặc định KHÔNG), `server/ops/khoi-phuc.ps1` (gửi Telegram "diễn tập OK:
N bảng, khớp số dòng" / "diễn tập LỖI: …" qua cùng đường `alerts` của `sao-luu.ps1`), `server/ops/trang-thai.ps1` (đọc `ActiveHoursStart/End`
của Windows Update; không phủ 18:00–24:00 → dòng cảnh báo vàng), `server/ops/*.cmd` tương ứng nếu cần nhấp đúp.
**Xong khi:** Opus chạy `cai-lich.ps1 -TestMode -ThuKhong` (in tác vụ sẽ tạo, không tạo) + `khoi-phuc.ps1 -TestMode` trên Docker thử
(cổng/tên dự án riêng); không đụng máy chủ thật (tệp `%TEMP%\hpworld_server_live.txt` có → dừng).

### D2-16 — Bot thử tải (F1, S–M)
**Tệp:** `server/bots/scenarios.mjs` (3 kịch bản), `server/bots/lib/bot.mjs` (CAPS 7, kết bạn bằng mã cho cặp bot, FOLLOW),
`server/bots/run.mjs` (in thống kê mới), `docs/multiplayer/SERVER.md` KHÔNG (D2-17).
- `burst_reconnect` 1.000 × 120 s: ổn định 30 s → cắt TCP mọi bot cùng lúc → đo thời gian tới khi 1.000 RESUMED (cùng netId), p50/p99.
- `channel_overflow` 300 × 180 s, `CHANNEL_HOT_CELL=150`: dồn quanh SPAWNS[0] → đếm người mỗi kênh mỗi ô; 20 cặp bạn bot → FOLLOW → kiểm
  cùng kênh; đo tick p99.
- `killrestart` 200 × 120 s (cần `--server-cmd` để giết/bật tiến trình; chỉ chế độ test): kết bạn/nhập huy hiệu/liên kết Google giả (máy chủ
  thử bật `googleVerify` giả qua biến `HPMP_TEST_GOOGLE=1` — CHỈ khi `HPMP_TEST=1`) → `SIGKILL` → bật lại → kiểm còn nguyên.
**Xong khi:** ba kịch bản chạy hết trên máy chủ thử, in JSON; Opus chạy để lấy số cho §0 luật 11.

### D2-17 — Tài liệu cuối đợt (F1, S)
**Tệp:** `docs/multiplayer/SERVER.md` (§12: giao thức P2, kênh, API, cấu hình, CSDL 060–062, số đo), `docs/multiplayer/VAN_HANH.md`
(§20 cho chủ dự án: bật Google từng bước — tạo OAuth client, điền `GOOGLE_CLIENT_ID`, thêm origin; kênh hoạt động ra sao; diễn tập tháng;
không bao giờ đổi `RECOVERY_PEPPER`), `privacy.html` (Google: chỉ mã băm, gỡ được, Google biết bạn dùng game khi bấm; huy hiệu; thời gian vào
game ẩn danh 180 ngày; `hp3d.lastPos` chỉ trên máy), `KNOWLEDGE.md` §8d "Đợt 2" + §10, `docs/multiplayer/GAMEDESIGN.md` (ghi chú kênh),
`docs/multiplayer/KE_HOACH.md` (đánh dấu GĐ2 đã làm phần nào).
**Ghi chú v2:** đọc số ở đúng tệp (config.js cho mặc định, migration cho cột, bot log cho số đo); mã khác spec thì ghi mã + đưa vào "Còn
mở"; đọc từng câu `privacy.html` đối chiếu `erase.js` và `api/google.js` (bài học sóng G Đợt 1).

---

## 4. Kiểm thử chấp nhận (mù, ngoài repo)

`C:/Users/Admin/hp-world-work/dot2/acceptance/*.test.mjs`, chạy (trong thư mục đó): `node --test --test-concurrency=1 b*.test.mjs`
(env `DOT2_WT` = cây cần kiểm, mặc định `C:/Users/Admin/hp-world-work/dot2/wt`; cây phải có `server/node_modules` — junction tới
`hp-world-work/dot1/node_modules` như `dot1/harness/acc.mjs`). Test máy chủ tự bật máy chủ thử (PGlite trong RAM, cổng ngẫu nhiên, cấu hình
MẶC ĐỊNH thật trừ mã mời và vài khoá ghi trong test). Không mạng ngoài: Google giả qua `googleVerify` tiêm; `fetch` của client giả lập.
Số literal giao thức chép từ §2.1 (không đọc từ `protocol.js`). Mốc trượt ở `acceptance/BASELINE.md`. Trình duyệt + perf + bot:
`acceptance/PLAYWRIGHT.md`.

| Tệp | WP | Kiểm gì |
|---|---|---|
| `b1_shared_pure.test.mjs` | D2-1, D2-6 | mã giao thức mới; `pickChannel` (kênh 1, tràn theo CCU, ô nóng, mở kênh mới, trần max, `max=1`, rác); `channelFate`; `followVerdict` (thứ tự DENIED trước RATE); `badgesFromProgress` (kẹp, trùng, rác, `tron_ven`); `inAppBrowser`/`chromeIntentUrl`/`platformOf`; codec P2: khứ hồi, bản ghi ≤ 5 B, tuyệt đối khi |Δ| > 127, không `st` → ném, KEYFRAME đặt lại |
| `b2_google.test.mjs` | D2-3 | tắt → 404 + options null; link/login/unlink; CSDL không có `sub`/email; xung đột không gộp; đã gắn Google khác; đăng nhập không tạo tài khoản; nhóm tuổi đi theo tài khoản; bị cấm 403; bia mộ 404; token sai 401; đua hai link cùng sub; mã khôi phục tạo lại (cũ chết, mới sống) |
| `b3_channels.test.mjs` | D2-7 | tràn sang kênh 2 + EVENT CHANNEL; khác kênh không thấy nhau (ENTER) và không nghe SAY; client cũ không CAPS vẫn bị tách; FOLLOW bạn → cùng kênh, thấy nhau; FOLLOW người lạ → DENIED; CHANNEL_MOVE 2 → DENIED, 1 → OK; FRIEND CHANNEL; kênh rỗng đóng; link chính xác vào kênh người tạo; `CHANNELS_MAX=1` không tách |
| `b4_snap_delta.test.mjs` | D2-6 | kết nối SNAP2 nhận cờ P2, vị trí giải mã khớp kết nối P1 cùng quan sát; kết nối không SNAP2 không bao giờ nhận cờ P2; byte trung bình mỗi bản ghi < 7 |
| `b5_workers.test.mjs` | D2-5 | `NET_WORKERS=2` → `/healthz.workers = 2`; người chơi thấy nhau, nghe nhau, STATE không bị CORRECT, tiếp quản đóng 4002; `TRANSPORT=ws` → 0 |
| `b6_relocate.test.mjs` | D2-10 | vị trí lưu trong nhà thật → `relocated`, ngoài footprint ≥ 1 m, ≤ 60 m; vị trí ngoài phố giữ `saved`; `RELOCATE_RADIUS_M=0` giữ hành vi cũ; `/healthz.world` |
| `b7_badges.test.mjs` | D2-9 | nhập một lần (409 lần hai, đua hai yêu cầu), kẹp/rác, GET, 413 thân lớn, công tắc tắt 403, xoá tài khoản xoá huy hiệu |
| `b8_telemetry.test.mjs` | D2-14 | 204 hợp lệ / 400 sai miền; bảng gộp không có cột tài khoản/IP; admin p50/p95; `TELEMETRY_BOOT=false` → 404 |
| `b9_remote_feel.test.mjs` | D2-11 | dấu nghiêng, dẫn trước, trần, chúi khi phanh, về 0, tất định, hữu hạn, `feelEvery` |
| `b10_client_pure.test.mjs` | D2-2, D2-4, D2-8, D2-12, D2-13 | khoá i18n Đợt 2 (vi đủ dấu + en, chỗ trống đúng, 20 mẹo ≤ 90 ký tự); `nagDue`; `formatRecovery`; `inAppView`; `firstLoadText`/`gpuClass`; `entryPoint`; `js/assetsizes.js` có dòng "SINH TỰ ĐỘNG" |
| `jsbudget_release.mjs` (script) | luật 11 | KB gzip bản phát hành so với gốc — Opus chạy sau mỗi sóng có client |

---

## 5. Ngoài phạm vi Đợt 2 (đã xếp lịch)
- Tách thế giới thành ô tải dần (gói đầu chỉ các ô quanh điểm vào) — đụng `world.js`/`citygen.js`/`assets.js` của tuyến đồ hoạ; làm khi tuyến
  đồ hoạ 70 % chốt, dựa trên số đo thời gian vào game của D2-12/D2-14. Ngân sách bộ nhớ theo TIER cho iOS: đo bằng telemetry trước (đường cứu
  vòng lặp tải lại đã có từ D0-12).
- Kênh ở tiến trình riêng / chia thành phố nhiều máy (KE_HOACH GĐ6 — chỉ khi đỉnh thật > 1.500 người 2 tuần).
- Bảng thực thể dùng chung + AOI trong worker (giai đoạn B đầy đủ của ARCH) — chỉ khi gửi nhiều luồng chưa đủ.
- Xác thực OTP, mã phụ huynh — cần luật sư (NT-3). Cấm theo thiết bị/IP ở trang quản trị — câu hỏi §7.5.
- Huy hiệu trên bảng tên, danh hiệu theo chế độ sống — GĐ3 (SS-1). Thưởng tân thủ — sau beta (KE_HOACH rủi ro 7).
- UPS, đường điện; giới hạn kết nối theo IP cho `/play` (CGNAT 4G — KE_HOACH Phụ lục A: giới hạn chính phải theo thiết bị/tài khoản, đã có).
- Web push báo sự kiện; gợi ý "thêm vào màn hình chính" sau phiên thứ 2 (đã có lời mời cài ở Đợt 1).
- Giao thông NPC (VL-F), thời tiết/bão (VL-G) — đợt 5. D1-24 tư thế cử chỉ người khác — nhánh `dot1b` riêng.

---

## 6. Chi phí DeepSeek và công sức Opus (ước, 23/10/2026)

**Số thực làm gốc:** Đợt 0 ~$2,75 (15 gói + 2 vòng sửa), Đợt 1 ~$4,03 (24 gói, 7 sóng + vòng sửa 1): F4 cỡ M ≈ $0,14–0,25/WP (k = 2),
F1 cỡ S–M ≈ $0,05–0,12.
| Nhóm | WP | Ước lượt đầu |
|---|---|---|
| F4 (D2-1, D2-3, D2-6) | hợp đồng, Google, P2 | ≈ $0,6 |
| F4 cỡ L (D2-5, D2-7) | gửi nhiều luồng, kênh — to, đồng thời | ≈ $0,9 |
| F1 k = 2 (D2-11) | cảm giác xe người khác | ≈ $0,25 |
| F1 (11 WP còn lại) | client, huy hiệu, dời người, telemetry, ops, bot, tài liệu | ≈ $1,1 |
| Vòng sửa (≤ 2/WP; giả định một nửa WP cần 1 vòng ≈ 60 % chi phí lượt đầu) | | ≈ $0,9 |
| Phản biện `ds_panel` một lượt cuối đợt (chủ dự án: chỉ phản biện 1 lần) | | ≈ $0,4 |
| **Tổng** | | **≈ $4–5,5** (giờ thấp điểm); trần dừng $8 |

**Opus:** F4 ≈ 45–60 phút/WP (D2-5, D2-7 ≈ 90 phút: đọc 2 diff đồng thời/định tuyến), F1 ≈ 20–30 phút/WP; bot thử tải (ramp 1.200 ×
NET_WORKERS 0/2, hotspot, burst_reconnect, killrestart) ≈ 2 giờ trên Docker; perf 2 GPU + Playwright theo sóng ≈ 45 phút × 3; gộp 5 sóng
≈ 20 phút/sóng → **≈ 20–24 giờ Opus**, lịch ≈ 2–3 tuần (5 sóng, mỗi sóng 1–2 khung thấp điểm) — trong khung 5–7 tuần nghiên cứu §4.1.
Chi phí ngoài: 0 đ (máy nhà); tạo OAuth client Google miễn phí.

## 7. Câu hỏi mở cho chủ dự án (không chặn việc bắt đầu; mặc định = như spec)
1. **Google:** anh tạo OAuth client (Google Cloud Console, loại "Web", origin `https://haiphong3d.legendarytvst-d1d.workers.dev`) và điền
   `GOOGLE_CLIENT_ID` vào `server/.env` khi muốn bật? Mặc định: mã làm sẵn, Google TẮT tới khi anh điền (hướng dẫn ở VAN_HANH §20).
2. **Ngưỡng mở kênh:** Kênh 2 mở khi Kênh 1 đủ **800 người** hoặc một ô 128 m có **150 người**; tối đa **3 kênh**; kênh vãn sau 10 phút
   dưới 30 người. Mặc định: như vậy, chỉnh bằng cấu hình + ép mở/vãn ở trang quản trị.
3. **"Theo bạn" giữ vị trí** (không dịch chuyển tới chỗ bạn, tìm nhau bằng link hẹn). Mặc định: giữ vị trí — an toàn hơn; nếu anh muốn
   "theo bạn" đưa luôn tới chỗ bạn thì chỉ cho cặp bạn mà link CHÍNH XÁC đã cho phép (ma trận Đợt 1).
4. **Gửi nhiều luồng mặc định TẮT** tới khi bot 1.200 trên máy anh đạt tick p99 < 25 ms. Nếu Docker/Windows vẫn không đạt: chấp nhận ~600
   người/máy nhà và chuyển VPS Linux khi beta đông (KE_HOACH 2b)? Mặc định: đo rồi báo anh số.
5. **Cấm theo thiết bị** (ngoài cấm tài khoản có thời hạn): chưa làm vì thử kín cần mã mời. Mặc định: chưa làm.
6. **Đo thời gian vào game ẩn danh** (tier, loại GPU, có phải lần đầu, thùng thời gian; không tài khoản/IP) gửi lên máy chủ khi chơi online,
   giữ 180 ngày. Mặc định: bật, ghi trên trang chính sách.
7. **Huy hiệu từ tiến trình cũ:** 6 huy hiệu (hoa phượng ×2, món Hải Phòng, địa danh ×2, khám phá trọn vẹn), chỉ hiện trong bảng tài
   khoản, không trên bảng tên. Mặc định: như vậy.
8. **Trình duyệt Zalo/Facebook:** chỉ báo + nút mở Chrome, VẪN cho chơi. Mặc định: không chặn.

## Quyết định của chủ dự án (23/10/2026)
Chủ dự án DUYỆT CẢ 8 câu §7 theo MẶC ĐỊNH: (1) Google làm sẵn, TẮT tới khi chủ dự án điền GOOGLE_CLIENT_ID; (2) Kênh 2 mở khi Kênh 1 đủ 800 người hoặc 1 ô 128 m có 150 người, tối đa 3 kênh, vãn sau 10 phút dưới 30 người; (3) "Theo bạn" chuyển kênh nhưng GIỮ vị trí; (4) gửi nhiều luồng TẮT tới khi đo 1.200 bot đạt tick p99 < 25 ms, không đạt thì ~600 người/máy nhà và báo số; (5) chưa cấm theo thiết bị; (6) đo thời gian vào game ẩn danh, giữ 180 ngày, ghi trên trang chính sách; (7) 6 huy hiệu từ tiến trình cũ, chỉ hiện trong bảng tài khoản; (8) Zalo/Facebook: chỉ báo + nút mở Chrome, vẫn cho chơi. Và cho BẮT ĐẦU cài ngay (DeepSeek giờ thấp điểm; Opus duyệt/gộp qua API Claude của chủ dự án; phản biện 1 lần).
