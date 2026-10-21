# ĐỢT 0 — Tuân thủ + an toàn trẻ em (spec giao việc, 21/10/2026)

**Người viết:** Opus (người viết spec, KHÔNG cài đặt). **Người làm:** DeepSeek qua `tools/ai/ds_cc.mjs` (theo `docs/ai/PHOI_HOP.md`).
**Người kiểm:** Opus, bằng kiểm thử chấp nhận viết MÙ nằm NGOÀI repo (`C:/Users/Admin/hp-world-work/dot0/acceptance/`, biến môi
trường `DOT0_WT` trỏ tới worktree). Fixer KHÔNG được đọc thư mục đó.
**Nhánh:** `dot0` (tách từ `dot3`, worktree `C:/Users/Admin/hp-world-work/dot0/wt`).

Quyết định gốc (đã duyệt, không bàn lại): `docs/research/NGHIEN_CUU_LOI_CHOI_2026-10.md` §0, §4.1 hàng "0. Ngay bây giờ", §4.2 mục 14–16;
`docs/multiplayer/GAMEDESIGN.md` §4.1, §4.7 (ghi chú 21/10); `KNOWLEDGE.md` §8c ("LỆCH QUYẾT ĐỊNH 21/10/2026").

---

## 0. Luật chung cho mọi gói việc (đọc trước khi làm bất kỳ WP nào)

1. **Máy chủ là trọng tài.** Tuổi, giờ chơi, chế độ chat, quyền gửi chữ tự do: máy chủ tự tính từ CSDL và đồng hồ của nó. Client chỉ hiển thị.
   KHÔNG bao giờ tin số liệu client gửi lên (tuổi trong JWT, giờ máy người chơi, "tôi đã chơi bao lâu").
2. **Không đụng các tệp đang được sóng hình ảnh 6 sửa:** `js/citygen.js`, `js/herokit*.js`, `js/facade_atlas.js`, `js/world.js`, mọi shader,
   `tools/gen_herokit.mjs`, `js/assets.js`. Cũng KHÔNG sửa `js/main.js` và `js/vehicles.js` (xung đột Đợt 3, nghiên cứu §4.1). Không WP nào dưới
   đây cần các tệp đó; nếu thấy cần → DỪNG, ghi vào `specGaps`.
3. **Không bao giờ đọc/sửa `server/data/`, `.env*`, khoá.** Bộ lọc mới viết bằng MÃ trong `js/shared/textfilter.js` (bộ dò), không thêm dòng vào
   `server/data/filter/*.txt`. Fixture test để ở `server/test/fixtures/`.
4. **Tương thích ngược:** `PROTO_VERSION` giữ nguyên **1** (không đổi bố cục byte nào; chỉ thêm giá trị mã mới cho EVENT/CHAT_CODE/KICK_REASON).
   Client cũ đang chạy ngoài kia bỏ qua EVENT lạ (`net.js onEvent default: return`) và coi `CLOSE.KICKED` là "không nối lại".
   **Thứ tự triển khai:** client (Pages) TRƯỚC, máy chủ SAU (client mới gửi thêm `ageBand` — máy chủ cũ bỏ qua trường lạ).
5. **Mọi chữ cho người chơi:** tiếng Việt tự nhiên, đủ dấu; có bản tiếng Anh trong `js/i18n.js`. Không tên thương hiệu thật trong nội dung game.
   Mọi nội dung tự viết (quy tắc bản quyền trong `CLAUDE.md`). Biểu tượng PNG phải TỰ VẼ bằng hình vector (KHÔNG chụp/vẽ lại glyph emoji 🌺 —
   hình emoji là tác phẩm của hãng font).
6. **Test cũ phải xanh.** Mốc trước khi làm (21/10, `npm test` trong `server/`): **234 test, 232 đạt, 1 trượt, 1 bỏ qua**. Test trượt sẵn là
   `SO-9: every owner script keeps its window open…` (`server/ops/sua-docker.ps1`, không liên quan Đợt 0). Không được thêm trượt mới.
   Được phép SỬA HELPER test (`server/test/core_util.mjs`, `server/bots/lib/bot.mjs`) cho khớp giao thức mới (ví dụ thêm `ageBand`) — không được
   sửa giá trị kỳ vọng của test cũ để che lỗi.
7. **Dữ liệu tối thiểu:** chỉ lưu NHÓM TUỔI. Không lưu ngày sinh, năm sinh, số điện thoại, ảnh. Cột `accounts.birth_year` có sẵn từ 001 —
   KHÔNG BAO GIỜ ghi vào (để NULL; xoá cột ở đợt sau khi có luật sư).
8. Mỗi WP ≤ ~6 tệp sửa, xong trong một lần `ds_cc`. Cuối mỗi WP: chạy `npm test` trong `server/` (≈ 5 phút) + test riêng của WP.
9. Có kiến thức/kỹ thuật mới → cập nhật `KNOWLEDGE.md` §8c trong cùng commit (WP cuối D0-14 gom phần tài liệu, các WP khác ghi 1–3 dòng).

### 0.1 Quyết định thiết kế Opus chốt cho Đợt 0 (có lý do)

| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Khách (guest) không khai tuổi | Tài khoản **chưa có nhóm tuổi** (mọi tài khoản cũ trước Đợt 0, `age_band IS NULL`) được coi là **dưới 18 và dưới 16**: 60 phút/ngày + chỉ câu soạn sẵn, cho tới khi khai. Tài khoản MỚI bắt buộc khai (không khai → 400). | An toàn nhất mà không chặn người cũ: khai muộn chỉ mở ra, không bao giờ hạ an toàn. |
| Khách đã khai 18+ | Áp như khai (không giới hạn 60 phút). | Trong thử kín MỌI tài khoản đều là khách; xác thực bằng Google/OTP cũng không chứng minh tuổi. Coi mọi khách là < 18 sẽ áp 60 phút cho người lớn được mời mà không thêm an toàn thật (khai gian vẫn dễ). Thay vào đó: **chỉ được HẠ nhóm tuổi**, muốn nâng phải nhờ chủ dự án (trang quản trị). Đây là thiện chí, chưa phải tuân thủ (nghiên cứu §3.7). |
| Ngưỡng gõ chữ tự do (tạm thời, trước thang tin cậy Đợt 1) | Nhóm 16–17 hoặc 18+ **VÀ** tài khoản ≥ 24 giờ tuổi **VÀ** ≥ 60 phút chơi tích luỹ **VÀ** không có chế tài mute/shadow/ban (chưa thu hồi) bắt đầu trong 7 ngày qua **VÀ** công tắc máy chủ `CHAT_FREE_TEXT` bật. Mọi người còn lại: 44 câu soạn sẵn (gồm 6 câu cử chỉ). | 24 giờ chặn "vào là dụ dỗ ngay" đêm đầu; 60 phút = đúng một ngày chơi của người 16–17, nên họ mở chữ từ ngày thứ 2. Số là hằng cấu hình, Đợt 1 thay bằng thang. |
| Hết 60 phút | Máy chủ gửi `EVENT PLAYTIME[OVER]` rồi `SYS KICK(KICK_REASON.PLAYTIME=8)` + đóng `4009` sau 3 s; `/v1/join` trả 403 `playtime_over` tới 0 giờ (giờ Việt Nam). Vị trí được lưu; không mất gì. | Client cũ đã hiểu `CLOSE.KICKED` = thôi nối lại → tương thích ngược mà không đổi giao thức. |
| Ranh giới ngày | Nửa đêm **UTC+7 cố định** (Việt Nam không có giờ mùa hè), đồng hồ MÁY CHỦ. Người đang chơi lúc 0 giờ chơi tiếp với quỹ 60 phút của ngày mới (phần sau 0 giờ tính cho ngày mới). Người đã hết giờ hôm trước vào lại được từ 0 giờ. | Khớp `persist.js vnDay`. Đồng hồ máy người chơi không bao giờ tham gia → lệch giờ client vô hại. |
| Nhật ký chat | `chat_log` giữ **14 ngày** (trước 30). Ngữ cảnh trong báo cáo: báo cáo đã xử lý mất ngữ cảnh sau **30 ngày**; MỌI báo cáo (kể cả đang mở) mất ngữ cảnh sau **90 ngày**; báo cáo bỏ qua bị xoá sau 90 ngày; báo cáo đã xử lý (chỉ còn siêu dữ liệu) bị xoá sau **365 ngày**. `playtime_daily` giữ **30 ngày**. *(Vòng sửa 1, 22/10: `reporter_ip` của mọi báo cáo xoá sau **30 ngày**; báo cáo còn mở bị xoá sau **365 ngày**; `CHAT_LOG_DAYS` lớn hơn 14 bị kẹp về 14.)* | Báo cáo tự chụp 20 dòng ngữ cảnh lúc báo cáo, nên nhật ký thô chỉ cần cho báo cáo đến muộn (trẻ kể với bố mẹ sau vài ngày) — 14 ngày = 2 lần chủ dự án duyệt hằng tuần. Luật 91/2025/QH15 + NĐ 13/2023: thời hạn rõ, ngắn nhất đủ dùng; báo cáo mở trước đây giữ VÔ HẠN. |
| Leo thang báo cáo, đêm đầu | Báo cáo có bằng chứng từ tài khoản MỚI (< 1 ngày / < 30 phút chơi) nay **được tính**; chỉ cần ≥ 3 người báo cáo khác nhau (khác tài khoản VÀ khác IP công cộng) có bằng chứng trong 10 phút. Nếu không có ai trong số đó là người báo cáo tin cậy → chỉ bậc 1 (khoá chat 10 phút), không leo thang thêm. Mọi lần tự khoá đánh dấu `escalated` → lên đầu hàng chờ quản trị + báo Telegram. | Hại của khoá nhầm 10 phút rất nhỏ; hại của để kẻ dụ dỗ nói tiếp đêm đầu rất lớn. Bằng chứng + IP khác nhau + mã mời chặn phần lớn sybil. |

---

## 1. Danh sách gói việc và thứ tự

