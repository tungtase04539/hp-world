# ĐỢT 1 — "Thấy nhau" (spec giao việc, 21/10/2026)

**Người viết:** Opus (người viết spec, KHÔNG cài đặt). **Người làm:** DeepSeek qua `tools/ai/ds_bestof.mjs` / `tools/ai/ds_cc.mjs`
(theo `docs/ai/PHOI_HOP.md`), chạy **giờ thấp điểm** qua `node tools/ai/ds_offpeak.mjs run -- <lệnh>` (CLAUDE.md: việc DeepSeek ước > ~$1
tổng chỉ chạy giờ thấp điểm). **Người kiểm:** Opus, bằng kiểm thử chấp nhận viết MÙ nằm NGOÀI repo
(`C:/Users/Admin/hp-world-work/dot1/acceptance/`, biến môi trường `DOT1_WT` trỏ tới worktree) + các bước Playwright dưới khoá GPU
(`acceptance/PLAYWRIGHT.md`). Fixer KHÔNG được đọc thư mục `dot1/`.
**Nhánh:** `dot1`, cắt từ `dot0` SAU KHI Đợt 0 gộp xong (D0-1…D0-14, và D0-15 nếu đã có). Worktree `C:/Users/Admin/hp-world-work/dot1/wt`.

Quyết định gốc (đã duyệt 21/10/2026 "Ok triển khai hết", không bàn lại): `docs/research/NGHIEN_CUU_LOI_CHOI_2026-10.md` §0, §3.1 (VL-A),
§3.3 (NV-1 lớp 1), §3.4 (CĐ-1), §3.6 (UI-1), §4.1 hàng "1. Giai đoạn 1"; `docs/multiplayer/GAMEDESIGN.md` §4.1–§4.3, §4.7 (ghi chú
21/10); `docs/multiplayer/KE_HOACH.md` quyết định 10 (đổi 21/10); `docs/multiplayer/DOT0_SPEC.md` (mọi hợp đồng ở đó là NỀN của đợt này).

Phạm vi một câu: người chơi **thấy nhau và chơi với nhau an toàn** — cử chỉ + bánh xe câu là lớp xã hội mặc định, thang tin cậy
mở dần quyền nói, kết bạn bằng mời trà đá, ghế đá trò chuyện, tin riêng chỉ giữa bạn bè; điều khiển chạm thế hệ 2 + gõ tiếng Việt
trên điện thoại + cài như app; tủ đồ nhập vai (lớp 1, không ảnh hưởng tiền); link "gặp tôi ở đây" an toàn theo tuổi; xe máy/thuyền
lái "đã tay" (VL-A).

---

## 0. Luật chung cho mọi gói việc (đọc trước khi làm bất kỳ WP nào)

1. **Máy chủ là trọng tài cho MỌI thứ xã hội/an toàn.** Mức tin cậy, ai kết bạn được với ai, ai nhắn được cho ai, ai nhận được chữ tự
   do, ai được tạo link toạ độ chính xác, ai đang ngồi ghế nào: máy chủ tự tính từ CSDL + đồng hồ + vị trí đã kiểm của nó. Client chỉ
   hiển thị và gửi YÊU CẦU. KHÔNG BAO GIỜ tin tuổi/giờ/vị trí/“tôi là bạn của X” do client gửi.
2. **Mặc định an toàn cho trẻ em.** Mọi luật dưới đây đóng khi đầu vào lạ (fail closed): nhóm tuổi NULL = như dưới 16; số liệu thiếu =
   như tài khoản mới; chưa biết = không cho. Không có chế độ nào làm lỏng luật theo yêu cầu client.
3. **Tệp của sóng khác — KHÔNG đụng:** sóng hình ảnh 7 sở hữu `tools/process_buildings.mjs`, `tools/gen_facade_fp*.mjs`, `js/parcels.js`,
   `js/buildings_data.js`, `js/buildings_real.js`, màu `js/citygen.js`, `js/facade_atlas*.js`; việc sửa công viên sở hữu
   `tools/process_buildings.mjs`. Đợt 6 (pano) sở hữu `tools/gen_roadmarks.mjs`, `js/roadmarks.js`, `js/props*.js`, `js/streetlife.js`,
   `js/trees.js`. Ngoài ra Đợt 1 KHÔNG sửa `js/world.js`, `js/herokit*.js`, `js/assets.js`, mọi shader của tuyến đồ hoạ.
   **Ngoại lệ có lịch:** D1-24 sửa shader người trong `js/models_kit.js` — CHỈ chạy SAU KHI (1) `dot1` đã gộp vào `dot3` và (2) sóng hình
   ảnh 7 đã gộp vào `dot3`; D1-24 làm trên nhánh `dot1b` cắt từ `dot3` lúc đó (Opus kiểm `git log dot3` trước khi giao; KHÔNG gộp `dot3`
   vào `dot1`). `js/main.js` CHỈ được sửa ở D1-2 (gắn móc + tư thế người lái §2.9); mọi WP khác gắn vào `js/gamehooks.js`.
   **Ghế đá ↔ dữ liệu nhà:** sóng nào dựng lại dữ liệu nhà (`process_buildings`, `parcels`, `buildings_*`) PHẢI chạy
   `server/test/shared_benches.test.js` trước khi gộp; trượt → sóng đó dời ghế (CHỈ sửa toạ độ trong `js/shared/benches.js`, được phép riêng
   cho việc này) và ghi vào commit. Test ghế kiểm cả footprint nhà thật (RB) lẫn footprint/vật cản địa danh (`LANDMARKS`).
   Thấy cần sửa tệp ngoài danh sách của WP → DỪNG, ghi `specGaps`.
4. **Không bao giờ đọc/sửa `server/data/`, `.env*`, khoá.** Không gửi bí mật/dữ liệu người chơi cho DeepSeek.
5. **Tương thích giao thức (mở rộng luật Đợt 0 §0.4):** `PROTO_VERSION` giữ **1**. KHÔNG đổi bố cục byte nào trong `js/shared/codec.js`
   (tệp này KHÔNG được sửa ở Đợt 1). Chỉ THÊM giá trị mã: `CHANNEL`, `ACTION`, `ACTION_RESULT`, `EVENT`, `CHAT_CODE`,
   `CHAT_MODE_REASON`, `API_ERR`. Cờ HELLO KHÔNG được thêm (máy chủ cũ từ chối cờ lạ — `codec.js` dòng 256).
   **Bắt tay năng lực:** sau READY và sau MỖI RESUMED client mới gửi `ACTION CAPS (arg = CAPS.SOCIAL1)`. Máy chủ mới trả `ACTION_RESULT OK`
   và từ đó mới gửi các EVENT/kênh chat mới cho KẾT NỐI đó (CAPS gắn với kết nối, đặt lại khi tiếp quản/RESUME — §2.8); máy chủ cũ trả `UNSUPPORTED` → client tắt UI xã hội Đợt 1 (hiện `socialOff`). Máy
   chủ KHÔNG BAO GIỜ gửi `S2C CHAT` kênh DM/DM_SELF/BENCH cho phiên chưa CAPS (client cũ sẽ gán nhầm tin cho người đứng gần).
   **Thứ tự triển khai:** client (Pages/Workers) TRƯỚC, máy chủ SAU — như Đợt 0.
6. **Mọi chữ cho người chơi:** tiếng Việt tự nhiên, đủ dấu + bản tiếng Anh. TẤT CẢ chuỗi giao diện Đợt 1 nằm trong `js/i18n_dot1.js`
   (D1-2 viết một lần theo §3; WP sau KHÔNG sửa tệp i18n — thiếu chuỗi → `specGaps`, Opus thêm). Nhãn cử chỉ/trang phục/đồ cầm nằm
   trong dữ liệu dùng chung (`js/shared/emotes.js`, `js/shared/roleplay.js`), có `vi` + `en`.
7. **Bản quyền (CLAUDE.md, 21/10):** mọi cử chỉ, hoạt ảnh, trang phục, đồ cầm, giao diện, biểu tượng: TỰ LÀM bằng thủ tục/vector.
   Không chép giao diện/nhân vật/tên gọi của game khác (Sky, Roblox… chỉ là nguyên lý: "thang tin cậy", "ghế trò chuyện" là ý tưởng chung,
   tên và cách làm ở đây tự đặt: "mời trà đá", "ghế đá"). Không tên thương hiệu; trang phục KHÔNG mang màu nhận diện của hãng gọi xe/giao
   hàng (danh sách cấm màu ở §2.4). Không trang phục công an, cảnh sát, bộ đội, bảo vệ, bác sĩ, y tá (nghiên cứu §3.3: trang phục không
   kèm quyền hạn, tránh mạo danh để bắt nạt). Biểu tượng emoji chỉ được VẼ LÚC CHẠY bằng font của máy người chơi (không đóng gói ảnh glyph).
8. **Chất lượng theo `TIER`, cảm ứng ≠ máy yếu.** Cảm ứng chỉ quyết định BỐ CỤC điều khiển (`input.isTouch`, `pointer: coarse`), không
   bao giờ hạ chất lượng. Vật lý lái xe (VL-A) GIỐNG HỆT ở mọi TIER (công bằng, máy chủ kiểm tốc độ như cũ); chỉ phần hình phụ (vệt ổ gà)
   có thể có trần số lượng theo TIER, không có TIER nào bị tắt hẳn.
9. **Ngân sách hiệu năng Đợt 1** (đo bằng `tools/perf.mjs` trên CẢ HAI GPU: RTX 4060 và iGPU 890M; mỗi số đo ghi `__hp.tier` + `__hp.gpu`;
   so A/B trong cùng phiên đo, cùng `--quality full` và `--quality lite`):
   | Chỉ số (5 góc chuẩn của perf.mjs) | Trần tăng thêm so với gốc `dot0` |
   |---|---|
   | draw call (`renderer.info.render.calls` của perf.mjs = lượt chính + lượt bóng) | **lượt chính +3** (ghế đá 1, vệt ổ gà 1, đồ cầm tay của mình 1); **lượt bóng +1** (ghế đá, chỉ ở TIER có bóng). Trang phục của mình = **+0** (mũ + lớp ngoài GỘP vào hình SkinnedMesh duy nhất của `character.js`, D1-17b); đồ cầm tay và vệt ổ gà KHÔNG đổ bóng. Tổng perf.mjs: ≤ +4 ở TIER có bóng, ≤ +3 ở TIER không bóng |
   | tam giác | **+12 000** |
   | CPU luồng chính / khung (p50) | **+0,3 ms**; (p95) +0,6 ms |
   | heap JS sau khởi động | +6 MB |
   | dung lượng tải | JS mới + phần thêm vào JS cũ ≤ **80 KB gzip** (ước ~250 KB chưa nén theo lối viết có chú thích tiếng Việt của repo; Đợt 0 thêm 15 KB gzip) (đo bằng `node C:/Users/Admin/hp-world-work/dot1/acceptance/jsbudget.mjs` — tổng `gzip -9` của mọi tệp `js/**` mới + gzip của các dòng thêm ở tệp cũ, so với `dot0`; chú thích tiếng Việt vẫn được giữ); **0 byte tài nguyên nhị phân mới** (không GLB/ảnh/âm thanh) |
   | lúc lái xe (góc `street_s482`, đang lái 12 m/s) | CPU +0,15 ms p50 cho VL-A (vehfeel + dò mặt đường + ổ gà) |
   Vượt trần → WP chưa xong. Server: mỗi tin chat thêm ≤ 0,05 ms (lọc người nhận), mỗi EVENT cử chỉ ≤ 0,05 ms.
10. **Test cũ phải xanh.** Mốc: `npm test` trong `server/` của `dot0` lúc cắt nhánh (Opus ghi số ở `acceptance/BASELINE.md` khi cắt).
    Test trượt sẵn `SO-9 … sua-docker.ps1` không liên quan. Được SỬA HELPER test (`server/test/core_util.mjs`, `server/bots/lib/bot.mjs`)
    cho khớp hợp đồng mới; KHÔNG sửa giá trị kỳ vọng để che lỗi. Các test client trong `tests/` chạy bằng `node --test tests/`.
11. **Dữ liệu tối thiểu + hạn xoá:** bảng mới của tài khoản đều `REFERENCES accounts(id) ON DELETE CASCADE` (tình bạn, mã, link hẹn);
    riêng `chat_log.to_account` là `ON DELETE SET NULL` (xoá tài khoản người NHẬN không được xoá bằng chứng tin riêng người khác đã gửi).
    Lời mời trà đá, chỗ ngồi ghế đá, cử chỉ (kể cả vòng nhớ cử chỉ 10 phút cho báo cáo, §2.8): CHỈ trong RAM, không ghi CSDL. Mã kết bạn và
    link hẹn: xoá 1 ngày sau khi hết hạn. Tin riêng vào `chat_log` (14 ngày như mọi tin chat — để xử lý báo cáo; trang chính sách ghi rõ)
    với `x = z = NULL`; tin ghế đá ghi toạ độ CHỖ GHẾ (không phải của người gửi). Không lưu toạ độ của tài khoản dưới 16 ở bất kỳ bảng mới
    nào (ràng buộc CHECK ở §2.5). Tin riêng/ghế đá KHÔNG hiện ở luồng chat trực tiếp của trang quản trị (`chat.recent` bỏ kênh 3/4/5).
    **Hợp đồng với D0-15 (xoá tài khoản — Đợt 0 phải chốt, Opus kiểm khi gộp):** tài khoản đang có báo cáo `open` nhắm vào nó, hoặc có chế tài
    trong 90 ngày, thì khi xoá: GIỮ (lưu giữ pháp lý) các báo cáo đó, các dòng `chat_log` mà báo cáo trỏ tới / nằm trong ngữ cảnh, và các
    chế tài; hàng `accounts` thành "bia mộ" (biệt danh → `Đã xoá#xxxx`, xoá mã khôi phục/token/thiết bị, `status = 'deleted'`); mọi thứ khác
    (bạn bè, mã, link hẹn, nhân vật, cài đặt) xoá ngay. Khi các báo cáo đã xử lý xong và qua hạn giữ của Đợt 0 §0.1 → xoá hẳn hàng bia mộ.
    Tài khoản không vướng báo cáo/chế tài → xoá hẳn (CASCADE) như cũ. Bus `account:deleted {accountId}` phát trong cả hai đường.
    `privacy.html` (D1-26) ghi rõ việc giữ này. D1-9/D1-11 coi tài khoản `status = 'deleted'` như không tồn tại (mã, link, bạn bè).
12. Mỗi WP ≤ ~7 tệp sửa (trừ tệp khung 3 dòng), xong trong một lần `ds_cc`. Cuối mỗi WP: `npm test` trong `server/` (≈ 5 phút) nếu đụng server, `node --test tests/`
    nếu đụng client, + test riêng của WP. Có kiến thức mới → 1–3 dòng `KNOWLEDGE.md` §8d (mục MỚI "Đợt 1"; D1-26 gom).

