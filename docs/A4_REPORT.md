# A4 — Taxi và đĩa giấy cho tem Phố Cảng

Ngày thực hiện: 01/11/2026. Nguồn thiết kế: Claude Design, Phố Cảng, self-made, 31/10/2026; `/work/attach/A4/MANIFEST.md`.

## Kết quả chuyển ảnh

Thay taxi, tem Ga Hải Phòng và cầu Hoàng Văn Thụ bằng PNG master trong `dropin/`, mã hoá lại bằng sharp 0.35.5: WebP quality 90, alphaQuality 90, effort 6. Giữ nguyên tên và kích thước 128×128. Repo có **14 tem + 1 taxi**, không phải 15 tem. Mười hai tem còn lại giữ toàn bộ lớp mực gốc, ghép source-over lên đĩa giấy trước khi mã hoá; không vẽ lại, đổi màu mực, di chuyển hay cắt nét.

Đĩa lấy đúng SVG thiết kế: viewBox 96×96, tâm (48,48), r=46, fill `#FFF6E6`, stroke `#E9D6B4`, stroke-width=1.5; raster hoá ở 128×128. Chỉ ghép đĩa giấy cho 12 tem cũ, không ghép thêm vòng teal/chấm vốn thuộc hai tem mới.

Tổng 220.234 → 113.608 byte, giảm **48,41%**. Mỗi ảnh đều nhỏ hơn chính bản cũ.

| Tệp | Byte trước | Byte sau | Kích thước trước/sau | Ngày #F6E7CF | Đêm #08121D |
|---|---:|---:|---|---:|---:|
| `C_job_taxi.webp` | 15,574 | 3,012 | 128×128 | 9.628:1 | 8.468:1 |
| `C_stamp_bridge.webp` | 11,228 | 6,758 | 128×128 | 3.523:1 | 3.523:1 |
| `C_stamp_cathedral.webp` | 16,864 | 7,378 | 128×128 | 4.282:1 | 4.282:1 |
| `C_stamp_chuahang.webp` | 14,312 | 8,774 | 128×128 | 4.674:1 | 4.674:1 |
| `C_stamp_dennghe.webp` | 13,374 | 8,100 | 128×128 | 4.687:1 | 4.687:1 |
| `C_stamp_dinhhk.webp` | 13,096 | 7,904 | 128×128 | 4.282:1 | 4.282:1 |
| `C_stamp_lake.webp` | 12,734 | 8,016 | 128×128 | 4.782:1 | 4.782:1 |
| `C_stamp_lechan.webp` | 10,238 | 7,276 | 128×128 | 5.289:1 | 5.289:1 |
| `C_stamp_market.webp` | 14,548 | 8,596 | 128×128 | 5.004:1 | 5.004:1 |
| `C_stamp_museum.webp` | 16,714 | 7,654 | 128×128 | 4.059:1 | 4.059:1 |
| `C_stamp_opera.webp` | 19,856 | 8,086 | 128×128 | 4.005:1 | 4.005:1 |
| `C_stamp_port.webp` | 11,980 | 7,868 | 128×128 | 4.963:1 | 4.963:1 |
| `C_stamp_postoffice.webp` | 12,748 | 8,522 | 128×128 | 4.955:1 | 4.955:1 |
| `C_stamp_quanhoa.webp` | 17,748 | 9,074 | 128×128 | 5.040:1 | 5.040:1 |
| `C_stamp_station.webp` | 19,220 | 6,590 | 128×128 | 3.631:1 | 3.631:1 |

## Cách đo và test

`tests/a4_cde_art.test.mjs` kiểm 15 ảnh giải mã được, đúng kích thước/giới hạn byte gốc, có alpha và góc trong suốt, đủ nền giấy đặc, danh mục không đổi và SHA-256 khớp provenance. Tương phản dùng luminance sRGB/WCAG trên pixel sau alpha compositing. Tách mực theo bảng màu (mực tem có G và B cao hơn R >8; nét taxi có max RGB <125), giữ cả anti-alias với alpha ≥0,02; lấy trung bình tỉ số theo trọng số alpha. Đây là **tương phản trung bình của mực**, không phải cam kết mọi pixel chống răng cưa đạt 3:1.