| WP | Việc | Cách | Cỡ | Phụ thuộc | Tệp test chấp nhận |
|---|---|---|---|---|---|
| D0-1 | Bộ lọc: địa chỉ nhà, tên trường, lỗ hổng tên mạng xã hội (chat + biệt danh) | **F4** | M | — | `a1_filter_personal.test.mjs` |
| D0-2 | Mã dùng chung: `js/shared/safety.js`, `js/shared/quickchat.js` (44 câu), mã mới trong `protocol.js` | **F4** | S | — | `a2_shared.test.mjs` |
| D0-3 | Nhóm tuổi phía máy chủ: migration 040, `/v1/auth/guest` bắt buộc `ageBand`, `POST /v1/account/age`, chặn dưới 12 | **F4** | M | D0-2 | `a3_age.test.mjs` |
| D0-4 | Đồng hồ giờ chơi 60 phút/ngày cho dưới 18 + nhắc 30 phút + hết giờ "về nhà nghỉ" | **F4** | M | D0-2, D0-3 | `a4_playtime.test.mjs` |
| D0-5 | Cổng chat tạm thời: chữ tự do chỉ 16+ đủ điều kiện, còn lại câu soạn sẵn; mã `PRESET_ONLY`/`PERSONAL_INFO`; `EVENT CHAT_MODE` | **F4** | M | D0-1, D0-2, D0-3 | `a5_chatgate.test.mjs` |
| D0-6 | Leo thang báo cáo (lỗ hổng đêm đầu) + hạn xoá nhật ký | **F4** | S–M | D0-5 (cùng `chat/index.js`) | `a6_reports_retention.test.mjs` |
| D0-7 | Công tắc mua bán giữa người chơi (`TRADE_P2P`, mặc định tắt) + luật toạ độ dưới 16 | F1 | XS | D0-5 (cùng `gateway.js`) | `a7_trade.test.mjs` |
| D0-8 | Client: màn khai tuổi, chặn dưới 12, thông báo giờ chơi, mã lỗi mới | F1 | M | D0-2…D0-4 (giao thức) | `a8_client_api.test.mjs` (phần session + i18n) |
| D0-9 | Client: bảng câu soạn sẵn trong khung chat, hiển thị chế độ chat | F1 | M | D0-8 (cùng `net.js`, `i18n.js`, CSS) | `a8_client_api.test.mjs` (phần i18n chat) |
| D0-10 | Vỏ như app: safe-area + font Be Vietnam Pro tự host | F1 | S | — | `a10_shell.test.mjs` |
| D0-11 | Biểu tượng PNG tự vẽ + manifest + apple-touch-icon | F1 | S | D0-10 (cùng `index.html`) | `a10_shell.test.mjs` |
| D0-12 | Phát hiện vòng lặp tải lại (iOS) + trang "Chính sách dữ liệu" | F1 | S–M | D0-11 (cùng `index.html`) | `a10_shell.test.mjs` |
| D0-13 | Trang quản trị: cột nhóm tuổi, giờ chơi hôm nay, đặt lại nhóm tuổi, công tắc chữ tự do, báo cáo `escalated` lên đầu | F1 | S | D0-3, D0-4, D0-6 | (Opus kiểm tay + `a6`) |
| D0-14 | Tài liệu cuối đợt: `KNOWLEDGE.md` §8c (bỏ dòng "LỆCH QUYẾT ĐỊNH" khi đã khớp), `SERVER.md` (giao thức + cấu hình mới), `VAN_HANH.md` (khoá cấu hình cho chủ dự án) — gồm cả D0-15 | F1 | S | tất cả | — (Opus đọc) |
| D0-15 | Nút "Yêu cầu xoá tài khoản" trong game → hàng chờ ở trang quản trị → xoá/ẩn danh dữ liệu cá nhân (quyết định chủ dự án 21/10, thêm sau khi viết spec). Hai phần chạy song song: **D0-15S** máy chủ + trang quản trị, **D0-15C** client + `privacy.html` | **F4** | M | D0-3, D0-6, D0-12, D0-13 | `a15_delete_request.test.mjs` |

**Sóng chạy song song (không đụng tệp nhau):** Sóng A = D0-1 ∥ D0-2 ∥ D0-10. Sóng B = D0-3 ∥ D0-11. Sóng C = D0-4 ∥ D0-12. Sóng D = D0-5.
Sóng E = D0-6 ∥ D0-8. Sóng F = D0-7 ∥ D0-9 ∥ D0-13. Sóng F2 = D0-15 (D0-15S ∥ D0-15C). Sóng G = D0-14. Gộp theo thứ tự WP; mỗi lần gộp
chạy `npm test` + kiểm thử chấp nhận.

**Kích cỡ:** XS < 50 dòng, S 50–200, M 200–500.
**F4** = Opus spec này + kiểm thử chấp nhận mù, `ds_bestof --diverse --k 2` (F1 ∥ F1+spec), Opus đọc CẢ HAI diff (an toàn trẻ em / chống lách).
**F1** = DeepSeek một mình với đoạn WP dưới đây làm đề; Opus vẫn chạy kiểm thử chấp nhận và đọc diff.

---

## 2. Hợp đồng dùng chung (mọi WP và mọi test bám đúng tên này)

### 2.1 `js/shared/protocol.js` — chỉ THÊM (D0-2)
```js
// giữ nguyên: PROTO_VERSION = 1
CHAT_CODE.PRESET_ONLY   = 9    // tài khoản đang ở chế độ câu soạn sẵn gửi chữ tự do
CHAT_CODE.PERSONAL_INFO = 10   // bị chặn vì thông tin cá nhân: số điện thoại, link, tên MXH, địa chỉ nhà, tên trường
EVENT.PLAYTIME  = 8            // args [PLAYTIME_KIND, usedMinToday, limitMin (0 = không giới hạn), minutesUntilReset]
EVENT.CHAT_MODE = 9            // args [CHAT_MODE, CHAT_MODE_REASON, waitMin (0 nếu không áp dụng)]
KICK_REASON.PLAYTIME = 8       // hết giờ chơi hôm nay
export const PLAYTIME_KIND    = Object.freeze({ REMINDER: 1, WARN: 2, OVER: 3 });
export const CHAT_MODE        = Object.freeze({ PRESET: 0, FREE: 1 });
export const CHAT_MODE_REASON = Object.freeze({ NONE: 0, AGE: 1, NEW_ACCOUNT: 2, PLAY_TIME: 3, SANCTION: 4, SWITCH_OFF: 5, UNKNOWN_AGE: 6 });
API_ERR.AGE_BAND_REQUIRED = 'age_band_required'; API_ERR.BAD_AGE_BAND = 'bad_age_band';
API_ERR.AGE_BLOCKED = 'age_blocked'; API_ERR.AGE_CHANGE_DENIED = 'age_change_denied'; API_ERR.PLAYTIME_OVER = 'playtime_over';
```
Các object hiện có đang `Object.freeze` → sửa ngay trong khai báo (thêm khoá), không gán sau.

### 2.2 `js/shared/safety.js` — MỚI (D0-2). ESM thuần, không DOM, không three, chỉ import `./protocol.js`.
```js
export const AGE_BANDS = Object.freeze(['u12', '12-13', '14-15', '16-17', '18+']);   // thứ tự tăng dần
export function isAgeBand(v)               // → true chỉ với 5 chuỗi trên (đúng chính tả, kiểu string)
export function isMinor(band)              // → band !== '18+'   (null/undefined/lạ → true)
export function canPlay(band)              // → band !== 'u12'   (null = tài khoản cũ chưa khai → true, bị hạn chế)
export function canShareExactLocation(band)// → band === '16-17' || band === '18+'  (null → false)
export function canChangeAgeBand(from, to) // → isAgeBand(to) && (from == null || AGE_BANDS.indexOf(to) <= AGE_BANDS.indexOf(from))
export function dailyLimitS(band, minorDailyS) // → '18+': Infinity; 'u12': 0; còn lại (kể cả null): minorDailyS
export function vnDayKey(ms)               // → 'YYYY-MM-DD' theo UTC+7 cố định. vnDayKey(Date.UTC(2026,9,21,16,59,59)) = '2026-10-21'; +1 s = '2026-10-22'
export function msUntilVnMidnight(ms)      // → số ms tới 0 giờ UTC+7 kế tiếp, trong (0, 86_400_000]; đúng 0 giờ → 86_400_000
export function chatModeFor(p, nowMs)      // → { mode: CHAT_MODE.*, reason: CHAT_MODE_REASON.*, waitS: number ≥ 0 }
//   p = { band, accountCreatedMs, playSeconds, lastSanctionMs (0/undefined = chưa từng), freeTextEnabled,
//         minPlayS, minAccountAgeS, cleanDays }
//   Thứ tự xét (lý do ĐẦU TIÊN khớp thắng):
//     1. !freeTextEnabled                              → PRESET, SWITCH_OFF, waitS 0
//     2. band == null                                  → PRESET, UNKNOWN_AGE, 0
//     3. band ∉ {'16-17','18+'}                        → PRESET, AGE, 0
//     4. lastSanctionMs > nowMs − cleanDays·86400e3    → PRESET, SANCTION, waitS = giây còn lại tới hết cửa sổ sạch
//     5. nowMs − accountCreatedMs < minAccountAgeS·1e3 → PRESET, NEW_ACCOUNT, waitS = max(tuổi TK còn thiếu, giờ chơi còn thiếu)
//     6. playSeconds < minPlayS                        → PRESET, PLAY_TIME, waitS = minPlayS − playSeconds
//     7. còn lại                                       → FREE, NONE, 0
```
Biên: `minPlayS = 0` và `minAccountAgeS = 0` → bước 5–6 không bao giờ chặn. `waitS` làm tròn lên giây nguyên.

### 2.3 `js/shared/quickchat.js` — MỚI (D0-2). ESM thuần, không import gì.
```js
export const QUICK_PHRASES = Object.freeze([ Object.freeze({ id: 1, vi: 'Xin chào!', en: 'Hello!' }), … ]);  // đúng 44 mục, id 1..44 liên tục
export function presetId(text)   // → id nếu String(text).normalize('NFC').trim().replace(/\s+/g, ' ') === vi của một mục; ngược lại 0
export function phraseText(id, lang = 'vi')  // → chuỗi vi/en của mục; id lạ → ''
```
Danh sách (CHÉP NGUYÊN VĂN, không thêm bớt; đã kiểm qua bộ lọc hiện tại: 44/44 `pass`; không câu nào hỏi tuổi, nhà, trường, ảnh, số điện thoại,
mạng xã hội, hẹn ngoài đời):