### 0.1 Quyết định thiết kế Opus chốt cho Đợt 1 (có lý do)

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| **Thang tin cậy — mấy mức** | **3 mức**: `0 Mới đến` · `1 Người quen` · `2 Người phố`. Mức tính LẠI liên tục từ dữ liệu (không lưu "mức" như một quyền đã cấp). | Ít mức = người chơi hiểu được, chủ dự án chỉnh được. Tính lại liên tục = tự "rơi mức" khi bị chế tài, không cần thu hồi bằng tay. |
| **Mức 0 → 1** | Tuổi tài khoản hiệu dụng ≥ **24 giờ** VÀ ≥ **60 phút** chơi THẬT tích luỹ (giây chơi trừ giây đứng không, xem "Chống nuôi tài khoản") VÀ sạch **7 ngày** (định nghĩa "sạch" ở dòng "Rơi mức") VÀ đã khai nhóm tuổi. | Đúng ngưỡng tạm của Đợt 0 (chủ dự án đã thấy): chặn "vào là dụ dỗ ngay đêm đầu"; người 16–17 (60 phút/ngày) lên mức 1 từ ngày thứ 2. |
| **Mức 1 → 2** | Mức 1 VÀ nhóm `16-17`/`18+` VÀ tuổi hiệu dụng ≥ **72 giờ** VÀ ≥ **120 phút** chơi thật VÀ sạch **14 ngày** VÀ **0 báo cáo bị xác nhận** (`reports.status='actioned'`) trong **30 ngày**. | Gõ chữ quanh đây (40 m, người lạ) là quyền rủi ro nhất → cần lâu hơn mức 1 (3 ngày lịch: 16–17 chơi 60 phút/ngày đạt 120 phút vào ngày 2–3). 120 phút (không phải 180) để tài khoản "đã chơi 2 giờ, 3 ngày tuổi" của bộ test Đợt 0 vẫn đúng nghĩa cũ. |
| **Chống nuôi tài khoản** | Thang đếm **giây chơi thật** = `play_seconds − idle_seconds`: một giây là "đứng không" (cộng vào `accounts.idle_seconds`) khi phiên active mà KHÔNG có STATE di chuyển được chấp nhận (> 0,5 m) hay ACTION/CHAT nào trong `TRUST_IDLE_S` (120 s) trước đó. Ngưỡng giờ/ngày KHÔNG phải hàng rào chống tài khoản ảo (bot đi vòng tròn vẫn qua) — hàng rào thật là: mã mời + giới hạn thiết bị của thử kín, ma trận tuổi, mức 2 cho quyền rủi ro, báo cáo bị xác nhận, trần mức của chủ dự án. | Treo máy cả đêm không còn lên mức. Đếm trừ (`idle_seconds`) thay vì đếm riêng để `play_seconds` (giờ chơi Đợt 0, giới hạn 60 phút/ngày) giữ nguyên nghĩa và test cũ đặt `play_seconds` vẫn đúng. |
| **Mỗi mức mở gì** | Mức 0: câu nói nhanh + 24 cử chỉ + NHẬN lời mời trà đá + mã kết bạn trao tay + tủ đồ nhập vai. Mức 1: GỬI lời mời trà đá (riêng `16-17` mời người NHỎ HƠN mình — 14–15 — cần **mức 2**); nhắn bạn bè bằng câu nói nhanh; **16+**: gõ chữ ở ghế đá. Mức 2 (**16+**): gõ chữ quanh đây 40 m + gõ chữ trong tin riêng (chỉ giữa hai người CÙNG phía tuổi 18, xem "Tin riêng"). | Bánh xe câu + cử chỉ là lớp mặc định cho mọi người (đủ để chơi cùng nhau ngay phút đầu); chữ tự do mở theo bậc, ghế đá là chỗ "nói thử" an toàn (nhóm nhỏ, ai cũng tự chọn ngồi). Nhóm `16-17` là nhóm người lớn dễ khai gian nhất → muốn tiếp cận trẻ nhỏ hơn phải qua mức 2 (72 giờ, không báo cáo bị xác nhận). |
| **Ai NHẬN được chữ tự do** | Chỉ tài khoản `16-17`/`18+`. Người dưới 16 (và NULL) **không nhận** chữ tự do của BẤT KỲ ai (quanh đây, ghế đá, tin riêng) — chỉ nhận câu soạn sẵn + cử chỉ. Lọc ở máy chủ theo từng người nhận, theo nhóm tuổi trong CSDL — **KHÔNG phụ thuộc CAPS** (client cũ chưa CAPS của trẻ dưới 16 cũng bị lọc ở kênh SAY). | Trẻ dưới 16 không gõ được chữ thì cũng không cần đọc chữ của người lạ; đóng luôn kênh "người lớn lạ nói chuyện tự do với trẻ" mà không cần kiểm duyệt sau (bài học Habbo 2012, FTC/Epic; Roblox 2026 chỉ cho chat nhóm tuổi liền kề). Hệ quả có chủ ý: test Đợt 0 `a6` #1 (người 14–15 nghe chữ tự do của người lớn) phải đổi người báo cáo sang 16–17 sau khi gộp Đợt 1 (ghi ở BASELINE). |
| **Rơi mức (decay)** | (1) Chế tài: "sạch d ngày" = không có chế tài ĐANG hiệu lực và không chế tài nào KẾT THÚC trong d ngày qua (đếm từ lúc hết hạn/thu hồi, không phải lúc bắt đầu; chế tài vĩnh viễn = đang hiệu lực). Chỉ tính chế tài `mute/shadow/ban` chưa thu hồi có `source ∈ {'admin','system'}`; chế tài TỰ ĐỘNG (`auto_report`, `auto_filter`) chỉ làm "không sạch" TRONG LÚC còn hiệu lực — trừ khi báo cáo của nó (`sanctions.report_id`) đã được chủ dự án xác nhận (`status='actioned'`), khi đó tính như chế tài thường. (2) Báo cáo bị xác nhận: mất mức 2 trong 30 ngày. (3) **Vắng ≥ 60 ngày** theo `accounts.last_play_at` (CHỈ phiên chơi ghi cột này — `/v1/auth/refresh` và `/recover` ghi `last_seen` nhưng không ghi `last_play_at`) → lúc vào lại đặt `trust_since = now()` và xoá `trust_l1_at/trust_l2_at/trust_free_at`: tuổi hiệu dụng tính lại từ 0 (chống tài khoản bị mua/bị chiếm). (4) Chủ dự án đặt **trần mức** `trust_cap` (0–2) ở trang quản trị. (5) Hạ nhóm tuổi: áp ngay (kể cả gỡ tình bạn trà đá không còn hợp ma trận). | Không cần thu hồi bằng tay; mọi đường rơi mức đều tự động và giải thích được cho người chơi (lý do trong `EVENT TRUST`). Chế tài tự động không kéo dài 7/14 ngày vì ba tài khoản ảo báo cáo cùng lúc được (khoá 10 phút của Đợt 0 không được biến thành mất mức 1 tuần). |
| **Van tải kiểm duyệt** | Số báo cáo chờ = số CẶP (người báo cáo, người bị báo cáo) KHÁC NHAU có bằng chứng (`evidence`) trong các báo cáo người chơi đang mở (`status='open' AND source='player'`); mỗi người báo cáo tối đa `REPORT_PLAYER_PER_H` (10) báo cáo/giờ (quá → `REPORT_CODE.RATE`). Số đó > `TRUST_BACKLOG_OPEN_MAX` (150) → (a) ngưỡng mức 2 **nhân đôi** cho tài khoản CHƯA TỪNG đạt mức 2 (`trust_l2_at IS NULL`); (b) quyền gõ chữ ở ghế đá cần ngưỡng mức 1 **nhân đôi** cho tài khoản CHƯA TỪNG có chữ tự do (`trust_free_at IS NULL`). Người đã đạt giữ nguyên. Lý do hiển thị `BACKLOG`. | Nghiên cứu §3.4: "chữ tự do chỉ mở thêm khi số báo cáo chờ xử lý nằm dưới ngưỡng" — một người kiểm duyệt; ghế đá là quyền chữ tự do ĐẦU TIÊN nên cũng phải qua van. Đếm cặp có bằng chứng + trần mỗi giờ để một nhóm tài khoản ảo không tự đẩy van lên (tấn công từ chối). Không tước quyền của người đã có. |
| **Mức 2 và công tắc** | `CHAT_FREE_TEXT=false` (Đợt 0) tắt MỌI chữ tự do (quanh đây, ghế đá, tin riêng); mức vẫn tính và hiển thị. | Công tắc khẩn của chủ dự án phải thắng tất cả. |
| **Công tắc từng tính năng** | `SOCIAL_TEA`, `SOCIAL_CODES`, `SOCIAL_DM`, `SOCIAL_BENCH_CHAT`, `MEET_LINKS` (mặc định bật), đổi được LÚC CHẠY ở trang quản trị như `CHAT_FREE_TEXT` của D0-13 (không cần khởi động lại). Tắt: ACTION tương ứng → `DENIED`; HTTP → 403 `friend_denied` (bạn bè) / 404 `meet_not_found` (link, kể cả mở link cũ); kênh DM/BENCH → `CHAT_REJECTED [CHANNEL]`. | Một người vận hành ban đêm cần tắt riêng kênh đang bị lạm dụng mà không phải tắt mọi chữ tự do hay triển khai lại. |
| **Kết bạn bằng "mời trà đá"** | Người mức ≥ 1 đứng ≤ **6 m** chạm tên người kia → "Mời trà đá 🍵"; người kia "Nhận lời" trong 60 s → bạn bè hai chiều + cả hai "cụng ly" (cử chỉ 22). Ma trận tuổi: **18+ ↔ 18+**; **dưới 18 ↔ dưới 18 cách nhau ≤ 1 nhóm** (12–13↔14–15, 14–15↔16–17; `16-17` mời `14-15` cần mức 2). Người lớn ↔ trẻ, hoặc trẻ cách 2 nhóm: **chỉ bằng mã trao tay**. NULL: không kết bạn. **Không làm lộ tuổi:** lời mời bị ma trận tuổi chặn, hoặc người nhận tắt "nhận lời mời trà đá", hoặc người nhận là client cũ → người mời vẫn nhận `OK`, người nhận KHÔNG nhận gì, người mời nhận `EXPIRED` sau 60 s (y như bị lờ đi); vẫn tính vào giới hạn mời; máy chủ đếm lần "bị ma trận chặn" theo người mời (trang quản trị, cảnh báo khi ≥ 5/ngày). Từ chối → cặp đó không mời lại được 24 giờ. Giới hạn: 1 lời mời/20 s, 20 lời mời/ngày, 200 bạn. | Kết bạn ngoài đời giữa người lớn và trẻ (anh chị em, cha mẹ) vẫn làm được qua mã; người lớn LẠ thì không có đường kết bạn với trẻ. Phải đứng gần = phải gặp nhau trong game, không gửi lời mời hàng loạt. Kết quả `DENIED` theo ma trận sẽ là "máy dò tuổi trẻ em" cho người lạ → trả như bị lờ. |
| **Mã kết bạn trao tay** | 8 ký tự Crockford base32 (không I/L/O/U), hiện `XXXX-XXXX`, có ≥ 2 chữ số VÀ ≥ 2 chữ cái (bốc lại nếu không đủ — để bộ lọc chat nhận ra mã), dùng **một lần**, hết hạn **10 phút**, mỗi tài khoản tạo ≤ 5 mã/ngày, nhập sai 5 lần/giờ → khoá nhập 1 giờ. Dùng được ở MỌI mức (kể cả mức 0) và mọi cặp nhóm tuổi đã khai, TRỪ: tài khoản đang bị mute/ban → 403 `friend_denied` (đang bị shadow: tạo mã "giả" không bao giờ dùng được, nhập mã → 404 như mã sai). **Chặn trao mã trong game:** bộ lọc chat (mọi kênh) và biệt danh chặn hình dạng mã kết bạn / mã link hẹn (`PERSONAL_INFO`, §3 D1-1) — mã chỉ trao NGOÀI game. **Người lớn ↔ trẻ:** một tài khoản `18+` có tối đa `SOCIAL_CODE_MINOR_FRIENDS_MAX` (5) bạn dưới 18 qua mã (quá → 403 `friend_denied`); khi một `18+` có bạn dưới 16 thứ 3 → cảnh báo chủ dự án + cờ ở trang quản trị; trẻ dưới 18 nhập mã của người `18+` → máy chủ trả 409 `friend_confirm` trước, client hiện thẻ cảnh báo "Đây là tài khoản người lớn…", trẻ xác nhận thì gửi lại `{confirm: true}`. | Bài học Toontown: mã trao tay sẽ bị lan cho người lạ → hạn 10 phút + một lần dùng + không gõ được mã trong chat làm mã lan ra vô dụng; trần 5 + cảnh báo để một người lớn phát mã trên livestream/nhóm Zalo không gom được hàng chục trẻ. Với trẻ dưới 16, bạn qua mã vẫn chỉ nhận câu soạn sẵn → lách được cũng không mở kênh chữ tự do. |
| **Tin riêng (DM)** | Chỉ giữa hai tài khoản là bạn (hai chiều), CẢ HAI mức ≥ 1, cả hai đang online và hiện diện (Đợt 1 không có hộp thư ngoại tuyến). Người lớn ↔ trẻ hoặc trẻ cách ≥ 2 nhóm: chỉ khi kết bạn bằng **mã** (`via='code'`). Nội dung: câu soạn sẵn luôn được (nếu hai bên được DM); chữ tự do chỉ khi người gửi mức 2 VÀ `canFreeDm(nhóm gửi, nhóm nhận)`: **cả hai `18+`, hoặc cả hai `16-17`** — giữa `18+` và người dưới 18 tin riêng LUÔN chỉ câu soạn sẵn, bất kể `via`. Qua đủ cổng `chat.handle` (lọc, tốc độ, mute, shadow). Luật xét lại MỖI tin (bạn hạ nhóm tuổi / bị chế tài giữa chừng → áp ngay). | Khớp DOT0_SPEC §3 D0-5 "dưới 18 không nhận DM từ 18+ trừ mã" (đọc hẹp: kể cả qua mã chỉ câu soạn sẵn) và GAMEDESIGN §4.7. Kênh riêng 1:1 không người chứng kiến từ người lớn tới trẻ 16–17 là đúng thứ mã trao tay không được mở ra. Online-only = không có tin chờ sẵn để kẻ xấu nhồi tin cho trẻ lúc vắng. |
| **Quyền tự bảo vệ của người chơi** | Mỗi người tự: **ẩn trạng thái online** với bạn bè (`showOnline`, mặc định bật; tắt → bạn bè thấy "không trực tuyến", tin riêng tới mình trả `OFFLINE`); **tắt nhận lời mời trà đá** (`teaInvites`; lời mời tới mình bị lờ như ma trận); **xem và huỷ link hẹn của mình**; **Chặn / Báo cáo** ngay trên thẻ lời mời, từng dòng bạn bè và khung tin riêng (chặn theo tài khoản, kéo theo bỏ kết bạn); **ẩn cử chỉ của người lạ** (tuỳ chọn client, mặc định tắt). | Trẻ phải tự cắt được một mối quan hệ khó chịu mà không cần chờ chủ dự án. Không mặc định ẩn online/ẩn cử chỉ cho dưới 16: hiện diện chỉ tới BẠN BÈ (người lớn ↔ trẻ chỉ qua mã, có trần 5), còn cử chỉ là lớp xã hội mặc định — tắt sẵn sẽ làm trẻ chơi một mình. |
| **Ghế đá trò chuyện** | 16 ghế ở 8 khu công cộng (2 ghế/khu, toạ độ cố định trong `js/shared/benches.js`), mỗi ghế 2–4 chỗ. Ngồi: đứng ≤ **3 m** chỗ ngồi → nút "Ngồi". Kênh `BENCH`: chỉ người đang ngồi cùng ghế nhận. Chữ tự do ở ghế: người gửi mức ≥ 1 + 16+; người nhận phải đọc được chữ tự do. Rời > 3 m hoặc đổi chế độ (lên xe, nhảy) → tự đứng dậy. | Nhóm nhỏ, tự nguyện, có giới hạn không gian → nơi đầu tiên người 16+ được gõ chữ (từ mức 1, trước khi được gõ chữ cho cả 40 m). |
| **Cử chỉ** | **24 cử chỉ** (bảng §2.3) — mọi mức, kể cả bị mute (cử chỉ không chứa chữ); shadow-mute → chỉ mình thấy; người đã chặn mình không thấy. Phát cho người trong **40 m**. Cách nhau ≥ **1,5 s**. Cử chỉ lặp (loop) dừng khi gửi `EMOTE 0`, khi di chuyển > 0,5 m hoặc đổi chế độ; **máy chủ tự dừng** (phát `[netId, 0]`) cử chỉ lặp đang chạy trong ≤ 1 m của một người KHÔNG phải bạn quá 10 s liên tục. Câu soạn sẵn 39–44 của Đợt 0 (câu cử chỉ) trên client mới phát luôn cử chỉ 1–6 tương ứng. **Bằng chứng:** máy chủ giữ vòng nhớ RAM 10 phút các lần cử chỉ (người gửi, vị trí, người gần nhất trong 2 m); báo cáo không có `chatRef` đính kèm cử chỉ + chuỗi bám sát (≤ 2 m) của người bị báo cáo quanh người báo cáo vào ngữ cảnh — CHỈ để chủ dự án xem, KHÔNG tính là bằng chứng khoá tự động. | Lớp xã hội mặc định không cần chữ. 40 m = bán kính chat cũ (người chơi đã quen). Khi chữ bị khoá, quấy rối chuyển sang cử chỉ + bám theo → chủ dự án phải thấy được. |
| **Nhập vai lớp 1** | 12 trang phục nghề + 12 đồ cầm tay (bảng §2.4), miễn phí, đổi lúc nào cũng được (≥ 2 s/lần), **không tiền, không quyền hạn, không chỉ số**. Máy chủ lưu `characters.rp_outfit/rp_prop` và GHI ĐÈ byte ngoại hình **b4 = trang phục, b7 = đồ cầm** (b4 "dự trữ", b7 "phiên bản" chưa ai đọc — client cũ bỏ qua). Thẻ "Đang nhập vai: …" suy ra từ trang phục. **Không có đồng phục học sinh** (thay bằng "Đồ tập thể dục"). | Không đổi bố cục giao thức: ENTER đã mang 8 byte ngoại hình; đổi giữa chừng phát `EVENT LOOK` cho người đang thấy. Ngoại hình người khác vẽ bằng màu áo/mũ/túi sẵn có trong shader người kit (không thêm draw call). Thẻ "Đang nhập vai: Học sinh" sẽ đánh dấu trẻ em cho kẻ xấu và cho người lớn giả làm học sinh — cùng lý do cấm trang phục công an/bác sĩ. |
| **Link "gặp tôi ở đây"** | Máy chủ tạo **mã mờ** 10 ký tự (≥ 2 chữ số, ≥ 2 chữ cái): `#meet=<mã>` (URL KHÔNG BAO GIỜ chứa toạ độ). Nhóm `16-17`/`18+` đang ở trong thành phố: link **chính xác** (toạ độ máy chủ của nhân vật lúc tạo, hết hạn **2 giờ**). Dưới 16 và NULL: chỉ link **khu công cộng** — người chơi **BẮT BUỘC chọn** một trong 8 khu (`SPAWNS`; thiếu → 400 `bad_place`, máy chủ KHÔNG BAO GIỜ tự chọn theo vị trí), hết hạn **7 ngày**; máy chủ không lưu toạ độ (CHECK). Link khu tĩnh `#khu=<id>` (không cần máy chủ) dùng được cho mọi người, kể cả chơi một mình. **Ai được dùng link CHÍNH XÁC:** người mở là bạn của người tạo, HOẶC (người mở 16+ VÀ `canFriendByTea(nhóm người mở, nhóm người tạo)` — tức cả hai `18+` hoặc cả hai `16-17`). Ngoài ra (trẻ dưới 16/NULL mở link của người không phải bạn, người lớn ↔ `16-17`, …) → link bị BỎ QUA: vào như thường (vị trí đã lưu/điểm xuất hiện thường), `spawnHint.id = 'meet_ignored'`, client hiện câu `meetIgnored`. Link khu: ai cũng dùng được. Người tạo tự xem/huỷ link của mình. Tối đa 10 link/ngày/tài khoản. Link của tài khoản bị ban/xoá → hết hiệu lực. Chữ chia sẻ KHÔNG kèm biệt danh. | Nghiên cứu §3.4 (1) + §4.2 mục 14; DOT0_SPEC D0-7 "LUẬT khi thêm". Link chính xác gần như luôn được tạo ở khu công cộng (nơi mọi người tụ tập) → "đưa trẻ về khu gần nhất" vẫn đặt trẻ cách người lạ vài mét; bỏ qua link mới thật sự tách được. Luật đối xứng: người lớn lạ cũng không dùng link chính xác của trẻ 16–17. Mã mờ = thu hồi được, hết hạn được, không ai đoán toạ độ từ URL. |
| **Điều khiển chạm thế hệ 2** | Nửa trái: joystick **hiện ngay chỗ ngón chạm** (bán kính 60 px, vùng chết 0,12, đẩy > 0,85 = chạy), thả ra thì biến mất; giữ đẩy lên ≥ 0,9 trong **1 s** → **tự chạy** (chạm lại nửa trái hoặc kéo lùi để thôi). KHÔNG có lớp phủ trong suốt che nửa trái: joystick bắt `pointerdown` trên canvas/tài liệu và BỎ QUA mọi chạm rơi vào giao diện HUD (khung chat, ô nhập, tên người chơi trong chat, nút 💬 👥 📍 👕, menu, thẻ) — chat và báo cáo/chặn vẫn chạm được trên điện thoại. Nửa phải: kéo xoay camera, chụm hai ngón zoom (đường sẵn có của `main.js`). **Một nút ngữ cảnh lớn 72 px** (đổi nhãn theo tương tác gần nhất: Lên xe / Xuống xe / Nói chuyện / Xem / Ngồi / Đứng dậy) cạnh nút nhảy 56 px; ẩn khi không có gì. Trên xe: cần trái chỉ lái (trục ngang), **thanh ga/phanh dọc** bên phải (kéo lên ga, kéo xuống phanh, nhả về 0), nút còi. MỌI vùng chạm ≥ **48 px CSS** (≈ 48 dp). Độ trễ: joystick có hiệu lực trong ≤ 2 khung sau `touchstart`. | Nghiên cứu §3.6 UI-1 (Roblox joystick động, Apple 44 pt, Material 48 dp); repo từng có lỗi khung chat nằm dưới joystick → cần trái chỉ hiện khi chạm, và chạm vào HUD không bao giờ thành joystick. |
| **Gõ tiếng Việt trên điện thoại** | Ô chat là `<input>` thật, KHÔNG có thuộc tính `maxlength` (giới hạn 140 ký tự áp bằng `cleanOut` SAU NFC — `maxlength` đếm UTF-16 trước NFC và gây cắt/nhân đôi chữ khi đang soạn trên Chrome Android); `enterkeyhint="send"`; đường gửi chính là sự kiện `submit` của form + nút Gửi ≥ 48 px. KHÔNG gửi khi đang soạn: theo cờ tự theo dõi (`compositionstart` → đang soạn, `compositionend` → hết) hoặc `ev.isComposing`; Enter tới trong lúc soạn → hoãn, gửi ngay sau `compositionend`. `keyCode 229` KHÔNG tự nó chặn gửi (nhiều bàn phím Android — Laban Key, Samsung, đôi khi Gboard — báo 229 cho mọi phím, kể cả Enter). Chuẩn hoá **NFC** trước khi gửi (bàn phím VNI/Telex có thể ra tổ hợp dấu NFD); khung chat đẩy lên trên bàn phím ảo theo `visualViewport`; nhân vật đứng yên khi đang gõ (sẵn có). | Nghiên cứu §3.6 mục "gõ tiếng Việt": game canvas hay bắt phím sai, mất dấu, nhân đôi chữ; bàn phím che nửa màn. Chặn theo 229 sẽ làm KHÔNG gửi được chat trên các bàn phím phổ biến nhất ở Việt Nam. |
| **Cài như app** | Android/Chrome: bắt `beforeinstallprompt`, hiện nút "📲 Cài Hải Phòng 3D" ở màn tiêu đề; sau khi cài/đang chạy standalone thì ẩn. Nút "⛶ Toàn màn hình" (Android, sau thao tác người dùng) + `screen.orientation.lock('landscape')` trong try/catch. iPhone/iPad Safari (không standalone; iPadOS 13+ báo UA "Macintosh" → nhận ra bằng `maxTouchPoints > 1`): hướng dẫn "Thêm vào màn hình chính" MỘT lần (`localStorage hp3d.iosHint`). KHÔNG gọi fullscreen/khoá xoay trên iPhone/iPad (nghiên cứu §4.2 mục 11). | Manifest + icon PNG + service worker đã có từ Đợt 0; chỉ còn lời mời cài và hướng dẫn iPhone. |
| **VL-A — mô hình** | Giữ mô hình arcade của `js/vehicles.js` (tốc độ tối đa 16 m/s, ga 3,6, phanh 8 — máy chủ kiểm như cũ). Thêm một tầng "cảm giác" thuần `js/vehfeel.js` (không three, không DOM): xe máy **đánh lái nghịch** (nghiêng dẫn trước, tốc độ góc SUY RA từ độ nghiêng `ω = g·tan(nghiêng)/v`, có cú lệch ngược ~140 ms lúc bắt đầu bẻ lái), **chúi đầu khi phanh / ngóc khi ga** (lò xo–giảm chấn), **nhún từng bánh** qua bó vỉa/khe cầu/ổ gà (dò mặt đường 2 điểm), **trơn 25 % khi mưa** (trần gia tốc ngang và phanh × 0,75; bẻ lái quá độ bám → `slip` → rít lốp), **âm máy theo số** (xe số 4 cấp; xe ga CVT để sau), **thuyền 4 điểm nổi** trên trường sóng thủ tục + mũi ngóc theo tốc độ. Hằng số ở §2.11. **Thay đổi cảm giác cần biết:** trần gia tốc ngang mới = g·tan(0,62) ≈ **7,0 m/s²** (ướt 5,3) so với **14 m/s²** của `vehicles.js` hôm nay → bán kính cua nhỏ nhất ở 16 m/s từ ~18 m thành ~36 m (phải giảm ga/phanh trước khúc cua, như xe thật). Hằng số `leanMax` chỉnh được; chủ dự án quyết ở §7 câu 8. | Nghiên cứu §3.1: "lợi cảm giác lớn nhất cho mỗi đồng công, không tăng tải, không đổi giao thức, chạy mọi TIER". Tách thuần để test được bằng `node --test` và để VL-H (đợt 2) dùng lại cho xe người khác. |
| **Ổ gà** | Chỉ trên phố cấp `r`, `w`, `h` (ngõ, phố nhỏ — KHÔNG phố chính `p/s/t`), mật độ ~1 ổ/40 m làn, vị trí TẤT ĐỊNH từ băm toạ độ (mọi máy giống nhau), CÓ HÌNH (vệt tối ≤ 64 cái quanh người chơi, 1 draw call). Nhún mà không thấy gì là lỗi cảm giác → không có ổ gà vô hình. | Chủ dự án duyệt "nhún ổ gà". Giữ phố chính sạch như ảnh thật; ngõ Hải Phòng thì có ổ gà thật. |
| **Mưa ở client** | Độ ướt `wet` 0..1 lấy từ thời tiết máy chủ (gói WELCOME/WORLD sẵn có): DRIZZLE 0,5; RAIN/THUNDER/STORM 1; còn lại 0. Chơi một mình: 0 (QA: `?wet=1` chỉ khi `qaAllowed()`). Hình mưa là việc VL-G/tuyến đồ hoạ, KHÔNG làm ở Đợt 1. | Máy chủ quyết thời tiết (GAMEDESIGN §1.8). Độ bám không ảnh hưởng tốc độ tối đa → máy chủ không cần biết. |

---

## 1. Danh sách gói việc và thứ tự

| WP | Việc | Cách | Cỡ | Phụ thuộc | Tệp test chấp nhận |
|---|---|---|---|---|---|
| D1-1 | Hợp đồng dùng chung: mã giao thức mới; `js/shared/trust.js` (thang tin cậy thuần); `js/shared/emotes.js` (24 cử chỉ); `js/shared/roleplay.js` (12 trang phục, 12 đồ cầm, byte ngoại hình); bộ dò "mã trao tay" trong `js/shared/textfilter.js` | **F4** | M | — | `a1_trust_pure`, `a2_shared_data` |
| D1-2 | Khung client: `js/gamehooks.js` + gắn móc vào `js/main.js` (DUY NHẤT WP sửa main.js; gồm tư thế người lái theo `v.pitch/heave/lean`, ô HUD, móc QA `__hp`); `js/i18n_dot1.js` (mọi chuỗi §3); tệp CSS rỗng có link; manifest `id` | F1 | M | — | `a10_client_pure` (móc), `a11_client_api` (i18n) |
| D1-3 | VL-A lõi thuần `js/vehfeel.js` (xe máy, xích lô, thuyền, số, sóng) | F1 (k = 2) | M | — | `a9_vehfeel` |
| D1-4 | Dò mặt đường `js/roadprobe.js` (lòng đường / vỉa hè / cấp phố / ổ gà tất định) | F1 | S | — | `a9_vehfeel` (phần probe) |
| D1-5 | Ghế đá: dữ liệu `js/shared/benches.js` (16 ghế) + hình `js/benches.js` (1 draw call) | F1 | M | D1-2 | `a2_shared_data` (ghế) + Playwright P6 |
| D1-6a | Nền thang tin cậy: migration 050, cấu hình `TRUST_*`/`SOCIAL_*`/`MEET_*`/`REPORT_PLAYER_PER_H` (TẤT CẢ khoá Đợt 1 + bí danh Đợt 0 + công tắc lúc chạy), `persist.js` (cột mới, `idle_seconds`, `last_play_at`), trường phiên mặc định | F1 | M | D1-1 | `a3_trust_server` (cấu hình, bí danh) |
| D1-6b | Dịch vụ `social/trust.js`, CAPS + `EVENT TRUST` trong gateway (CAPS đặt lại mỗi lần gắn kết nối), cổng chữ tự do SAY theo thang, người báo cáo tin cậy, rơi mức | **F4** | M | D1-6a | `a3_trust_server` |
| D1-7 | Bộ định tuyến xã hội trong gateway: kênh DM/BENCH, **lọc người nhận chữ tự do**, chuyển ACTION mới sang `social`, migration 051, khung `server/src/social/`, quyền riêng tư của ngữ cảnh báo cáo, câu soạn sẵn không là bằng chứng khoá tự động | **F4** | M | D1-6b | `a3_trust_server` (lọc nhận, CAPS), `a5_dm` (ngữ cảnh) |
| D1-8 | Máy chủ: cử chỉ + nhập vai (`social/emote.js`, migration 052, `EVENT EMOTE/LOOK`, vòng nhớ cử chỉ, bot thử tải mặc đồ/cử chỉ) | F1 | S–M | D1-7 | `a7_emote_roleplay` |
| D1-9 | Máy chủ: bạn bè (mời trà đá, mã trao tay, danh sách, bỏ bạn, hiện diện; `social/friends.js`, migration 053) | **F4** | M–L | D1-7 | `a4_friends` |
| D1-10 | Máy chủ: ghế đá (`social/bench.js`, SIT/STAND, kênh BENCH) | **F4** | S–M | D1-5, D1-7 | `a6_bench` |
| D1-11 | Máy chủ: link hẹn (`social/meet.js`, `api/join.js` nhận `meet`, migration 054) | **F4** | M | D1-7 | `a8_meet` |
| D1-12 | Máy chủ: tin riêng (`social/dm.js`, báo cáo tin riêng) | **F4** | M | D1-9 | `a5_dm` |
| D1-13 | Client mạng xã hội: bắt tay CAPS, phân phối EVENT mới, `net.social` API, `js/net/social.js` (HTTP), `session.join(…, {meet})`, cờ ngồi `MODE.SIT` | F1 | M | D1-1, D1-2 | `a11_client_api` |
| D1-14 | Điều khiển chạm thế hệ 2 (`js/ui/touch.js`, `js/ui/touchmath.js`, `js/input.js`, `css/touch.css`, `index.html` phần chạm) | F1 | M–L | D1-2 | `a10_client_pure` + Playwright P1–P3 |
| D1-15 | Ô chat: gõ tiếng Việt (IME, NFC, bàn phím ảo), bộ chọn kênh, hiển thị tin riêng/ghế đá (`js/ui/chat.js`, `js/ui/ime.js`, `css/chat_dot1.css`) | F1 | M | D1-13 | `a10_client_pure` + Playwright P4 |
| D1-16 | Bánh xe câu + bảng cử chỉ (`js/ui/wheel.js`, `css/wheel.css`) | F1 | M | D1-15 | `a10_client_pure` (dữ liệu bánh xe) + Playwright P5 |
| D1-17a | Cử chỉ của CHÍNH MÌNH: dữ liệu hoạt ảnh `js/emote_anim.js` + phát trên `js/character.js` (`playEmote/stopEmote/tickEmote`) + nối `on('emote')`/`on('frame')` | F1 (k = 2) | M | D1-2, D1-1 | `a2_shared_data` (dữ liệu hoạt ảnh) + Playwright P7.1/P7.3 |
| D1-17b | Trang phục + đồ cầm của mình (mũ + lớp ngoài GỘP vào SkinnedMesh, `js/rp_props.js`, `js/ui/wardrobe.js`, `css/wardrobe.css`) | F1 | M | D1-17a | Playwright P7.2/P7.4 |
| D1-18 | Người khác: trang phục, thẻ vai, bong bóng cử chỉ (`js/net/remote_avatars.js`, `js/net/nametags.js`) | F1 | M | D1-13 | Playwright P8 + perf |
| D1-19 | Giao diện bạn bè + tin riêng + mức tin cậy (`js/ui/friends.js`, `css/friends.css`) | F1 | M | D1-12, D1-13, D1-15 | Playwright P9 |
| D1-20 | Link "gặp tôi ở đây" + mở link + cài như app (`js/ui/share.js`, `js/ui/install.js`, `css/share.css`) | F1 | M | D1-11, D1-13 | `a10_client_pure`, `a11_client_api` + Playwright P10 |
| D1-21 | Ghế đá phía client: ngồi/đứng, tư thế, kênh ghế (`js/ui/bench.js`) | F1 | S | D1-5, D1-10, D1-15 | Playwright P6 |
| D1-22 | VL-A tích hợp xe (`js/vehicles.js`): nghiêng dẫn lái, chúi/ngóc, nhún 2 bánh, trơn mưa, thuyền 4 phao | F1 | M | D1-3, D1-4 | `a9_vehfeel` + Playwright P11 |
| D1-23 | VL-A phản hồi: âm máy theo số, rít lốp, tiếng xóc, rung Android, camera giãn góc, vệt ổ gà (`js/audio.js`, `js/vehfx.js`, `js/potholes.js`) | F1 | M | D1-22, D1-13 | Playwright P11 + perf |
| D1-24 | Tư thế cử chỉ của người khác trong shader người kit (`js/models_kit.js`) — **SAU sóng hình ảnh 7** | F1 (k = 2) | M | D1-18 | Playwright P8b (ảnh + so điểm ảnh giao thông) + perf |
| D1-25 | Trang quản trị: mức tin cậy, trần mức, số bạn, cờ "người lớn nhiều bạn nhỏ", lời mời bị ma trận chặn, link hẹn đang mở (thu hồi), công tắc từng tính năng | F1 | S–M | D1-6b, D1-9, D1-11 | Opus kiểm tay |
| D1-26 | Tài liệu cuối đợt + trang chính sách dữ liệu + ghi chú GAMEDESIGN | F1 | S | tất cả | Opus đọc |

**Sóng chạy song song (không đụng tệp nhau):**
- Sóng A = D1-1 ∥ D1-2 ∥ D1-3 ∥ D1-4 ∥ D1-6a (D1-6a chỉ cần `trust.js` của D1-1 lúc chạy test → gộp SAU D1-1)
- Sóng B = D1-6b ∥ D1-5 ∥ D1-13 ∥ D1-14
- Sóng C = D1-7 ∥ D1-15 ∥ D1-17a ∥ D1-22
- Sóng D = D1-8 ∥ D1-9 ∥ D1-10 ∥ D1-11 ∥ D1-17b (bốn tệp riêng trong `server/src/social/` + migration 052/053/054 riêng; D1-11 thêm `api/join.js`;
  D1-8 sửa `server/bots/lib/bot.mjs`)
- Sóng E = D1-12 ∥ D1-16 ∥ D1-18 ∥ D1-23
- Sóng F = D1-19 ∥ D1-20 ∥ D1-21 ∥ D1-25
- Sóng G = D1-26; D1-24 chạy trên nhánh `dot1b` (luật 3) khi `dot1` VÀ sóng hình ảnh 7 đã gộp vào `dot3` (độc lập với G).
Gộp theo thứ tự WP trong sóng; mỗi lần gộp chạy `npm test` + `node --test tests/` + kiểm thử chấp nhận + (sóng có client) bước Playwright
tương ứng. Tối đa 2 vòng sửa mỗi WP (CLAUDE.md toàn cục); lỗi nhỏ còn lại gom báo cáo cho chủ dự án.

**Kích cỡ:** XS < 50 dòng, S 50–200, M 200–500, L 500–900.
**WP tách đôi (6a/6b, 17a/17b):** mỗi nửa là một lần `ds_cc` riêng; nửa sau đọc diff nửa trước đã gộp.
**F4** = Opus spec + kiểm thử chấp nhận mù, `ds_bestof --diverse --k 2` (F1 ∥ F1+spec), Opus đọc CẢ HAI diff (an toàn trẻ em / chống lách).
**F1** = DeepSeek một mình với đoạn WP dưới đây làm đề; Opus vẫn chạy kiểm thử chấp nhận + Playwright và đọc diff. "F1 (k = 2)" =
`ds_bestof --k 2` lấy bản tốt hơn theo test (cảm giác lái/tư thế: hai bản để chọn).

---

## 2. Hợp đồng dùng chung (mọi WP và mọi test bám đúng tên này)