Tem: màu giấy được đo từ pixel kem trong đĩa; kiểm toàn bộ bán kính trong 59 px không có lỗ alpha, rồi so mực với nền giấy/viền/nền trang tại vị trí tương ứng. Taxi: tìm phần sơn/kính/đèn nóc sáng gần nét trong 8 px, nếu không có thì dùng nền trang; không coi tất cả taxi có nền vàng. Không đo tương phản giấy với nền ban ngày vì giấy và nền đều sáng; yêu cầu ở đây là **mực với nền cục bộ**.

- `node --test tests/a4_cde_art.test.mjs`: **32/32 đạt**, exit 0 (`/work/evidence/a4/logs/a4-final-tests.log`).
- Đối chứng âm trên bản sao ngoài repo: tem cầu cũ thiếu giấy bị bắt tại pixel (56,5); mực làm nhạt bị bắt ở 1,656:1 (`negative-no-paper.log`, `negative-pale-ink.log`).
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: **780 test, 764 đạt, 14 trượt, 2 bỏ qua**, exit 1. Cả 14 lỗi khớp theo tên với base và được tái hiện trên base archive độc lập; **0 lỗi mới** (`logs/full-tests.log`, `full-tests-summary.json`). Hai bài bỏ qua giống base: thiếu `LEAN_PC_SNAPSHOT` cho layout Chrome và thiếu `audit/facade_fp.json` của sparse checkout. Watchdog chỉ kết thúc hai process PGlite đã báo lỗi rồi giữ handle quá 120 giây (`logs/full-watchdog.jsonl`).
- `node tools/check_assets.mjs`: lỗi thiếu blob âm thanh ở SHA storage ghim; tái hiện nguyên nhân trên base, không liên quan các WebP A4 (`check-assets.log`, `base-check-assets.log`).

### Các lỗi có sẵn đã tái hiện trên base độc lập

Lần chạy rộng ban đầu: 748 test, 732 đạt, 14 trượt, 2 bỏ qua. Cả **14/14 lỗi** được chạy lại trên bản archive nguyên trạng của `27b898c`: 32 test trong 10 tệp, 18 đạt, 14 trượt (`base-recheck.log`, danh sách máy đọc được `base-failures.json`). Hai fixture PGlite báo lỗi rồi giữ handle mở; watchdog kết thúc riêng process test sau khi đã ghi lỗi, chi tiết thời gian/SIGTERM trong `base-watchdog.jsonl` và `base-recheck-watchdog.jsonl`. Không đổi test hoặc code để che lỗi.