| id | vi | en |
|---|---|---|
| 1 | Xin chào! | Hello! |
| 2 | Chào cả nhà! | Hi everyone! |
| 3 | Rất vui được gặp bạn! | Nice to meet you! |
| 4 | Tạm biệt nhé! | Bye for now! |
| 5 | Hẹn gặp lại! | See you again! |
| 6 | Cảm ơn bạn! | Thank you! |
| 7 | Không có gì đâu! | You're welcome! |
| 8 | Xin lỗi nhé! | Sorry! |
| 9 | Đi cùng không? | Want to come along? |
| 10 | Theo mình nào! | Follow me! |
| 11 | Chờ mình chút! | Wait for me! |
| 12 | Mình tới ngay! | On my way! |
| 13 | Đi thôi! | Let's go! |
| 14 | Mình đi trước nhé! | I'll go ahead! |
| 15 | Đi chậm thôi! | Slow down! |
| 16 | Lên xe đi! | Hop on! |
| 17 | Đói quá, đi ăn đi! | So hungry, let's eat! |
| 18 | Trà đá không? | Iced tea? |
| 19 | Bánh đa cua ngon lắm! | The crab noodle soup is great! |
| 20 | Món này ngon ghê! | This is delicious! |
| 21 | Đẹp quá! | So beautiful! |
| 22 | Hay quá! | Awesome! |
| 23 | Vui ghê! | This is fun! |
| 24 | Ồ, thật à? | Oh, really? |
| 25 | Haha! | Haha! |
| 26 | Đồng ý! | Agreed! |
| 27 | Không, cảm ơn. | No, thanks. |
| 28 | Để lúc khác nhé. | Maybe later. |
| 29 | Cẩn thận xe! | Watch out for traffic! |
| 30 | Trời sắp mưa rồi! | It's about to rain! |
| 31 | Đi xem Nhà hát lớn không? | Want to see the Opera House? |
| 32 | Đi dạo hồ Tam Bạc không? | A walk by Tam Bạc Lake? |
| 33 | Ra bờ sông Cấm hóng gió không? | Some fresh air by the Cấm River? |
| 34 | Đi chợ Sắt không? | Go to Sắt Market? |
| 35 | Bạn cần giúp không? | Need a hand? |
| 36 | Giúp mình với! | Help me, please! |
| 37 | Mình bị lạc rồi! | I'm lost! |
| 38 | Đường này đi đâu vậy? | Where does this road go? |
| 39 | 👋 (vẫy tay) | 👋 (waves) |
| 40 | 🙇 (cúi chào) | 🙇 (bows) |
| 41 | 👏 (vỗ tay) | 👏 (claps) |
| 42 | 😄 (cười) | 😄 (laughs) |
| 43 | 👉 (chỉ đường) | 👉 (points the way) |
| 44 | 💃 (nhún nhảy) | 💃 (dances) |

Trên dây: client gửi C2S CHAT bình thường với `text = vi` của câu (KHÔNG đổi giao thức). Người nhận có giao diện tiếng Anh: client tra
`presetId(text)` và hiện `en` (D0-9). Câu cử chỉ 39–44 là chữ (chưa có hoạt ảnh — hoạt ảnh là Đợt 1).

### 2.4 Cấu hình máy chủ mới (`server/src/config.js`, nhóm `safety`, đọc bằng `g.*` như các khoá khác)
| Khoá env | Mặc định | Biên | Dùng ở | Ghi chú |
|---|---|---|---|---|
| `PLAYTIME_ENFORCE` | `true` | bool | D0-4 | công tắc của chủ dự án |
| `PLAYTIME_MINOR_DAILY_S` | `3600` | prod [600, 86400]; dev/test [1, 86400] | D0-4 | 60 phút mỗi game mỗi ngày |
| `PLAYTIME_REMINDER_S` | `1800` | prod [300, 86400]; dev/test [1, 86400] | D0-4 | nhắc sức khoẻ |
| `PLAYTIME_WARN_BEFORE_S` | `300` | [0, 3600] | D0-4 | báo "còn 5 phút" |
| `PLAYTIME_KICK_GRACE_MS` | `3000` | [0, 30000] | D0-4 | từ OVER tới khi đóng |
| `CHAT_FREE_TEXT` | `true` | bool | D0-5 | tắt = mọi người chỉ câu soạn sẵn (công tắc khẩn) |
| `CHAT_FREE_MIN_PLAY_S` | `3600` | [0, 864000] | D0-5 | |
| `CHAT_FREE_MIN_ACCOUNT_AGE_H` | `24` | [0, 720] | D0-5 | |
| `CHAT_FREE_CLEAN_DAYS` | `7` | [0, 90] | D0-5 | |
| `TRADE_P2P` | `false` | bool | D0-7 | Điều 57 NĐ 147: bật lại CHỈ khi luật sư cho phép |
| `CHAT_LOG_DAYS` | `14` | (đã có, đọc qua `extraEnv`) | D0-6 | đổi mặc định 30 → 14 (`POLICY.RETENTION_DAYS`); vòng sửa 1: giá trị > 14 bị kẹp về 14 (ghi log) |

Trong `config` đông cứng: `config.safety = { playtimeEnforce, minorDailyS, reminderS, warnBeforeS, kickGraceMs, chatFreeText, chatFreeMinPlayS,
chatFreeMinAccountAgeS, chatFreeCleanDays, tradeP2P }`. Giá trị prod ngoài biên → `loadConfig` ném lỗi như các khoá khác.
`server/test/core_util.mjs bootCore()` (helper của test CŨ) đặt thêm `CHAT_FREE_MIN_PLAY_S: '0', CHAT_FREE_MIN_ACCOUNT_AGE_H: '0'` để các test
chat cũ (gõ chữ tự do bằng tài khoản vừa tạo) giữ nguyên ý nghĩa. KHÔNG đặt các khoá đó trong `helpers/client.mjs bootTestServer` — kiểm thử
chấp nhận dùng mặc định thật.

### 2.5 Lược đồ CSDL — `server/src/db/migrations/040_dot0_safety.sql` (MỚI; dải 040–049 dành cho Đợt 0)
```sql
ALTER TABLE accounts ADD COLUMN age_band text CHECK (age_band IN ('u12','12-13','14-15','16-17','18+'));   -- NULL = chưa khai (tài khoản cũ)
ALTER TABLE accounts ADD COLUMN age_set_at timestamptz;
ALTER TABLE reports  ADD COLUMN reporter_trusted boolean NOT NULL DEFAULT false;
ALTER TABLE reports  ADD COLUMN escalated boolean NOT NULL DEFAULT false;
CREATE INDEX reports_escalated_idx ON reports (escalated, at) WHERE status = 'open';
```
Không sửa migration đã áp. Không backfill `age_band` (NULL có nghĩa).

### 2.6 HTTP API (D0-3, D0-4)
- `POST /v1/auth/guest {nickname, deviceId, inviteCode?, appearance?, ageBand}`
  - thiếu `ageBand` → 400 `{error:'age_band_required'}`; sai giá trị → 400 `{error:'bad_age_band'}`;
  - `'u12'` → 403 `{error:'age_blocked'}` và **không tạo gì**: không account, không character, không tiêu mã mời. Kiểm `ageBand` TRƯỚC
    giới hạn `guestDevice` và trước giao dịch CSDL.
  - thành công: như cũ, `account` có thêm `ageBand`. Mọi trường lạ khác trong body (vd. `birthYear`) bị BỎ QUA, không lưu.
- `account` JSON ở `/v1/auth/guest`, `/refresh`, `/recover` và `/v1/account/age`: `{id, kind, nickname, discriminator, displayName, ageBand}`
  (`ageBand` = chuỗi hoặc `null`).
- `POST /v1/account/age {accessToken, ageBand}` → 200 `{account}` | 400 `bad_age_band` | 401 `unauthorized` | 403 `age_change_denied`
  (nâng nhóm khi đã khai) | 403 `age_blocked` (đặt `'u12'`: VẪN lưu `'u12'`, rồi trả 403). Giới hạn tốc độ theo tài khoản (5/giờ).
  Đổi nhóm có hiệu lực ở lần vào sau (phiên đang chạy giữ chế độ cũ cho tới khi vào lại) — trừ khi HẠ: phiên đang chạy áp ngay.
- `POST /v1/join`: `age_band = 'u12'` → 403 `{error:'age_blocked'}`; dưới 18 (kể cả NULL) đã hết giờ hôm nay → 403
  `{error:'playtime_over', retryAfterS, resetAt}` (`retryAfterS` = `ceil(msUntilVnMidnight/1000)`, `resetAt` = ISO của 0 giờ VN kế tiếp).
  Thứ tự: proto → token → banned → age_blocked → playtime_over → hàng chờ.

### 2.7 WebSocket (D0-4, D0-5, D0-7)
- Sau READY (và sau RESUMED): máy chủ gửi `EVENT CHAT_MODE [mode, reason, waitMin]` một lần; gửi lại MỖI KHI chế độ đổi
  (kiểm ở mỗi tin chat và ít nhất 60 s/lần; mute/hết mute qua bus `sanction`).
- Nhắc giờ: mỗi khi số giây chơi HÔM NAY vượt qua k × `PLAYTIME_REMINDER_S` (k = 1, 2, …): `EVENT PLAYTIME [REMINDER, usedMin, limitMin, resetMin]`
  cho MỌI tài khoản (người lớn `limitMin = 0`). Dưới 18: khi còn ≤ `PLAYTIME_WARN_BEFORE_S`: một lần `EVENT PLAYTIME [WARN, …]`.
  Hết giờ: `EVENT PLAYTIME [OVER, …]`, sau `PLAYTIME_KICK_GRACE_MS`: `SYS KICK(8)` + đóng `CLOSE.KICKED` (4009), phiên KẾT THÚC (không vào limbo,
  không RESUME được), vị trí được lưu. HELLO bằng vé xin trước khi hết giờ nhưng tới sau → cũng `SYS KICK(8)` + 4009.
- CHAT: tài khoản ở chế độ PRESET gửi chữ không khớp `presetId` → `EVENT CHAT_REJECTED [9, 0]`, không ai nhận. Nếu chữ đó có từ tự hại →
  VẪN gửi `EVENT SUPPORT_LINE` trước và vẫn vào báo cáo tự hại (đường `rejectSupport` sẵn có). Câu soạn sẵn đi qua đủ các cổng cũ (tốc độ,
  trùng lặp, bộ lọc, mute).
- Tin bị chặn mà MỌI lý do chặn thuộc {`phone`, `handle`, `url`, `address`, `school`} → `CHAT_REJECTED [10, 0]`; có thêm lý do tục/tình dục/
  thù ghét/lừa đảo → `[5, 0]` như cũ.
- `ACTION.GIVE` (13) khi `TRADE_P2P = false` → `ACTION_RESULT.DENIED` (4) (trước đây UNSUPPORTED). Bật → UNSUPPORTED (chưa cài).

---

## 3. Chi tiết từng gói việc

### D0-1 — Bộ lọc thông tin cá nhân (F4, M)
**Mục tiêu:** chặn địa chỉ nhà, tên trường, và các lỗ hổng tên mạng xã hội trong CHAT và BIỆT DANH, bắt nhầm thấp: nói về phố như một ĐỊA ĐIỂM
trong game phải qua ("đi ra Lạch Tray chơi").
**Tệp:** `js/shared/textfilter.js`; `server/test/fixtures/chat_ok.txt`, `chat_bad.txt` (thêm dòng); `server/test/safety_filter_personal.test.js` (mới);
cập nhật chú thích PUBLIC API đầu tệp + `server/data/filter/README.txt` KHÔNG sửa (Opus sửa sau nếu cần).
**Hợp đồng:**
- `analyzeChat/filterChat` thêm hai mã lý do: **`address`** và **`school`**, hành động `block` + `flag` (vào báo cáo bộ lọc gộp 10 phút sẵn có —
  chủ dự án thấy trẻ đang cố đưa địa chỉ). Mã cũ `phone`, `handle`, `url` giữ nguyên.