### 2.1 `js/shared/protocol.js` — chỉ THÊM (D1-1). Sửa ngay trong khai báo `Object.freeze` (không gán sau).
```js
// giữ nguyên: PROTO_VERSION = 1; codec.js KHÔNG đổi
CHANNEL.DM      = 3   // C2S: tới người bạn đã chọn bằng ACTION DM_OPEN; S2C: from = SỐ BẠN (fno) mà NGƯỜI NHẬN dùng cho người gửi
CHANNEL.BENCH   = 4   // C2S/S2C: người đang ngồi cùng ghế; S2C from = netId (người gửi cũng nhận lại tin của mình như SAY)
CHANNEL.DM_SELF = 5   // CHỈ S2C: bản sao tin riêng của chính mình; from = fno MÌNH dùng cho người nhận
ACTION.CAPS = 18        // arg = bit CAPS
ACTION.TEA_INVITE = 19  // target = netId người được mời
ACTION.TEA_ANSWER = 20  // target = inviteId, arg = 1 nhận lời / 0 để sau
ACTION.DM_OPEN = 21     // target = fno (số bạn của mình) → các C2S CHAT kênh DM sau đó đi tới người này
ACTION.SIT = 22         // target = chỉ số ghế + 1 (BENCHES), arg = chỉ số chỗ ngồi
ACTION.STAND = 23
ACTION.OUTFIT = 24      // arg = mã trang phục (0 = đồ thường ngày)
ACTION.PROP = 25        // arg = mã đồ cầm (0 = không cầm)
//  ACTION.EMOTE = 10 (đã có): arg = mã cử chỉ 1..24; 0 = dừng cử chỉ lặp
ACTION_RESULT.RATE = 5; ACTION_RESULT.TOO_FAR = 6; ACTION_RESULT.ALREADY = 7
EVENT.EMOTE  = 10  // [netId, emoteId]                       (emoteId 0 = dừng)
EVENT.LOOK   = 11  // [netId, lo, hi]  8 byte ngoại hình: lo = b0|b1<<8|b2<<16|b3<<24, hi = b4|b5<<8|b6<<16|b7<<24 (i32)
EVENT.TEA    = 12  // [TEA_KIND, netId người kia, inviteId]
EVENT.FRIEND = 13  // [FRIEND_KIND, fno, arg]   ADDED: arg = 0 trà đá / 1 mã; ONLINE/AREA: arg = chỉ số SPAWNS + 1 (0 = ẩn)
EVENT.BENCH  = 14  // [BENCH_KIND, benchIdx + 1, seat, freeHere 0|1, netId người kia (JOINED/LEFT_OTHER) hoặc 0]
EVENT.TRUST  = 15  // [level, nextLevel (−1 = không còn), waitS, needPlayS, needAgeS, reason, capsBits]
                   //   waitS/needPlayS/needAgeS = của trustFor().next (0 khi next null, kẹp ≤ 2^31−1); reason = trustFor().say.reason
export const CAPS = Object.freeze({ SOCIAL1: 1 });
export const TEA_KIND = Object.freeze({ INVITE: 1, ACCEPTED: 2, DECLINED: 3, EXPIRED: 4 });
export const FRIEND_KIND = Object.freeze({ ADDED: 1, REMOVED: 2, ONLINE: 3, OFFLINE: 4, AREA: 5 });
export const BENCH_KIND = Object.freeze({ SEATED: 1, LEFT: 2, JOINED: 3, LEFT_OTHER: 4 });
export const TRUST_LEVEL = Object.freeze({ NEW: 0, KNOWN: 1, LOCAL: 2 });
export const TRUST_CAP_BIT = Object.freeze({ FREE_SAY: 1, FREE_BENCH: 2, READ_FREE: 4, TEA_INVITE: 8, DM: 16, FREE_DM: 32,
  EXACT_SHARE: 64, FRIEND_CODE: 128 });
CHAT_MODE_REASON.BACKLOG = 7; CHAT_MODE_REASON.REPORTS = 8; CHAT_MODE_REASON.OWNER_CAP = 9
CHAT_CODE.NOT_FRIEND = 11; CHAT_CODE.DM_DENIED = 12; CHAT_CODE.OFFLINE = 13; CHAT_CODE.NOT_SEATED = 14
API_ERR.FRIEND_CODE_INVALID = 'friend_code_invalid'; API_ERR.FRIEND_LIMIT = 'friend_limit'; API_ERR.FRIEND_EXISTS = 'friend_exists';
API_ERR.FRIEND_DENIED = 'friend_denied'; API_ERR.MEET_NOT_FOUND = 'meet_not_found'; API_ERR.NOT_IN_WORLD = 'not_in_world';
API_ERR.BAD_PLACE = 'bad_place'; API_ERR.FRIEND_CONFIRM = 'friend_confirm'
```
Client cũ: bỏ qua EVENT lạ (`net.js onEvent default`), coi ACTION_RESULT lạ là lỗi chung, không bao giờ nhận kênh 3/4/5 (luật CAPS §0.5).

### 2.2 `js/shared/trust.js` — MỚI (D1-1). ESM thuần, chỉ import `./protocol.js` và `./safety.js`.
```js
export const TRUST_DEFAULTS = Object.freeze({
  l1: Object.freeze({ ageS: 86400, playS: 3600, cleanDays: 7 }),
  l2: Object.freeze({ ageS: 259200, playS: 7200, cleanDays: 14, reportDays: 30 }),
  backlogFactor: 2,
});
export function readsFree(band)            // → band === '16-17' || band === '18+'
export function bandDistance(a, b)         // → |index(a) − index(b)| trong AGE_BANDS; nhóm lạ/null → Infinity
export function canFriendByTea(a, b)       // → a,b ∉ {null,'u12'} && ((a==='18+' && b==='18+') || (a!=='18+' && b!=='18+' && bandDistance(a,b) <= 1))
export function canFriendByCode(a, b)      // → a,b đều isAgeBand và ≠ 'u12'
export function canDm(a, b, via)           // a/b = {band, level}; → cả hai level ≥ 1 && canFriendByCode(a.band,b.band)
                                            //   && (via === 'code' || canFriendByTea(a.band, b.band))
export function canFreeDm(a, b)            // a,b = nhóm tuổi → (a==='18+' && b==='18+') || (a==='16-17' && b==='16-17')
                                            //   (chữ tự do trong tin riêng chỉ giữa hai người cùng phía tuổi 18, cả hai đọc được chữ tự do)
export function teaInviteAllowed(from, toBand) // from = {band, level} → from.level ≥ 1 && canFriendByTea(from.band, toBand)
                                            //   && (from.band !== '16-17' || toBand === '16-17' || from.level ≥ 2)
export function trustFor(p, nowMs, cfg = TRUST_DEFAULTS)
//  p = { band, accountCreatedMs, trustSinceMs?, playSeconds (giây chơi THẬT = play_seconds − idle_seconds, máy chủ trừ sẵn),
//        lastSanctionMs? (lúc KẾT THÚC của chế tài được tính gần nhất — `now` nếu còn hiệu lực/vĩnh viễn; máy chủ chọn chế tài được tính
//        theo §0.1 "Rơi mức"), actionedReports? (số báo cáo 'actioned' trong cfg.l2.reportDays), trustCap? (0..2 | null),
//        l2ReachedMs? (trust_l2_at | null), freeReachedMs? (trust_free_at | null), freeTextEnabled, backlog? (bool) }
//  → { level, caps, capsBits, say: { mode, reason, waitS }, next: null | { level, waitS, needPlayS, needAgeS, reason } }
```
**Tính (thứ tự, đóng khi đầu vào lạ — mọi số đọc bằng `finiteOr` như `safety.js`: Date/chuỗi số được chấp nhận, rác = mặc định an toàn):**
1. `band` không phải `isAgeBand` hoặc là `'u12'` → `level 0`, `caps` chỉ `emote`/`presetSay`/`roleplay` = true (mọi cờ khác false),
   `say = PRESET` với lý do `SWITCH_OFF` nếu `freeTextEnabled !== true`, ngược lại `UNKNOWN_AGE` (null/lạ) hoặc `AGE` ('u12'); `waitS 0`;
   `next = null`. (Thứ tự lý do giữ đúng Đợt 0: công tắc thắng tất cả.)
2. `ageS = now − max(accountCreatedMs, trustSinceMs ?? 0)` (thiếu `accountCreatedMs` = vừa tạo); `play = max(0, playSeconds)`;
   `clean(d) = !(lastSanctionMs > now − d·86400e3)`.
3. `L1ok = ageS ≥ l1.ageS && play ≥ l1.playS && clean(l1.cleanDays)`.
4. `f = (backlog && l2ReachedMs == null) ? backlogFactor : 1`.
   `L2base = L1ok && readsFree(band) && clean(l2.cleanDays) && (actionedReports|0) === 0`;
   `L2ok = L2base && ageS ≥ l2.ageS·f && play ≥ l2.playS·f`.
5. `computed = L2ok ? 2 : L1ok ? 1 : 0`; `level = min(computed, trustCap ?? 2)` (cap ngoài 0..2 → bỏ qua).
6. `fb = (backlog && freeReachedMs == null && l2ReachedMs == null) ? backlogFactor : 1`;
   `benchOk = ageS ≥ l1.ageS·fb && play ≥ l1.playS·fb` (van tải cũng áp cho quyền chữ tự do ĐẦU TIÊN — ghế đá).
   `caps = { emote: true, presetSay: true, teaReceive: true, friendCode: true, roleplay: true,
   teaInvite: level ≥ 1, dm: level ≥ 1, readFree: readsFree(band),
   freeBench: freeTextEnabled === true && level ≥ 1 && readsFree(band) && benchOk,
   freeSay: freeTextEnabled === true && level ≥ 2, freeDm: freeTextEnabled === true && level ≥ 2,
   exactShare: canShareExactLocation(band) }`. `capsBits` = OR các bit `TRUST_CAP_BIT` tương ứng (READ_FREE, FRIEND_CODE… theo cờ).
7. `say` (giữ ý nghĩa `EVENT CHAT_MODE` của Đợt 0 — là chế độ của kênh QUANH ĐÂY): `caps.freeSay` → `FREE, NONE, 0`; ngược lại lý do
   ĐẦU TIÊN khớp: `!freeTextEnabled` → SWITCH_OFF (0) · `!readsFree(band)` → AGE (0) · `trustCap` < 2 và `computed` ≥ 2 → OWNER_CAP (0) ·
   `!clean(l2.cleanDays)` → SANCTION (giây còn lại tới hết cửa sổ 14 ngày) · `actionedReports > 0` → REPORTS (0) · `ageS < l2.ageS` →
   NEW_ACCOUNT (`max(l2.ageS − ageS, l2.playS − play, 0)` làm tròn lên) · `play < l2.playS` → PLAY_TIME (`l2.playS − play`) · còn lại
   (chỉ vì hệ số `f`) → BACKLOG (0).
8. `next`: level 0 → mục tiêu 1: `needAgeS = max(0, l1.ageS − ageS)`, `needPlayS = max(0, l1.playS − play)`, `waitS = max(needAgeS,
   needPlayS, giây còn lại của cửa sổ sạch 7 ngày)`, `reason` = lý do chặn đầu tiên theo thứ tự SANCTION → NEW_ACCOUNT → PLAY_TIME.
   Level 1 và `readsFree(band)` → mục tiêu 2 (tính như bước 7, `waitS` = giá trị bước 7, `needAgeS/needPlayS` theo `l2·f`). Level 1 và
   dưới 16 → `null` (mức 2 cần 16+). Level 2 → `null`. Bị `trustCap` giữ → `null`.
Mọi kết quả là object MỚI (gọi lại không chia sẻ trạng thái). `waitS`/`need*` là số nguyên ≥ 0.

### 2.3 `js/shared/emotes.js` — MỚI (D1-1). ESM thuần, chỉ import `./constants.js`.
```js
export const EMOTE_RADIUS = 40;        // m
export const EMOTE_MIN_GAP_MS = 1500;
export const EMOTES = Object.freeze([ Object.freeze({ id, key, vi, en, icon, loop, durMs, modes }), … ]);  // ĐÚNG 24, id 1..24
export const PHRASE_EMOTE = Object.freeze({ 39: 1, 40: 2, 41: 3, 42: 4, 43: 5, 44: 6 });   // câu cử chỉ Đợt 0 → cử chỉ
export function emoteById(id)          // → mục hoặc null
export function emoteAllowed(id, mode) // → true nếu id hợp lệ và mode (MODE.*) ∈ modes
```
`icon` = một chuỗi ký tự emoji vẽ LÚC CHẠY bằng font máy (không ảnh). `durMs` = thời lượng cử chỉ một lần (800–4000); cử chỉ lặp: `loop: true`,
`durMs: 0`. `modes` là mảng `MODE` (W = WALK, R = RUN, S = SIT, M = MOTO, C = CYCLO, B = BOAT, P = PILLION). Bảng (CHÉP NGUYÊN VĂN):

| id | key | vi | en | icon | loop | durMs | modes |
|---|---|---|---|---|---|---|---|
| 1 | wave | Vẫy tay | Wave | 👋 | false | 2000 | W R S M C B P |
| 2 | bow | Cúi chào | Bow | 🙇 | false | 1800 | W |
| 3 | clap | Vỗ tay | Clap | 👏 | false | 2400 | W S |
| 4 | laugh | Cười | Laugh | 😄 | false | 2000 | W S M C B P |
| 5 | point | Chỉ đường | Point the way | 👉 | false | 2000 | W S M P |
| 6 | dance | Nhún nhảy | Dance | 💃 | true | 0 | W |
| 7 | nod | Gật đầu | Nod | 🙂 | false | 1200 | W S M C B P |
| 8 | shake | Lắc đầu | Shake head | 🙅 | false | 1200 | W S M C B P |
| 9 | think | Suy nghĩ | Think | 🤔 | false | 2500 | W S |
| 10 | surprise | Ngạc nhiên | Surprised | 😮 | false | 1500 | W S |
| 11 | sad | Buồn | Sad | 😢 | false | 2500 | W S |
| 12 | cheer | Vui mừng | Cheer | 🙌 | false | 2000 | W S |
| 13 | thumbs | Tuyệt vời | Great | 👍 | false | 1500 | W S M P |
| 14 | invite | Mời | After you | 🤲 | false | 1800 | W S |
| 15 | photo | Chụp ảnh | Take a photo | 📷 | false | 2500 | W |
| 16 | fan | Quạt mát | Fan yourself | 🌬️ | true | 0 | W S |
| 17 | stretch | Vươn vai | Stretch | 🙆 | false | 2500 | W |
| 18 | exercise | Tập thể dục | Morning exercise | 🤸 | true | 0 | W |
| 19 | shuttle | Đá cầu | Kick a shuttlecock | 🦶 | true | 0 | W |
| 20 | squat | Ngồi xổm | Squat | ⬇️ | true | 0 | W |
| 21 | sing | Hát | Sing | 🎵 | true | 0 | W S |
| 22 | tea | Cụng ly trà đá | Cheers with iced tea | 🍵 | false | 2000 | W S |
| 23 | doze | Ngủ gật | Doze off | 😴 | true | 0 | S |
| 24 | thanks | Chắp tay cảm ơn | Thank you | 🙏 | false | 1800 | W S |

### 2.4 `js/shared/roleplay.js` — MỚI (D1-1). ESM thuần, không import gì.
```js
export const OUTFITS = Object.freeze([ Object.freeze({ id, key, vi, en, role_vi, role_en, shirt, pants, hat, extra }), … ]); // id 0..12
export const PROPS   = Object.freeze([ Object.freeze({ id, key, vi, en, hand }), … ]);                                   // id 0..12
export const RP_MIN_GAP_MS = 2000;
export const BANNED_OUTFIT_WORDS = Object.freeze(['công an', 'cảnh sát', 'bộ đội', 'quân đội', 'bảo vệ', 'bác sĩ', 'y tá',
  'police', 'army', 'soldier', 'guard', 'doctor', 'nurse', 'học sinh', 'đồng phục', 'student', 'pupil', 'school']);
export const BRAND_COLORS = Object.freeze([0x00b14f, 0x00aa13, 0xffd200, 0xee4d2d, 0x2ac1bc, 0xf6b500]);  // cấm, khoảng cách RGB < 48
export function outfitById(id) / propById(id)   // → mục hoặc null (id 0 hợp lệ = "thường ngày" / "không cầm")
export function withRoleplay(bytes8, outfit, prop) // → Uint8Array(8) MỚI: bản sao, b4 = outfit (0 nếu không hợp lệ), b7 = prop (0 nếu không hợp lệ)
export function roleplayOf(bytes8)              // → { outfit: b4 hợp lệ ? b4 : 0, prop: b7 hợp lệ ? b7 : 0 }
```
`shirt`/`pants` = màu sRGB hex (số); `hat` ∈ `'none' | 'nonla' | 'cap' | 'helmet' | 'hardhat' | 'chef' | 'bucket'`; `extra` ∈ `null | 'vest' |
'raincoat' | 'apron' | 'lifevest' | 'coverall'`; `hand` ∈ `'right' | 'both' | 'shoulder' | 'back'`. Màu KHÔNG được gần (khoảng cách
Euclid trên RGB 0–255 < 48) bất kỳ màu trong `BRAND_COLORS`; nhãn KHÔNG chứa từ trong `BANNED_OUTFIT_WORDS` và không khớp
`js/brands.js brandWatchHit`.

| id | key | vi | role_vi | en / role_en | shirt | pants | hat | extra |
|---|---|---|---|---|---|---|---|---|
| 0 | everyday | Đồ thường ngày | — | Everyday clothes / — | (giữ ngoại hình gốc) | | none | null |
| 1 | courier | Áo giao hàng | Người giao hàng | Courier jacket / Courier | 0x24364f | 0x2a2a2e | helmet | vest |
| 2 | xeom | Áo xe ôm | Xe ôm | Motorbike-taxi jacket / Motorbike taxi | 0x6b5536 | 0x3a3a40 | helmet | null |
| 3 | vendor | Áo bà ba bán hàng rong | Bán hàng rong | Street-vendor blouse / Street vendor | 0x8a5a3a | 0x2a2a2e | nonla | null |
| 4 | tracksuit | Đồ tập thể dục | Người tập thể dục | Tracksuit / Morning exerciser | 0x3a5f8a | 0x2a2a2e | none | null |
| 5 | docker | Áo công nhân cảng | Công nhân cảng | Port worker gear / Port worker | 0x3d4a5a | 0x2f3a48 | hardhat | vest |
| 6 | fisher | Áo mưa ngư dân | Ngư dân | Fisher's raincoat / Fisher | 0xd8b23a | 0x3a4a3a | bucket | raincoat |
| 7 | cook | Áo đầu bếp | Đầu bếp | Cook's jacket / Cook | 0xf6f6f2 | 0x2a2a2e | chef | apron |
| 8 | guide | Áo hướng dẫn viên | Hướng dẫn viên | Tour guide shirt / Tour guide | 0x2f6f73 | 0xd2c4a8 | cap | null |
| 9 | boatman | Áo phao lái đò | Người lái đò | Boatman's life vest / Boatman | 0x4a5560 | 0x2a2a2e | nonla | lifevest |
| 10 | florist | Áo bà ba bán hoa | Bán hoa | Flower-seller blouse / Flower seller | 0xb05a7a | 0x2a2a2e | nonla | null |
| 11 | mechanic | Đồ thợ sửa xe | Thợ sửa xe | Mechanic coverall / Mechanic | 0x2c4a7a | 0x2c4a7a | cap | coverall |
| 12 | busker | Áo nghệ sĩ đường phố | Nghệ sĩ đường phố | Street musician vest / Street musician | 0x5a2a3a | 0x1e1e22 | cap | vest |

| id | key | vi | en | hand |
|---|---|---|---|---|
| 0 | none | Không cầm gì | Nothing | right |
| 1 | iced_tea | Cốc trà đá | Glass of iced tea | right |
| 2 | banh_mi | Ổ bánh mì | Bread roll | right |
| 3 | carry_pole | Đòn gánh | Carrying pole | shoulder |
| 4 | parcel | Thùng hàng | Parcel box | both |
| 5 | phone | Điện thoại | Phone | right |
| 6 | guide_flag | Cờ hướng dẫn | Guide flag | right |
| 7 | wrench | Cờ lê | Wrench | right |
| 8 | guitar | Đàn ghi-ta | Guitar | both |
| 9 | hand_fan | Quạt nan | Hand fan | right |
| 10 | fishing_rod | Cần câu | Fishing rod | right |
| 11 | broom | Chổi tre | Bamboo broom | both |
| 12 | umbrella | Ô che | Umbrella | right |

Cờ hướng dẫn = tam giác trơn một màu, KHÔNG quốc kỳ/biểu tượng tổ chức. Đồ tập thể dục = áo khoác thể thao trơn + quần dài, KHÔNG sọc
hay logo hãng thể thao. KHÔNG có trang phục nào gợi đồng phục học sinh (áo trắng + quần/váy xanh tím than, khăn quàng, phù hiệu) — kể cả
về sau: thẻ vai "Học sinh" đánh dấu trẻ em cho kẻ xấu và cho người lớn giả làm học sinh (cùng lý do với luật 7).

### 2.5 Lược đồ CSDL (dải **050–059** dành cho Đợt 1; không sửa migration đã áp)
`050_dot1_trust.sql` (D1-6a):
```sql
ALTER TABLE accounts ADD COLUMN trust_since timestamptz;                                   -- NULL = created_at (vắng ≥ 60 ngày → đặt lại)
ALTER TABLE accounts ADD COLUMN trust_cap smallint CHECK (trust_cap BETWEEN 0 AND 2);       -- trần do chủ dự án đặt; NULL = không trần
ALTER TABLE accounts ADD COLUMN trust_l1_at timestamptz;                                   -- lần đầu đạt mức 1 (đo "thời gian mở khoá")
ALTER TABLE accounts ADD COLUMN trust_l2_at timestamptz;                                   -- lần đầu đạt mức 2 (miễn van tải)
ALTER TABLE accounts ADD COLUMN trust_free_at timestamptz;                                 -- lần đầu có quyền chữ tự do bất kỳ (miễn van tải ghế đá)
ALTER TABLE accounts ADD COLUMN idle_seconds integer NOT NULL DEFAULT 0 CHECK (idle_seconds >= 0); -- giây active nhưng đứng không (§0.1)
ALTER TABLE accounts ADD COLUMN last_play_at timestamptz;                                  -- CHỈ persist.js (phiên chơi) ghi; dùng cho rơi mức vắng
UPDATE accounts SET last_play_at = last_seen;                                              -- nền cho tài khoản cũ
CREATE INDEX reports_target_status_idx ON reports (target_id, status, resolved_at);
CREATE INDEX reports_open_player_idx ON reports (reporter_id, target_id) WHERE status = 'open' AND source = 'player' AND evidence;
CREATE INDEX reports_reporter_at_idx ON reports (reporter_id, at) WHERE source = 'player';
```
`051_dot1_chat_channels.sql` (D1-7): `ALTER TABLE chat_log ADD COLUMN to_account uuid REFERENCES accounts(id) ON DELETE SET NULL;`
(người nhận tin riêng; NULL với SAY/BENCH; SET NULL — xoá người nhận không xoá bằng chứng, luật 11) `ALTER TABLE chat_log ADD COLUMN bench
smallint;` (chỉ số ghế + 1 với BENCH) `CREATE INDEX chat_log_to_idx ON chat_log (to_account, at) WHERE to_account IS NOT NULL;`
`CREATE INDEX chat_log_dm_pair_idx ON chat_log (account_id, to_account, at) WHERE channel = 3;`. Dòng kênh 3 ghi `x = z = NULL`; dòng kênh 4
ghi `x, z` = toạ độ chỗ ghế (`BENCHES[i]`), không phải toạ độ người gửi.
`052_dot1_roleplay.sql` (D1-8): `ALTER TABLE characters ADD COLUMN rp_outfit smallint NOT NULL DEFAULT 0 CHECK (rp_outfit BETWEEN 0 AND 12);`
`ALTER TABLE characters ADD COLUMN rp_prop smallint NOT NULL DEFAULT 0 CHECK (rp_prop BETWEEN 0 AND 12);`
`053_dot1_friends.sql` (D1-9):
```sql
CREATE TABLE friends (                       -- HAI dòng mỗi tình bạn (mỗi chiều một dòng), cùng via/created_at
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  friend_id   uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  fno         integer NOT NULL CHECK (fno BETWEEN 1 AND 65535),   -- số account_id dùng để gọi friend_id (S2C CHAT.from kênh DM)
  via         text NOT NULL CHECK (via IN ('tea', 'code')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, friend_id),
  UNIQUE (account_id, fno),
  CHECK (account_id <> friend_id)
);
CREATE INDEX friends_friend_idx ON friends (friend_id);
ALTER TABLE accounts ADD COLUMN friend_seq integer NOT NULL DEFAULT 0;          -- fno cuối đã cấp (tăng dần, không dùng lại)
ALTER TABLE accounts ADD COLUMN show_area boolean NOT NULL DEFAULT true;        -- bạn bè thấy "gần {khu}" (chỉ áp cho 16+)
ALTER TABLE accounts ADD COLUMN show_online boolean NOT NULL DEFAULT true;      -- false = bạn bè luôn thấy "không trực tuyến", DM tới → OFFLINE
ALTER TABLE accounts ADD COLUMN tea_invites boolean NOT NULL DEFAULT true;      -- false = lời mời trà đá tới mình bị lờ (như ma trận)
CREATE TABLE friend_codes (
  code_hash   bytea PRIMARY KEY,                                   -- sha256(mã đã chuẩn hoá); mã thô không bao giờ lưu
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  used_by     uuid REFERENCES accounts(id) ON DELETE SET NULL
);
CREATE INDEX friend_codes_account_idx ON friend_codes (account_id, created_at);
```
`054_dot1_meet.sql` (D1-11):
```sql
CREATE TABLE meet_links (
  code_hash   bytea PRIMARY KEY,                                   -- sha256(mã); mã thô chỉ trả cho người tạo một lần
  account_id  uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('exact', 'area')),
  place       text NOT NULL,                                       -- SPAWNS[].id
  x           real, z real,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  CHECK ((kind = 'exact') = (x IS NOT NULL AND z IS NOT NULL))     -- link khu KHÔNG BAO GIỜ có toạ độ
);
CREATE INDEX meet_links_account_idx ON meet_links (account_id, created_at);
```