| # | Vị trí | Tên test | Nguyên nhân trên base |
|---|---|---|---|
| 1 | `tests/act_compact.test.mjs:49:1` | activities retain actual state counts and every authored coach key | Error: Command failed: git show 74050a34:js/life.js |
| 2 | `tests/audio_review.test.mjs:98:1` | Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | TypeError: dots.append is not a function |
| 3 | `tests/en_polish.test.mjs:25:1` | phone contact, call and quest labels have EN paths | AssertionError [ERR_ASSERTION]: Active tasks · your progress missing in unified quest app |
| 4 | `tests/ld_invite.test.mjs:29:1` | front door pictures and OG art match approved provenance | Error: ENOENT: no such file or directory, open 'assets/brand/ui3-out/hero-' |
| 5 | `tests/ld_invite.test.mjs:52:1` | invitation uses the site mode and preserves legal, age, identity and boot hooks | AssertionError [ERR_ASSERTION]: The input did not match the regular expression /if \(PUBLIC_SOLO\) \{\s*Object\.assign\(strings\.vi/. Input: |
| 6 | `tests/ld_invite.test.mjs:65:1` | first page code transfer delta stays under 10 KiB and art references have provenance | Error: Command failed: git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html |
| 7 | `tests/ld_queue_frontage.test.mjs:9:1` | mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | TypeError: Cannot read properties of undefined (reading 'substring') |
| 8 | `tests/ld_queue_server.test.mjs:7:1` | disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | TypeError: Cannot read properties of undefined (reading 'substring') |
| 9 | `tests/npc_talk_runtime.test.mjs:21:1` | dialogue adds a social line, keeps original story lines, language and completion action | TypeError: dots.append is not a function |
| 10 | `tests/preship_fixset.test.mjs:117:1` | rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | TypeError: Cannot read properties of undefined (reading 'substring') |
| 11 | `tests/preship_fixset.test.mjs:133:43` | rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | Không có powershell.exe trong hộp Linux; subprocess.status null, kỳ vọng 0. |
| 12 | `tests/preship_fixset.test.mjs:133:43` | rollback executes recovery in order when cleanup fails (all production calls stubbed) | Không có powershell.exe trong hộp Linux; subprocess.status null, kỳ vọng 0. |
| 13 | `tests/tour_overlay_policy.test.mjs:5:1` | save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | browserType.launch: Failed to launch chromium because executable doesn't exist at C:/Program Files/Google/Chrome/Application/chrome.exe |
| 14 | `tests/wave7_atlas.test.mjs:1:1` | tests/wave7_atlas.test.mjs | Canvas giả trả getImageData undefined; textMask đọc .data. |

## Bằng chứng hình ảnh và luồng thật

- `/work/evidence/a4/contact-sheet.html`: toàn bộ ảnh trước/sau ở 64 và 128 px, cả hai nền yêu cầu. Ba PNG tương ứng: `/work/evidence/quality/a4-contact-{1,2,3}.png`.
- `/work/evidence/quality/a4-design-comparison.png`: trước / master Claude Design / bản WebP, đủ ba bản vẽ lại trên ngày/đêm.
- `/work/evidence/a4/a4-smoke/`: game-shot vào game thật, 0 pageerror, 0 console error, 0 JS/GLB cùng origin hỏng, 0 asset GLB tải cuối lỗi. Chạy SwiftShader chỉ kiểm chức năng.
- Ma trận trong game **đã xong 28 PNG**, đúng 390×844 và 1280×720. Cả hai phiên TIER 1/SwiftShader, 0 pageerror, 0 console error, 0 request hỏng/HTTP lỗi; font tải xong. `evidence-audit.json` kiểm kích thước và ảnh không trống. Chỉ kiểm chức năng, không suy luận hiệu năng GPU.
- `/work/evidence/quality/index.html`: thư mục xem 12 PNG so sánh; HTML contact sheet dùng đường dẫn tương đối và master PNG đi kèm nên mở được ngoài hộp.

Các tệp sau nằm trong `/work/evidence/a4/ingame/`; ký hiệu `{before,reference,after}` là ba PNG riêng (ảnh gốc, PNG master thay vào cùng phần tử ảnh, WebP phát hành). Cả ba dùng cùng DOM/CSS của game; không dựng panel giả.

| Thiết bị | Giờ/theme | Danh sách việc | Hộ chiếu CDE | App Sổ tem UI3 |
|---|---|---|---|---|
| 390×844 touch | 10:00/day | `phone-day-jobs-{before,reference,after}.png` | `phone-day-passport-{before,reference,after}.png` | `phone-day-tour-stamps-after.png` |
| 390×844 touch | 21:00/night | `phone-night-jobs-{before,reference,after}.png` | `phone-night-passport-{before,reference,after}.png` | `phone-night-tour-stamps-after.png` |
| 1280×720 PC | 10:00/day | `pc-day-jobs-{before,reference,after}.png` | `pc-day-passport-{before,reference,after}.png` | `pc-day-tour-stamps-after.png` |
| 1280×720 PC | 21:00/night | `pc-night-jobs-{before,reference,after}.png` | `pc-night-passport-{before,reference,after}.png` | `pc-night-tour-stamps-after.png` |

Tám ảnh `/work/evidence/quality/{phone,pc}-{day,night}-{jobs,passport}-comparison.png` đặt panel trước/master/sau cạnh nhau. Taxi đo đúng 40×40 CSS px trong danh sách. PC mở bằng Menu → Nhiệm vụ khác; launcher legacy ẩn trên touch nên QA gửi click event tới chính `#btnQuest3`, sau đó dùng click thật để mở Hộ chiếu/Đã xong và app Sổ tem. Đây không phải chứng nhận khả năng truy cập menu legacy từ giao diện touch hiện tại. Lần thử đầu bị màn nhắc xoay chặn chọn nhân vật; harness đã bấm “Vẫn chơi màn hình dọc” trước khi chọn, giữ log thử đầu trong `attempts/phone-rotate/`.

Ảnh raster không có nhánh TIER hay chuyển động; không thay CSS/animation. Ma trận in-game đo TIER 1; không chạy một ma trận GPU thật, TIER 0 hay reduced-motion riêng.

Nơi sử dụng thực tế: danh sách việc trong `js/dot3q.js` dùng taxi 40 px; hộ chiếu của `js/ui/questbook3.js` chỉ hiện CDE cho tem đã thu thập, qua `cdeImage`. `js/map2/index.js` cũng dùng tem CDE. **Sổ tem mới `js/tour/stamps.js` dùng SVG của UI3, không dùng CDE**; chỉ thay WebP không thể đổi hình của app này. Không thay JS do ngoài phạm vi cho phép. Ảnh QA hộ chiếu dùng bản lưu solo dùng một lần với tem ga/cầu đã thu thập; không giả vờ đã chơi để mở khoá.

## Kiểm thương hiệu và tự phê bình

Taxi nhìn ngang là hatchback hộp màu vàng, nóc phẳng, đuôi gần đứng, nắp capo ngắn, đường hông ngang, hai bánh tròn cùng cỡ và đèn TAXI hình chữ nhật trên nóc. Đèn để trống đúng master. Không logo, lưới tản nhiệt hay chữ ký đèn; không có đường mái/chi tiết thân xe để nhận ra một hãng hoặc mẫu xe thật. Không dùng ảnh mạng hoặc tên hãng. Chữ tiếng Việt của hai tem giữ nguyên pixel master HTML Be Vietnam Pro 700, không đưa chữ vào SVG.

Đĩa kem giúp bộ tem rõ ràng vào đêm, taxi đọc được ở 64 px. Bản WebP giữ bố cục, hình học, màu và dấu tiếng Việt của master; nén lossy có thể tạo viền màu nhẹ ở nét chữ rất nhỏ. Tựa địa danh ngoài ảnh trong hộ chiếu legacy bị tối trên nền teal ở cả ảnh trước và sau; đây là lỗi CSS sẵn có, ngoài phạm vi A4. Hai tem mới có hình giữa nhỏ và nét phẳng; so với 12 tem cũ, chúng thiếu mật độ nét khắc và dùng chữ sans thay cho chữ serif của bộ cũ. Đây là khác biệt ngay trong nguồn bàn giao, không thể vừa sửa đồng bộ phong cách vừa giữ đúng master. Tem cầu có đúng cấu trúc vòm/dây treo của master nhưng **toàn bộ mực teal, không có vòm đỏ** như mong muốn trong phần bối cảnh. Tem ga cũng theo quy ước đơn sắc teal, không có mặt vàng.

## Phạm vi và thiếu hụt thiết kế

Chỉ 15 WebP được cho phép, provenance, test A4, KNOWLEDGE và báo cáo này. Không đổi portrait, brand/uikit, JS, CSS, server, phụ thuộc hay asset nặng. Provenance ghi rõ Claude Design chỉ tác giả **đĩa giấy** trên 12 tem cũ; nguồn nét khắc cũ không bị đổi thành tự vẽ mới.

Hộp cung cấp commit `27b898cb066b35fe7f89db92021849bae1351bf8` với thông điệp `base`; object `3df64070` không có trong lịch sử đóng gói. Lệnh `git diff --stat 3df64070` thoát 128 vì không có object; bằng chứng `logs/requested-base-diff.log`. `git diff --stat 27b898c` và `scope.json` xác nhận đúng **19 tệp được phép**, không có tệp ngoài danh sách. Không tự tạo ref thay thế. Đã lưu checkpoint `2c67090` trước mốc 30 phút.

Còn cần quyết định thiết kế về nét khắc/chữ đồng bộ với 12 tem cũ và ý định màu đỏ của cầu; nếu muốn app Sổ tem mới dùng các ảnh này thì cần việc tích hợp JS riêng. Bản bàn giao hiện tại giữ bố cục và phong cách master, không tự tạo phong cách thay thế. Toàn bộ phần chuyển ảnh, kiểm tra, ảnh đối chiếu và truy nguyên lỗi nền đã hoàn tất; NO-GO dưới đây là kết luận tự đánh giá theo tiêu chí mỹ thuật đã giao.

STATUS: NO-GO: hai master tem dùng nét phẳng/chữ sans, chưa đồng bộ với nét khắc/chữ serif của 12 tem còn lại.