- `checkNickname` thêm lý do **`personal`** (địa chỉ / trường). Biệt danh là tên nền tảng MXH + tên ("Tiktok Lan", "Insta.Hoa") → `contact`.
- Bộ dò viết bằng mã (như `detectPhone`/`detectHandle`), chạy trên văn bản đã gập (bỏ dấu, teencode `k→c`, `z→d`…): không danh sách.
  Thời gian mỗi tin vẫn < 1 ms (test hiệu năng sẵn có trong `safety_filter.test.js`).
**Địa chỉ — chặn khi có ít nhất một dạng:**
1. `số nhà N` / `nhà số N` / `so nha N` / `nha so N` (N là số);
2. `ngõ|ngo|ngách|ngach|hẻm|hem|kiệt|kiet` + số (có thể sau dấu `:`), ví dụ "ngõ 45", "hem 3";
3. số dạng `N/M` (nhà trong ngõ, "12/3") đi với tên riêng hoặc từ chỉ đường;
4. ngữ cảnh "ở|tại|nhà|địa chỉ|đ/c|dc|đc" trong ≤ 3 từ TRƯỚC một số nhà + (từ chỉ đường `đường|phố|duong|pho` HOẶC tên riêng viết hoa
   HOẶC ≥ 2 từ tiếp theo không phải từ thời gian/số lượng) — "nhà mình ở số 12 Lạch Tray", "nha minh o so 12 lach tray";
5. `phòng|phong` + số + (`tòa|toa|tầng|tang|chung cư|chung cu|nhà|nha`) ("phòng 502 tòa B chung cư").
KHÔNG chặn: số không kèm ngữ cảnh nhà/đường ("còn 5 phút", "3 người", "giá 125.000", "đội mình số 1", "quán số 7", "bus số 12 đi Đồ Sơn",
"lên tầng 2 Nhà hát"), tên phố/khu không có số nhà ("đường Lạch Tray đông quá", "mình ở quận Lê Chân", "ngõ này tối quá", "ở ngõ chợ Sắt").
**Trường học — chặn khi có:**
1. bậc học `THCS|THPT|PTTH|PTCS|tiểu học|tieu hoc|mầm non|mam non|cấp 1|cấp 2|cấp 3|cap 1|cap 2|cap 3|c1|c2|c3` + ≥ 1 từ tên;
2. động từ `học|hoc|hc` + (`ở|tại|o`)? + `trường|truong|trg` + ≥ 1 từ tên ("mk hc truong ngo quyen");
3. `trường` viết thường (giữa câu) + tên riêng VIẾT HOA ("em học lớp 7 trường Trần Phú", "tớ học ở trường Lý Tự Trọng").
KHÔNG chặn: "quảng trường", "thị trường", "môi trường", "chiến trường", "trường hợp", "ra trường", "trường mình hôm nay nghỉ", tên người
"anh Trường", địa danh "Trường Sa", "Hoàng Sa", "học bài", "nghỉ học".
**Mạng xã hội — lỗ hổng phải bịt (hiện đang lọt):** `ins`/`insta` + từ giống id ("ins mình là lananh2010"); câu HỎI có tên nền tảng + `không|ko|k|hông|hok|chưa`
("bạn có zalo không", "có zalo ko") = rủ sang kênh ngoài; viết tách có dấu "za lô"; teencode "dzalo". KHÔNG chặn chỉ nhắc tên nền tảng mà không
rủ/không id: "mình xem tiktok thấy Hải Phòng đẹp lắm".
**Kiểm tự làm:** thêm ≥ 20 câu phải chặn vào `chat_bad.txt` và ≥ 25 câu phải qua vào `chat_ok.txt` (TỰ VIẾT câu mới, đừng chép câu của test chấp
nhận — Opus giữ bộ riêng); `npm test` (đặc biệt `safety_filter*.test.js`: precision/recall của corpus sẵn có không được tụt).
**Biên:** dấu chấm/gạch chen ("n.g.õ 4.5") nên bắt nếu rẻ, không bắt buộc. Tin dài > 140 ký tự vẫn `too_long` như cũ.

### D0-2 — Mã dùng chung (F4, S)
**Tệp:** `js/shared/protocol.js`, `js/shared/safety.js` (mới), `js/shared/quickchat.js` (mới), `server/test/shared_safety.test.js` (mới).
**Hợp đồng:** đúng §2.1–§2.3. `quickchat.js` KHÔNG import textfilter (client nạp nhẹ). Test riêng: mọi câu `vi` qua `analyzeChat` với
`action === 'pass'` và `flag === false`; 44 id liên tục; `presetId` chịu được khoảng trắng thừa và NFD.
**Lý do F4:** `chatModeFor` là chính sách an toàn trung tâm; sai thứ tự xét = trẻ gõ được chữ tự do.

### D0-3 — Nhóm tuổi phía máy chủ (F4, M)
**Tệp:** `server/src/db/migrations/040_dot0_safety.sql` (mới, §2.5), `server/src/api/auth.js`, `server/src/api/join.js`,
`server/src/game/persist.js` (`loadPlayer` trả thêm `account.age_band`, `account.created_at`), `server/test/core_util.mjs`
(`guest()` mặc định gửi `ageBand: '18+'` trừ khi `extra` ghi đè), `server/bots/lib/bot.mjs` (gửi `ageBand: '18+'`).
Route `POST /v1/account/age` đặt trong `auth.js` (cùng chỗ token).
**Hành vi:** §2.6. Thêm `age_set_at = now()` mỗi lần ghi. `issueAccess` KHÔNG đưa tuổi vào JWT (máy chủ luôn đọc CSDL lúc vào).
**Biên:** hai tab cùng gọi `/v1/account/age` → dùng `UPDATE … WHERE id = $1 AND (age_band IS NULL OR <hạ>)` một câu, không đọc-rồi-ghi.
`/recover` sang máy mới: nhóm tuổi đi theo tài khoản (không hỏi lại). Liên kết Google (GĐ2, chưa có route): "link, never merge" giữ nguyên id
tài khoản ⇒ nhóm tuổi, giờ chơi và lịch sử chế tài không đổi — ghi chú vào `linkIdentity`.
**UI strings:** không có (client ở D0-8).

### D0-4 — Đồng hồ giờ chơi (F4, M)
**Tệp:** `server/src/game/playtime.js` (mới, dịch vụ `'playtime'`), `server/src/main.js` (thêm `['game/playtime', playtime]` vào `FEATURES`, ngay
sau `game/session`), `server/src/config.js` (§2.4 phần PLAYTIME_*), `server/src/game/gateway.js` (kiểm lúc `admit`, gửi EVENT/KICK),
`server/src/api/join.js` (403 `playtime_over`), `server/test/playtime.test.js` (mới).
**Dịch vụ `'playtime'`** (tên công khai, test dùng):
```js
playtime.usedTodayS(accountId) → Promise<number>   // giây đã chơi HÔM NAY (VN) = playtime_daily(hôm nay) + phần chưa ghi của phiên đang chạy
playtime.blocked(accountId, band) → Promise<{ blocked: boolean, retryAfterS: number }>
playtime.purge() → Promise<number>                 // xoá playtime_daily cũ hơn 30 ngày; chạy mỗi 6 giờ + 10 s sau khởi động
```
**Hành vi:**
- Đếm: chỉ khi phiên `active` (như `sessions.sweep` hiện nay; limbo/đang dựng thế giới không tính). Bộ đếm theo TÀI KHOẢN + ngày VN, giữ trong RAM
  và cộng dồn với `playtime_daily` đọc lúc vào ⇒ thoát ra vào lại không reset; đổi máy (mã khôi phục) không reset.
- Mỗi giây (cùng nhịp `sessions.sweep`): với phiên dưới 18 (`isMinor(band)`, tính cả NULL): nếu `used ≥ limit − warnBefore` và chưa báo → WARN; nếu
  `used ≥ limit` → OVER + hẹn đá sau grace. Mọi phiên: vượt mốc k × reminderS → REMINDER.
- Qua 0 giờ VN khi đang chơi: bộ đếm ngày mới bắt đầu từ 0, cờ đã-báo WARN/REMINDER reset; gọi `sessions.flush()` một lần ngay sau 0 giờ để
  `playtime_daily` không dồn ≤ 30 s của hôm trước sang hôm sau (sai số còn ≤ 1 s).
- Lệch đồng hồ: chỉ dùng `Date.now()` của máy chủ. Máy chủ khởi động lại giữa chừng: đọc lại `playtime_daily` (mất ≤ 30 s chưa ghi — chấp nhận, ghi
  chú). `PLAYTIME_ENFORCE=false` → vẫn đếm + nhắc, không đá, không chặn join.
- Người lớn (`'18+'`): không giới hạn, vẫn nhận REMINDER.
- Hạn chế đã biết (ghi vào KNOWLEDGE): tuổi tự khai, tạo tài khoản thứ hai (cần mã mời mới) là lách được — thiện chí, chưa phải tuân thủ.
**UI strings:** client (D0-8).

### D0-5 — Cổng chat tạm thời (F4, M)
**Tệp:** `server/src/config.js` (§2.4 phần CHAT_FREE_*), `server/src/game/gateway.js` (tính `s.chatMode` lúc admit từ CSDL: band, created_at,
play_seconds, chế tài gần nhất; tính lại ở mỗi tin chat bằng `chatModeFor` + `s.playSeconds` đang chạy; gửi `EVENT CHAT_MODE`),
`server/src/game/session.js` (trường mới `chatMode = 'preset'` mặc định trong constructor = ĐÓNG khi chưa biết; `ageBand`, `accountCreatedMs`,
`lastSanctionMs`), `server/src/chat/index.js` (cưỡng chế + mã 10), `server/test/core_util.mjs` (`bootCore` §2.4), `server/test/chat_gate.test.js` (mới).
**Hợp đồng trong `chat.handle(session, …)`:** sau khi phân tích + cổng mute + rỗng + quá dài, TRƯỚC cổng tốc độ: nếu `session.chatMode === 'preset'`
và `presetId(text) === 0` → `rejectSupport(session, channel, f, 'preset_only', 'preset_only', CHAT_CODE.PRESET_ONLY, 0, t)`. Phiên KHÔNG có
trường `chatMode` (test đơn vị cũ dùng object trần) → hành vi cũ. Gateway luôn đặt trường này.
Ánh xạ mã chặn: `f.action === 'block'` và mọi lý do chặn ∈ {phone, handle, url, address, school} → `CHAT_CODE.PERSONAL_INFO`, ngược lại `BLOCKED`.
**Tin riêng (DM):** chưa có. LUẬT khi thêm (Đợt 1): chỉ giữa hai tài khoản đã kết bạn HAI CHIỀU; dưới 18 không nhận DM từ 18+ trừ mã kết bạn trao tay;
DM đi qua đủ cổng của `chat.handle` (bộ lọc, chế độ preset). Kênh khác SAY hiện vẫn bị từ chối `CHANNEL` (giữ nguyên).
**Biên:** mute thắng preset (tin bị mute trả `MUTED`). Chuyển FREE→PRESET giữa phiên (bị chế tài) có hiệu lực ngay tin kế tiếp. Bot thử tải: kịch bản
chat sạch đổi sang gửi câu trong `QUICK_PHRASES` (`server/bots/lib/phrases.mjs` CLEAN) — chỉ nếu `bots.test.js` đòi; nếu không, ghi `specGaps`.