### 2.6 Cấu hình máy chủ mới (`server/src/config.js`; D1-6a thêm TẤT CẢ, đọc bằng `g.*`)
| Khoá env | Mặc định | Biên | Dùng ở |
|---|---|---|---|
| `TRUST_L1_MIN_ACCOUNT_AGE_H` | 24 | [0, 720] | trust |
| `TRUST_L1_MIN_PLAY_S` | 3600 | [0, 864000] | trust |
| `TRUST_L1_CLEAN_DAYS` | 7 | [0, 90] | trust |
| `TRUST_L2_MIN_ACCOUNT_AGE_H` | 72 | [0, 2160] | trust |
| `TRUST_L2_MIN_PLAY_S` | 7200 | [0, 864000] | trust |
| `TRUST_L2_CLEAN_DAYS` | 14 | [0, 180] | trust |
| `TRUST_L2_REPORT_DAYS` | 30 | [0, 365] | trust |
| `TRUST_INACTIVE_DAYS` | 60 | [7, 3650] | trust (rơi mức khi vắng) |
| `TRUST_BACKLOG_OPEN_MAX` | 150 | [1, 100000] | van tải |
| `TRUST_BACKLOG_FACTOR` | 2 | [1, 10] | van tải |
| `TRUST_REFRESH_S` | 60 | prod [10, 600]; dev/test [1, 600] | tính lại mức + đếm hàng chờ |
| `TRUST_IDLE_S` | 120 | [30, 900] | giây "đứng không" (§0.1 chống nuôi tài khoản) |
| `REPORT_PLAYER_PER_H` | 10 | [1, 100] | trần báo cáo/giờ mỗi người báo cáo (chat) |
| `SOCIAL_TEA_RADIUS_M` | 6 | [2, 20] | friends |
| `SOCIAL_TEA_GAP_S` | 20 | prod [5, 600]; dev/test [0, 600] | friends |
| `SOCIAL_TEA_PER_DAY` | 20 | [1, 200] | friends |
| `SOCIAL_TEA_TTL_S` | 60 | [10, 600] | friends |
| `SOCIAL_TEA_DECLINE_COOLDOWN_H` | 24 | [0, 720] | friends |
| `SOCIAL_FRIENDS_MAX` | 200 | [1, 1000] | friends |
| `SOCIAL_CODE_TTL_S` | 600 | [60, 3600] | friends |
| `SOCIAL_CODE_PER_DAY` | 5 | [1, 50] | friends |
| `SOCIAL_CODE_FAILS_PER_H` | 5 | [1, 50] | friends |
| `SOCIAL_CODE_MINOR_FRIENDS_MAX` | 5 | [0, 50] | friends (bạn dưới 18 qua mã của một tài khoản `18+`) |
| `SOCIAL_BENCH_RADIUS_M` | 3 | [1, 10] | bench |
| `MEET_EXACT_TTL_S` | 7200 | [600, 86400] | meet |
| `MEET_AREA_TTL_S` | 604800 | [3600, 2592000] | meet |
| `MEET_CREATE_PER_DAY` | 10 | [1, 100] | meet |
| `SOCIAL_TEA` / `SOCIAL_CODES` / `SOCIAL_DM` / `SOCIAL_BENCH_CHAT` / `MEET_LINKS` | true | bool | công tắc từng tính năng (§0.1), ghi đè lúc chạy ở trang quản trị |
**Bí danh Đợt 0 (giữ tương thích, KHÔNG được hạ mức 2 ở môi trường thật):** nếu env CÓ `CHAT_FREE_MIN_PLAY_S` mà KHÔNG có
`TRUST_L1_MIN_PLAY_S` thì **mức 1** lấy giá trị đó; tương tự `CHAT_FREE_MIN_ACCOUNT_AGE_H` → `TRUST_L1_MIN_ACCOUNT_AGE_H`,
`CHAT_FREE_CLEAN_DAYS` → `TRUST_L1_CLEAN_DAYS`. **Mức 2** khi không có `TRUST_L2_*` tương ứng: `NODE_ENV = 'production'` → `max(bí danh,
mặc định mức 2)` (bí danh chỉ làm chặt hơn, không bao giờ lỏng hơn); `development`/`test` → lấy đúng bí danh (để helper test cũ `bootCore()`
đặt CHAT_FREE_* = 0 vẫn được mức 2 ngay, giữ nghĩa các test chat cũ). Dùng bí danh → một dòng cảnh báo lúc khởi động
(`config: CHAT_FREE_* là bí danh Đợt 0 của TRUST_L1_*`). `TRUST_L2_*` đặt rõ luôn thắng.
Trong `config` đông cứng: `config.trust = { l1: {ageS, playS, cleanDays}, l2: {ageS, playS, cleanDays, reportDays}, inactiveDays,
backlogOpenMax, backlogFactor, refreshS, idleS }` (đúng hình `TRUST_DEFAULTS` + thêm khoá), `config.social = { teaRadiusM, teaGapS, teaPerDay,
teaTtlS, teaDeclineCooldownH, friendsMax, codeTtlS, codePerDay, codeFailsPerH, codeMinorFriendsMax, benchRadiusM, meetExactTtlS,
meetAreaTtlS, meetPerDay, reportPlayerPerH }`, `config.socialSwitches = { tea, codes, dm, benchChat, meetLinks }` (giá trị khởi động; giá trị đang dùng đọc qua
hàm `app.get('trust').switch(name)` để trang quản trị ghi đè lúc chạy).

### 2.7 HTTP API mới (auth = `Authorization: Bearer <access JWT>` như `api/moderation.js`)
Công tắc (§0.1): `SOCIAL_CODES` tắt → `/v1/friends/code` và `/redeem` trả 403 `friend_denied`; `MEET_LINKS` tắt → `POST /v1/meet` và
`GET /v1/meet/:code` trả 404 `meet_not_found`, `join` bỏ qua `meet`. Tài khoản `status='deleted'`
(bia mộ D0-15) = không tồn tại với mọi route dưới đây.
- `GET /v1/friends` → `{ friends: [{ fno, displayName, via: 'tea'|'code', since (ISO), online: bool, area: <SPAWNS id> | null,
  dm: 'none'|'preset'|'free' }], max, prefs: { showArea, showOnline, teaInvites } }` (`online` = bạn đó đang online VÀ `show_online`;
  `area` chỉ khi bạn đó 16+, `show_area` = true và `online`; `dm` = khả năng nhắn của MÌNH tới người đó theo `canDm`/`canFreeDm` + caps lúc
  này). Sắp xếp: online trước, rồi tên.
- `POST /v1/friends/code` → `{ code: 'XXXX-XXXX', expiresAt }` | 403 `friend_denied` (nhóm tuổi chưa khai / u12 / đang mute hoặc ban /
  `SOCIAL_CODES` tắt) | 429 `rate_limited`. Đang shadow: trả 200 với một mã ngẫu nhiên KHÔNG lưu (không bao giờ dùng được).
- `POST /v1/friends/redeem {code, confirm?}` (chấp nhận có/không gạch, thường/hoa, khoảng trắng) → `{ friend: { fno, displayName, via: 'code' } }` |
  404 `friend_code_invalid` (sai/hết hạn/đã dùng; cũng là câu trả lời cho người nhập đang bị shadow — mã KHÔNG bị tiêu) | 400 `bad_request`
  (mã của chính mình) | 409 `friend_exists` | 409 `friend_limit` | 403 `friend_denied` (một bên chưa khai tuổi / u12 / bị ban hoặc mute /
  người `18+` đã có `SOCIAL_CODE_MINOR_FRIENDS_MAX` bạn dưới 18 qua mã / công tắc tắt) | **409 `friend_confirm` `{ adult: true }`** (người nhập
  dưới 18, chủ mã `18+`, chưa gửi `confirm: true` — mã KHÔNG bị tiêu, không tính là lần sai) | 429 `rate_limited` (5 lần sai/giờ).
  Thành công khi người `18+` vừa có bạn dưới 16 thứ 3 trở lên → `alerts.send('minor_friends', …)` (biệt danh, số bạn dưới 16; không nội dung)
  + cờ `minor_friends` ở trang quản trị.
- `POST /v1/friends/remove {fno}` → `{ ok: true }` (xoá CẢ HAI dòng) | 404 `not_found`.
- `POST /v1/friends/block {fno}` → `{ ok: true }`: chặn theo TÀI KHOẢN (`chat.setBlock(me, friendId, true, 'block')`, như
  `/v1/moderation/blocks`) + bỏ kết bạn (bus `block:set`) | 404 `not_found`. Dùng cho nút Chặn ở danh sách bạn/khung tin riêng (người đó có
  thể không đứng gần nên không có netId).
- `POST /v1/friends/prefs {showArea?, showOnline?, teaInvites?}` → `{ showArea, showOnline, teaInvites }` (dưới 16 `showArea` luôn trả `false`,
  không lưu `true`; trường thiếu = giữ nguyên). Đổi `showOnline` khi đang online → bạn bè nhận ngay `OFFLINE`/`ONLINE` tương ứng.
- `POST /v1/meet {place?}` → `{ code, kind: 'exact'|'area', place: { id, name }, expiresAt, url: '#meet=' + code }`.
  16+ không gửi `place` và đang có phiên sống → `exact` (toạ độ = `entity.x/z` máy chủ); 16+ gửi `place` → `area`; **dưới 16/NULL → luôn
  `area` và `place` BẮT BUỘC** (thiếu → 400 `bad_place`; máy chủ không bao giờ tự chọn khu theo vị trí); `place` không thuộc `SPAWNS` → 400
  `bad_place`; 16+ không gửi `place` mà không online → 409 `not_in_world`; quá `MEET_CREATE_PER_DAY` → 429.
- `GET /v1/meet/mine` (đăng ký TRƯỚC route `/v1/meet/:code`) → `{ links: [{ id, kind, place: { id, name }, expiresAt }] }` các link CÒN
  HIỆU LỰC của mình (mã thô không lưu nên không trả lại; `id` = 12 ký tự hex đầu của `code_hash`, dùng để huỷ). KHÔNG trả toạ độ.
- `POST /v1/meet/revoke {id}` → `{ ok: true }` (đặt `revoked_at`) | 404 `meet_not_found` (không phải của mình / không có).
- `GET /v1/meet/:code` (KHÔNG cần đăng nhập, giới hạn 60/giờ/IP) → `{ kind, place: { id, name }, expiresAt }` — KHÔNG BAO GIỜ trả toạ độ (kể
  cả link `exact`: ai cầm link không đăng nhập cũng không được biết chỗ đứng; toạ độ chỉ dùng trong `/v1/join` theo luật ai-được-dùng)
  | 404 `meet_not_found` (không có, hết hạn, thu hồi, người tạo bị ban/xoá, `MEET_LINKS` tắt).
- `POST /v1/join {accessToken, proto, tier, meet?, place?}`:
  - `meet` hợp lệ và tài khoản CHƯA có phiên sống: link `area` → `SPAWNS[place]` (+ rung ±2,5 m dọc phố như `pickSpawn`), `spawnHint.id =
    'meet'`. Link `exact` → CHỈ khi người vào là BẠN của người tạo, HOẶC người vào 16+ và `canFriendByTea(nhóm người vào, nhóm người tạo)`:
    điểm xuất hiện = toạ độ link, `spawnHint.id = 'meet'`. Ngoài ra (trẻ dưới 16/NULL mở link của người không phải bạn; `18+` ↔ `16-17`;
    …) → BỎ QUA link: vào đúng như không có `meet` (vị trí đã lưu hoặc `pickSpawn`), `spawnHint.id = 'meet_ignored'`. Máy chủ ghi
    `characters.pos_*` trước khi cấp vé (chỉ khi dùng link).
  - `place` (SPAWNS id, từ link tĩnh `#khu=` khi online) và tài khoản chưa có phiên sống → xuất hiện ở khu đó (+ rung), `spawnHint.id = 'khu'`,
    mọi nhóm tuổi; `place` lạ → bỏ qua. `meet` hợp lệ thắng `place`.
  - `meet`/`place` sai/hết hạn → bỏ qua (vào như thường, KHÔNG lỗi).

### 2.8 WebSocket (D1-6b…D1-12)
- **CAPS:** `ACTION CAPS arg & SOCIAL1` → `s.caps = arg`, `ACTION_RESULT OK`, rồi gửi ngay `EVENT TRUST`, các `EVENT FRIEND ONLINE` của
  bạn đang online (và hiện diện), và (nếu đang ngồi) `EVENT BENCH SEATED`. **`s.caps` đặt lại = 0 MỖI LẦN gắn một kết nối vào phiên**
  (`attach()`: vào mới, tiếp quản, RESUME) — client mới gửi lại CAPS sau READY và sau RESUMED; máy chủ chỉ gửi TRUST/FRIEND/BENCH như
  trả lời CAPS đó. Không CAPS → KHÔNG có `EVENT TRUST/TEA/FRIEND/BENCH` và kênh 3/4/5 (bất biến: KHÔNG BAO GIỜ gửi kênh 3/4/5 cho kết nối
  chưa CAPS — kể cả kết nối tiếp quản từ client cũ còn trong bộ nhớ đệm). Tin riêng tới tài khoản mà kết nối hiện tại chưa CAPS → `OFFLINE`.
  `EVENT EMOTE/LOOK/CHAT_MODE` gửi cho mọi phiên (client cũ bỏ qua).
- **EVENT TRUST** gửi khi CAPS, và MỖI KHI `level`, `reason` hay `capsBits` đổi (kiểm ở mỗi tin chat, mỗi `TRUST_REFRESH_S` giây, khi bus
  `sanction`, `account:age_band`, `trust:cap`). `EVENT CHAT_MODE` (Đợt 0) giữ nguyên ý nghĩa = `trust.say`.
- **Lọc người nhận (D1-7):** mỗi tin đã qua `chat.handle` có `isPreset = presetId(deliverText) > 0`. Với SAY (40 m), BENCH và DM: người
  nhận `r` mà `!isPreset && !r.trust.caps.readFree` → KHÔNG gửi cho `r` (không gửi thay thế). Người gửi vẫn nhận lại tin của mình. Bộ lọc
  này ĐỘC LẬP với CAPS: `s.trust` được tính lúc `admit` cho MỌI phiên (cả client cũ), nên trẻ dưới 16 dùng client cũ cũng không nhận chữ tự do.
- **Định tuyến kênh:** `route(session, { text, isPreset })` — gateway tính `isPreset = presetId(text) > 0` MỘT lần (cùng chuẩn hoá NFC/khoảng
  trắng với `chat.handle`) TRƯỚC khi gọi route, nên mọi luật phụ thuộc nội dung (chữ tự do tới người không được đọc) quyết ở route, TRƯỚC
  `chat.handle` (không tính tốc độ, không ghi `chat_log` cho tin bị route từ chối).
- **Kênh BENCH:** công tắc `SOCIAL_BENCH_CHAT` tắt → `[CHANNEL, 0]`. Người gửi không ngồi → `CHAT_REJECTED [14, 0]`. Chữ tự do khi
  `!caps.freeBench` → `[9, 0]`. Người nhận = người đang ngồi cùng ghế (trừ người đã chặn nhau) + lọc người nhận (chữ tự do mà không ai
  trên ghế đọc được → vẫn chấp nhận, chỉ người gửi thấy lại — CÓ CHỦ Ý: không làm lộ tuổi người ngồi cùng).
- **Kênh DM** (thứ tự): công tắc `SOCIAL_DM` tắt → `[CHANNEL, 0]`; chưa `DM_OPEN` hoặc fno không còn là bạn → `[11, 0]`; người kia offline,
  limbo, kết nối hiện tại chưa CAPS, hoặc `show_online = false` → `[13, 0]`; `!canDm(...)` (xét lại với mức + nhóm tuổi HIỆN TẠI của cả
  hai — bạn bị chế tài/hạ nhóm giữa chừng → áp ngay) hoặc `!caps.dm` của người gửi → `[12, 0]`; chữ tự do khi `!caps.freeDm` → `[9, 0]`;
  chữ tự do mà `!canFreeDm(nhóm gửi, nhóm nhận)` → `[12, 0]` (gồm mọi cặp `18+` ↔ dưới 18 và mọi người nhận dưới 16).
  Thành công: người nhận `S2C CHAT {from: fno người nhận dùng cho người gửi, channel: 3}`, người gửi `S2C CHAT {from: fno của mình cho người
  nhận, channel: 5}`. Shadow-mute: chỉ bản sao kênh 5. Mọi tin DM vào `chat_log` (`channel 3`, `to_account`, `x = z = NULL`).
- **Báo cáo + quyền riêng tư (D1-7 sửa `chat.report/context/hasEvidence/recent`):**
  - Dòng kênh 3/4/5 chỉ là BẰNG CHỨNG hay MỎ NEO ngữ cảnh khi người báo cáo là người trong cuộc: DM → người báo cáo là `to_account` của
    dòng đó; BENCH → người báo cáo ngồi trên ghế đó lúc dòng được gửi (máy chủ nhớ trong RAM ai ngồi ghế nào, 10 phút). Báo cáo của người
    ngoài cuộc trỏ `chatRef` vào dòng DM/BENCH → `hasEvidence` false và ngữ cảnh KHÔNG chứa dòng đó.
  - `C2S REPORT {targetNetId: 0, chatRef}` (báo cáo từ khung tin riêng/ghế; người kia có thể không đứng gần) → máy chủ tra dòng theo `ref`:
    người báo cáo là người trong cuộc (như trên) → đích = người gửi dòng; ngoài ra `REPORT_CODE.UNKNOWN_TARGET`.
  - Ngữ cảnh: báo cáo SAY → chỉ dòng kênh SAY/SYSTEM (luật bán kính cũ), cộng tin riêng GIỮA người báo cáo và người bị báo cáo (nếu có),
    KHÔNG BAO GIỜ tin riêng/ghế của người thứ ba. Báo cáo DM → N dòng cuối giữa HAI TÀI KHOẢN đó (`chat_log_dm_pair_idx`). Báo cáo BENCH →
    các dòng của ghế đó (cột `bench`) trong cửa sổ.
  - `chat.recent()` (luồng trang quản trị) bỏ kênh 3/4/5.
  - **Câu soạn sẵn không khoá được ai:** báo cáo mà dòng bằng chứng là câu soạn sẵn (`presetId > 0`) vẫn lưu (`evidence = true`) nhưng
    `counts = false` — không bao giờ góp vào ngưỡng khoá tự động 3 người/10 phút (Đợt 0 D0-6).
  - Người báo cáo tin cậy (`reporter_trusted`) = mức ≥ 1 VÀ `trust_l1_at` ≤ now − 7 ngày (đã giữ mức 1 một tuần — áp được cho cả trẻ em).
  - Mỗi người báo cáo ≤ `REPORT_PLAYER_PER_H` báo cáo/giờ (quá → `REPORT_CODE.RATE`, không lưu).
  - Báo cáo KHÔNG có `chatRef`: máy chủ đính vào ngữ cảnh (khoá `emotes`) các cử chỉ của người bị báo cáo trong vòng nhớ 10 phút và chuỗi
    lần nó đứng ≤ 2 m quanh người báo cáo (`[{at, emoteId?, d}]`, tối đa 40 mục) — chỉ để chủ dự án đọc, KHÔNG làm `evidence`.
- **Cử chỉ:** `ACTION EMOTE arg=id`: id ngoài 0..24 → `INVALID`; `!emoteAllowed(id, entity.mode)` → `INVALID`; cách lần trước < 1500 ms →
  `RATE`; OK → `EVENT EMOTE [netId, id]` cho mọi phiên active trong 40 m (kể cả người gửi), trừ người đã chặn/bị chặn; shadow → chỉ người gửi.
  `id = 0` → dừng (phát `[netId, 0]`, không tính khoảng cách 1,5 s). Vòng nhớ RAM 10 phút `{at, accountId, x, z, emoteId, nearAccountId, d}`
  (người gần nhất trong 2 m). Cử chỉ LẶP đang chạy mà entity ở ≤ 1 m một người KHÔNG phải bạn liên tục > 10 s (kiểm ở `social.onState`, chỉ
  với phiên đang có cử chỉ lặp) → máy chủ tự phát `[netId, 0]` và coi như đã dừng.
- **Nhập vai:** `ACTION OUTFIT/PROP arg`: không hợp lệ → `INVALID`; < 2 s từ lần đổi trước → `RATE`; OK → ghi `characters.rp_*` (gộp ghi,
  ≤ 1 lần/5 s), `entity.appearance = withRoleplay(...)`, `EVENT LOOK [netId, lo, hi]` cho mọi phiên active trong `AOI.RADIUS_MAX` (kể cả
  người gửi). Lúc vào (`admit`): máy chủ LUÔN ghi đè b4/b7 từ `rp_outfit/rp_prop` (byte ngẫu nhiên cũ không thành trang phục lạ).
- **Trà đá:** `ACTION TEA_INVITE target=netId` — thứ tự xét: công tắc `SOCIAL_TEA` tắt hoặc `!caps.teaInvite` → `DENIED`; không tìm thấy/không
  active/chính mình → `INVALID`; khoảng cách > `SOCIAL_TEA_RADIUS_M` → `TOO_FAR`; đã chặn nhau → `DENIED`; đã là bạn → `ALREADY`; còn lời
  mời đang chờ tới cùng người / trong thời gian cấm sau từ chối / < `TEA_GAP_S` / > `TEA_PER_DAY` → `RATE`; NGƯỜI MỜI đủ `FRIENDS_MAX` →
  `DENIED`. Từ đây KHÔNG còn kết quả nào làm lộ thông tin về người nhận: tạo lời mời (tính vào giới hạn), trả `OK`, rồi CHỈ gửi
  `EVENT TEA [INVITE, netId người mời, inviteId]` cho người nhận khi ĐỦ cả: `teaInviteAllowed({band, level} người mời, nhóm người nhận)`,
  người nhận CAPS, `tea_invites = true`, người nhận chưa đủ `FRIENDS_MAX`, người mời không bị shadow-mute. Thiếu một điều → lời mời "câm":
  người nhận không nhận gì, người mời nhận `EXPIRED` sau `TEA_TTL_S` như thường. Câm vì ma trận tuổi → tăng bộ đếm RAM theo người mời (trang
  quản trị; ≥ 5 trong ngày → `alerts.send('tea_matrix', …)`, chỉ biệt danh + số lần).
  `TEA_ANSWER target=inviteId arg`: inviteId không phải của mình/hết hạn/câm → `INVALID`; `arg=1` → xét lại ma trận + giới hạn rồi tạo tình
  bạn (`via='tea'`), hai bên `EVENT FRIEND [ADDED, fno, 0]` + `EVENT TEA [ACCEPTED, netId người kia, inviteId]`, máy chủ phát `EVENT EMOTE
  [netId, 22]` cho CẢ HAI người; `arg=0` → người mời `EVENT TEA [DECLINED, …]`, cặp này không mời lại được `TEA_DECLINE_COOLDOWN_H`.
- **Bạn bè — bộ nhớ đệm + sự kiện:** `friends.add/remove` (cả đường HTTP lẫn trà đá) cập nhật bộ nhớ đệm RAM của CẢ HAI tài khoản nếu đang
  online, rồi gửi cho mỗi bên online + CAPS: `EVENT FRIEND [ADDED, fno, via (0 trà đá / 1 mã)]` (hoặc `[REMOVED, fno, 0]`), và nếu bên kia
  đang online + hiện diện thì `ONLINE` ngay sau `ADDED`.
- **Hạ nhóm tuổi (bus `account:age_band`, nhóm mới thấp hơn):** xoá mọi tình bạn `via='tea'` của tài khoản đó mà `canFriendByTea(nhóm mới,
  nhóm bạn)` = false (hai dòng), `EVENT FRIEND REMOVED` cho bên online; tình bạn `via='code'` giữ (ma trận mã vẫn cho). `trust.evaluate` lại
  → `EVENT TRUST` mới (bit `READ_FREE` có thể mất ngay, từ tin kế tiếp không nhận chữ tự do nữa).
- **Hiện diện:** khi một tài khoản vào (READY, phiên mới) / thoát hẳn (hết limbo), mọi bạn CAPS đang online nhận `EVENT FRIEND
  [ONLINE|OFFLINE, fno, area]` — CHỈ khi tài khoản đó `show_online = true` (tắt → bạn bè không nhận gì và thấy "không trực tuyến");
  `area` = chỉ số `nearestSpawn` + 1 nếu bạn đó 16+ và `show_area`, ngược lại 0. `AREA` gửi khi khu đổi (kiểm 30 s/lần). Dưới 16: KHÔNG BAO
  GIỜ gửi khu.
- **Ghế:** `ACTION SIT target=i+1 arg=seat`: ghế/chỗ không có → `INVALID`; entity cách chỗ ngồi > `SOCIAL_BENCH_RADIUS_M` → `TOO_FAR`;
  chỗ có người → `BUSY`; đang lái/ngồi xe → `INVALID`. OK → `s.bench = {i, seat}`, người ngồi `EVENT BENCH [SEATED, i+1, seat, freeHere]`
  (`freeHere = caps.freeBench`), người ngồi khác cùng ghế `EVENT BENCH [JOINED, i+1, seat, 0, netId]`. Đang ngồi mà `SIT` chỗ khác (trong
  bán kính) = ĐỔI CHỖ: nhả chỗ cũ (như STAND, có LEFT/LEFT_OTHER) rồi ngồi chỗ mới. Đứng dậy (STAND, rời > bán kính ở STATE đã chấp nhận,
  đổi chế độ ≠ SIT/WALK, ngắt phiên hẳn) → `EVENT BENCH [LEFT, …]` cho mình (nếu còn kết nối) và `LEFT_OTHER` cho người còn ngồi.