### D0-6 — Leo thang báo cáo + hạn xoá nhật ký (F4, S–M)
**Tệp:** `server/src/chat/index.js`, `server/src/admin/index.js` (sắp xếp hàng chờ: `escalated DESC` đứng đầu ORDER BY hiện có),
`server/test/report_escalation.test.js` (mới). (Migration đã có ở D0-3.)
**Leo thang (`chat.report`):**
- `counts = evidence` (bỏ điều kiện tin cậy); ghi thêm `reporter_trusted = trusted` (định nghĩa tin cậy cũ giữ nguyên: ≥ 1 ngày + ≥ 30 phút chơi).
- Đếm người báo cáo khác nhau như cũ (`min(distinct account, distinct COALESCE(ip, account))`, cửa sổ 10 phút, `status <> 'dismissed'`, `counts`).
- Đạt ngưỡng 3 và đích chưa bị mute/shadow: nếu có ≥ 1 báo cáo được tính có `reporter_trusted` → `autoSanction` như cũ (thang, không bao giờ shadow);
  nếu KHÔNG → luôn bậc 1: `sanction({kind:'mute', ms: 10 phút, source:'auto_report'})` (không leo thang). Cả hai: `UPDATE reports SET escalated = true`
  cho mọi báo cáo được tính của đích trong cửa sổ, và `alerts.send('automute', …)` ghi rõ "người báo cáo mới" nếu không ai tin cậy.
- Giữ nguyên: báo cáo KHÔNG bằng chứng không bao giờ tính (test `SEC-2/SO-5` cũ phải xanh).
**Hạn xoá (`chat.purge(days = retentionDays)`):** `POLICY.RETENTION_DAYS = 14`; thêm `POLICY.RESOLVED_CONTEXT_DAYS = 30`, `POLICY.CONTEXT_MAX_DAYS = 90`,
`POLICY.ACTIONED_KEEP_DAYS = 365`. Thứ tự: xoá `chat_log` cũ hơn `days`; xoá ngữ cảnh báo cáo đã xử lý cũ hơn `max(days, RESOLVED_CONTEXT_DAYS)`;
xoá ngữ cảnh MỌI báo cáo (kể cả `open`) cũ hơn `CONTEXT_MAX_DAYS` (đặt `purged_at`); xoá báo cáo `dismissed` cũ hơn 90 ngày (như cũ); xoá báo cáo
`actioned` cũ hơn 365 ngày. `sanctions` giữ nguyên (không có chữ chat; cần cho thang). Test cũ `SEC-6` (gọi `purge(30)`) phải xanh.

### D0-7 — Công tắc mua bán + luật toạ độ (F1, XS)
**Tệp:** `server/src/config.js` (`TRADE_P2P`), `server/src/game/gateway.js` (`case ACTION.GIVE:` → DENIED khi tắt), `server/test/trade_switch.test.js`.
Ghi chú trong `GAMEDESIGN.md` §2.8: mã `TRADE_P2P`. **Toạ độ:** chưa có tính năng chia sẻ vị trí/link `#at=`. LUẬT khi thêm (Đợt 1, "link chia sẻ an
toàn"): máy chủ tạo link, `canShareExactLocation(band)` false → chỉ link tới khu công cộng gần nhất trong danh sách điểm xuất hiện (`js/shared/spawns.js`),
không toạ độ. Ghi luật này vào `GAMEDESIGN.md` §4.7 (1 dòng).

### D0-8 — Client: khai tuổi + giờ chơi (F1, M)
**Tệp:** `js/net/session.js`, `js/net/net.js`, `js/i18n.js`, `css/style.css`. (KHÔNG `js/main.js`.)
**API `session.js` (test dùng):** `session.guest(nickname, inviteCode, ageBand)` gửi `ageBand` trong body; `session.setAgeBand(ageBand)` →
`POST /v1/account/age {accessToken, ageBand}` → `{ok, account}` (lưu `account` mới vào kho) hoặc `{ok:false, error}`; `session.account.ageBand`.
**Màn khai tuổi:** khi bấm "Vào thành phố" mà chưa có tài khoản: sau ô biệt danh hiện hộp chọn 5 nút (không có nút mặc định được chọn sẵn, thứ tự từ
nhỏ tới lớn, chữ trung tính — không gợi ý "chọn lớn hơn để mở khoá"). Tài khoản cũ (`ageBand == null`) thấy hộp này một lần trước khi vào (gọi
`setAgeBand`). Chọn "Dưới 12 tuổi" → không gửi tạo tài khoản; hiện `ageBlocked`, ghi `localStorage hp3d.ageGate = {blockedAt}` và trong 24 giờ trên máy
này không hiện lại hộp khai tuổi (chỉ hiện lời nhắn + nút "Chơi một mình"). Máy chủ vẫn là nơi chặn thật.
**Giờ chơi:** `EVENT PLAYTIME` REMINDER → toast 6 s + dòng hệ thống chat (`ptReminder` hoặc `ptReminderMinor`); WARN → banner 8 s `ptWarn`; OVER → hộp phủ
`ptOver` (nút "Đã hiểu"), đặt `noRejoin`, lưu `localStorage hp3d.playtimeOver = resetAtMs`; tới khi qua mốc đó nút "Chơi một mình" bị khoá với lời
`ptSoloLocked` (thiện chí — chơi một mình cũng là chơi game này). `SYS KICK(8)` hiện `mpKick_8`. `/v1/join` 403 `playtime_over` / `age_blocked` →
`noRejoin`, hiện lời tương ứng, KHÔNG thử lại.
**Chuỗi i18n (khoá bắt buộc, cả `vi` và `en`; bản vi dưới đây là chuẩn, được chỉnh câu chữ nhưng giữ ý):**
- `ageTitle`: "Bạn bao nhiêu tuổi?"
- `ageNote`: "Chúng mình chỉ lưu nhóm tuổi để giữ an toàn cho mọi người, không lưu ngày sinh."
- `ageOpt_u12`: "Dưới 12 tuổi" · `ageOpt_12_13`: "12–13 tuổi" · `ageOpt_14_15`: "14–15 tuổi" · `ageOpt_16_17`: "16–17 tuổi" · `ageOpt_18`: "Từ 18 tuổi trở lên"
- `ageBlocked`: "Hải Phòng 3D dành cho người từ 12 tuổi trở lên. Cảm ơn bạn đã ghé thăm! Khi đủ 12 tuổi, bạn quay lại chơi cùng mọi người nhé."
- `mpErr_age_blocked`: = `ageBlocked`
- `mpErr_age_band_required`: "Bạn hãy chọn nhóm tuổi trước khi vào thành phố."
- `mpErr_playtime_over`: "Hôm nay bạn đã chơi đủ 60 phút rồi. Hẹn gặp lại bạn sau 0 giờ đêm nay nhé!"
- `mpErr_nick_personal`: "Biệt danh không được chứa địa chỉ nhà hay tên trường học."
- `mpKick_8`: " (hết giờ chơi hôm nay)"
- `ptReminder`: "Bạn đã chơi {M} phút hôm nay. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé."
- `ptReminderMinor`: "Bạn đã chơi {M} phút hôm nay, còn {R} phút. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé."
- `ptWarn`: "Còn {R} phút nữa là hết giờ chơi hôm nay. Bạn tìm chỗ dừng chân nhé!"
- `ptOver`: "Hôm nay bạn đã chơi đủ 60 phút. Nhân vật của bạn đã về nhà nghỉ ngơi, mọi thứ vẫn được giữ nguyên. Hẹn gặp lại sau 0 giờ đêm nay!"
- `ptSoloLocked`: "Hôm nay đã hết giờ chơi. Hẹn bạn ngày mai nhé!"
- `chatRej_9`: "Bạn đang dùng câu soạn sẵn. Chọn một câu trong bảng 💬 nhé."
- `chatRej_10`: "Để an toàn, đừng chia sẻ địa chỉ nhà, tên trường, số điện thoại hay tài khoản mạng xã hội trong game nhé."
**Kiểm:** `tools/qa/` có sẵn khung Playwright — Opus/Sonnet chụp hộp khai tuổi + hộp hết giờ ở 1280×720 và 390×844 dưới khoá GPU.

### D0-9 — Client: bảng câu soạn sẵn (F1, M)
**Tệp:** `js/ui/chat.js`, `js/net/net.js`, `js/i18n.js`, `css/style.css`.
**Hành vi:** nút 💬 mở lưới câu (44 câu, nhóm: Chào hỏi 1–8, Đi cùng 9–16, Ăn uống 17–20, Cảm xúc 21–30, Đi chơi 31–34, Giúp nhau 35–38, Cử chỉ 39–44),
chạm = gửi `vi`. Chế độ PRESET (theo `EVENT CHAT_MODE`, mặc định PRESET tới khi nhận event — đóng khi chưa biết): ẩn ô nhập chữ, hiện dòng giải thích theo
lý do. Chế độ FREE: ô nhập chữ + nút 💬 vẫn có. Nhận tin là câu soạn sẵn mà giao diện đang tiếng Anh → hiện `phraseText(id,'en')`. Nút ≥ 44 px, lưới
cuộn được trên điện thoại dọc, không che joystick (bài học "khung chat dưới joystick").
**Chuỗi i18n:** `chatPresetTitle` "Câu nói nhanh"; `chatGroup_1..7` (tên 7 nhóm trên); `chatMode_1` "Bạn dùng câu soạn sẵn vì nhóm tuổi của bạn — để giữ an toàn
cho mọi người."; `chatMode_2` "Tài khoản mới dùng câu soạn sẵn trong ngày đầu, sau đó có thể gõ chữ."; `chatMode_3` "Chơi thêm khoảng {M} phút nữa là bạn gõ
chữ được."; `chatMode_4` "Bạn tạm thời chỉ dùng câu soạn sẵn do vi phạm gần đây."; `chatMode_5` "Máy chủ đang tạm tắt gõ chữ, mọi người dùng câu soạn sẵn.";
`chatMode_6` "Hãy khai nhóm tuổi ở màn hình chính để dùng đầy đủ tính năng chat."

### D0-10 — Safe-area + font (F1, S)
**Tệp:** `index.html` (meta viewport thêm `viewport-fit=cover`), `css/style.css`, `assets/fonts/` (mới: woff2 + `OFL.txt`).
**Safe-area:** dùng `env(safe-area-inset-top|right|bottom|left)` (có `max(…, giá trị cũ)`) cho `#hud` (thanh trên, bản đồ nhỏ), `#touchControls`
(joystick trái, nút phải), `#chatBox`, `#titleScreen`, `#rotateHint`, hộp phủ. Không đổi bố cục máy tính (inset = 0).
**Font:** Be Vietnam Pro (SIL OFL 1.1 — được tự host, phải kèm `assets/fonts/OFL.txt` nguyên văn giấy phép + dòng bản quyền của font). Lấy từ gói npm
`@fontsource/be-vietnam-pro` (OFL) bản ghim phiên bản; chép woff2 các bộ `vietnamese`, `latin`, `latin-ext`, trọng lượng 400/600/700 (≤ 9 tệp).
`@font-face` mỗi tệp có `unicode-range` đúng bộ (vietnamese gồm `U+1EA0-1EF9`), `font-display: swap`. `body` và các ô nhập dùng
`"Be Vietnam Pro", "Segoe UI", system-ui, …`. **Không** gọi fonts.googleapis.com (tự host = không gửi IP trẻ em cho bên thứ ba, chạy được khi PWA ngoại tuyến).
Phạm vi: chữ HTML. Atlas canvas bảng tên (`js/net/nametags.js`) giữ nguyên ở Đợt 0 (đổi font ở đó phải đo lại atlas — Đợt 1).
**Màn tải có phần trăm:** ĐÃ CÓ (`js/boot.js`, Đợt 3 WP8) — không làm lại.

### D0-11 — Biểu tượng PNG (F1, S)
**Tệp:** `tools/gen_icons.mjs` (mới), `assets/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180), `manifest.json`,
`index.html` (`<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">`, favicon PNG 32 nếu muốn).
**Vẽ:** SVG viết tay trong `tools/gen_icons.mjs`: nền đỏ `#c62828`, bông phượng 5 cánh (cánh cam-đỏ, một cánh vàng có đốm như hoa phượng thật), nhị;
bản maskable giữ hình trong vòng tròn an toàn 80 %. Rasterize bằng Chrome headless qua công cụ sẵn có trong `tools/` (dưới khoá GPU `tools/qa/gpulock.mjs`)
hoặc thư viện PNG thuần JS — KHÔNG dùng emoji/font. Manifest: thêm 3 mục PNG (`192x192` any, `512x512` any, `512x512` maskable), giữ mục SVG cũ sau cùng
hoặc thay bằng SVG mới tự vẽ.

### D0-12 — Vòng lặp tải lại iOS + trang chính sách dữ liệu (F1, S–M)
**Tệp:** `js/reloadloop.js` (mới, thuần), `js/bootguard.js` (mới), `index.html`, `privacy.html` (mới).
**`js/reloadloop.js` (test dùng):**
```js
export const RELOAD_LOOP = Object.freeze({ MAX: 3, WINDOW_MS: 180000, STABLE_MS: 120000, KEY: 'hp3d.boots' });
export function recordBoot(starts, nowMs, opts = RELOAD_LOOP) // → { starts: number[], loop: boolean }
//   starts: mốc khởi động trước đó (ms, có thể rác/không phải mảng → coi như []); giữ các mốc trong (nowMs − WINDOW_MS, nowMs], thêm nowMs,
//   loop = (độ dài mới ≥ MAX). Không sửa mảng vào.
```
**`js/bootguard.js`:** module nhỏ, chạy đầu tiên: đọc `sessionStorage[KEY]` (try/catch), `recordBoot`, ghi lại; không lặp → `import('./main.js')`;
sau `STABLE_MS` chạy ổn thì xoá khoá. Lặp → KHÔNG nạp main.js, hiện hộp: "Trang bị tải lại nhiều lần, có thể máy đang thiếu bộ nhớ. Hãy đóng bớt tab
và ứng dụng khác rồi thử lại." với nút "Thử lại" (xoá khoá, nạp) và — chỉ khi chất lượng hiện không phải Nhẹ — nút "Dùng chất lượng Nhẹ" (đặt
`localStorage hp3d.quality = 'lite'`, cơ chế sẵn có của `js/device.js`, rồi nạp). Chất lượng vẫn chọn theo TIER; cảm ứng không liên quan.
`index.html`: thay `<script type="module" src="js/main.js">` bằng `<script type="module" src="js/bootguard.js">` (giữ importmap phía trước).
Kiểm: `tools/qa/mp2_c1_unit.mjs`, `tools/qa/clearance.mjs` (route `**/js/main.js` vẫn khớp vì URL không đổi), `tools/diag.mjs` chạy được.
**`privacy.html`** (tiếng Việt dễ hiểu, tự viết; liên kết từ màn tiêu đề và hộp khai tuổi): lưu gì (biệt danh, nhóm tuổi, giờ chơi theo ngày, vị trí nhân vật,
nhật ký chat, báo cáo, mã thiết bị ngẫu nhiên, IP rút gọn trong báo cáo); KHÔNG lưu gì (ngày sinh, số điện thoại, ảnh, email); giữ bao lâu (§0.1 bảng);
để làm gì; xoá tài khoản thế nào (liên hệ chủ dự án — ghi cách liên hệ do chủ dự án điền, để chỗ trống `[liên hệ]`); trẻ dưới 12 không được chơi; đây là
bản thử kín phi thương mại. **Đã thay (quyết định chủ dự án 21/10):** KHÔNG in email, điện thoại hay liên hệ công khai nào — xoá tài khoản CHỈ qua nút
"Yêu cầu xoá tài khoản" trong game (D0-15 nối nút và viết lại mục xoá tài khoản của trang).

### D0-13 — Trang quản trị (F1, S)
**Tệp:** `server/src/admin/index.js`, `server/admin/admin.js`, `server/admin/index.html`, `server/admin/admin.css`.
Danh sách người chơi: cột "Nhóm tuổi" (chưa khai = "chưa khai"), "Hôm nay" (phút, từ dịch vụ `playtime`). Trang người chơi: chủ dự án đặt nhóm tuổi bất kỳ
(ghi `admin_audit`), kể cả NÂNG. Bảng báo cáo: dấu "⚠ tự khoá" cho `escalated`, đứng đầu. Công tắc "Gõ chữ tự do" (ghi đè `CHAT_FREE_TEXT` lúc chạy, có
`admin_audit`, mất khi khởi động lại — ghi rõ trên trang).

### D0-14 — Tài liệu cuối đợt (F1, S)
**Tệp:** `KNOWLEDGE.md` (§8c + dòng nhật ký §10), `docs/multiplayer/SERVER.md` (mã giao thức §2.1, API §2.6–§2.7, cấu hình §2.4, hạn xoá §0.1),
`docs/multiplayer/VAN_HANH.md` (chủ dự án: cách tắt gõ chữ khẩn cấp, cách đặt lại nhóm tuổi, ý nghĩa "⚠ tự khoá", **cách xử lý hàng chờ "Xoá tài khoản"
của D0-15 và những gì còn lại sau khi xoá**). `SERVER.md` ghi cả route + migration + mã KICK của D0-15. Chỉ ghi điều đã gộp và đã kiểm.

### D0-15 — Yêu cầu xoá tài khoản trong game (F4, M) — thêm 21/10 theo quyết định chủ dự án
**Quyết định chủ dự án (21/10, ghi đè chỗ `[liên hệ]` của D0-12):** yêu cầu xoá tài khoản CHỈ đi qua một nút trong game — không email, không số điện thoại,
không liên hệ công khai nào. Người chơi (hoặc cha mẹ dùng chính máy của con) bấm nút → hộp xác nhận tiếng Việt → máy chủ ghi yêu cầu → trang quản trị có
hàng chờ → chủ dự án bấm một nút để XOÁ/ẨN DANH thật dữ liệu cá nhân → người chơi thấy lời báo rõ ràng.
Chia hai phần chạy SONG SONG (không chung tệp), cùng hợp đồng dưới đây: **D0-15S** (máy chủ + trang quản trị) và **D0-15C** (client + `privacy.html`).
Mã dây duy nhất mới, đã thêm sẵn cùng spec này: `KICK_REASON.ACCOUNT_DELETED = 9` trong `js/shared/protocol.js` (chỉ thêm, `PROTO_VERSION` giữ 1;
client cũ coi `CLOSE.KICKED` là thôi nối lại).

**Quyết định Opus (có lý do):**
| Câu hỏi | Chốt | Vì sao |
|---|---|---|
| Xoá hẳn dòng `accounts` hay giữ bia mộ? | GIỮ một dòng "bia mộ": `status = 'deleted'`, `deleted_at`, mọi cột cá nhân về NULL/mặc định. | `reports.target_id` là `NOT NULL … ON DELETE CASCADE`: xoá hẳn tài khoản sẽ XOÁ LUÔN báo cáo người khác gửi về người đó (kẻ quấy rối tự xoá tài khoản để xoá bằng chứng). Bia mộ không còn dữ liệu cá nhân, FK vẫn đúng. |
| Báo cáo về người bị xoá (`target_id`) | Báo cáo người chơi KHÁC gửi (`source = 'player'`): giữ NGUYÊN (kể cả `context`, `target_name`), theo đúng hạn §0.1 (ngữ cảnh ≤ 30/90 ngày, dòng xoá sau 90/365 ngày). *Vòng sửa 1 (22/10):* báo cáo TỰ ĐỘNG của bộ lọc (`source = 'filter'`, làm từ dòng bị chặn của chính người đó: địa chỉ, trường, tự hại…) bị xoá `context` + `target_name` ngay khi xoá tài khoản. | Báo cáo người khác gửi là hồ sơ an toàn của NGƯỜI KHÁC; hạn xoá §0.1 đã là "ngắn nhất đủ dùng". Báo cáo bộ lọc chỉ chứa dữ liệu của chính người xin xoá. |
| Báo cáo người bị xoá đã gửi (`reporter_id`) | Giữ báo cáo (về người khác), đặt `reporter_id`, `reporter_name`, `reporter_ip` = NULL. Ngữ cảnh giữ theo hạn §0.1; *vòng sửa 1:* mọi dòng của người bị xoá trong ngữ cảnh báo cáo mà người đó không phải đích (đã gửi, hoặc đứng gần) đổi thành `{name: 'người chơi đã xoá', text: '[đã xoá]', erased: true}` (giữ thứ tự, `who`, `ref`, `at`). | Báo cáo về kẻ quấy rối phải còn; danh tính người báo cáo (thường là trẻ) thì xoá. |
| `sanctions` của người bị xoá | Giữ (không có nội dung chat; là hồ sơ quyết định của chủ dự án, nối với báo cáo). | Như D0-6: chế tài không chứa chữ chat. |
| `admin_audit` | Giữ (nhật ký hành động của chủ dự án) + thêm một dòng `account_erase` (không ghi biệt danh). | Trách nhiệm giải trình. |
| Người chơi đang chơi lúc bị xoá | `SYS KICK(ACCOUNT_DELETED = 9)` + đóng 4009, phiên KẾT THÚC (không limbo/RESUME). | Mã đóng sẵn có; client cũ hiểu là thôi nối lại. |
| Khi nào xoá | Chủ dự án bấm trên trang quản trị (không tự động). Hàng chờ tô đỏ yêu cầu chờ > 48 giờ; mỗi yêu cầu mới gửi một tin báo (không biệt danh). | Chủ dự án quyết; nhắc để xử lý trong vài ngày (NĐ 13/2023 có hạn xử lý yêu cầu xoá — cần luật sư xác nhận con số, không in hạn cam kết cho người chơi). |
| Người chơi bị cấm / dưới 12 / hết giờ hôm nay | Endpoint nhận mọi tài khoản `status <> 'deleted'` có access token hợp lệ; KHÔNG đi qua `/v1/join` nên `age_blocked`/`playtime_over` không chặn việc yêu cầu xoá. | Quyền xoá dữ liệu không phụ thuộc quyền chơi. (Tài khoản bị cấm vĩnh viễn không lấy được access token mới — giới hạn đã biết, ghi `KNOWLEDGE`.) |