### 2.9 Client: móc trò chơi `js/gamehooks.js` (D1-2) — mọi WP client sau gắn vào đây, KHÔNG sửa `main.js`
```js
export function on(name, fn)        // trả hàm gỡ; name ∈ 'frame' | 'prompt' | 'camera' | 'worldReady' | 'mount' | 'emote' | 'chatMode'
export function emit(name, ...args) // gọi mọi fn đăng ký, NUỐT lỗi từng fn (console.warn một lần mỗi fn), không bao giờ ném
export function addInteraction(fn)  // fn(pos, ctx) → [{ kind, label, d, run(ctx) }] — main.js gộp vào nearestInteraction (d nhỏ nhất thắng;
                                    // hoà thì mục sẵn có của main thắng); trả hàm gỡ
export function interactions(pos, ctx) // → mảng đã gộp từ mọi provider (bỏ mục thiếu run/d không hữu hạn)
export function setPose(fn)         // fn(ctx) → null | { x, z, yaw, sit: bool } — khi khác null main.js BỎ cập nhật đi bộ, đặt nhân vật
                                    // đúng chỗ, player.sit(sit), pState.sit = sit (net.js gửi MODE.SIT). Chỉ một provider; gọi lại = thay
export function pose(ctx)           // → kết quả provider hoặc null
```
`ctx` (main.js tạo MỘT lần, truyền mọi lần): `{ scene, camera, renderer, pState, player, vehicles, world, surfaceY, input, ui, net,
place(x, z, yaw), audio, tier: TIER, isTouch: () => input.isTouch }`. main.js gọi: `emit('worldReady', ctx)` một lần khi thế giới xong;
`emit('frame', dt, time, ctx)` mỗi khung sau cập nhật người chơi/xe, trước render; `emit('prompt', act)` ở chỗ đang gọi `ui.setPrompt`
(act = mục tương tác hoặc null); `emit('camera', camera, pState.mounted, dt)` cuối `updateCamera`; `emit('mount', vehicle|null)` khi lên/xuống
xe. `handleInteract` chạy `act.run(ctx)` cho mục từ provider.
**Tư thế người lái (D1-2 sửa `updateMounted` của main.js, chạy được trước cả khi có D1-22):** `player.group.rotation.order = 'YXZ'`;
`rotation.x = clamp(v.pitch ?? 0, −0,3, 0,3)` (KHÔNG đọc `v.mesh.rotation.x` nữa — sau khi xe dùng Euler YXZ, giá trị đó không còn là
pitch); `rotation.z = clamp(v.lean ?? 0, −0,62, 0,62)` (trước đây kẹp 0,45 → lệch khỏi xe ~10° khi xe nghiêng 0,62); vị trí người lái
theo `v.pos` mà D1-22 đã cộng `heave` vào `v.pos.y` (người và xe cùng nhún). Thiếu `v.pitch/v.heave` (xe cũ) → như hôm nay.
**Ô HUD cố định (D1-2, `index.html` + `css/style.css` phần HUD):** thêm sẵn nút rỗng có vị trí, ẩn mặc định: `#btnWardrobe` (👕, D1-17b),
`#btnShare` (📍, D1-20), cạnh 💬/👥 hiện có, mỗi nút ≥ 48×48 px, không chồng nhau ở 390 px và 844 px ngang, trong safe-area. WP sau chỉ
gắn sự kiện + bỏ `hidden`, KHÔNG tự chèn nút HUD mới.
**Móc QA (D1-2, chỉ khi `qaAllowed()`):** `__hp.camYaw()`, `__hp.camDist()`, `__hp.input` (đối tượng input đang dùng), `__hp.vehicle()`
(xe đang lái hoặc null), `__hp.audio` (module audio; D1-23 thêm `stats()`), `__hp.hooks` (= `js/gamehooks.js`), `__hp.net` (đã có thì giữ).
Các bước Playwright chỉ dùng những móc này + `__hp.teleport/pState/tier/gpu` sẵn có.
**Nạp module Đợt 1 — `js/dot1.js` (D1-2):** main.js chỉ gọi `initDot1Early(ctxEarly)` (lúc màn tiêu đề, `ctxEarly = { ui, net, input,
  isTouch }`) và `initDot1(ctx)` (khi thế giới xong, trước `emit('worldReady')`). `js/dot1.js` import TĨNH danh sách CỐ ĐỊNH các module UI
  Đợt 1 và gọi `m.early?.(ctxEarly)` / `m.init?.(ctx)` của từng module trong try/catch riêng (lỗi một module không chặn module khác, không
  làm hỏng game). D1-2 tạo SẴN tệp khung (chỉ `export function init() {}` + chú thích "D1-xx điền") cho: `js/ui/touch.js` (D1-14),
  `js/ui/wheel.js` (D1-16), `js/ui/wardrobe.js` (D1-17a nối cử chỉ, D1-17b tủ đồ), `js/ui/friends.js` (D1-19), `js/ui/share.js`, `js/ui/install.js` (D1-20),
  `js/ui/bench.js` (D1-21), `js/benches.js` (D1-5), `js/vehfx.js`, `js/potholes.js` (D1-23). WP sau ĐIỀN tệp của mình, KHÔNG sửa
  `js/dot1.js`/`main.js`. (Như `server/src/social/*` ở D1-7.)

### 2.10 Client: `net.social` (D1-13) — API giữa mạng và mọi UI xã hội
```js
net.social = {
  enabled()                 // true sau khi máy chủ trả OK cho CAPS
  on(evt, fn)               // evt ∈ 'enabled' | 'trust' | 'emote' | 'look' | 'tea' | 'friend' | 'bench' | 'dm' | 'benchChat' | 'chatMode'
                            //   'trust' payload {level, nextLevel, waitS, needPlayS, needAgeS, reason, caps:{…cờ từ capsBits}}
                            //   'dm' {fno, text, msgRef, mine: bool}; 'benchChat' {netId, text, msgRef}
  action(type, target = 0, arg = 0) → Promise<resultCode>   // ACTION_RESULT; hết 5 s → ACTION_RESULT.BUSY
  dmOpen(fno) → Promise<code>;  sendDm(text);  sendBench(text)   // NFC + cắt 140 ký tự (js/ui/ime.js cleanOut)
  emote(id) → Promise<code>;    stopEmote()
  trust()                   // payload 'trust' cuối cùng hoặc null
  myNetId()                 // netId của mình hoặc −1
  nameOf(netId)             // tên hiển thị đã biết (NAMES) hoặc ''
  wetness(serverMs?)        // 0..1 theo thời tiết máy chủ (§0.1); không có máy chủ → 0
  http                       // js/net/social.js createSocial(...) đã gắn token
}
```
`js/net/social.js` (thuần + fetch, test bằng fetch giả):
```js
export function createSocial({ http, getAccess })   // getAccess() → Promise<string|null> access token
// mọi hàm trả { ok: true, ...thân JSON } | { ok: false, error: <mã API | 'network' | 'timeout' | 'unauthorized'>, ...thân JSON lỗi }, KHÔNG ném
  friends()                  // GET /v1/friends → { ok, friends, max }
  makeCode()                 // POST /v1/friends/code → { ok, code, expiresAt }
  redeem(code, { confirm } = {}) // POST /v1/friends/redeem {code, confirm?: true} → { ok, friend } | { ok:false, error:'friend_confirm', adult:true }
  remove(fno)                // POST /v1/friends/remove
  block(fno)                 // POST /v1/friends/block
  setShowArea(on)            // POST /v1/friends/prefs {showArea}
  setPrefs(p)                // POST /v1/friends/prefs {showArea?, showOnline?, teaInvites?} → { ok, showArea, showOnline, teaInvites }
  meetCreate({ place } = {}) // POST /v1/meet → { ok, code, kind, place, expiresAt, url }
  meetMine()                 // GET /v1/meet/mine → { ok, links }
  meetRevoke(id)             // POST /v1/meet/revoke {id}
  meetResolve(code)          // GET /v1/meet/:code (không gửi token) → { ok, kind, place, expiresAt }
export function parseInvite(hash)  // '#meet=abcd-2345-xy' → { meet: 'ABCD2345XY' } (bỏ gạch/khoảng, in hoa, đúng 10 ký tự Crockford);
                                   // '#khu=Tambac' → { khu: 'tambac' } nếu là SPAWNS id; mọi thứ khác → null
export function shareUrl(base, code)  // → base (bỏ hash cũ) + '#meet=' + code
```
**Opus chốt (sóng B, 22/10) — dạng payload `net.social.on(…)` đã gộp ở D1-13 (WP sau dùng đúng):** `'trust'` `{level, nextLevel (null khi không còn mức — dây là −1), waitS, needPlayS, needAgeS, reason, caps: {freeSay, freeBench, readFree, teaInvite, dm, freeDm, exactShare, friendCode}}`; `'emote'` `{netId, id}`; `'look'` `{netId, bytes (Uint8Array 8)}`; `'tea'` `{kind, netId, inviteId}`; `'friend'` `{kind, fno, arg}`; `'bench'` `{kind, benchIdx (0-based = dây − 1), seat, freeHere (bool), netId}`; `'dm'` `{fno, text, msgRef, mine}`; `'benchChat'` `{netId, text, msgRef}`; `'chatMode'` `{mode, reason, waitMin}`; `'joined'` `{spawnHint}` (phát lại cho người đăng ký muộn); `'enabled'` `{caps}`. `parseInvite` chỉ nhận đúng `location.hash` (`'#meet=…'`/`'#khu=…'`, một khoá).

### 2.11 Hằng số VL-A — `js/vehfeel.js` (D1-3). ESM thuần, KHÔNG import three/DOM (chỉ được import `./shared/*.js` nếu cần)
```js
export const FEEL = Object.freeze({
  // XE V2 (24/10/2026): leanMax 0.62 → 0.75, leanK 38 → 50, steerLow/steerFall, gears theo trần 40 km/h, vTop 12 (KNOWLEDGE §10)
  moto: Object.freeze({ leanMax: 0.75, leanK: 50, leanZeta: 0.75, counterMs: 140, counterGain: 0.35, minLeanSpeed: 3,
    pitchPerAccel: 0.0085, pitchDownMax: 0.08, pitchUpMax: 0.05, pitchK: 55, pitchZeta: 0.55,
    wheelbase: 1.25, susK: 220, susZeta: 0.45, wetGripMul: 0.75, brakeDecel: 8, g: 9.8, steerLow: 0.7, steerFall: 12,
    gears: Object.freeze([0, 3.5, 6.5, 9]), vTop: 12, gearDownHyst: 0.6, rpmIdle: 0.18, rpmShiftDrop: 0.3 }),
  bike: Object.freeze({ leanMax: 0.38, leanK: 40, leanZeta: 0.8, counterMs: 0, counterGain: 0, minLeanSpeed: 1.5, /* … */ wheelbase: 1.05,
    brakeDecel: 4, steerLow: 0.6, steerFall: 10, gears: null }),   // XE V2
  car: Object.freeze({ leanMax: 0.03, minLeanSpeed: 99, /* … */ wheelbase: 2.6, brakeDecel: 6.5, steerLow: 0.41, steerFall: 15, latCap: 5.5,
    gears: null }),                                                  // XE V2 (Ackermann, R nhỏ nhất ~6 m)
  cyclo: Object.freeze({ leanMax: 0.04, leanK: 30, leanZeta: 0.9, counterMs: 0, counterGain: 0, minLeanSpeed: 99,
    pitchPerAccel: 0.006, pitchDownMax: 0.05, pitchUpMax: 0.03, pitchK: 45, pitchZeta: 0.6,
    wheelbase: 1.5, susK: 160, susZeta: 0.5, wetGripMul: 0.75, brakeDecel: 3, g: 9.8, gears: null }),
  boat: Object.freeze({ floats: Object.freeze([[0, 2.6], [-0.9, -1.2], [0.9, -1.2], [0, -2.9]]), heaveK: 10, heaveZeta: 0.35,
    bowRisePerMs: 0.012, bowRiseMax: 0.14, slamGain: 0.6, waveAmpRiver: 0.08, waveAmpOpen: 0.22, wetGripMul: 1 }),
});
export function createFeel(type, opts = {})   // type 'moto' | 'cyclo' | 'boat'; opts { trans: 'manual' (mặc định moto) | 'cvt' }
export function stepFeel(st, i, dt)           // st cập nhật tại chỗ và trả st; dt kẹp vào (0, 0.05]
//  i = { vel (m/s, có dấu), accel (m/s², dv/dt dọc), steer (−1..1, phải = +), wet (0..1),
//        hF, hR (độ cao mặt đường dưới bánh trước/sau, m), x, z, heading, t (s), open (0..1: 0 sông hẹp, 1 cửa sông/biển) }
//  ra (trên st): lean (rad; RẼ PHẢI → lean ÂM, đúng quy ước rotateZ của vehicles.js), yawRate (rad/s; RẼ PHẢI → DƯƠNG, như
//    `v.heading -= yaw·dt`), pitch (rad; NGÓC ĐẦU → DƯƠNG), heave (m), roll (thuyền), gear (1..4; cvt/cyclo/boat = 1), rpm (rpmIdle..1),
//    shift (true đúng bước vừa sang số), slip (0..1), bump (≥ 0: cú xóc bước này, m/s), latMax, brakeMax (đã nhân độ bám ướt)
export function gripMul(wet, type = 'moto')  // → 1 − (1 − wetGripMul)·clamp(wet,0,1)
export function waveHeight(x, z, t, open)    // → m; tổng 3 sóng sin tất định; |h| ≤ waveAmpRiver + (waveAmpOpen − waveAmpRiver)·open
```
Hành vi bắt buộc (test `a9`): xem §4. Tốc độ tối đa, tăng tốc, phanh danh định KHÔNG đổi (`vehicles.js TEMPLATES`; XE V2 24/10/2026 chủ dự án
ĐỔI: xe đạp 18 · xích lô 12 · xe máy 40 · ô tô 50 · thuyền 25 km/h — constants.js SPEED): vehfeel chỉ cho
cảm giác + giới hạn ướt (trần gia tốc ngang `latMax = g·tan(leanMax)·gripMul`, phanh `brakeMax = brakeDecel·gripMul`).
**`slip` (định nghĩa, để rít lốp thật sự kêu được):** `leanDemand = |steer|·leanMax·s(v)` (độ nghiêng tay lái ĐÒI, chưa kẹp),
`leanCap = atan(tan(leanMax)·gripMul)`; `slipLat = clamp((leanDemand − leanCap)/0,15, 0, 1)`; `slipBrake = clamp((−accel − brakeMax)/2, 0, 1)`
(xin phanh mạnh hơn độ bám); `slip = max(slipLat, slipBrake)`. Đường khô, bẻ hết lái: `slip = 0`; ướt hoàn toàn ở 16 m/s bẻ hết lái: ≈ 0,84.
(Kẹp `|ω·v| ≤ latMax` của mô hình nghiêng tự thoả, nên `slip` KHÔNG suy từ việc kẹp ω.)
**Hướng hình (D1-22):** `v.mesh.rotation.order = 'YXZ'`; `v.mesh.rotation.set(pitch, heading, lean)` (KHÔNG `rotateZ` thêm) — với thứ tự
mặc định XYZ, chúi đầu ở hướng 90° sẽ hiện thành nghiêng ngang. Xe công khai `v.pitch`, `v.lean`, `v.heave` (số) cho main.js (tư thế người lái,
§2.9) và vehfx (âm thanh, §3 D1-23).
`js/roadprobe.js` (D1-4):
```js
export function createRoadProbe(roads, opts = { cell: 16 })  // roads = ROADS_DT-như [{c, w?, sw?, pts:[[x,z],…]}]
  probe.at(x, z) → { kind: 'road' | 'sidewalk' | 'none', top: ROAD_TOP | SIDEWALK_TOP | 0, cls: 'p'|'s'|'t'|'r'|'w'|'h'|null, d }
  probe.pothole(x, z) → độ sâu m (0 nếu không có): chỉ khi kind = 'road' và cls ∈ {r, w, h}; tâm ổ tất định băm từ ô 8 m × 8 m,
                        bán kính 0,25–0,5 m, sâu 0,03–0,06 m, mật độ trung bình 1 ổ/40 m làn
  probe.potholesNear(x, z, r, out) → số ổ ghi vào out [{x, z, r, depth}] (cho D1-23 vẽ)
```
Lòng đường = khoảng cách tới tim ≤ `roadHW(way)`; vỉa hè = ≤ `roadHW + sidewalkW` (dùng `js/xsection.js`). Truy vấn ≤ 2 µs trung bình.

---

## 3. Chi tiết từng gói việc

### D1-1 — Hợp đồng dùng chung (F4, M)
**Tệp:** `js/shared/protocol.js`, `js/shared/trust.js` (mới), `js/shared/emotes.js` (mới), `js/shared/roleplay.js` (mới),
`js/shared/textfilter.js` (bộ dò mã), `server/test/shared_dot1.test.js` (mới).
**Hợp đồng:** đúng §2.1–§2.4. `trust.js` dùng lại `AGE_BANDS`, `isAgeBand`, `canShareExactLocation` của `safety.js` (không chép).
**Bộ dò "mã trao tay" (`textfilter.js`):** lý do mới `'code'`, hành động `block`, áp trong `filterChat` (mọi kênh) VÀ `checkNickname`
(trả lý do `personal`). Khớp khi văn bản (sau chuẩn hoá sẵn có + IN HOA, coi `I/L → 1`, `O → 0`) chứa: (a) một cụm 4 + 4 ký tự Crockford
(`[0-9A-HJKMNP-TV-Z]`) cách nhau bởi không gì / một `-` / một khoảng trắng / một `.`, hoặc (b) một cụm 10 ký tự Crockford liền, mà cụm đó
có ≥ 2 chữ số VÀ ≥ 2 chữ cái — đếm trên ký tự GỐC (việc thay `I/L/O` chỉ để khớp lớp ký tự; nếu đếm sau khi thay thì "HAIPHONG" thành
"HA1PH0NG" và bị chặn nhầm); hoặc (c) `meet=` / `#meet` (link khu tĩnh `#khu=` thì KHÔNG chặn — chỉ là khu công cộng). Ranh giới từ hai đầu (không khớp giữa một từ dài
hơn). Phía máy chủ (D1-7) ánh xạ `'code'` vào `CHAT_CODE.PERSONAL_INFO` như `phone/handle/url/address/school`. Corpus test của bộ lọc: thêm
≥ 10 câu chặn (mã có/không gạch, chữ thường, `l/o` thay `1/0`, "nhập mã …", "meet=…") và ≥ 10 câu phải qua (cả 44 câu soạn sẵn,
"HAIPHONG", "đi chơi không", "hẹn 7 giờ 30 nhé"); mọi câu đang qua trong corpus cũ vẫn qua.
**Opus chốt (sóng A, 22/10):** dạng (a) mà một nửa TOÀN chữ cái gốc và nửa kia TOÀN chữ số ("2026 khai", "Minh2005") KHÔNG là mã;
bộ sinh mã D1-9 loại đúng dạng đó. Chặn nhầm còn lại có chủ ý: "lv99 boss", biệt danh "HaiPhong99".
**Kiểm tự làm:** mọi bảng §2.3/§2.4 khớp nguyên văn; `trustFor` theo từng bước §2.2 (ít nhất 25 ca, gồm biên bằng nhau `ageS == l2.ageS`,
chế tài đang hiệu lực, van tải ghế đá); `canFreeDm`/`teaInviteAllowed` đủ bảng nhóm × mức; màu trang phục so `BRAND_COLORS`; nhãn qua
`brandWatchHit` = null.
**Lý do F4:** `trustFor` và các ma trận `canFriendByTea/canDm` là chính sách an toàn trung tâm của cả đợt.

### D1-2 — Khung client (F1, M)
**Tệp:** `js/gamehooks.js` (mới, §2.9), `js/main.js` (CHỈ thêm lời gọi móc §2.9 + `pState.sit` + tư thế người lái §2.9 + móc QA §2.9;
không đổi hành vi khi không ai đăng ký móc), `css/style.css` (CHỈ vị trí 2 ô HUD `#btnWardrobe`/`#btnShare`, §2.9),
`js/i18n.js` (nạp và gộp `js/i18n_dot1.js` vào từ điển vi/en — `t()` thấy được khoá mới), `js/i18n_dot1.js` (mới: `export const VI = {…},
EN = {…}` với MỌI khoá của §3), `index.html` (thêm `<link rel="stylesheet">` cho `css/touch.css`, `css/chat_dot1.css`, `css/wheel.css`,
`css/wardrobe.css`, `css/friends.css`, `css/share.css`, `css/bench.css` — tệp mới, mỗi tệp chỉ một dòng chú thích), `manifest.json`
(`"id": "./"`), `js/dot1.js` (mới, bộ nạp §2.9) + 10 tệp khung liệt kê ở §2.9, `tests/net/gamehooks.test.mjs` (mới).
(Số tệp vượt ~7 vì phần lớn là khung 3 dòng — chấp nhận.)
**Hành vi:** không có provider nào → trò chơi y hệt trước (Opus so ảnh `tools/tour.mjs` trước/sau, 0 lỗi JS ở `tools/diag.mjs` full + lite).
**Chuỗi i18n:** toàn bộ bảng chuỗi ở các WP D1-13…D1-23 dưới đây (khoá + vi + en). Bản vi là chuẩn, được chỉnh câu chữ nhưng giữ ý.
**Luật chỗ trống:** chuỗi Đợt 1 KHÔNG dùng `{N}`/`{F}` (biến chung của `quests.setVars` — `t()` sẽ thay `{N}` bằng số địa danh, lỗi UX-1 cũ).
Tên chỗ trống: `{NAME}` (biệt danh), `{PLACE}` (tên khu), `{ROLE}` (vai), `{LEVEL}` (tên mức), `{MIN}` (phút), `{HOURS}` (giờ). Mọi WP hiển thị
chuỗi có chỗ trống bằng `tf(key, { NAME: …, … })` của `js/i18n.js`, KHÔNG `t(key).replace(...)`.

### D1-3 — VL-A lõi thuần (F1 k = 2, M)
**Tệp:** `js/vehfeel.js` (mới, §2.11), `tests/net/vehfeel.test.mjs` (mới).
**Mô hình (gợi ý, test chỉ chấm hành vi):**
- Nghiêng: lò xo bậc hai `ä = leanK·(target − lean) − 2·leanZeta·√leanK·ȧ`; `target = −steer·leanMax·s(v)` với `s(v)` tăng mượt từ 0 ở
  `minLeanSpeed` tới 1 ở 8 m/s; kẹp `|lean| ≤ atan(tan(leanMax)·gripMul)`.
- Tốc độ góc: `v ≥ minLeanSpeed` → `ω = −g·tan(lean)/|v|` (dấu: lean âm → ω dương = rẽ phải) trộn tuyến tính với lái kiểu xe đạp hiện có
  (`vel/wb·tan(steer·0.62/(1+|v|/9))`) khi `v` từ 0 tới `minLeanSpeed`. **Đánh lái nghịch:** trong `counterMs` đầu từ lúc `|steer|` vượt 0,1
  (từ dưới 0,1), cộng `−sign(steer)·counterGain·|ω_đích|·(1 − t/counterMs)` (xe lệch ngược một chút rồi mới vào cua). Kẹp `|ω·v| ≤ latMax`
  (vượt → `slip` tăng, ω bị kẹp → xe "trượt ra" cua rộng hơn).
- Chúi/ngóc: `pitchTarget = clamp(accel·pitchPerAccel, −pitchDownMax, pitchUpMax)` (phanh = accel âm → chúi = pitch âm), lò xo `pitchK`,
  `pitchZeta` (có vọt nhẹ khi dừng = "nhún").
- Nhún: `pitchRoad = atan((hF − hR)/wheelbase)`, độ cao thân = (hF + hR)/2 qua lò xo `susK`/`susZeta`; `bump` = |đạo hàm độ cao bánh| (m/s) ở
  bước mà độ cao một bánh nhảy > 0,03 m, ngược lại 0 (đường phẳng = 0 tuyệt đối). Pitch tổng = pitch chúi/ngóc + pitch đường (đều qua lò xo).
- Số (manual): bảng `gears` là ngưỡng LÊN số theo tốc độ; xuống số ở `ngưỡng − gearDownHyst`; `rpm` trong số = `rpmIdle + (1 − rpmIdle)·
  (v − vLo)/(vHi − vLo)` kẹp [rpmIdle, 1] (vHi của số 4 = 16,5; không làm mượt `rpm` qua bộ lọc — âm thanh tự làm mượt); lên số → `rpm` rơi
  ≥ `rpmShiftDrop` NGAY trong bước sang số và `shift = true` đúng bước đó (các bước khác `false`); trong một số, `rpm` liên tục. cvt: `gear = 1`,
  `rpm` đơn điệu không giảm khi tăng tốc.
- Thuyền: đo `waveHeight` tại 4 phao (toạ độ thân → thế giới theo heading); mặt phẳng khớp 4 điểm → `pitch/roll`; `heave` lò xo `heaveK`;
  mũi ngóc thêm `min(bowRiseMax, bowRisePerMs·|v|)`; vượt đỉnh sóng khi nhanh → `bump` = slamGain·…
**Chi phí:** ≤ 5 µs/lần `stepFeel` (node, máy dev). Không cấp phát trong `stepFeel` (không tạo object/mảng mới).

### D1-4 — Dò mặt đường (F1, S)
**Tệp:** `js/roadprobe.js` (mới, §2.11), `tests/net/roadprobe.test.mjs` (mới).
**Hành vi:** lưới đều `cell` m chứa chỉ số đoạn tim đường (dựng một lần ≤ 150 ms cho `ROADS_DT` thật); truy vấn duyệt ô chứa điểm + 8 ô
lân cận, lấy đoạn gần nhất. Bỏ qua đường trên cầu nâng (`ELEVATED_RI` của `terrain.js` — truyền vào qua `opts.skip` để module không import
terrain). `pothole` tất định: cùng (x, z) → cùng số trên mọi máy (băm số nguyên, không `Math.random`).

### D1-5 — Ghế đá: dữ liệu + hình (F1, M)
**Tệp:** `js/shared/benches.js` (mới), `js/benches.js` (mới), `server/test/shared_benches.test.js` (mới).
**Dữ liệu:**
```js
export const BENCH_SEATS_MAX = 4;
export const BENCHES = Object.freeze([ Object.freeze({ id, place, kind: 'stone'|'tea', x, z, yaw, seats: Object.freeze([[dx, dz], …]) }), … ]);
export function benchSeatWorld(i, seat) // → { x, z, yaw } (chỗ ngồi đổi sang toạ độ thế giới theo yaw của ghế); sai → null
export function nearestBench(x, z, r = 3) // → { i, seat, d } chỗ ngồi gần nhất trong r, hoặc null
```
Đúng **16 ghế**, 2 cho mỗi `SPAWNS` id; mỗi khu ít nhất 1 ghế `'stone'` (ghế đá công viên/kè, 3 chỗ) và có thể 1 `'tea'` (bàn trà đá thấp
+ 4 ghế nhựa đẩu, 4 chỗ). Mỗi ghế cách điểm SPAWNS của khu ≤ 150 m, trên đất (`landAt`), ≥ 1,5 m ngoài mọi footprint nhà thật, KHÔNG trên
lòng đường (khoảng cách tới tim phố > `roadHW + 0,5`), không trên cầu nâng, ≥ 1,5 m ngoài footprint/vật cản địa danh (`LANDMARKS`), các ghế
cách nhau ≥ 8 m. `server/test/shared_benches.test.js` kiểm lại các điều đó trên dữ liệu bản đồ HIỆN TẠI (như `shared_spawns.test.js`) — sóng
nào dựng lại dữ liệu nhà phải chạy test này (luật 3). Chọn chỗ: chạy `__hp.teleport` + ảnh chụp ở mỗi khu, đặt
ở chỗ ảnh thật có ghế/quán trà đá (hồ Tam Bạc: kè đã có ghế; vườn hoa Nhà hát lớn; cổng chợ Sắt có quán nước…); ghi nguồn chọn vào chú
thích đầu tệp.
**Hình (`js/benches.js`):** `createBenches(scene, { surfaceY, tier })` dựng MỘT mesh gộp (ghế đá: mặt + 2 chân đá mài xám; bộ trà đá: bàn
thấp gỗ + ghế đẩu nhựa xanh/đỏ — màu thường gặp, không nhãn) ≤ 400 tam giác/ghế, 1 draw call, vật liệu Lambert dùng chung kiểu `props`
(không chương trình shader mới nếu dùng lại vật liệu sẵn có được), `castShadow` theo TIER như đồ phố khác (= +1 lượt bóng, luật 9). Gắn bằng
`on('worldReady')`.
Thêm vật cản va chạm (nếu `ctx.world.addObstacle` có sẵn; nếu không → `specGaps`, không sửa world.js).