**Lược đồ — `server/src/db/migrations/041_account_delete.sql` (MỚI):**
```sql
ALTER TABLE accounts ADD COLUMN deleted_at timestamptz;   -- lúc chủ dự án xoá (status = 'deleted' đã có trong CHECK của 001)
CREATE TABLE deletion_requests (
  id            bigserial PRIMARY KEY,
  account_id    uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  done_at       timestamptz,
  done_by       text
);
CREATE UNIQUE INDEX deletion_requests_pending_idx ON deletion_requests (account_id) WHERE status = 'pending';  -- ≤ 1 yêu cầu chờ / tài khoản
CREATE INDEX deletion_requests_status_idx ON deletion_requests (status, requested_at);
```
Bảng KHÔNG có cột chữ tự do: không email, không điện thoại, không lý do, không IP.

**HTTP người chơi (D0-15S, trong `server/src/api/auth.js`, cùng chỗ `/v1/account/age`):**
- `POST /v1/account/delete-request {accessToken}` →
  - 200 `{request: {id: number, status: 'pending', requestedAt: ISO}, already: false}` lần đầu (tạo một dòng `pending`);
  - 200 cùng `request` (cùng `id`) với `already: true` khi đã có yêu cầu đang chờ — KHÔNG tạo dòng thứ hai (kể cả hai tab gửi cùng lúc: dựa vào chỉ mục
    duy nhất `deletion_requests_pending_idx`, `INSERT … ON CONFLICT DO NOTHING` rồi đọc dòng đang chờ; không đọc-rồi-ghi);
  - 401 `{error:'unauthorized'}`: token sai/hết hạn, tài khoản không còn, hoặc `status = 'deleted'`;
  - 429 `{error:'rate_limited', retryAfterS}`: hạn mức theo TÀI KHOẢN `LIMITS.deleteRequestAccount = [5 / H, 5]` (`server/src/game/ratelimit.js`),
    kiểm SAU khi xác thực, TRƯỚC khi ghi CSDL; mọi lần gọi hợp lệ (cả lần `already`) đều tiêu hạn mức. Route vẫn có hạn mức IP như route tuổi (`refreshIp`).
  - Mọi trường khác trong body (email, phone, reason, nickname…) bị BỎ QUA, không lưu, không ghi log.
  - Lần đầu (không phải `already`): `alerts.send('delete_request', 'Có yêu cầu xoá tài khoản mới. Mở trang quản trị → thẻ "Xoá tài khoản" để xử lý.')`
    — không kèm biệt danh/mã tài khoản; lỗi gửi tin báo không làm hỏng yêu cầu (bắt lỗi, không chờ).
- Sau khi xoá, các route cũ phải trả lời đúng: `/v1/auth/refresh` với refresh token cũ → 401 `unauthorized` (token đã xoá); `/v1/auth/recover` với mã
  khôi phục cũ → 401 `recovery_invalid` (hash đã xoá); `/v1/join` với access token còn hạn → **401 `unauthorized`** (KHÔNG phải 403 `banned`: sửa
  `server/src/api/join.js` để `status = 'deleted'` → 401); `/v1/account/age` → 401 `unauthorized` (sửa nhánh lỗi: `deleted` → 401, `banned` vẫn 403).

**HTTP quản trị (D0-15S, `server/src/admin/index.js`, sau xác thực như mọi route `/admin/api/*`):**
- `GET /admin/api/deletions?status=pending|done|all` (mặc định `pending`; giá trị khác → 400 `bad_request`) → `{requests: [...], pending: <số yêu cầu đang chờ>}`;
  mỗi phần tử `{id, accountId, status, requestedAt, doneAt, doneBy, displayName, waitH, online}` — `displayName` = tên hiện tại (`null` sau khi xoá),
  `waitH` = số giờ đã chờ (làm tròn xuống; với `done` = giờ từ lúc yêu cầu tới lúc xoá), `online` = đang có phiên. `pending` xếp CŨ NHẤT trước;
  `done`/`all` mới nhất trước; tối đa 200 dòng.
- `POST /admin/api/deletions/:id/erase` (body JSON `{}`) → 200 `{ok: true, already: boolean, accountId, erased: {chatLog, playtimeDays, refreshTokens,
  identities, blocks, character, reportsAsReporter}}` (số dòng bị xoá/sửa); `already: true` khi yêu cầu đã `done` (vẫn chạy lại toàn bộ bước dọn — mọi
  bước là no-op, không lỗi, không vỡ FK); id không phải số nguyên dương → 400 `bad_request`; không có → 404 `not_found`. Ghi `admin_audit`
  `account_erase`, `target` = accountId, `detail` = `{requestId, already}` (KHÔNG biệt danh).

**Thao tác xoá — `eraseAccount` trong tệp MỚI `server/src/admin/erase.js`** (hàm xuất, test gọi được; `admin/index.js` chỉ gọi nó). Thứ tự bắt buộc:
1. Phiên đang chạy (cả `limbo`): `sessions.kick(accountId, KICK_REASON.ACCOUNT_DELETED)` → `SYS KICK(9)` + đóng `CLOSE.KICKED` (4009), phiên kết thúc.
2. `chat.eraseAccount(accountId)` (phương thức MỚI của dịch vụ chat, `server/src/chat/index.js`): bỏ khỏi RAM mọi dòng của tài khoản trong `ring`,
   `byRef` và hàng đợi `pending` CHƯA ghi CSDL (dòng nói ngay trước khi bị xoá không được quay lại `chat_log` sau đó), cùng mọi trạng thái RAM theo tài
   khoản (bucket tốc độ, chống trùng, strikes, chữ số tách, cờ lọc, cờ tự hại, cache chặn, cache chế tài). Không đụng dòng của người khác.
3. `await` lần ghi cuối của phiên (`sessions.flush()`; nó xếp sau lần ghi đang bay) rồi `await chat.flush()`. Mỗi bước bọc try/catch: lỗi ghi không chặn
   việc xoá.