### D1-6a — Nền thang tin cậy: CSDL, cấu hình, lưu trữ (F1, M)
**Tệp:** `server/src/db/migrations/050_dot1_trust.sql` (mới, §2.5), `server/src/config.js` (§2.6 — TẤT CẢ khoá Đợt 1, biên prod/dev, bí danh
Đợt 0 theo đúng luật §2.6, cảnh báo khởi động), `server/src/game/persist.js` (`loadPlayer` trả thêm `trust_since, trust_cap, trust_l1_at,
trust_l2_at, trust_free_at, idle_seconds, last_play_at, last_seen`; lượt ghi định kỳ cộng `idle_seconds` theo §0.1 "Chống nuôi tài khoản" và đặt
`last_play_at = now()` cùng câu với `play_seconds`), `server/src/game/session.js` (trường `trust` = `trustFor({}, now)` = mức 0 ĐÓNG; `caps = 0`;
`lastActiveMs` = lúc STATE di chuyển > 0,5 m / ACTION / CHAT gần nhất — gateway cập nhật ở D1-6b), `server/test/trust_config.test.js` (mới:
mặc định, biên, bí danh dev/test VÀ production — production không bao giờ hạ mức 2).
**Biên:** `last_play_at` KHÔNG được ghi ở `api/auth.js` (refresh/recover) — đó là toàn bộ lý do của cột.

### D1-6b — Dịch vụ tin cậy + CAPS (F4, M)
**Tệp:** `server/src/social/trust.js` (mới, dịch vụ `'trust'`), `server/src/game/gateway.js` (admit: nạp đầu vào + tính; `attach()` đặt
`s.caps = 0`; `case ACTION.CAPS`: lưu `s.caps = arg`, trả OK, gửi `EVENT TRUST`, phát bus `social:caps {session}`; `EVENT TRUST` chỉ khi
`s.caps & SOCIAL1`; `CHAT_MODE` cho mọi phiên; cập nhật `s.lastActiveMs`), `server/src/chat/index.js` (cổng chữ tự do kênh SAY dùng
`session.trust.caps.freeSay` thay `chatMode` khi có `session.trust`; `reporter_trusted` theo §2.8), `server/src/main.js` (FEATURES thêm
`['social/trust', trust]` ngay sau `game/playtime`), `server/test/trust_ladder.test.js` (mới).
**Dịch vụ `'trust'`:**
```js
trust.inputs(accountId) → Promise<p>          // đọc CSDL: band, created_at, trust_since, play_seconds − idle_seconds, lastSanctionMs (§2.2:
                                              //   lúc KẾT THÚC — `now` nếu còn hiệu lực/vĩnh viễn — của chế tài mute/shadow/ban chưa thu hồi
                                              //   ĐƯỢC TÍNH theo §0.1 "Rơi mức": source admin/system; auto_* chỉ khi còn hiệu lực hoặc
                                              //   report_id → reports.status='actioned'), số báo cáo 'actioned' trong reportDays, trust_cap,
                                              //   trust_l2_at, trust_free_at
trust.evaluate(session, nowMs?) → result      // trustFor(p ⊕ giây chơi thật đang chạy ⊕ backlog ⊕ công tắc CHAT_FREE_TEXT) → gán session.trust;
                                              //   trả result; nếu level/reason/capsBits đổi → gửi EVENT TRUST (CAPS) + CHAT_MODE (đổi say)
trust.backlog() → { open: number, over: bool } // số CẶP (reporter, target) có bằng chứng đang mở (§0.1), cache TRUST_REFRESH_S
trust.refreshAll()                            // mỗi TRUST_REFRESH_S giây: evaluate mọi phiên active
trust.switch(name) → bool                     // công tắc từng tính năng (§0.1): ghi đè lúc chạy của trang quản trị ?? config.socialSwitches
trust.setSwitch(name, on, actor)              // D1-25 gọi; ghi admin_audit; RAM (khởi động lại = về cấu hình)
```
**Hành vi:**
- Lúc `admit`: nếu `last_play_at` < now − `TRUST_INACTIVE_DAYS` (đọc TRƯỚC khi phiên này ghi `last_play_at`; NULL → dùng `created_at`) →
  `UPDATE accounts SET trust_since = now(), trust_l1_at = NULL, trust_l2_at = NULL, trust_free_at = NULL` rồi mới tính. KHÔNG dùng `last_seen`
  (refresh/recover token ghi cột đó → người quay lại sau 60 ngày luôn làm mới token trước `/v1/join`).
- `level ≥ 1` mà `trust_l1_at IS NULL` → ghi `trust_l1_at = now()`; `level ≥ 2` mà `trust_l2_at IS NULL` → ghi `trust_l2_at = now()`; có
  `freeBench` hoặc `freeSay` mà `trust_free_at IS NULL` → ghi `trust_free_at = now()` (mỗi cột một câu `UPDATE … WHERE id = $1 AND … IS NULL`).
- Bus `sanction` (mute/shadow/ban/revoke) → `inputs` lại cho tài khoản đó + `evaluate` ngay. Chế tài tự động HẾT hạn → lần `refreshAll` kế tiếp
  nạp lại đầu vào của phiên đó (để mức trở lại đúng lúc). Hạ nhóm tuổi (bus `account:age_band`), trần mức (bus `trust:cap`) → như trên.
- `chat.handle` vẫn gọi `trust.evaluate` cho phiên ở mỗi tin (giữ hợp đồng Đợt 0 "kiểm ở mỗi tin chat") nhưng KHÔNG truy vấn CSDL mỗi tin
  (dùng đầu vào đã nạp + giây chơi thật đang chạy; đầu vào nạp lại khi bus `sanction` hoặc mỗi 10 phút).
- Công tắc `CHAT_FREE_TEXT` (kể cả ghi đè lúc chạy của trang quản trị D0-13) đi vào `freeTextEnabled`.
- **Test cũ của Đợt 0 `server/test/chat_gate.test.js` (D0-5):** ca nào khẳng định FREE ở ngưỡng tạm Đợt 0 (24 giờ + 60 phút) cho kênh SAY
  thì nay là mức 1 = PRESET — D1-6b SỬA giá trị kỳ vọng của đúng các ca đó sang ngưỡng mức 2 (72 giờ + 120 phút) và LIỆT KÊ từng ca trong báo
  cáo WP (đổi nghĩa có chủ ý, như `a6` Đợt 0 ở BASELINE); mọi ca khác giữ nguyên. Opus kiểm danh sách.
**Biên:** phiên không có `trust` (test đơn vị cũ dùng object trần) → hành vi Đợt 0. Không gửi `EVENT TRUST` khi kết nối hiện tại chưa CAPS.

### D1-7 — Bộ định tuyến xã hội + lọc người nhận + quyền riêng tư báo cáo (F4, M)
**Tệp:** `server/src/game/gateway.js`, `server/src/chat/index.js`, `server/src/social/index.js` (mới, dịch vụ `'social'`), `server/src/social/emote.js`,
`friends.js`, `bench.js`, `meet.js`, `dm.js` (mới, MỖI tệp chỉ `export function register(app, social) {}` + chú thích "D1-8/9/10/11/12 điền"),
`server/src/db/migrations/051_dot1_chat_channels.sql` (mới), `server/src/main.js` (FEATURES thêm `['social', social]` ngay sau `game/gateway`),
`server/test/social_router.test.js` (mới).
**Dịch vụ `'social'`:**
```js
social.onAction(type, fn)       // fn(session, msg) → Promise<ACTION_RESULT> | ACTION_RESULT; gateway gọi cho mọi ACTION type ≥ 18 và EMOTE (10)
social.onChannel(ch, { route, deliver })
                                 // route(session, { text, isPreset }) → { ok: true, recipients: Session[], from(r) → u16, ctx? }
                                 //                                     | { ok: false, code: CHAT_CODE }
                                 // deliver mặc định do social làm: gửi S2C CHAT(from(r), ch, ref, text) cho từng r sau lọc người nhận
social.sessionsNear(x, z, r, fn) // duyệt phiên active trong r (dùng AOI grid như deliverSay)
social.sessionOf(accountId)      // phiên đang online (không limbo) của tài khoản hoặc null
social.send(session, bytes)      // gửi an toàn (bỏ qua nếu không còn conn)
social.capsOn(session)           // true nếu KẾT NỐI hiện tại đã CAPS (s.caps & SOCIAL1) — mọi gửi EVENT/kênh mới phải qua đây
social.blocked(a, b)             // true nếu a chặn b hoặc b chặn a (RAM set + chat.blocks)
social.onAdmit(fn)               // fn(session, { resumed, takeover }) — gateway gọi sau khi phiên vào/tiếp quản/RESUME (trước keyframe đầu)
social.onLeave(fn)               // fn(session) — phiên KẾT THÚC hẳn (hết limbo / đá / ban), không gọi khi chỉ rớt mạng vào limbo
social.onState(fn)               // fn(session) — sau mỗi STATE được CHẤP NHẬN (entity đã cập nhật); giữ rẻ (≤ 2 µs mỗi handler)
social.onCaps(fn)                // fn(session) — sau CAPS OK (D1-6b phát bus `social:caps`; social chuyển tiếp)
```
**Gateway:**
- (CAPS đã có từ D1-6b.) Gọi `social` lifecycle: `onAdmit` ở `attach()`, `onLeave` ở chỗ phiên kết thúc, `onState` sau STATE được chấp nhận.
- `case ACTION.EMOTE` và mọi `m.type ≥ 18`: nếu `social` có handler → kết quả handler; không có → `UNSUPPORTED` như cũ.
- CHAT: kênh `SAY` như cũ; kênh `BENCH`/`DM` khi `social.capsOn(s)`: chuẩn hoá chữ như `chat.handle`, `isPreset = presetId(text) > 0`,
  `route(s, {text, isPreset})` TRƯỚC `chat.handle` (từ chối sớm bằng `code` của route — không tính tốc độ, không ghi log), rồi
  `chat.handle(s, ch, text, route.ctx)`, rồi giao. Kênh 3/4 khi chưa CAPS → `CHAT_REJECTED [CHANNEL]` (như Đợt 0).
- **Lọc người nhận** ở `deliverSay` và giao kênh 4/3 (§2.8): tính `isPreset` MỘT lần mỗi tin; bỏ người nhận `!r.trust.caps.readFree`
  khi `!isPreset`; KHÔNG phụ thuộc CAPS của người nhận. Phiên không có `trust` (test đơn vị cũ) = đọc được (giữ hành vi cũ).
- Chặn (`BLOCK_PLAYER`, và `chat.setBlock` từ API moderation / `/v1/friends/block`): phát bus `block:set {accountId, targetId, kind, on}`
  (D1-9 bỏ kết bạn).
**Chat (`chat.handle`, `chat.report`, `context`, `hasEvidence`, `recent`):** nhận `channel ∈ {SAY, BENCH, DM}` khi kết nối CAPS; cổng chữ tự do
theo kênh: SAY → `caps.freeSay`, BENCH → `caps.freeBench`, DM → `caps.freeDm` (mã `PRESET_ONLY` như Đợt 0); ghi `chat_log.channel`,
`to_account` và `bench` từ tham số thứ 4 `ctx = {toAccount, bench, x, z}` (DM: `x = z = null`; BENCH: toạ độ chỗ ghế). Mọi cổng cũ (mute
thắng, rỗng, quá dài, lọc, tốc độ, trùng, tự hại → SUPPORT_LINE) áp y hệt cho mọi kênh. Ánh xạ mã chặn: thêm lý do `'code'` (D1-1) vào nhóm
`PERSONAL_INFO`. Báo cáo, ngữ cảnh, bằng chứng, luồng quản trị, câu soạn sẵn không tính, người báo cáo tin cậy, trần báo cáo/giờ: ĐÚNG §2.8
"Báo cáo + quyền riêng tư". Bộ nhớ RAM "ai ngồi ghế nào lúc nào" (10 phút) do D1-10 cung cấp qua `app.get('benches').seatedAt(accountId, benchIdx,
atMs)`; D1-7 viết sẵn chỗ gọi với `app.has('benches') ? … : false` (thiếu dịch vụ = không phải người trong cuộc = đóng an toàn).
**Test riêng (`social_router.test.js`):** lọc người nhận cho phiên chưa CAPS; báo cáo của người ngoài cuộc trỏ vào dòng DM → không bằng
chứng, ngữ cảnh không chứa dòng đó; `recent()` không có kênh 3; báo cáo câu soạn sẵn có `counts = false`.

### D1-8 — Cử chỉ + nhập vai phía máy chủ (F1, S–M)
**Tệp:** `server/src/social/emote.js`, `server/src/db/migrations/052_dot1_roleplay.sql`, `server/src/game/persist.js` (đọc/ghi `rp_outfit/rp_prop`;
KHÔNG trùng dòng D1-6a đã sửa — chỉ thêm cột vào SELECT và một hàm `saveRoleplay`), `server/bots/lib/bot.mjs` + `server/bots/scenarios.mjs`
(bot thử tải: tuỳ chọn mặc trang phục ngẫu nhiên sau READY+CAPS và cử chỉ mỗi N giây — dùng cho Playwright P8), `server/test/emote_roleplay.test.js` (mới).
**Hành vi:** §2.8 "Cử chỉ", "Nhập vai". Ghi đè b4/b7 ở admit qua `social.onAdmit(fn)` (D1-7) — trước keyframe đầu, nên ENTER của người
khác đã mang b4/b7 đúng. Vòng nhớ cử chỉ 10 phút + tự dừng cử chỉ lặp sát người lạ (§2.8); xuất `emote.recentFor(targetAccountId,
nearAccountId, sinceMs)` cho `chat.report` (D1-7 gọi qua `app.has('emote')`).
**Biên:** mute KHÔNG chặn cử chỉ; shadow → chỉ mình; khoảng cách 40 m đo từ entity người gửi.