4. MỘT giao dịch CSDL (`db.tx`):
   `DELETE FROM social_blocks WHERE account_id = $1 OR target_id = $1` · `DELETE FROM chat_log WHERE account_id = $1` ·
   `DELETE FROM playtime_daily WHERE account_id = $1` · `DELETE FROM refresh_tokens WHERE account_id = $1` · `DELETE FROM identities WHERE account_id = $1` ·
   `DELETE FROM characters WHERE account_id = $1` (biệt danh, ngoại hình, vị trí; tên#số được giải phóng) ·
   `UPDATE reports SET reporter_id = NULL, reporter_name = NULL, reporter_ip = NULL WHERE reporter_id = $1` ·
   `UPDATE accounts SET status = 'deleted', deleted_at = COALESCE(deleted_at, now()), recovery_hash = NULL, age_band = NULL, age_set_at = NULL,
   last_seen = NULL, play_seconds = 0, invite_id = NULL, birth_year = NULL, verified_phone_at = NULL, locale = 'vi' WHERE id = $1` ·
   `UPDATE deletion_requests SET status = 'done', done_at = now(), done_by = <actor> WHERE account_id = $1 AND status = 'pending'`.
   GIỮ NGUYÊN: báo cáo có `target_id = $1`, `sanctions`, `admin_audit`, các dòng `deletion_requests` (chỉ còn id bia mộ + mốc thời gian).
5. Phòng hờ (một lần ghi thất bại được thử lại 30 s sau): `server/src/game/persist.js flushRows` KHÔNG ghi `playtime_daily` và KHÔNG cộng
   `play_seconds`/`last_seen` cho tài khoản `status = 'deleted'` (lọc trong chính câu SQL, ví dụ JOIN `accounts` với `status <> 'deleted'`).
`birth_year` không bao giờ được ghi giá trị khác NULL (§0.7). Không đổi `PROTO_VERSION`, không đổi bố cục byte.

**Trang quản trị (D0-15S, `server/admin/admin.js`, `server/admin/index.html`, `server/admin/admin.css` nếu cần):** thẻ mới "Xoá tài khoản" (badge = số
yêu cầu đang chờ, cập nhật khi mở trang/thẻ và sau mỗi lần xoá). Bảng yêu cầu đang chờ: "Yêu cầu lúc", "Người chơi" (tên#số, bấm mở trang người chơi như
thẻ Người chơi), "Đã chờ" (giờ; > 48 giờ tô đỏ), "Đang chơi", nút "Xoá dữ liệu tài khoản". Bấm nút → `confirm()` tiếng Việt nói rõ: sẽ xoá biệt danh,
nhân vật, vị trí, nhóm tuổi, giờ chơi, mã khôi phục, phiên đăng nhập, mã thiết bị, danh sách chặn, nhật ký chat, tên trên báo cáo đã gửi; người đang chơi
bị đưa ra; GIỮ báo cáo người khác gửi về người này (theo hạn xoá) và lịch sử chế tài; KHÔNG hoàn tác được. Bên dưới: "Đã xử lý" (50 yêu cầu `done` gần
nhất: lúc yêu cầu, lúc xoá, ai xoá). Mọi chữ người chơi chèn bằng `textContent` (hàm `h()` sẵn có), không `innerHTML`.

**Client (D0-15C): `js/net/session.js`, `js/net/net.js`, `js/ui/chat.js`, `js/i18n.js`, `css/style.css`, `privacy.html`, test `tests/net/delete_request.test.mjs`.**
- `session.requestDeletion()` → `ensureAccess()` rồi `POST /v1/account/delete-request` với body ĐÚNG `{accessToken}` (không gì khác); 401 → bỏ access,
  làm mới một lần rồi thử lại (như `setAgeBand`); trả `{ok: true, already, request}` hoặc đối tượng lỗi chuẩn của `post()` (`{ok:false, error, status,
  retryAfterS}`; không ném lỗi). Không xoá kho tài khoản (yêu cầu chỉ là yêu cầu).
- **Nút ở màn tiêu đề:** `<button id="mpDelete" class="mp-link">` chữ `delBtn`, đặt NGOÀI `#mpPanel` (sau dòng máy chủ / dòng khoá "Chơi một mình")
  để hộp chặn tuổi (`applyAgeGate` ẩn panel) KHÔNG ẩn nó; hiện khi và chỉ khi `session.hasAccount` (và người chơi không từ chối máy chủ lạ), cập nhật
  trong `labelTitle()`. Cha mẹ bấm được ngay ở màn đầu, không cần vào thành phố, kể cả khi con đã hết giờ hoặc tài khoản đã khai dưới 12.
- **Nút trong game:** bảng "👥 Người chơi quanh đây" của `js/ui/chat.js` có thêm nút chân bảng `<button id="ppDelete">` chữ `delBtn` CHỈ khi `createChat`
  nhận tham số mới `onDeleteRequest` (hàm); bấm → đóng bảng rồi gọi `onDeleteRequest()`. `net.js makeChat()` truyền `onDeleteRequest: openDeleteBox`.
  Giữ chat.js đúng bộ API DOM nó đang dùng (các test cũ dựng DOM giả tối thiểu).
- **Hộp xác nhận `#mpDel`** (`role="dialog"`, `aria-modal="true"`, dựng lại thẻ `.mpCodeCard` sẵn có): tiêu đề `delTitle`; đoạn `delBody` với `{NAME}` =
  `session.displayName` (chèn bằng `textContent`, không `innerHTML` với dữ liệu); dòng nhỏ `delNote`; hai nút `delCancel` (mặc định có focus, đóng hộp,
  không gửi gì) và `delConfirm` (màu cảnh báo). Bấm `delConfirm` → khoá hai nút, chữ `delSending` → `session.requestDeletion()`:
  thành công `already = false` → nội dung thành `delDone`; `already = true` → `delAlready` với `{AT}` = `requestedAt` theo giờ máy (HH:MM ngày DD/MM/YYYY,
  chỉ để hiển thị); cả hai chỉ còn một nút `delOk` (đóng). Lỗi → dòng `role="alert"` trong hộp: `network`/`timeout` → `delErr_network`, `rate_limited` →
  `delErr_rate_limited`, 401 / `unauthorized` / `no_account` → `delErr_unauthorized`, còn lại → `delErr`; mở lại hai nút để thử lại. Một hộp tại một thời
  điểm (mở lần hai khi đang mở → không mở chồng). Hộp vừa màn 390×844 dọc lẫn 1280×720, nút cao ≥ 44 px, không cuộn ngang, giữ safe-area (D0-10).
- **Bị xoá khi đang chơi:** `SYS KICK` với arg `KICK_REASON.ACCOUNT_DELETED` → như mọi KICK (thôi nối lại, banner `mpSys_kick` với `mpKick_9`) VÀ
  `session.forget()` + hộp `#mpGone` chữ `delGone` + nút `delOk` (đóng → `labelTitle()`: màn đầu trở về ô tạo tài khoản mới).
- **QA** (chỉ localhost / `?qa=1`, như các hook QA sẵn có): `net.qa.openDeleteBox()`, `net.qa.deleteGone()` (hiện hộp `#mpGone` không cần máy chủ).
- **Chữ (vi + en trong `js/i18n.js`, chép NGUYÊN VĂN bản vi):**
  | khoá | vi | en |
  |---|---|---|
  | `delBtn` | Yêu cầu xoá tài khoản | Request account deletion |
  | `delTitle` | Yêu cầu xoá tài khoản | Request account deletion |
  | `delBody` | Tài khoản {NAME} cùng biệt danh, nhân vật, nhóm tuổi, giờ chơi, mã khôi phục và nhật ký chat sẽ bị xoá vĩnh viễn, không lấy lại được, kể cả bằng mã khôi phục. | The account {NAME} with its nickname, character, age group, play time, recovery code and chat log will be deleted for good and cannot be restored, not even with the recovery code. |
  | `delNote` | Không cần email hay số điện thoại. Cha mẹ có thể bấm nút này trên máy của con. Trong lúc chờ xử lý, bạn vẫn chơi bình thường. | No email or phone number needed. Parents can press this button on their child's device. You can keep playing while the request is waiting. |
  | `delConfirm` | Gửi yêu cầu xoá | Send deletion request |
  | `delCancel` | Thôi, giữ tài khoản | No, keep my account |
  | `delSending` | Đang gửi… | Sending… |
  | `delDone` | Đã gửi yêu cầu xoá tài khoản. Chủ dự án sẽ xử lý sớm; khi xoá xong, bạn sẽ được đưa ra khỏi thành phố và tài khoản này không vào lại được nữa. | Your deletion request has been sent. The project owner will handle it soon; once the account is deleted you will leave the city and this account can no longer be used. |
  | `delAlready` | Bạn đã gửi yêu cầu xoá lúc {AT}. Yêu cầu đang chờ chủ dự án xử lý, không cần gửi lại. | You already sent a deletion request at {AT}. It is waiting for the project owner; there is no need to send it again. |
  | `delOk` | Đã hiểu | Got it |
  | `delErr` | Chưa gửi được yêu cầu. Hãy thử lại sau. | The request could not be sent. Please try again later. |
  | `delErr_network` | Không gửi được yêu cầu. Hãy kiểm tra mạng rồi thử lại. | The request could not be sent. Check your connection and try again. |
  | `delErr_rate_limited` | Bạn vừa gửi nhiều lần. Hãy thử lại sau ít phút. | You have sent this several times. Please try again in a few minutes. |
  | `delErr_unauthorized` | Máy chủ không còn tài khoản này (có thể đã được xoá). | The server no longer has this account (it may already be deleted). |
  | `delGone` | Tài khoản của bạn đã được xoá theo yêu cầu. Cảm ơn bạn đã chơi Hải Phòng 3D! | Your account has been deleted as requested. Thank you for playing Hai Phong 3D! |
  | `mpKick_9` | ` (tài khoản đã được xoá theo yêu cầu)` | ` (account deleted on request)` |
- **`privacy.html` mục "8. Xoá tài khoản"** viết lại cho ĐÚNG luồng trên (chép nguyên văn ý, câu chữ tự nhiên): bấm nút **Yêu cầu xoá tài khoản** trong
  game — ở màn hình đầu (dưới nút "Chơi một mình"), hoặc trong bảng 👥 Người chơi quanh đây khi đang chơi; cha mẹ có thể bấm trên máy của con; trò chơi hỏi lại
  một lần rồi gửi yêu cầu; không cần email, số điện thoại hay giấy tờ; trong lúc chờ vẫn chơi được. Chủ dự án xem danh sách yêu cầu trên trang quản trị và
  xoá: biệt danh và nhân vật, vị trí, nhóm tuổi, giờ chơi, mã khôi phục, mã đăng nhập, mã thiết bị, danh sách chặn, nhật ký chat của bạn và tên bạn trên
  các báo cáo bạn đã gửi; đang chơi thì bị đưa ra khỏi thành phố và thấy thông báo; sau đó không lấy lại được kể cả bằng mã khôi phục. Còn lại: báo cáo
  người khác gửi về bạn và báo cáo bạn đã gửi về người khác (không còn tên bạn) — hồ sơ an toàn của người chơi khác, có thể chứa vài dòng chat lúc báo cáo,
  giữ đúng thời hạn ở mục 4 rồi tự xoá; lịch sử xử lý vi phạm (không có nội dung chat); một dòng ghi nhận yêu cầu đã được xử lý (không có thông tin cá
  nhân). Trang KHÔNG chứa email, số điện thoại, `mailto:` hay chỗ trống `[liên hệ]`. Cập nhật dòng "Cập nhật:" và mục mở đầu nếu cần cho khớp.

**Test của WP (fixer viết):** D0-15S `server/test/account_delete.test.js` (yêu cầu + idempotent + hạn mức + bỏ trường lạ; hàng chờ quản trị; xoá đủ bảng,
bia mộ, báo cáo giữ/ẩn danh đúng, phiên đang chơi nhận KICK 9 + 4009, dòng chat nói ngay trước khi xoá không quay lại sau 1,5 s, giờ chơi không quay lại;
xoá lần hai `already`; refresh/recover/join/age sau khi xoá trả 401). D0-15C `tests/net/delete_request.test.mjs` (fetch giả: `requestDeletion` gửi đúng
`{accessToken}`, 401 → làm mới một lần; ánh xạ lỗi → khoá chữ; đủ khoá vi có dấu + en).
**Kiểm thử chấp nhận mù:** `a15_delete_request.test.mjs`. **Ảnh (Opus, dưới khoá GPU):** màn đầu có nút + hộp xác nhận + hộp "đã gửi" ở 1280×720 và
390×844; thẻ "Xoá tài khoản" của trang quản trị trước/sau khi xoá.

---

## 4. Kiểm thử chấp nhận (mù, ngoài repo)
`C:/Users/Admin/hp-world-work/dot0/acceptance/*.test.mjs`, chạy: `node --test --test-concurrency=1 C:/Users/Admin/hp-world-work/dot0/acceptance/`
(biến `DOT0_WT` = worktree cần kiểm; mặc định worktree này). Mốc trượt trên `dot3` ghi ở `acceptance/BASELINE.md`. Fixer không được xem; Opus chạy sau
mỗi lần gộp. Ánh xạ test → WP: bảng §1.

## 5. Ngoài phạm vi Đợt 0 (đã xếp lịch)
Thang tin cậy đầy đủ + bánh xe câu + hoạt ảnh cử chỉ + kết bạn trà đá + DM (Đợt 1); link chia sẻ an toàn (Đợt 1); điều khiển chạm thế hệ 2, gõ Telex/VNI
(Đợt 1); UPS + trang bảo trì máy nhà (việc vận hành của chủ dự án); mã phụ huynh, OTP, luật sư (trước khi mở rộng).