### D1-9 — Bạn bè phía máy chủ (F4, M–L)
**Tệp:** `server/src/social/friends.js` (dịch vụ `'friends'` + route HTTP §2.7), `server/src/db/migrations/053_dot1_friends.sql`,
`server/test/friends.test.js` (mới).
**Dịch vụ `'friends'`:**
```js
friends.list(accountId) → Promise<[{ friendId, fno, via, since }]>        // cache RAM theo tài khoản online, nạp lúc admit
friends.fnoOf(accountId, friendId) → number | 0                           // đồng bộ (từ cache)
friends.byFno(accountId, fno) → { friendId, via } | null                   // đồng bộ
friends.add(a, b, via) → Promise<{ ok, fnoA, fnoB } | { ok:false, error }> // MỘT giao dịch: khoá 2 dòng accounts theo thứ tự id,
                                                                           //   kiểm giới hạn (kể cả SOCIAL_CODE_MINOR_FRIENDS_MAX), cấp
                                                                           //   fno = friend_seq + 1 mỗi bên, chèn 2 dòng; SAU commit: cập nhật
                                                                           //   cache RAM của bên nào online + EVENT FRIEND ADDED (+ ONLINE) §2.8
friends.remove(a, b) → Promise<boolean>                                     // xoá 2 dòng; cache + EVENT FRIEND REMOVED cho bên online
friends.isFriend(a, b) → Promise<boolean>                                   // dùng ở D1-11 (link chính xác)
friends.prefsOf(accountId) → { showArea, showOnline, teaInvites }          // đồng bộ cho phiên online (cache), mặc định an toàn nếu thiếu:
                                                                           //   showArea false, showOnline false, teaInvites false (ĐÓNG — vòng sửa 1, 22/10)
```
**Hành vi:** §2.7 (HTTP), §2.8 (trà đá — kể cả lời mời "câm" không làm lộ tuổi, hiện diện + `show_online`, bộ nhớ đệm + sự kiện, hạ nhóm
tuổi), §0.1 (ma trận, giới hạn, mã trao tay: chế tài, trần bạn nhỏ, xác nhận, cảnh báo). Lời mời trà đá chỉ trong RAM (`Map inviteId → {from,
to, expiresAt, mute: bool}`), `inviteId` = số tăng 1..2^31. Bộ đếm "lời mời câm vì ma trận" theo người mời trong RAM, xoá lúc 0 giờ VN,
xuất `friends.matrixBlocked()` cho D1-25. Hiện diện: `social.onAdmit` (phiên mới, không phải RESUME/tiếp quản) → ONLINE cho bạn;
`social.onLeave` → OFFLINE; `social.onCaps` → gửi cho chính kết nối đó ONLINE của mọi bạn đang online + hiện diện; nạp cache bạn bè + prefs ở
`onAdmit`. Bus `block:set` (on = true, kind bất kỳ) → `remove` + `EVENT FRIEND REMOVED` cho bên online. Bus `account:age_band` (hạ) → §2.8.
Bus `account:deleted` (D0-15) → bỏ cache. Mã kết bạn và link: bảng Crockford (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`), `crypto.randomInt`, bốc
lại tới khi có ≥ 2 chữ số và ≥ 2 chữ cái **và** mã 8 ký tự KHÔNG có dạng "4 ký tự toàn chữ + 4 ký tự toàn số" (hay ngược lại) — bộ dò
của D1-1 miễn đúng dạng đó (Opus chốt sóng A 22/10: "2026 khai", "Minh2005"), lưu `sha256`. Dọn `friend_codes` hết hạn > 1 ngày mỗi 6 giờ. Chế tài của người tạo/nhập mã: hỏi
`chat.sanctionOf(accountId)` / `isMuted` / `isBanned` (Đợt 0).
**Biên:** hai lời mời chéo cùng lúc (A mời B, B mời A) → nhận một cái là đủ, cái kia thành `INVALID` khi trả lời (đã là bạn). Đua tạo
bạn (hai tab) → khoá dòng + `ON CONFLICT DO NOTHING` → 409 `friend_exists`. fno không bao giờ dùng lại (friend_seq tăng). Trần bạn nhỏ
đếm `via='code'` có bạn thuộc nhóm dưới 18 (theo `age_band` HIỆN TẠI) của tài khoản `18+`, trong cùng giao dịch khoá dòng.

### D1-10 — Ghế đá phía máy chủ (F4, S–M)
**Tệp:** `server/src/social/bench.js` (dịch vụ `'benches'`), `server/test/bench.test.js` (mới).
**Hành vi:** §2.8 "Ghế", kênh BENCH (route: người ngồi cùng ghế; `ctx = { bench: i + 1, x, z }` với toạ độ chỗ ghế). Rời ghế khi STATE được
chấp nhận đưa entity > bán kính hoặc đổi chế độ ≠ SIT/WALK (`social.onState`); phiên kết thúc → nhả chỗ (`social.onLeave`); CAPS (sau RESUME hoặc
tiếp quản) → gửi lại SEATED (`social.onCaps`). Trạng thái chỉ trong RAM; RESUME/tiếp quản giữ chỗ (trong limbo 60 s chỗ vẫn giữ), phiên kết thúc
→ nhả chỗ. Nhật ký RAM 10 phút "ai ngồi ghế nào từ lúc nào tới lúc nào" + `benches.seatedAt(accountId, benchIdx, atMs)` cho D1-7 (§2.8).

### D1-11 — Link hẹn (F4, M)
**Tệp:** `server/src/social/meet.js` (dịch vụ `'meet'` + route), `server/src/api/join.js` (tham số `meet`, `place` §2.7), `server/src/db/migrations/054_dot1_meet.sql`,
`server/test/meet.test.js` (mới).
**Hành vi:** §2.7. Mã 10 ký tự Crockford (`crypto.randomInt`, ≥ 2 chữ số + ≥ 2 chữ cái), lưu `sha256`. `place.name` lấy từ `SPAWNS[].name`.
Toạ độ exact = vị trí entity (máy chủ) làm tròn 0,1 m. Dọn link hết hạn > 1 ngày mỗi 6 giờ. Tài khoản bị ban (status hoặc sanction ban còn
hiệu lực) hoặc bia mộ → mọi GET 404. `/v1/meet/mine`, `/v1/meet/revoke`, công tắc `MEET_LINKS`.
**Biên:** dưới 16 gửi `{place:'opera', kind:'exact'}` → vẫn `area` (trường `kind` bị bỏ qua); dưới 16 không gửi `place` → 400 `bad_place`.
Không ghi log toạ độ ra nhật ký. Luật "ai được dùng link chính xác" (§0.1, §2.7): kiểm bạn bè bằng `app.has('friends') ?
app.get('friends').isFriend(...) : false` (D1-9 cùng sóng — thiếu dịch vụ thì coi là KHÔNG phải bạn = đóng an toàn); nhóm tuổi người vào đọc
từ CSDL ở `join` (như Đợt 0). Bỏ qua link = vào ĐÚNG như không có `meet` (KHÔNG đưa về khu gần điểm hẹn).

### D1-12 — Tin riêng (F4, M)
**Tệp:** `server/src/social/dm.js`, `server/test/dm.test.js` (mới).
**Hành vi:** `ACTION DM_OPEN target=fno` → `friends.byFno` (không có → `INVALID`), lưu `s.dmTo = friendId`, OK. Route kênh DM theo §2.8
(thứ tự mã CHANNEL/11/13/12/9/12; `route(s, {text, isPreset})` quyết cả luật `canFreeDm`; `ctx = { toAccount, x: null, z: null }`). Tin tới
người nhận dùng `friends.fnoOf(recipient, sender)` làm `from`. Người nhận "online" = `social.sessionOf` + `social.capsOn` + `prefsOf().showOnline`.
Báo cáo DM qua `chat.report` (D1-7).
**Biên:** người nhận có NHIỀU phiên? Không — một phiên/tài khoản. Người nhận trong limbo (mất mạng) hoặc vừa tiếp quản bằng client chưa CAPS
→ `OFFLINE`. Đổi nhóm tuổi / bị chế tài giữa chừng → `canDm`, `caps` xét lại mỗi tin (dùng `s.trust` hiện tại của CẢ HAI phiên).

### D1-13 — Client mạng xã hội (F1, M)
**Tệp:** `js/net/net.js`, `js/net/net_worker.js` (chỉ nếu cần chuyển kênh 3/4/5 nguyên vẹn), `js/net/social.js` (mới, §2.10),
`js/net/session.js` (`join(tier, {meet, place})` gửi `meet`/`place` khi có; `accessToken()` trả token còn hạn, tự làm mới),
`tests/net/social_client.test.mjs` (mới).
**Hành vi:** sau READY và sau MỖI RESUMED gửi `ACTION CAPS SOCIAL1` (máy chủ đặt lại CAPS mỗi lần gắn kết nối); OK → `enabled`; UNSUPPORTED → giữ tắt + một dòng hệ thống
`socialOff`. Phân phối EVENT 10–15 + S2C CHAT kênh 3/4/5 thành sự kiện `net.social`; EVENT EMOTE/LOOK còn gọi `ra.emote?.(netId, id)`,
`ra.look?.(netId, bytes8)` nếu remote_avatars có (D1-18). Câu soạn sẵn 39–44 nhận được từ người khác → `ra.emote?.(netId, PHRASE_EMOTE[id])`.
`pState.sit` → STATE gửi `MODE.SIT`. `wetness()` từ lịch thời tiết WORLD/WELCOME (giờ máy chủ). **Hash mời — D1-13 SỞ HỮU việc đọc và
dùng:** đọc `parseInvite(location.hash)` MỘT lần lúc tạo net, giữ trong `net.social.invite()` (→ `{meet}` | `{khu}` | null); `meet` →
`session.join(…, {meet})`, `khu` → `session.join(…, {place: khu})` ở lần vào đầu tiên; sau khi `/v1/join` trả lời, phát `net.social.on('joined',
{ spawnHint })` (`spawnHint.id ∈ 'meet' | 'meet_ignored' | 'khu' | …`). D1-13 KHÔNG xoá hash; D1-20 hiện banner + câu `meetIgnored` và xoá hash
(`history.replaceState`) SAU sự kiện `joined` (hoặc sau khi dịch chuyển ở chế độ một mình).
**Chuỗi i18n (khoá `socialOff`, `actRes_5..7`, `chatRej_11..14`, `chatMode_7..9`):**
- `socialOff`: "Máy chủ đang cập nhật, tạm chưa dùng được kết bạn và cử chỉ." / "The server is updating; friends and gestures are not available yet."
- `actRes_5`: "Bạn thao tác hơi nhanh, đợi chút nhé." / "Too fast, please wait a moment."
- `actRes_6`: "Bạn cần lại gần hơn một chút." / "Move a little closer."
- `actRes_7`: "Hai bạn đã là bạn bè rồi." / "You are already friends."
- `chatRej_11`: "Người này không còn trong danh sách bạn bè của bạn." / "This person is no longer on your friends list."
- `chatRej_12`: "Tin này chưa gửi được cho bạn ấy. Hãy dùng câu nói nhanh nhé." / "This message can't be sent to them. Try a quick phrase."
- `chatRej_13`: "Bạn ấy đang không ở trong thành phố." / "They are not in the city right now."
- `chatRej_14`: "Hãy ngồi xuống ghế đá để trò chuyện ở đây." / "Sit on the bench to talk here."
- `chatMode_7`: "Đang có nhiều báo cáo chờ xử lý, việc mở gõ chữ cho tài khoản mới tạm dừng. Bạn quay lại sau nhé." / "Many reports are waiting for review, so typing is paused for new accounts. Please check back later."
- `chatMode_8`: "Bạn có báo cáo vi phạm được xác nhận gần đây nên tạm dùng câu soạn sẵn." / "A recent report against you was upheld, so you are on quick phrases for now."
- `chatMode_9`: "Tính năng trò chuyện của tài khoản này đang được giới hạn." / "Chat features on this account are limited."

### D1-14 — Điều khiển chạm thế hệ 2 (F1, M–L)
**Tệp:** `js/ui/touch.js` (mới: DOM + sự kiện), `js/ui/touchmath.js` (mới, THUẦN — test dùng), `js/input.js` (giao phần joystick/nút cho
touch.js; bàn phím giữ nguyên), `css/touch.css`, `index.html` (khối `#touchControls`), `tests/net/touchmath.test.mjs` (mới).
**`js/ui/touchmath.js`:**
```js
export const TOUCH = Object.freeze({ JOY_R: 60, DEAD: 0.12, RUN: 0.85, AUTORUN_FWD: 0.9, AUTORUN_MS: 1000, MIN_TARGET: 48,
  CTX_SIZE: 72, JUMP_SIZE: 56, TOP_BAR: 64 });
export function zoneOf(x, y, vw, vh, hudRects = []) // → 'ui' nếu y < TOP_BAR hoặc (x, y) nằm trong một hình chữ nhật HUD {left, top,
                                           //   right, bottom} (biên tính là trong); 'joy' nếu x < vw/2; 'cam' còn lại
export function joyVector(ox, oy, px, py, R = TOUCH.JOY_R) // → { x, y (lên = +), mag (0..1, kẹp), run: mag > RUN } ; mag < DEAD → 0,0
export function autoRunStep(st, fwd, nowMs) // st = {since, locked}; fwd ≥ AUTORUN_FWD liên tục ≥ AUTORUN_MS → locked = true; fwd < 0 → mở khoá
export function contextKey(act)            // act = mục nearestInteraction | null → khoá i18n: dismount → 'ctxDismount'; mount → 'ctxMount' (boat:
                                           //   'ctxBoat', cyclo: 'ctxCyclo'); npc → 'ctxTalk'; info → 'ctxRead'; bench → 'ctxSit'; stand → 'ctxStand';
                                           //   kind lạ → 'ctxUse'; null → null
export function throttleFromSlider(dy, H)  // kéo lên (dy âm) → ga 0..1, xuống → phanh 0..−1; |dy| < 0,08·H → 0; tuyến tính tới ±1 ở
                                           //   |dy| = 0,4·H, kẹp ngoài đó: f = sign(−dy)·clamp((|dy| − 0,08H)/(0,32H), 0, 1)
```
**Bố cục:** KHÔNG có lớp phủ trong suốt nửa trái. `touch.js` nghe `pointerdown` (pointerType `touch`) trên `document` ở pha bắt (capture):
nếu `e.target.closest('button, input, textarea, select, a, [data-hud], #chatBox, #chatForm, .menu, .card')` → bỏ qua (để HUD tự xử lý);
ngược lại `zoneOf(x, y, vw, vh, hudRects)` (hình chữ nhật HUD đang hiện, cập nhật khi resize/khi HUD đổi) = `'joy'` → giữ ngón đó cho joystick
(`setPointerCapture`, `preventDefault`, canvas KHÔNG nhận ngón đó nên camera không xoay theo joystick); `'cam'` → để đường `pointer*` sẵn có
của main.js xoay camera. Nút ngữ cảnh `#ctxBtn` 72 px (nhãn theo `on('prompt')`), nút nhảy 56 px, trên xe: thanh ga/phanh `#throttle` (bên
phải, cao 40 % màn), nút còi 56 px; mọi nút ≥ 48 px, cách mép theo safe-area (Đợt 0). Joystick hiện chỗ chạm (hiệu lực ≤ 2 khung sau
`touchstart`), mờ dần 150 ms khi thả. Biểu tượng tự chạy ⟳ khi khoá. Máy tính (không cảm ứng): không hiện gì mới.
**Chống cử chỉ hệ thống trên điện thoại (`css/touch.css` + `touch.js`):** mọi phần tử điều khiển mới có `touch-action: none;
-webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent`; `touchmove` của joystick/
thanh ga đăng ký `{ passive: false }` và `preventDefault`; iOS: `gesturestart`/`gesturechange` trên `document` → `preventDefault` (Safari bỏ qua
`user-scalable=no`, chụm hai ngón trên HTML sẽ phóng cả trang).
**Chuỗi i18n:** `ctxMount` "Lên xe" / "Get on" · `ctxBoat` "Lên thuyền" / "Board" · `ctxCyclo` "Lên xích lô" / "Ride the cyclo" · `ctxDismount`
"Xuống" / "Get off" · `ctxTalk` "Nói chuyện" / "Talk" · `ctxRead` "Xem" / "Look" · `ctxSit` "Ngồi" / "Sit" · `ctxStand` "Đứng dậy" / "Stand up" ·
`ctxUse` "Dùng" / "Use" · `touchJump` "Nhảy" / "Jump" · `touchHorn` "Còi" / "Horn" · `touchThrottle` "Ga / Phanh" / "Throttle / Brake" ·
`autoRunOn` "Đang tự chạy — chạm nửa trái màn hình để dừng" / "Auto-run on — touch the left half to stop".

### D1-15 — Ô chat: gõ tiếng Việt + kênh + hiển thị (F1, M)
**Tệp:** `js/ui/chat.js`, `js/ui/ime.js` (mới, THUẦN), `css/chat_dot1.css`, `tests/net/ime.test.mjs` (mới).
**`js/ui/ime.js`:**
```js
export const CHAT_MAX = 140;
export function submitAllowed(ev, composing = false) // ev = {key, isComposing, keyCode}; composing = cờ chat.js tự theo dõi
                                         //   (compositionstart → true, compositionend → false). → false khi composing || ev.isComposing;
                                         //   true khi ev.key === 'Enter' hoặc ev.keyCode === 13 (KỂ CẢ khi keyCode báo 229 mà key là 'Enter');
                                         //   còn lại false. keyCode 229 tự nó KHÔNG chặn.
export function cleanOut(text)           // NFC → trim → gộp khoảng trắng → cắt ≤ CHAT_MAX ký tự (đếm code point SAU NFC) → chuỗi
export function liftPx(vv, innerHeight)  // vv = {height, offsetTop} | null → max(0, round(innerHeight − vv.height − vv.offsetTop)); null → 0
```
**chat.js:** đường gửi chính = sự kiện `submit` của form (nút Gửi ≥ 48 px, `enterkeyhint="send"`); trong `submit`/`keydown` Enter: đang soạn
(cờ hoặc `isComposing`) → hoãn và gửi ngay sau `compositionend`; KHÔNG `preventDefault` keydown chỉ vì `keyCode 229`. BỎ thuộc tính
`maxlength` của ô nhập (giới hạn bằng `cleanOut` ở sự kiện `input` CHỈ khi không đang soạn — sửa giá trị ô giữa lúc soạn làm hỏng bộ gõ —
và lần nữa lúc gửi). Mọi chữ đi qua `cleanOut`; khi focus trên cảm ứng đẩy `#chatBox` lên
`liftPx` (nghe `visualViewport` resize/scroll); KHÔNG chặn phím của ô nhập; API mới (cho WP sau):
`chat.setChannels([{ id, label }])`, `chat.channel()`, `chat.onSend(fn(channel, text))` (thay đường gửi SAY cũ khi kênh ≠ SAY),
`chat.line({ channel, name, text, mine, msgRef, from })` (DM tô màu tím nhạt, ghế đá xanh lá nhạt, có tiền tố), `chat.presetButton()` (trả phần
tử nút 💬 để bánh xe câu gắn vào), `chat.addMenuItem({ key, label: () => string, visible: (netId) => bool, run: (netId) => void })` (thêm mục
vào menu người chơi Báo cáo/Chặn — D1-19 thêm "Mời trà đá 🍵"). Nghe `net.social.on('dm'|'benchChat')` để in dòng.
**Chuỗi i18n:** `chanSay` "Quanh đây" / "Nearby" · `chanBench` "Ghế đá" / "Bench" · `chanDm` "Riêng: {NAME}" / "Private: {NAME}" · `dmFrom` "{NAME} → bạn" /
"{NAME} → you" · `dmTo` "Bạn → {NAME}" / "You → {NAME}".

### D1-16 — Bánh xe câu + bảng cử chỉ (F1, M)
**Tệp:** `js/ui/wheel.js` (mới; `WHEEL_SECTORS` xuất được mà không cần DOM), `css/wheel.css`, `tests/net/wheel.test.mjs` (mới).
**Dữ liệu:** `export const WHEEL_SECTORS = [{ key, vi, en, phrases: [id…] | null, emotes: bool, recent: bool }]` — ĐÚNG 8 khu:
1 `greet` Chào hỏi (1–8) · 2 `along` Đi cùng (9–16) · 3 `food` Ăn uống (17–20) · 4 `feel` Cảm xúc (21–30) · 5 `outing` Đi chơi (31–34) ·
6 `help` Giúp nhau (35–38) · 7 `emotes` Cử chỉ (24 cử chỉ, lưới) · 8 `recent` Gần đây (8 mục dùng gần nhất, `localStorage hp3d.recent`).
Câu 39–44 KHÔNG còn trong bánh xe (thay bằng cử chỉ 1–6). Mỗi câu 1–38 xuất hiện đúng một lần.
**Hành vi:** cảm ứng: GIỮ nút 💬 → bánh xe 8 khu quanh ngón; trượt tới khu → mở vòng con (≤ 10 mục; Cảm xúc 10 mục chia hai vòng); thả
trên mục = gửi (câu: kênh hiện tại của chat — SAY/BENCH/DM; cử chỉ: `net.social.emote(id)` + `emit('emote', id)` cho nhân vật mình); chạm
nhanh 💬 = mở dạng lưới (như D0-9). Máy tính: phím `V` mở bánh xe ở giữa màn, 1–8 chọn khu, 1–0 chọn mục, Esc đóng. Chơi một mình: cử chỉ
vẫn chạy (chỉ mình thấy), câu nói ẩn. Giữ 💬 400 ms trên iPhone không được bật hộp chọn chữ/menu hệ thống: nút và bánh xe có
`-webkit-touch-callout: none; user-select: none; touch-action: none`, `contextmenu` → `preventDefault`. Bánh xe gửi cử chỉ bằng
`emit('emote', id)` (D1-17a phát trên nhân vật mình) + `net.social.emote(id)` khi online.
**Chuỗi i18n:** `wheelOpenHint` "Giữ 💬 để mở vòng câu, trượt rồi thả để chọn" / "Hold 💬 for the phrase wheel, slide and release to pick" ·
`wheelKeyHint` "Phím V: vòng câu nói nhanh" / "V: quick-phrase wheel" · `wheelSector_greet..recent` (8 tên ở trên, en: "Greetings", "Come along",
"Food & drink", "Feelings", "Going out", "Helping out", "Gestures", "Recent").

### D1-17a — Cử chỉ của mình (F1 k = 2, M)
**Tệp:** `js/emote_anim.js` (mới, THUẦN: `export const EMOTE_ANIM = { [id]: { loop, keys: [{ t, bones: { boneName: [rx, ry, rz] } }] } }` cho đủ
24 id; `t` tính bằng GIÂY, khoá đầu `t = 0`, tăng dần; cử chỉ một lần: khoá cuối ≤ `durMs/1000`; cử chỉ lặp: khoá cuối là hết một chu kỳ và có
CÙNG tư thế với khoá đầu; góc rad, |góc| ≤ π; tên xương ∈ 11 xương của character.js: hips, torso, head, armL, armR, foreL, foreR, legL, legR,
shinL, shinR), `js/character.js` (API mới `playEmote(id)`, `stopEmote()`, `tickEmote(dt)`, `emoteId()` — giữ API cũ), `js/ui/wardrobe.js` (CHỈ
phần nối cử chỉ trong `init(ctx)`; tủ đồ là D1-17b), `tests/net/emote_anim.test.mjs` (mới).
**Hành vi:** cử chỉ chạy trên SkinnedMesh sẵn có (nội suy giữa khoá, trộn 150 ms vào/ra). `character.tickEmote(dt)` chạy ĐỘC LẬP với
`animate()` (khi có provider tư thế — đang ngồi ghế — main.js bỏ cập nhật đi bộ và `animate()`, nhưng cử chỉ ngồi như `doze` 23 vẫn phải chạy).
**Nối dây (DUY NHẤT ở `js/ui/wardrobe.js` `init(ctx)`):** `on('emote', id → ctx.player.playEmote(id))`; `on('frame', dt → ctx.player.tickEmote(dt))`;
tự dừng khi đi > 0,5 m từ chỗ bắt đầu cử chỉ hoặc lên xe (`on('mount')`), và nếu cử chỉ đó là loop + online → `ctx.net.social.stopEmote()`
(gửi `EMOTE 0`). Nhận `EVENT EMOTE [myNetId, 0]` từ máy chủ (máy chủ tự dừng, §2.8) → `stopEmote()`.

### D1-17b — Trang phục + đồ cầm của mình (F1, M)
**Tệp:** `js/character.js` (`setOutfit(id)`, `setProp(id)`), `js/rp_props.js` (mới: hình thủ tục 12 đồ cầm, ≤ 300 tam giác/đồ, 1 mesh gắn
xương tay, KHÔNG đổ bóng), `js/ui/wardrobe.js` (bảng tủ đồ + nút `#btnWardrobe` có sẵn từ D1-2), `css/wardrobe.css`.
**Hành vi:** Trang phục mình: đổi màu áo/quần + mũ (nón lá, mũ bảo hiểm, mũ cứng, mũ đầu bếp, mũ tai bèo, mũ lưỡi trai) + lớp ngoài
(áo gile/áo mưa/tạp dề/áo phao/áo liền quần) dựng thủ tục, KHÔNG chữ/logo. Mũ + lớp ngoài GỘP vào hình học của SkinnedMesh DUY NHẤT của
`character.js` (đỉnh gán trọng số xương đầu/thân/tay; dựng lại khi đổi trang phục, ≤ 1 lần/2 s) → trang phục = **+0 draw call** (luật 9).
Đồ cầm tay = 1 mesh riêng (+1 lượt chính, không bóng). Tủ đồ mở từ nút 👕 ở HUD và từ bánh xe (mục "Tủ đồ"; `js/ui/wardrobe.js` xuất
`openWardrobe()` cho D1-16); online gửi `OUTFIT`/`PROP` qua `net.social.action`; chơi một mình lưu `localStorage hp3d.rp`.
**Chuỗi i18n:** `rpTitle` "Tủ đồ nhập vai" / "Role-play wardrobe" · `rpNote` "Trang phục chỉ để vui: không thêm tiền, không thêm quyền gì." /
"Outfits are just for fun: no money, no special powers." · `rpOutfit` "Trang phục" / "Outfit" · `rpProp` "Đồ cầm tay" / "Held item" · `rpWear`
"Mặc" / "Wear" · `rpHold` "Cầm" / "Hold" · `rpTag` "Đang nhập vai: {ROLE}" / "Role-playing: {ROLE}" · `rpBtn` "Tủ đồ" / "Wardrobe".

### D1-18 — Người khác: trang phục, thẻ vai, bong bóng cử chỉ (F1, M)
**Tệp:** `js/net/remote_avatars.js` (`decodeAppearance` đọc b4/b7: trang phục → màu áo `shirt` + mũ gần nhất có sẵn trong shader người kit
(`nonla`/`cap`; mũ khác → `cap`) + túi; API `ra.emote(netId, id)`, `ra.look(netId, bytes8)`, `ra.setEmoteFilter(fn(netId) → bool)` (mặc định cho
tất cả; D1-19 dùng cho tuỳ chọn "ẩn cử chỉ của người lạ")), `js/net/nametags.js` (dòng phụ "· {role}" dưới tên khi trang phục ≠ 0; biểu tượng
cử chỉ nổi trên đầu `durMs` (loop: tới khi `EMOTE 0` hoặc người đó di chuyển), vẽ trong atlas sẵn có — KHÔNG thêm draw call),
`tests/net/remote_look.test.mjs` (mới: `decodeAppearance` với b4/b7).
**Ngân sách:** draw call của `ra.stats()` KHÔNG đổi (≤ 5); ms/khung `ra.stats().ms` tăng ≤ 0,05 ms với 96 người.

### D1-19 — Giao diện bạn bè + tin riêng + mức tin cậy (F1, M)
**Tệp:** `js/ui/friends.js` (mới), `css/friends.css`.
**Hành vi:** nút 👥 (sẵn có, "Người chơi quanh đây") thêm tab **Bạn bè**: danh sách (`net.social.http.friends()`), chấm online, "gần {PLACE}",
nút **Nhắn** (mở kênh DM trong chat: `net.social.dmOpen(fno)` + `chat.setChannels`), **Bỏ kết bạn** (xác nhận). Mục **Mã kết bạn trao tay**:
"Tạo mã" (hiện mã to + đồng hồ 10 phút) và ô "Nhập mã". Menu người chơi (chạm tên / danh sách quanh đây) thêm **Mời trà đá 🍵** (ẩn khi
`!caps.teaInvite`). Thẻ lời mời đến: "{NAME} mời bạn một cốc trà đá 🍵 — kết bạn nhé?" [Nhận lời] [Để sau] + hàng nút nhỏ [Chặn] [Báo cáo]
(Chặn = `ACTION BLOCK_PLAYER` theo netId người mời; Báo cáo = `REPORT` netId người mời), tự đóng sau 60 s. Mỗi dòng bạn bè và khung tin riêng
có [Chặn] (`net.social.http.block(fno)`, xác nhận `frBlockAsk`) và khung tin riêng có [Báo cáo] trên từng dòng (`REPORT {targetNetId 0,
chatRef}`). Thẻ **Mức tin cậy** trong tab Bạn bè: mức hiện tại, điều cần để lên mức sau (từ `EVENT TRUST`), một dòng giải thích. Mục **Cài đặt
riêng tư**: "Cho bạn bè thấy khu tôi đang ở" (ẩn với dưới 16), "Cho bạn bè thấy khi tôi đang chơi", "Nhận lời mời trà đá" (gửi
`setPrefs`), "Ẩn cử chỉ của người lạ" (chỉ client: `localStorage hp3d.hideStrangerEmotes`, mặc định tắt; bật → `ra.setEmoteFilter(netId →
là bạn)` — so tên hiển thị của netId với danh sách bạn). **Nhập mã của người lớn (409 `friend_confirm`):** hiện thẻ `frAdultTitle` +
`frAdultBody` với [`frAdultOk`] (gửi lại `redeem(code, {confirm: true})`) và [Huỷ]; KHÔNG tự xác nhận.
**Chuỗi i18n:** `frTab` "Bạn bè" / "Friends" · `frEmpty` "Chưa có bạn nào. Mời ai đó một cốc trà đá 🍵 để kết bạn nhé!" / "No friends yet. Offer
someone an iced tea 🍵 to make a friend!" · `frOnline` "Đang trong thành phố" / "In the city" · `frOffline` "Không trực tuyến" / "Offline" ·
`frNear` "gần {PLACE}" / "near {PLACE}" · `frMsg` "Nhắn" / "Message" · `frRemove` "Bỏ kết bạn" / "Unfriend" · `frRemoveAsk` "Bỏ kết bạn với {NAME}?" /
"Unfriend {NAME}?" · `frCodeTitle` "Mã kết bạn trao tay" / "Hand-over friend code" · `frCodeNote` "Chỉ đưa mã này cho người bạn quen ngoài đời
(bạn cùng lớp, anh chị em, bố mẹ). Mã dùng một lần và hết hạn sau 10 phút." / "Only give this code to someone you know in real life
(classmate, sibling, parent). It works once and expires in 10 minutes." · `frCodeMake` "Tạo mã" / "Make a code" · `frCodeEnter` "Nhập mã của
bạn mình" / "Enter your friend's code" · `frCodeOk` "Đã kết bạn với {NAME}!" / "You and {NAME} are now friends!" · `frShowArea` "Cho bạn bè thấy khu tôi
đang ở" / "Let friends see which area I'm in" · `frCameOnline` "{NAME} vừa vào thành phố." / "{NAME} just arrived in the city." ·
`mpErr_friend_code_invalid` "Mã không đúng hoặc đã hết hạn." / "That code is wrong or has expired." · `mpErr_friend_limit` "Danh sách bạn bè
đã đầy." / "Your friends list is full." · `mpErr_friend_exists` "Hai bạn đã là bạn bè rồi." / "You are already friends." · `mpErr_friend_denied`
"Chưa kết bạn được với tài khoản này." / "You can't add this account as a friend." · `teaInvite` "Mời trà đá 🍵" / "Offer iced tea 🍵" ·
`frBlock` "Chặn" / "Block" · `frReport` "Báo cáo" / "Report" · `frBlockAsk` "Chặn {NAME}? Hai bạn sẽ không còn là bạn bè và không thấy tin
của nhau nữa." / "Block {NAME}? You will stop being friends and won't see each other's messages." · `frShowOnline` "Cho bạn bè thấy khi tôi đang
chơi" / "Let friends see when I'm playing" · `frTeaPref` "Nhận lời mời trà đá" / "Receive iced-tea offers" · `frHideEmotes` "Ẩn cử chỉ của người
lạ" / "Hide gestures from strangers" · `frPrivacy` "Cài đặt riêng tư" / "Privacy settings" · `frAdultTitle` "Đây là tài khoản người lớn" /
"This is an adult's account" · `frAdultBody` "Chỉ kết bạn nếu bạn biết người này ngoài đời (bố mẹ, anh chị, thầy cô). Nếu một người lạ đưa mã
hoặc xin mã của bạn, đừng nhập và hãy kể với người lớn bạn tin." / "Only add them if you know this person in real life (parent, older
sibling, teacher). If a stranger gives you a code or asks for yours, don't use it and tell an adult you trust." · `frAdultOk` "Tôi biết người
này ngoài đời" / "I know this person in real life" · `frCancel` "Huỷ" / "Cancel" ·
`teaSent` "Đã mời {NAME} một cốc trà đá." / "You offered {NAME} an iced tea." · `teaIncoming` "{NAME} mời bạn một cốc trà đá 🍵 — kết bạn nhé?" /
"{NAME} offers you an iced tea 🍵 — be friends?" · `teaAccept` "Nhận lời" / "Accept" · `teaLater` "Để sau" / "Maybe later" · `teaAccepted` "Cụng ly!
Bạn và {NAME} đã là bạn bè." / "Cheers! You and {NAME} are now friends." · `teaDeclined` "{NAME} hẹn bạn dịp khác nhé." / "{NAME} says maybe another
time." · `teaExpired` "Lời mời trà đá đã hết hạn." / "The iced-tea offer expired." · `teaDenied` "Lời mời chưa gửi được." / "The offer
couldn't be sent." · `dmPresetOnly` "Bạn nhắn bằng câu nói nhanh." / "You can message with quick phrases." · `dmNotAllowed` "Hai bạn chưa nhắn
tin riêng được với nhau." / "You two can't send private messages yet." · `trustTitle` "Mức tin cậy" / "Trust level" · `trustLevel_0` "Mới đến" /
"Newcomer" · `trustLevel_1` "Người quen" / "Familiar face" · `trustLevel_2` "Người phố" / "Local" · `trustNow` "Bạn đang ở mức: {LEVEL}." / "Your level:
{LEVEL}." · `trustNext` "Để lên mức {LEVEL}: chơi thêm khoảng {MIN} phút và chờ thêm khoảng {HOURS} giờ, không vi phạm." / "To reach {LEVEL}: play about {MIN} more
minutes and wait about {HOURS} more hours, with no violations." · `trustMax` "Bạn đã mở đầy đủ tính năng trò chuyện." / "You have unlocked all chat
features." · `trustAgeNote` "Gõ chữ tự do dành cho người từ 16 tuổi. Bạn vẫn dùng được câu nói nhanh, cử chỉ, mời trà đá và nhắn bạn bè bằng
câu nói nhanh." / "Free typing is for ages 16 and up. You can still use quick phrases, gestures, iced-tea offers and quick-phrase messages to
friends." · `trustHelp` "Người mới dùng câu nói nhanh và cử chỉ. Chơi vui vẻ, không vi phạm, bạn sẽ mở dần: mời trà đá kết bạn, nhắn bạn bè,
trò chuyện ở ghế đá, rồi gõ chữ với mọi người quanh đây (từ 16 tuổi)." / "Newcomers use quick phrases and gestures. Play nicely with no
violations and you unlock, step by step: iced-tea friend offers, messages to friends, bench chats, then typing to everyone nearby (16+)."

### D1-20 — Link "gặp tôi ở đây" + mở link + cài như app (F1, M)
**Tệp:** `js/ui/share.js` (mới), `js/ui/install.js` (mới; phần thuần `installMode` xuất được mà không cần DOM), `css/share.css`,
`tests/net/share_install.test.mjs` (mới).
**`installMode({ ua, standalone, hasPrompt, installed, maxTouchPoints = 0 })`** → `'installed'` (standalone hoặc installed) | `'prompt'`
(hasPrompt) | `'ios-hint'` (Safari trên iPhone/iPad, không phải CriOS/FxiOS/EdgiOS, không standalone; iPad = UA có `iPad`, HOẶC UA có
`Macintosh` + `Safari` mà `maxTouchPoints > 1` — iPadOS 13+ giả UA máy Mac) | `'none'`. Hàm `isIOS({ua, maxTouchPoints})` cùng luật, dùng
để KHÔNG gọi fullscreen/khoá xoay/`navigator.vibrate` (D1-23 import).
**Share:** nút 📍 (`#btnShare` có sẵn từ D1-2) → hộp: 16+ online: "Link đưa bạn bè tới đúng chỗ bạn đang đứng…" + [Tạo link]; dưới 16/NULL
(hoặc 16+ chọn "Hẹn ở khu công cộng"): chọn 1 trong 8 khu (`SPAWNS[].name`, KHÔNG chọn sẵn khu nào — trẻ phải tự chọn) → [Tạo link] (luôn gửi
`place`). Kết quả: ô link chỉ đọc + [Sao chép] + [Gửi…] (`navigator.share` nếu có, chữ `shareText`, KHÔNG biệt danh). Mục **Link của tôi**
(`meetMine`): loại, khu, hết hạn + [Huỷ link] (`meetRevoke`). Chơi một mình/không máy chủ: chỉ link khu tĩnh `#khu=<id>`.
**Mở link:** D1-13 đọc hash và vào (§3 D1-13); D1-20 chỉ: màn tiêu đề hiện "Bạn được rủ tới: {PLACE}" (từ `meetResolve`); sau
`net.social.on('joined')` với `spawnHint.id === 'meet_ignored'` → câu `meetIgnored`; chơi một mình → dịch chuyển tới điểm KHU của link (`ctx.place`;
link chính xác cũng chỉ về khu — §2.7: `GET /v1/meet/:code` không trả toạ độ). `#khu=` → như link khu. Link lỗi/hết hạn → `mpErr_meet_not_found`,
vào như thường. Sau `joined` (hoặc sau khi dịch chuyển một mình): `history.replaceState` xoá hash (tải lại không dịch chuyển lần nữa).
**Cài như app:** §0.1. Nút "📲 Cài Hải Phòng 3D" (mode `'prompt'`), hướng dẫn iPhone một lần (`'ios-hint'`), nút "⛶ Toàn màn hình" chỉ
Android/máy có `requestFullscreen` và không phải iPhone.
**Chuỗi i18n:** `shareBtn` "📍 Gặp tôi ở đây" / "📍 Meet me here" · `shareTitle` "Rủ bạn tới gặp" / "Invite a friend to meet you" · `shareExact` "Link
đưa bạn bè tới đúng chỗ bạn đang đứng trong game. Link hết hạn sau 2 giờ." / "The link brings friends to the exact spot where you are standing
in the game. It expires in 2 hours." · `shareAreaMinor` "Để giữ an toàn, link của bạn chỉ dẫn tới một khu công cộng. Hãy chọn nơi hẹn:" / "To
keep you safe, your link only leads to a public area. Choose a meeting place:" · `shareAreaPick` "Hẹn ở khu công cộng" / "Meet at a public
place" · `shareMake` "Tạo link" / "Create link" · `shareCopy` "Sao chép" / "Copy" · `shareCopied` "Đã chép link!" / "Link copied!" · `shareSend`
"Gửi…" / "Send…" · `shareText` "Gặp mình ở {PLACE} trong Hải Phòng 3D nhé!" / "Meet me at {PLACE} in Hải Phòng 3D!" · `meetMine` "Link hẹn của tôi" / "My meeting links" · `meetRevoke` "Huỷ link" / "Cancel link" · `meetRevoked` "Đã huỷ link."
/ "Link cancelled." · `meetIgnored` "Link này dẫn tới chỗ đứng của một người chưa kết bạn với bạn nên không dùng được. Bạn vào thành phố như bình
thường." / "This link leads to the spot of someone who isn't your friend, so it can't be used. You'll enter the city as usual." · `shareSolo` "Đang chơi một mình nên
chỉ tạo được link tới khu công cộng." / "Playing solo, so you can only link to a public place." · `inviteBanner` "Bạn được rủ tới: {PLACE}" / "You've
been invited to: {PLACE}" · `inviteGo` "Tới đó" / "Go there" · `mpErr_meet_not_found` "Link hẹn đã hết hạn hoặc không còn dùng được." / "This meeting
link has expired or no longer works." · `mpErr_bad_place` "Nơi hẹn không hợp lệ." / "That meeting place isn't valid." · `mpErr_not_in_world`
"Bạn cần đang ở trong thành phố để tạo link đúng chỗ." / "You need to be in the city to link your exact spot." · `installBtn` "📲 Cài Hải Phòng
3D" / "📲 Install Hải Phòng 3D" · `installIosTitle` "Thêm vào màn hình chính" / "Add to Home Screen" · `installIosBody` "Trên iPhone: chạm nút
Chia sẻ ở thanh dưới của Safari, rồi chọn \"Thêm vào MH chính\". Lần sau mở game như một ứng dụng." / "On iPhone: tap the Share button in
Safari's bottom bar, then choose \"Add to Home Screen\". Next time the game opens like an app." · `installIosOk` "Đã hiểu" / "Got it" ·
`fullscreenBtn` "⛶ Toàn màn hình" / "⛶ Full screen".

### D1-21 — Ghế đá phía client (F1, S)
**Tệp:** `js/ui/bench.js` (mới), `css/bench.css`.
**Hành vi:** `addInteraction`: trong 2,5 m chỗ ngồi trống gần nhất (`nearestBench`) → mục `{kind: 'bench', label: t('ctxSit')}`; chạy →
online: `net.social.action(SIT, i+1, seat)` (OK mới ngồi; BUSY → `benchBusy`); một mình: ngồi luôn. Ngồi: `setPose` đặt nhân vật đúng chỗ
ngồi, `player.sit(true)`; mục tương tác đổi thành `{kind: 'stand'}`; phím di chuyển/joystick hoặc nút "Đứng dậy" → STAND. Ngồi online: chat
có thêm kênh "Ghế đá" (`chat.setChannels`), mặc định chọn kênh ghế khi `freeHere`; dòng giải thích `benchFree` / `benchPreset`.
**Chuỗi i18n:** `benchTitle` "Ghế đá trò chuyện" / "Chat bench" · `benchFree` "Ở ghế đá này, những người đủ mức tin cậy có thể gõ chữ với
nhau." / "On this bench, people with enough trust can type to each other." · `benchPreset` "Ở ghế đá, bạn dùng câu nói nhanh." / "On the bench
you use quick phrases." · `benchJoined` "{NAME} ngồi xuống cạnh bạn." / "{NAME} sat down next to you." · `benchBusy` "Chỗ này có người ngồi rồi." /
"Someone is already sitting here."

### D1-22 — VL-A tích hợp xe (F1, M)
**Tệp:** `js/vehicles.js`, `tests/net/vehicles_feel.test.mjs` (mới: phần thuần — xem dưới).
**Hành vi:** mỗi xe giữ `v.feel = createFeel(...)`; `update()` tính `accel`, `hF/hR` (`groundHeight` + `probe.at().top` − `probe.pothole()`
tại hai bánh), gọi `stepFeel`, dùng `yawRate` cho xe máy (thay công thức lái cũ ở `v ≥ minLeanSpeed`; dưới đó trộn như §3 D1-3), kẹp phanh
bằng `brakeMax` khi ướt. **Hướng hình (§2.11):** `v.mesh.rotation.order = 'YXZ'`; `v.mesh.rotation.set(pitch, heading, lean)` — KHÔNG
`rotateZ` thêm; `heave` cộng vào `v.pos.y` (người lái đi theo; vẫn trong `Y_TOL` của máy chủ — `|heave|` ≤ 0,1 m), KHÔNG cộng riêng vào
`mesh.position`. Công khai `v.pitch`, `v.lean`, `v.heave`, `v.feel` (rpm/gear/shift/slip/bump cho D1-23). Thuyền: thay hình sin cũ bằng
`stepFeel(boat)` (pitch/roll/heave; thuyền dùng `rotation.set(pitch, heading, roll)` cùng thứ tự YXZ), `open` = `riverFactor` hoặc khoảng cách tới
cửa sông. Xích lô: nghiêng ≈ 0, chúi nhẹ. Môi trường: `export function setVehicleEnv({ wet, probe })` (D1-23 gọi mỗi khung; mặc định `wet 0`,
`probe` tự tạo từ `ROADS_DT` lần đầu dùng). Xuất thuần `export function vehicleEuler(pitch, heading, lean) → { order: 'YXZ', x, y, z }` để test.
**Test riêng (`vehicles_feel.test.mjs`, dùng `three` của repo như các test client khác — nếu node không nạp được three thì tự nhân ma trận):**
ở `heading = π/2`, `pitch = −0,06` (chúi), `lean = 0`: điểm mũi xe `(0, 0, 1)` sau quay có `y < −0,05` và `|x|`-lệch ngang so với khi
`pitch = 0` ≤ 0,01 (chúi là chúi, không thành nghiêng ngang); `lean = −0,4`, `pitch = 0`: mũi xe vẫn nằm ngang (`|y| < 1e-6`).
**Không đổi:** tốc độ tối đa, `blockedAt`, va chạm, cầu, giới hạn vùng chơi, `seatY/seatZ`, API `createVehicles` (thêm trường không bỏ trường).
Người lái: main.js (D1-2) đọc `v.pitch/v.lean` và theo `v.pos` — D1-22 KHÔNG sửa main.js.

### D1-23 — VL-A phản hồi: âm thanh, rung, camera, ổ gà (F1, M)
**Tệp:** `js/audio.js` (`export function setVehicleFeel(feel | null)` với `feel = { rpm, gear, shift, slip, bump }`; `updateAudio(dt, env)` của
main.js giữ NGUYÊN chữ ký — khi `env.engine ≥ 0` và đã có `feel` thì cao độ máy theo `rpm` từng số, tụt tiếng khi sang số, rít lốp = nhiễu
dải 2–3 kHz theo `slip`, tiếng "cộc" ngắn khi `bump > 0,25`; `feel = null` → đúng hành vi cũ; `export function stats()` → `{ engHz, squeal,
thuds }` cho QA), `js/vehfx.js` (mới: `on('frame')` — đọc xe đang lái, gọi `setVehicleEnv({wet: net.social.wetness()})`, gọi
`audio.setVehicleFeel(v.feel)` (xuống xe → `null`), rung `navigator.vibrate(15–35 ms)` khi `bump > 0,25` (tối đa 4 lần/s, chỉ khi
`input.isTouch`, bật `hp3d.vibrate` (mặc định bật) và `!isIOS(...)` của `js/ui/install.js`), `on('camera')`: FOV cơ sở + tối đa +8° theo tốc
độ xe máy > 8 m/s, trả về FOV cơ sở khi xuống xe), `js/potholes.js` (mới: 1 InstancedMesh ≤ 64 vệt ổ gà quanh người chơi trong 60 m từ
`probe.potholesNear`, cập nhật 2 lần/s, đĩa dẹt màu nhựa sẫm + viền, `polygonOffset`, không đổ bóng; TIER ≤ 1 trần 32 vệt),
`tests/net/audio_feel.test.mjs` (mới, nếu `audio.js` nạp được trong node với `AudioContext` giả: `updateAudio` khi `setVehicleFeel(null)` cho
cùng tham số âm thanh như trước; nếu không nạp được → ghi `specGaps`, Playwright P11.4 thay).
**Chuỗi i18n:** `setVibrate` "Rung khi xe xóc" / "Vibrate on bumps".

### D1-24 — Tư thế cử chỉ của người khác trong shader kit (F1 k = 2, M) — SAU khi `dot1` + sóng hình ảnh 7 đã gộp vào `dot3`
**Nhánh:** `dot1b` cắt từ `dot3` (luật 3). **Tệp:** `js/models_kit.js` (vertex shader người: kênh tư thế theo instance cho 8 dáng tay/người cơ
bản: giơ tay vẫy, vỗ tay, cúi, chỉ, hai tay giơ, tay chống cằm, ngồi xổm, nhún), `js/net/remote_avatars.js` (ghi kênh tư thế từ `ra.emote`).
**Ràng buộc cứng:** 0 chương trình shader mới, 0 draw call mới; giao thông (`traffic.js`) truyền kênh = 0 → ảnh `tools/tour.mjs` của giao thông
GIỐNG điểm ảnh (sai khác ≤ 0,1 % điểm ảnh, Opus so); perf ±0 ngoài sai số. Không đạt → giữ bong bóng D1-18, bỏ WP.

### D1-25 — Trang quản trị (F1, S–M)
**Tệp:** `server/src/admin/index.js`, `server/admin/admin.js`, `server/admin/index.html`, `server/admin/admin.css`.
Danh sách người chơi: cột "Mức tin cậy" (0/1/2 + lý do), trang người chơi: đặt/bỏ **trần mức** (ghi `admin_audit`, áp ngay qua bus `trust:cap`),
số bạn bè + số bạn dưới 16 (KHÔNG hiện danh sách bạn trừ khi mở báo cáo liên quan), cờ **"người lớn có ≥ 3 bạn dưới 16"** (từ D1-9), số lời
mời trà đá bị ma trận tuổi chặn hôm nay (`friends.matrixBlocked()`), link hẹn đang mở (loại, khu, hết hạn — KHÔNG hiện toạ độ) + nút thu hồi.
Bảng tổng: số báo cáo đang mở (cặp có bằng chứng) so với `TRUST_BACKLOG_OPEN_MAX` ("van tải đang bật" khi vượt); **công tắc từng tính năng**
`SOCIAL_TEA` / `SOCIAL_CODES` / `SOCIAL_DM` / `SOCIAL_BENCH_CHAT` / `MEET_LINKS` bật/tắt lúc chạy (`trust.setSwitch`, ghi `admin_audit`, như
`CHAT_FREE_TEXT` của D0-13).

### D1-26 — Tài liệu cuối đợt (F1, S)
**Tệp:** `KNOWLEDGE.md` (§8d MỚI "Đợt 1" + dòng nhật ký §10), `docs/multiplayer/SERVER.md` (mã §2.1, API §2.7, WS §2.8, cấu hình §2.6,
bảng §2.5), `docs/multiplayer/VAN_HANH.md` (chủ dự án: trần mức, van tải, thu hồi link, ý nghĩa 3 mức, công tắc từng tính năng, cờ người lớn
nhiều bạn nhỏ, cảnh báo `minor_friends`/`tea_matrix`), `docs/multiplayer/GAMEDESIGN.md` (ghi chú 21/10 ở §4.1–§4.3 trỏ về spec này: 3 mức,
ma trận kết bạn, luật nhận chữ), `privacy.html` (thêm: danh sách bạn bè, mã kết bạn (10 phút), link hẹn (2 giờ / 7 ngày; dưới 16 không có toạ
độ; tự huỷ được), tin riêng lưu 14 ngày như chat, trang phục nhập vai, ẩn trạng thái online, và việc GIỮ báo cáo + bằng chứng của tài khoản
đang bị báo cáo khi tài khoản đó xin xoá — luật 11).

---

## 4. Kiểm thử chấp nhận (mù, ngoài repo)

`C:/Users/Admin/hp-world-work/dot1/acceptance/*.test.mjs`, chạy (trong thư mục đó): `node --test --test-concurrency=1 a*.test.mjs`
(env `DOT1_WT` = worktree cần kiểm, mặc định `C:/Users/Admin/hp-world-work/dot1/wt`). Test máy chủ tự bật máy chủ thử (PGlite trong RAM, cổng
ngẫu nhiên, cấu hình MẶC ĐỊNH thật trừ mã mời); test DeepSeek/mạng ngoài: không có (mọi `fetch` của client được giả lập). Mốc trượt ghi ở
`acceptance/BASELINE.md`. Bước trình duyệt: `acceptance/PLAYWRIGHT.md` (Opus chạy dưới `tools/qa/gpulock.mjs`, cả 1280×720 và 390×844/844×390).

| Tệp | WP | Kiểm gì |
|---|---|---|
| `a1_trust_pure.test.mjs` | D1-1 | `trustFor` từng bước + biên + đóng khi rác + chế tài đang hiệu lực + van tải ghế đá; `canFriendByTea/Code`, `canDm`, `canFreeDm`, `teaInviteAllowed`, `readsFree`, `capsBits` |
| `a2_shared_data.test.mjs` | D1-1, D1-5, D1-17a | mã giao thức mới; 24 cử chỉ đúng bảng; trang phục/đồ cầm đúng bảng (không đồng phục học sinh), không màu hãng/từ cấm/thương hiệu; `withRoleplay`; bộ dò mã trao tay của `textfilter`; 16 ghế (+ địa danh); dữ liệu hoạt ảnh 24 cử chỉ |
| `a3_trust_server.test.mjs` | D1-6a, D1-6b, D1-7 | EVENT TRUST sau CAPS; mức 0/1/2 + CHAT_MODE; lọc người nhận (kể cả client cũ chưa CAPS); bí danh CHAT_FREE_* (dev/test và production); vắng 60 ngày qua đường làm mới token; van tải (cặp có bằng chứng; ghế đá); không CAPS = không EVENT mới; chế tài tự động hết hạn không kéo mức; báo cáo câu soạn sẵn không khoá ai; hạ nhóm tuổi giữa phiên; công tắc từng tính năng |
| `a4_friends.test.mjs` | D1-9 | trà đá (OK/DENIED/TOO_FAR/RATE/từ chối/hết hạn; ma trận tuổi và tắt nhận lời mời = "câm", không làm lộ tuổi; `16-17` mời nhỏ hơn cần mức 2); mã trao tay (xác nhận người lớn, trần bạn nhỏ, chế tài); bỏ bạn; chặn → bỏ bạn (cả `/v1/friends/block`); hạ nhóm tuổi gỡ tình bạn trà đá; xoá tài khoản kéo theo; hiện diện + khu ẩn với dưới 16 + ẩn online; ADDED khi nhập mã |
| `a5_dm.test.mjs` | D1-12, D1-7 | DM giữa bạn; NOT_FRIEND/OFFLINE/DM_DENIED/PRESET_ONLY/PERSONAL_INFO; người lớn ↔ trẻ (cả 16–17) qua mã chỉ câu soạn sẵn; mã trao tay trong chat bị chặn; chat_log (`x/z` NULL); báo cáo DM + ngữ cảnh không lộ tin riêng người khác; tiếp quản không CAPS → OFFLINE; bạn bị chế tài giữa chừng |
| `a6_bench.test.mjs` | D1-10 | SIT/BUSY/TOO_FAR; kênh BENCH chỉ tới người ngồi cùng; chữ tự do cần mức 1 + 16+; NOT_SEATED; STAND; rời ghế bằng STATE; tiếp quản + CAPS → SEATED lại |
| `a7_emote_roleplay.test.mjs` | D1-8 | EMOTE 40 m, INVALID/RATE, chặn, shadow; `doze` khi ngồi; OUTFIT/PROP → EVENT LOOK + ENTER b4/b7 + CSDL |
| `a8_meet.test.mjs` | D1-11 | exact (16+, online) / area (dưới 16, NULL: BẮT BUỘC chọn khu) / 409 / 400 / 404 hết hạn, bị ban; CSDL không toạ độ cho area; GET không bao giờ trả toạ độ; ai được dùng link chính xác (`meet_ignored`); link của tôi + huỷ; join với `place` |
| `a9_vehfeel.test.mjs` | D1-3, D1-4 | nghiêng dẫn lái + lái nghịch, trần nghiêng/ướt, `slip` khi ướt/phanh quá bám, chúi/ngóc, nhún bó vỉa, số + rpm, thuyền, tất định, chi phí; roadprobe |
| `a10_client_pure.test.mjs` | D1-2, D1-14, D1-15, D1-16, D1-20 | `gamehooks`, `touchmath` (vùng HUD), `ime` (cờ soạn, 229), `WHEEL_SECTORS`, `installMode` (iPadOS) |
| `a11_client_api.test.mjs` | D1-2, D1-13, D1-20 | `js/net/social.js` với fetch giả (chặn, prefs, xác nhận, link của tôi), `parseInvite/shareUrl`, `session.join({meet, place})`, khoá i18n Đợt 1 (vi đủ dấu + en, chỗ trống `{NAME}`…, không `{N}`) |
| `jsbudget.mjs` (script, không phải test) | luật 9 | số KB gzip JS mới so với `dot0` — Opus chạy sau mỗi sóng có client |

---

## 5. Ngoài phạm vi Đợt 1 (đã xếp lịch)
- Cử chỉ đôi (bắt tay, nắm tay dẫn đường) — cân nhắc lại sau thử kín, chỉ giữa bạn bè; hộp thư tin riêng ngoại tuyến; nhóm (party) — GĐ4.
- Mã phụ huynh / mở chat cho dưới 16 — cần luật sư (nghiên cứu §3.4). Người kiểm duyệt tình nguyện + quyền khoá chat 1 giờ — NT-3.
- Hình mưa, đường ngập, gió (VL-G); giao thông NPC kiểu phố Việt (VL-F); xe người khác nghiêng/mượt (VL-H, Đợt 2 — dùng lại `vehfeel.js`).
- Ragdoll ngã xe, Rapier (VL-B); xe ga CVT riêng + nhiều kiểu xe (cần kinh tế xe, GĐ3); bằng lái.
- Nhập vai lớp 2 (nghề có lương) và lớp 3 (tình nguyện viên phường) — GĐ3/GĐ5. Trang phục KHÔNG bao giờ kèm quyền hạn.
- Chế độ "Chỉnh bố cục" HUD (UI-3), năm phút đầu dạy bằng chơi (UI-2), đổi phím trên PC, web push.
- Font Be Vietnam Pro trong atlas canvas bảng tên (`nametags.js`) — đo lại atlas, để riêng.
- Kênh dự phòng "Kênh 2/3" + "Theo bạn" (Đợt 2).

---

## 6. Chi phí DeepSeek và công sức Opus (ước, 21/10/2026)

**Số thực Đợt 0 làm gốc** (`hp-world-work/dot0/runs/*.json`): F4 cỡ M ≈ $0,14–0,25/WP (ds_bestof k = 2), F4 cỡ S ≈ $0,07, F1 cỡ S ≈ $0,05–0,06.
| Nhóm | WP | Ước lượt đầu |
|---|---|---|
| F4 (7 WP: D1-1, D1-6b, D1-7, D1-9, D1-10, D1-11, D1-12) | an toàn trẻ em / chống lách | ≈ $1,9 (D1-9, D1-11 to hơn sau phản biện) |
| F1 k = 2 (D1-3, D1-17a, D1-24) | cảm giác lái, tư thế | ≈ $0,6 |
| F1 (18 WP còn lại, gồm D1-6a, D1-17b) | client, dữ liệu, tài liệu | ≈ $1,9 |
| Vòng sửa (≤ 2/WP; giả định một nửa số WP cần 1 vòng ≈ 60 % chi phí lượt đầu) | | ≈ $1,2 |
| `ds_understand`/`ds_exam` chuẩn bị đề, dư phòng | | ≈ $0,5 |
| **Tổng** | | **≈ $5,5–7** (giá thấp điểm); trần dừng $10 |
Tổng > $1 → MỌI lượt DeepSeek chạy qua `node tools/ai/ds_offpeak.mjs run -- <lệnh>` (cao điểm 01–04 và 06–10 UTC thứ Hai–Sáu). Trong giờ cao
điểm Opus làm phần không cần DeepSeek: đọc diff, kiểm thử chấp nhận, Playwright/perf (dưới khoá GPU), gộp sóng.
**Opus (người kiểm):** F4 ≈ 45–60 phút/WP (đọc 2 diff + chấm + sửa nhỏ), F1 ≈ 20–30 phút/WP, 6 lần đo perf 2 GPU + Playwright theo sóng
≈ 45 phút/lần, gộp 7 sóng ≈ 20 phút/sóng → **≈ 22–25 giờ Opus**, lịch ≈ 2–3 tuần (7 sóng, mỗi sóng 1–2 khung thấp điểm) — trong khung
5–7 tuần nghiên cứu §4.1 đã tính cho cả người.

## 7. Câu hỏi mở cho chủ dự án (không chặn việc bắt đầu; mặc định = như spec)
1. **Luật nhận chữ:** người dưới 16 KHÔNG thấy chữ tự do của ai (chỉ câu soạn sẵn + cử chỉ). Mặc định: áp dụng. (Chặt hơn quyết định 21/10
   một bậc — quyết định chỉ nói về GÕ; Opus chọn chặn cả ĐỌC vì an toàn mặc định.)
2. **Ngưỡng mức 2** (72 giờ + 120 phút + sạch 14 ngày) và mức 1 (24 giờ + 60 phút + sạch 7 ngày): chỉnh được bằng cấu hình, không cần sửa mã.
3. **Ổ gà có hình** trên ngõ/phố nhỏ (không trên phố chính): đồng ý thêm vệt ổ gà vào hình thành phố?
4. **Chỗ đặt 16 ghế đá/bàn trà đá:** anh có góc quán trà đá/ghế đá cụ thể muốn dùng (ảnh tự chụp) không? Mặc định D1-5 tự chọn theo ảnh pano
   đối chiếu nội bộ, chỉ đặt đồ thủ tục chung (không chép biển hiệu/quán thật).
5. **Tin riêng ngoại tuyến** (để lại lời nhắn khi bạn không online): Đợt 1 KHÔNG làm (an toàn hơn). Có cần ở đợt sau không?
6. **D0-15 (xoá tài khoản) — giữ bằng chứng:** tài khoản đang bị báo cáo (hoặc có chế tài trong 90 ngày) xin xoá → GIỮ báo cáo + dòng chat
   làm bằng chứng + chế tài dưới dạng "bia mộ" ẩn danh tới khi xử lý xong và qua hạn giữ, còn lại xoá ngay (luật 11). Mặc định: áp dụng, ghi
   rõ trên trang chính sách. (Không giữ thì kẻ dụ dỗ tự xoá tài khoản là mất hết bằng chứng, kể cả tin đã gửi cho trẻ.) Spec D0-15 cần chốt
   đúng hợp đồng này.
7. Sau khi gộp Đợt 1, kiểm thử chấp nhận Đợt 0 `a6` #1 (người báo cáo 14–15 nghe chữ tự do của người lớn) phải đổi người báo cáo sang 16–17
   (Opus sửa test của Đợt 0, ghi ở BASELINE).
8. **Độ bám khi vào cua (VL-A):** mô hình nghiêng mới giới hạn gia tốc ngang ≈ 7 m/s² (hôm nay 14 m/s² — "hơi game"): ở 16 m/s bán kính cua
   nhỏ nhất từ ~18 m thành ~36 m, phải giảm ga/phanh trước khúc cua (đúng cảm giác xe thật, ăn khớp với "chúi đầu khi phanh"). Mặc định:
   giữ 0,62 rad (≈ 36°) cho thử kín, chỉnh một hằng số `leanMax` nếu người thử kêu khó lái (0,75 rad → ≈ 9 m/s², bán kính ~28 m).
9. **Người lớn kết bạn với trẻ qua mã:** tối đa 5 bạn dưới 18 cho mỗi tài khoản 18+, cảnh báo anh khi một người lớn có bạn dưới 16 thứ 3.
   Mặc định: 5 / 3 (đủ cho bố mẹ, anh chị, thầy cô dạy kèm; chặn người phát mã hàng loạt). Chỉnh bằng `SOCIAL_CODE_MINOR_FRIENDS_MAX`.
10. **Đồng phục học sinh:** bỏ khỏi tủ đồ (thay bằng "Đồ tập thể dục") và cấm vĩnh viễn trang phục gợi đồng phục học sinh — vì thẻ vai "Học
    sinh" giúp kẻ xấu nhận ra trẻ em và giúp người lớn giả làm học sinh. Mặc định: áp dụng.


## Quyết định của chủ dự án (21/10/2026)
Chủ dự án DUYỆT CẢ 6 điểm theo đề xuất: (1) ngưỡng thang tin cậy mức 1 = 24 giờ + 60 phút + 7 ngày sạch, mức 2 = 72 giờ + 120 phút + 14 ngày sạch (cấu hình được); (2) dưới 16 tuổi KHÔNG ĐỌC được chữ tự do của bất kỳ ai; (3) xoá tài khoản đang bị báo cáo/phạt 90 ngày: giữ báo cáo + bằng chứng + hình phạt ẩn danh tới khi xử lý xong, phần khác xoá ngay, ghi trên trang chính sách; (4) người lớn tối đa 5 bạn dưới 18, cảnh báo khi có bạn dưới 16 thứ 3; (5) bán kính cua tối thiểu ở tốc độ tối đa ~36 m (nới về ~28 m nếu người thử kêu khó); (6) vệt ổ gà chỉ ở ngõ/phố nhỏ.

**22/10/2026 — chủ dự án CHỐT "Chặn":** bộ dò mã chuyển tài khoản GIỮ chặn các trường hợp "lv99 boss" (chat) và biệt danh ghép "HaiPhong99" như spec §3 D1-1 dòng ~712. KHÔNG nới luật để cho lọt các dạng này; người phản biện/sửa KHÔNG coi đây là lỗi. (Bản sao trong repo `docs/multiplayer/DOT1_SPEC.md` đồng bộ dòng này khi gộp dot1 vào dot3.)
