# NQVERIFY5 — nghiệm thu gói đã nén, trưa 19/11/2026

## Kết luận và phát hiện xếp hạng

Không xác nhận blocker/high trong phạm vi thực kiểm. Có **2 medium, 1 low** trên gói ghim. Đây là kết luận nghiệm thu theo tiêu chí của job; các hạn chế cầu thang có sẵn và phần kiểm có hỗ trợ được ghi riêng, không coi mọi mục là đã đạt hoàn toàn. Không sửa mã sản phẩm.

### M1 — MEDIUM: bảng đen không vẽ chữ dự phòng và không tự hồi sau lỗi WOFF2

- Vị trí: `js/nq/tex/blackboard.js:90`; nhánh chặn vẽ tại `js/nq/tex/blackboard.js:33`.
- Tái hiện trên dist: chặn mọi `.woff2` trước khi đi qua landing → năm sinh → nhân vật → VÀO PHỐ → khai tuổi → vào THPT → lớp học. Thành phố và phòng vẫn tương tác được, nhưng bảng đen không có tiêu đề/lời tri ân. Mở mạng font lại không làm bảng hiện chữ.
- Bằng chứng Chrome thật: `E/owner/font_woff_classroom.png`, `E/owner/font_woff_blackboard.png`, `E/owner/font_recover_blackboard.png`. Số pixel chữ sáng: CSS rỗng 71.392; WOFF2 lỗi 0; trì hoãn rồi thành công 78.244; lỗi rồi phục hồi 0. Mẫu CSS rỗng là đối chứng: fontset không có face resolve `[]`, còn face có khai báo nhưng tải lỗi đi vào nhánh reject.
- Safari thật cũng tái hiện bảng trống trong `E/owner/safari_font_woff_classroom.png`; đối chứng CSS rỗng vẫn có chữ trong `safari_font_css_classroom.png`. Cả hai tiếp tục được hành trình, không có exception JavaScript.
- Nguyên nhân: reject chỉ `console.warn`, không đặt `loaded=true`; `paint()` vẫn trả sớm. Có hai cảnh báo cùng tag blackboard khi hai instance được tạo, không có bão cảnh báo mỗi frame. Vì thế không tuyên bố đạt yêu cầu đúng một cảnh báo trên mỗi tag consumer.
- Regression mới `E/blackboard_fallback.test.mjs`: source khớp byte base và module dist đều đỏ ở assert phải vẽ tiêu đề khi font reject; đối chứng font resolve đều xanh. Cả plain và preload: **2 pass / 2 fail**. Không phải lỗi register/import.
- Sửa tối thiểu đề xuất: ở nhánh reject, cho phép vẽ bằng font dự phòng, gọi `paint()`; dùng cơ chế retry/repaint chung khi font thật trở lại. Chưa thực hiện trong job verification-only.

### M2 — MEDIUM: tải lại không giữ cao độ tầng hai/cầu thang

- Vị trí: `js/net/net.js:1277`, `js/net/net.js:1308`, `js/main.js:711`. Máy chủ giữ `spawn.y` tại `server/src/game/gateway.js:656`, nhưng client bỏ giá trị này khỏi `pendingSpawn`, rồi đặt bằng `spawnY(x,z)`.
- Tái hiện trên dist với máy chủ production-mode cục bộ: lưu vị trí tầng hai `(-241.0993, 6.13, 255.0224)`, tải lại cùng trình duyệt/tài khoản và vào phố. Kết quả `(-241.10, 2.08, 255.00)` ổn định hơn 10 giây; không rơi tiếp, không cứu hộ lặp, vẫn đi được khoảng 4 m.
- Ca trên S9: trước `(-206.2030, 4.065, 311.7304)`, sau `(-203.45, 2.08, 313.30)`, cứu hộ một lần, không lặp và còn di chuyển được. Không đủ bằng chứng khẳng định lỗi này mới phát sinh từ NQCOLLIDE7.
- Bằng chứng: `E/reload.json`, ảnh `reload_floor2_before/after.png`, `reload_stair_before/after.png` trong `E/owner/`.
- Sửa tối thiểu đề xuất: giữ và kiểm tra `spawn.y`, truyền cao độ qua API đặt người chơi; giữ cứu hộ va chạm có giới hạn khi vị trí lưu nay thuộc vật rắn.

### L1 — LOW: nút đứng nghiêm/vỗ tay đè dải nhiệm vụ trên màn dọc

- Vị trí: `css/nq.css:95` (`[data-nq-yardact]`, `top:92px`).
- Tái hiện trên dist ở 430×932, pha chào cờ, vi/en: nút đứng nghiêm chiếm y=92..158,5 và che phần giữa dải nhiệm vụ dưới thanh giờ. Lượt đối chiếu phase cũng thấy nút vỗ tay giao dải nhiệm vụ trong pha văn nghệ. Phụ đề lễ là thành phần khác và không che avatar/điều khiển trong những mẫu đã đo hợp lệ.
- Bằng chứng: `E/owner/caption_430x932_vi_flag.png`, `E/owner/caption_430x932_en_flag.png`; lượt đối chiếu phase mới ở `E/caption_recheck.json` và các ảnh `caption_checked_*`.
- Sửa tối thiểu đề xuất: đặt nút theo vùng HUD đã chiếm chỗ hoặc thu gọn dải nhiệm vụ trong pha có nút lễ; không đổi vị trí phụ đề đã sửa.

## Gói, môi trường và phương pháp

- Base duy nhất và HEAD khi dựng: `52eebdffc5a0eec4a7496607cb772627a83fb97c`, dòng live hotfix. Không dùng ref noibo, không rebase. Nhánh job `mac/NQVERIFY5`.
- Đã đọc `CLAUDE.md`, các mục FONT2/LEGAL1/NQV3M/NQCOLLIDE3/4/6/7/NQTAIL1/NQLOW1 trong `KNOWLEDGE.md`, primer được giao và báo cáo NQVERIFY4/NQCOLLIDE7 qua các đường dẫn được phép.
- Dựng đúng lệnh bên dưới. `E/dist.build.json`: 4.606 tệp, 1.435.503.243 byte (~1.369 MiB), thời điểm 04:26:35 UTC; `E/dist/version.json` ghim đúng SHA. Lệnh kết thúc mã 2 ở `/usr/bin/false` thay wrangler sau khi đóng gói xong; không phải build dở.
- Static host chỉ đọc `E/dist`; không fallback sang source. Observer và script điều khiển nằm trong `E/`, được tiêm trước trang hoặc nhập riêng để đo; không sửa byte tệp dist.
- Game server **cục bộ**, production-mode, PGlite memory, cổng ephemeral 127.0.0.1; `NQ_BOARD/LOOK/FLOWERS/CLASSPHOTO/NQ_ID=true`, `PLAYTIME_ENFORCE=false`, `PLAYTIME_REMINDER_S=10800`. Ca nhắc giờ dùng một server memory riêng rút ngắn nhắc giờ. Chỉ tạo tài khoản fixture; không đọc dữ liệu/xác thực thật.
- Chrome 157 chính thức, headless, ANGLE Metal trên Apple M5 Ultra; Safari 27.2 là WebKit hệ thống qua `/usr/bin/safaridriver`. Các công cụ browser của job được khởi chạy qua gpulock, gồm lượt đầu và lượt khôi phục bộ điều khiển. Safari chạy iframe chính xác 932×430/430×932 với maxTouchPoints=5/DPR=3: **iOS-like trên Mac, không phải iPhone thật**. Chrome touch có `qaTier=1` và `quality=lite`; ghi tier thực tế trong từng JSON.
- Public entry dùng luồng mặc định của chính gói: landing → Vào dạo phố → năm sinh → nhân vật → VÀO PHỐ → tự khai tuổi → xác nhận đã lưu mã → thành phố. Không đọc/copy mã khôi phục; ảnh nghiệm thu chụp sau bước này. `entry2=1` chỉ được bật riêng ở ca kiểm liên kết đồng ý.
- Không truy cập production, Docker, dữ liệu production, auth home; không push/deploy/release. Báo cáo 40 phút được ghi đúng 05:04:48 UTC ở `E/NQVERIFY5_PARTIAL.md` và thư mục kết quả.

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false \
TMPDIR=/Users/macstudio/hp-world-work/tmp/NQVERIFY5 \
timeout 1200 node tools/deploy_pages.mjs \
  --project phocang --commit HEAD --dry-run --out E/dist

HPW_NO_DEPLOY=1 timeout 5100 node tools/qa/gpulock.mjs run \
  --timeout-sec 5000 -- node E/driver.mjs
```

## Regression và phân loại đỏ so với base

Lệnh selector đã chạy với timeout 5.400 giây, đủ yêu cầu chờ slot; thực tế chờ 3 giây. Selector chọn 63/2.173 tệp, `full=no`; chạy 62 tệp sau Darwin skip. Không chạy full suite, không cần `SELECTOR_FULL_SKIPPED`.

```text
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 52eebdffc5a0eec4a7496607cb772627a83fb97c --run
TEST_SELECT_INFO base=52eebdffc5a0eec4a7496607cb772627a83fb97c changed=1 selected=63/2173 full=no graph_ms=1704 parsed=5951 reparsed=5951
TEST_SELECT_WAIT 3 slot=2/6
TEST_SELECT pass=887 fail=2 files=62 ms=498026 skip=8
```

| Mục đỏ/skip | Chứng cứ | Phân loại |
|---|---|---|
| `tests/pages/build_pages.test.mjs:263` | `D_portrait_man_ga.webp`: 10.650 byte, oracle 42.648 | **base**; source/test/asset khớp byte commit ghim; cũng có trong NQVERIFY4 |
| `tests/nqo/nqoc_build.test.mjs:236` | `remoteSoleMatrices is not defined`, `tools/char/nqo/runtime_motion.mjs:16` | **base**; helper/test khớp byte commit ghim; cũng có trong NQVERIFY4 |
| `tests/fix2fu_watchdog.test.mjs` | `TEST_SELECT_DARWIN_SKIP`, phụ thuộc `/proc` | **base/env macOS**; không tự chạy vòng watchdog có thể ảnh hưởng job khác; CI Linux chạy lại |
| Regression mới blackboard | 2 positive control xanh, 2 assert fallback đỏ; lặp ở plain/preload | **phát hiện sản phẩm M1 trên base/dist**, được giữ đỏ vì lệnh verification-only cấm sửa sản phẩm |

HEAD sản phẩm chính là base khi chạy; `E/base_identity.json` lưu đối chiếu SHA-256. Không cần checkout vào worktree khác để tạo cùng bytes. Không chỉnh oracle nhằm làm xanh. Yêu cầu chung “fail base, pass after” không thể áp dụng phần “after” cho một job cấm sửa sản phẩm; giữ test tái hiện đúng lỗi như NQVERIFY4, không nới assertion.

Ngoài selector, **16 tệp / 87 assertion đều xanh**: FONT2, LEGAL1, NQTAIL1 (interaction/caption/signpost), NQLOW1 (life2/layout/kits/card provenance), NQCOLLIDE3/6/7 và NQV3M (name hold/board reconnect/drum caption). Danh sách và log ở `E/required-counts.json`, `E/required-*.log`. Các ca browser được chạy headless khi phù hợp; bộ nghiệm thu GPU riêng dùng Metal. Syntax của toàn bộ **49 script JS/MJS mới: 49 pass, 0 fail**, kiểm bằng `node --input-type=module --check < file`; chi tiết `E/syntax_final.json`.

```sh
timeout 120 node --test E/blackboard_fallback.test.mjs
timeout 120 node --import ./tests/net/register.mjs --test E/blackboard_fallback.test.mjs
```

## Test oracles updated

Không có. Không sửa test/oracle trong repository.

## Ngoài WRITE_SET (cần thiết)

Không có chỉnh sửa sản phẩm ngoài phạm vi. Chỉ commit `docs/NQVERIFY5_REPORT.md`; toàn bộ scratch/evidence nằm trong `E/` bị ignore. Không có incidental census edit.


## Ma trận khởi động trên dist

| Ca | Khung nhìn | Tier thực | Giờ / ngôn ngữ | Vào phố | Page errors |
|---|---|---|---|---|---|
| chrome_pc_vi_day | 1366×768 | 3 | 07:59 / vi | Đạt | 0 |
| chrome_pc_vi_night | 1366×768 | 3 | 20:00 / vi | Đạt | 0 |
| chrome_pc_en_day | 1366×768 | 3 | 07:59 / en | Đạt | 0 |
| chrome_pc_en_night | 1366×768 | 3 | 20:00 / en | Đạt | 0 |
| chrome_touch_vi_day | 932×430 | 1 | 07:59 / vi | Đạt | 0 |
| chrome_touch_vi_night | 932×430 | 1 | 20:00 / vi | Đạt | 0 |
| chrome_touch_en_day | 932×430 | 1 | 07:59 / en | Đạt | 0 |
| chrome_touch_en_night | 932×430 | 1 | 20:00 / en | Đạt | 0 |
| safari_landscape_vi_day | 932×430 | 1 | 07:59 / vi | Đạt | 0 |
| safari_landscape_vi_night | 932×430 | 1 | 20:00 / vi | Đạt | 0 |
| safari_landscape_en_day | 932×430 | 1 | 07:59 / en | Đạt | 0 |
| safari_landscape_en_night | 932×430 | 1 | 20:00 / en | Đạt | 0 |
| safari_portrait_vi_day | 430×932 | 1 | 07:59 / vi | Đạt | 0 |
| safari_portrait_vi_night | 430×932 | 1 | 20:00 / vi | Đạt | 0 |
| safari_portrait_en_day | 430×932 | 1 | 07:59 / en | Đạt | 0 |
| safari_portrait_en_night | 430×932 | 1 | 20:00 / en | Đạt | 0 |

Nguồn: `E/chrome_matrix.json`, `E/pilot.json`, `E/safari_matrix5.json`, `E/safari_capabilities.json`. Kiểm renderer/failure dialog/ảnh thành phố, không chỉ dùng bootPct=100. Không suy hiệu năng iPhone từ khung iOS-like.


## FONT2 và phục hồi chữ

| Ca | Điều kiện | Boot | Page errors | Hành trình / phần bổ sung |
|---|---|---|---|---|
| font_css | css | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity !, phone_portrait_ui ! |
| font_woff | woff | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| font_delay | delay | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| font_recover | recover | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| font_pc_css | css | Đạt | 0 | Boot và thao tác đi / ảnh trước-sau |
| font_pc_woff | woff | Đạt | 0 | Boot và thao tác đi / ảnh trước-sau |
| font_pc_delay | delay | Đạt | 0 | Boot và thao tác đi / ảnh trước-sau |
| safari_font_css | css | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| safari_font_woff | woff | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| safari_font_delay | delay | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |
| safari_font_recover | recover | Đạt | 0 | landmark_card_vi_en ✓, thcs_two_gates ✓, thpt_role_name_cohort ✓, classroom_board_teacher ✓, classphoto_solo ✓, drum_mini_activity ✓, phone_portrait_ui ✓ |

`css`: thay `/css/ui3/fonts.css` bằng comment rỗng, HTTP 200. `woff`: giữ CSS, làm mọi yêu cầu WOFF2 thất bại. `delay`: giữ response font tới mốc 20 giây từ bắt đầu ca rồi cho thành công. `recover`: lỗi trong 20 giây đầu rồi cho cơ chế retry tải lại. Không thay byte dist.

Trên Chrome touch, landmark sign + thẻ vi/en, hai cổng THCS, khuôn viên/hành lang/lớp học, ảnh lớp solo, ghế cờ, transit và nội thất đặc biệt đều được mở; **bảng đen có M1**. Các mô-đun cờ, transit và nội thất đặc biệt được nhập từ dist và mount bằng fixture vào game thật; đây là kiểm consumer, không phải chứng minh toàn bộ đường khám phá tự nhiên. Ca CSS đầu có hai bước phụ trống/điện thoại không hợp lệ vì một fixture online đồng thời đổi vị trí; không dùng hai bước đó để đánh giá sản phẩm. Các ca font sau độc lập không có nhiễu này.


| Ca Chrome touch | Cảnh báo font theo tag |
|---|---|
| font_css | [font] school signs=1; [font] place signs=1 |
| font_woff | [font] school signs=1; [font] nq blackboard=2; [font] nq=1; [font] place signs=1; [font] class photo=1; [font] board=1; [font] special interior=1; [font] transit=1 |
| font_delay | 0 |
| font_recover | [font] school signs=1; [font] nq blackboard=2; [font] nq=1; [font] place signs=1; [font] class photo=1; [font] board=1; [font] special interior=1; [font] transit=1 |

Không có lỗi font lặp mỗi frame trong các mẫu đã ghi. Blackboard có 2 cảnh báo / 2 instance ở ca WOFF2 lỗi; không gộp con số này thành 1. Các tag school signs/place signs/nq/class photo/board/special interior/transit xuất hiện tối đa một lần mỗi ca Chrome được liệt kê. Cảnh báo retry/font tải mạng đã được tách khỏi page error JavaScript.


Đối chứng retry Chrome: 0 → 9 face loaded; `place_signs` đổi version 2→3 và SHA khác. Hai ảnh `font_recover_before/after.png` cùng vị trí. Ca `delay` touch vào được phố nhưng ảnh trước đã có 27 face loaded do lấy ảnh sau boot; **không dùng ảnh này làm bằng chứng fallback trước 20 giây**. Atlas trường ở vị trí Nhà hát ban đầu không có biển cư trú, nên hash không đổi ở đó cũng không chứng minh thiếu repaint.


Đối chứng riêng tại biển trường đang cư trú (`E/school_recover.json`):

| Mốc | Biển cư trú | Face loaded | Version atlas | SHA-256 |
|---|---|---|---|---|
| before | 2 | 0 | 3 | 4343bed9c222f1ee1687ca942249f4c98734461279a63cea9a9d8f5a1bb515b2 |
| after | 2 | 9 | 4 | 0a507879409f1d8e3325527382497412e6015cf7849869221b09d3d81c5a21f0 |

Ca bổ sung giữ WOFF2 lỗi suốt boot và thêm 20 giây tại trường, rồi mở lại route và phát sự kiện online; ảnh atlas lấy trực tiếp từ texture đang vẽ. Repaint: Có; lỗi probe: —.


| Safari font | Hành trình | Consumer bổ sung | Cảnh báo font theo tag |
|---|---|---|---|
| safari_font_css | 7/7 | chess_fallback: Đạt; special_fallback: Đạt; bus_stop_fallback: Đạt | [font] school signs=1; [font] place signs=1 |
| safari_font_woff | 7/7 | chess_fallback: Đạt; special_fallback: Đạt; bus_stop_fallback: Đạt | [font] school signs=1; [font] nq blackboard=2; [font] nq=1; [font] place signs=1; [font] class photo=1; [font] board=1; [font] special interior=1; [font] transit=1 |
| safari_font_delay | 7/7 | chess_fallback: Đạt; special_fallback: Đạt; bus_stop_fallback: Đạt | [font] nq blackboard=2; [font] nq=1 |
| safari_font_recover | 7/7 | chess_fallback: Đạt; special_fallback: Đạt; bus_stop_fallback: Đạt | [font] school signs=1; [font] nq blackboard=2; [font] nq=1; [font] place signs=1; [font] class photo=1; [font] board=1; [font] special interior=1; [font] transit=1 |

Các ảnh `safari_font_*`, telemetry của từng ca và log request `E/safari-font-requests.jsonl` giữ kết quả thực tế. Những click Safari bị stale/không interactable rồi được thử lại không được tính là page error của game.

Safari resource-error khi cố tình chặn font (tách khỏi exception JavaScript): safari_font_css=0, safari_font_woff=2, safari_font_delay=2, safari_font_recover=2. Observer cũ không ghi href của link nên hai resource event ở đầu ca WOFF2 không có URL; các exception/rejection có stack/message được giữ riêng.


| Safari trước/sau | Face loaded trước | Face loaded sau | Ảnh |
|---|---|---|---|
| safari_font_delay | 23 | 23 | safari_font_delay_before/after.png |
| safari_font_recover | 0 | 9 | safari_font_recover_before/after.png |

Ca delay Safari cũng chụp trước sau khi face đã tải; không dùng nó để chứng minh fallback trước mốc 20 giây. Trong hành trình delay, NQ/blackboard vẫn nhận NetworkError từ FontFaceSet và đi vào degrade; cảnh báo này được giữ nguyên, không gọi tất cả consumer đã có font thật. Bằng chứng fallback→font thật riêng nằm ở ca recover và atlas trường có cùng resident list.


## Va chạm, cầu thang và tải lại


| Phép thử | Kết quả | Bằng chứng |
|---|---|---|
| 12 tường tầng hai, mỗi tường 3 giây | 0 lần xuyên; độ xuyên lớn nhất 0 m | collision.json → devices[0].walls |
| 3 lan can, mỗi lan can 3 giây | Cao độ không đổi; không cứu hộ khi đẩy; dịch ra ngoài tối đa 1,420 m rồi dừng, trong ngưỡng biên 1,6 m của probe | collision.json → parapets |
| Cổng phố → sân bằng phím | 199 waypoint; 17,846 s; đạt | collision.json → gateToYard |
| Cửa L1/L2 | E vào, Escape ra, đúng cao độ 2,08 / 6,13; không thêm rescue | collision.json → doors |
| Hai tư thế wedge cũ | S9 đi được 2,871 m; S2 2,982 m; mỗi pose đặt vào shell được cứu 1 lần, khi đi 0 rescue | collision.json → repros |
| Tải lại tầng hai/cầu thang | Không kẹt/rơi liên tục, nhưng mất cao độ: M2 | reload.json |
| 17 seam runtime | Receipt package so với source; không dùng source fallback | collision.json → package |

Các wall/repro đặt vị trí đầu rồi dùng phím thật; không gọi trực tiếp movement vector. Các lượt natural PC dùng WASD và kéo chuột; touch dùng CDP touch đi qua joystick thật. Hệ số quay, input và rescue được lưu cùng samples. Không coi pose bị đẩy ra khỏi shell lúc đặt ban đầu là cứu hộ phát sinh khi đi.

Độ xuyên ghi trong JSON là tâm qua mặt tường. Kiểm thêm đĩa người chơi bán kính 0,45 m: khoảng cách tâm nhỏ nhất PC 0,4499999999999127 m, touch 0,4499999999999442 m; độ chồng hình học tối đa 8,73×10⁻¹⁴ m, chỉ là sai số dấu phẩy động, dưới dung sai 10⁻⁹ m.


Lượt bổ sung tường/lan can bằng joystick thật: 12 tường × 3 s, 3 lan can × 3 s; xuyên tường=0, độ xuyên lớn nhất=0 m; page errors=0. `E/touch_walls.json` ghi input và cao độ trước/sau; ảnh `touch_wall_*`/`touch_parapet_*`.


| Thiết bị | Số lượt | Tới đích | Đạt cả ngưỡng | Max stall (s) | Rescue khi đi |
|---|---|---|---|---|---|
| Touch | 24 | 24 | 24 | 0.359 | 0 |
| PC | 24 | 23 | 21 | 7.285 | 0 |

Mỗi thiết bị: S9/S8/S2/S1/S6/S7 × lên/xuống × fixed/follow × một seed. Ngưỡng: tới đích trong 30 s, stall ≤1 s, không rescue khi đi. Đây là mẫu ngắn browser; không thay thế ma trận 200 seed.

PC: S9/down/fixed stall 1,468 s; S8/up/fixed 1,427 s; S8/up/follow chưa tới đích trong 30,016 s, max stall 7,285 s. `E/native_stall_classification.json` phân loại tất cả các episode này là `EDGE_DROP` bằng guard nguồn thật; pose cuối còn hướng đi được 1,5 m/0,5 s trong probe CPU. Không gọi PC 24/24 đạt.


Hành trình liên tục joystick:

| Chặng | Đạt | Giây | Ghi chú |
|---|---|---|---|
| street_yard | Có | 24.051 | complete |
| approach_S9 | Có | 20.352 | complete |
| S9_up | Có | 8.829 | complete |
| veranda_L2 | Có | 3.689 | entered |
| door_entry | — | — | — |
| classroom_door_roundtrip | Có | — | — |
| transfer_D8_to_D7 | — | — | S9 and S8 upper verandas are separate components; use the yard without teleporting |
| transfer_veranda_S9 | Có | 3.401 | complete |
| transfer_S9_down | Có | 6.038 | complete |
| transfer_yard_S8 | Có | 24.545 | complete |
| transfer_S8_up | Có | 6.059 | complete |
| S8_down | Có | 5.783 | complete |
| yard_S2 | Có | 17.428 | complete |
| S2_up | Có | 5.74 | complete |
| transfer_D7_to_D8 | — | — | S2 and S9 upper verandas are separate components; use the yard without teleporting |
| transfer_veranda_S2 | Có | 0.002 | complete |
| transfer_S2_down | Có | 5.8 | complete |
| transfer_yard_S9 | Có | 32.708 | complete |
| transfer_S9_up | Có | 6.113 | complete |
| S9_down | Có | 5.796 | complete |


Hành trình liên tục PC + mouse-look:

| Chặng | Đạt | Giây | Ghi chú |
|---|---|---|---|
| street_yard | Có | 20.294 | complete |
| approach_S9 | Có | 17.25 | complete |
| S9_up | Có | 4.805 | complete |
| veranda_L2 | Có | 5.294 | entered |
| door_entry | — | — | — |
| classroom_door_roundtrip | Có | — | — |
| transfer_D8_to_D7 | — | — | S9 and S8 upper verandas are separate components; use the yard without teleporting |
| transfer_veranda_S9 | Có | 2.9 | complete |
| transfer_S9_down | Có | 4.817 | complete |
| transfer_yard_S8 | Có | 20.661 | complete |
| transfer_S8_up | Có | 5.033 | complete |
| S8_down | Có | 4.705 | complete |
| yard_S2 | Có | 14.374 | complete |
| S2_up | Có | 4.727 | complete |
| transfer_D7_to_D8 | — | — | S2 and S9 upper verandas are separate components; use the yard without teleporting |
| transfer_veranda_S2 | Có | 0.001 | complete |
| transfer_S2_down | Có | 5 | complete |
| transfer_yard_S9 | Có | 27.383 | complete |
| transfer_S9_up | Có | 4.717 | complete |
| S9_down | Có | 4.818 | complete |

S9 thuộc dãy D8, S8/S2 thuộc dãy D7; các hiên tầng hai không cùng component. Đường đi liên tục bổ sung xuống sân/đổi dãy/lên lại, ghi bằng các chặng `transfer_*`; chỉ đặt pose tại đầu hành trình. Không khẳng định có đường trên cao nối S9→S8 hoặc S2→S9. Các lượt đầu bị role picker chặn và lỗi planner “navigation endpoints disconnected” được giữ trong log nhưng loại khỏi đánh giá va chạm. Lượt retry đầu chờ role trước khi bước qua cổng cũng không hợp lệ; lượt final bỏ chờ này và chọn khách khi hộp thật xuất hiện.


### So với NQCOLLIDE7, 200 seed mỗi ô


| Thang | Chiều | Camera | ON hôm nay | OFF hôm nay | ON/OFF cuối NQCOLLIDE7 | Đối chiếu |
|---|---|---|---|---|---|---|
| S9 | up | fixed | 135 | 131 | 135/131 | Khớp |
| S9 | up | follow | 164 | 163 | 164/163 | Khớp |
| S9 | down | fixed | 139 | 139 | 139/139 | Khớp |
| S9 | down | follow | 200 | 200 | 200/200 | Khớp |
| S8 | up | fixed | 123 | 121 | 123/121 | Khớp |
| S8 | up | follow | 170 | 171 | 170/171 | Khớp |
| S8 | down | fixed | 137 | 140 | 137/140 | Khớp |
| S8 | down | follow | 200 | 200 | 200/200 | Khớp |
| S2 | up | fixed | 190 | 190 | 190/190 | Khớp |
| S2 | up | follow | 200 | 200 | 200/200 | Khớp |
| S2 | down | fixed | 196 | 195 | 196/195 | Khớp |
| S2 | down | follow | 200 | 200 | 200/200 | Khớp |

4.800 lượt CPU dùng controller nguồn thật, **không phải 4.800 lượt input browser**. Tỷ lệ hoàn thành khớp 12/12 ô với báo cáo cuối NQCOLLIDE7. S8/up/follow vẫn 170<171 và S8/down/fixed vẫn 137<140; command `--require-safe` vẫn đỏ đúng hạn chế có sẵn. Không tuyên bố FACT B đã xong hoặc cầu thang hoàn toàn trơn tru. Pose S9_edge cũ cũng có stall. Chưa thấy số hoàn thành xấu hơn baseline được giao. `E/natural-200.json`/`.log` giữ toàn bộ chạy.


### Bốn bot, 20 phút thực

| Bot / seed | Samples | Frame audit | Rescue | Không còn hướng đi | Xuyên / rơi |
|---|---|---|---|---|---|
| 1 / 190011 | 1119 | 69843 | 0 | 0 | 0 / 0 |
| 2 / 190012 | 1101 | 68228 | 0 | 0 | 0 / 0 |
| 3 / 190013 | 1136 | 67483 | 0 | 0 | 0 / 0 |
| 4 / 190014 | 1077 | 65669 | 0 | 0 | 0 / 0 |

Thời gian thực 1200.802 s, seed 190011–190014, phím WASD thật; có probe tám hướng khi nghi ngờ đứng yên. Nếu tự bước vào room, bấm Escape rồi tiếp tục và không dùng tọa độ ngoài trời đóng băng để kết luận kẹt. Lượt đầu có 255 báo kẹt giả, cả 255 ở `indoor=true`; đã giữ dữ liệu thô và chạy lại đủ 20 phút với phân loại đúng. `E/bots_recheck.json` là lượt dùng để kết luận.


Ca vào lại từ vị trí lưu nằm trong solid: đạt (`E/reload_retry.json`). Cứu đúng một lần về (-205,45; 2,08; 305,8), ổn định trong 20 mẫu gần 10 giây, sau đó đi tiếp 4,547 m bằng phím. Không dùng lượt đầu chưa vào được phố để kết luận lỗi sản phẩm.


## NQTAIL1, NQLOW1 và NQV3M


| Khung | Hướng nhìn | Prompt | Nút dùng | Hành động |
|---|---|---|---|---|
| 1366×768 | sign | place-sign | E | {"card": true, "mounted": null, "title": "Nhà thờ chính tòa Hải Phòng"} |
| 1366×768 | bicycle | mount | E | {"card": false, "mounted": "bike", "title": "Nhà thờ chính tòa Hải Phòng"} |
| 932×430 | sign | place-sign | #ctxBtn | {"card": true, "mounted": null, "title": "Nhà thờ chính tòa Hải Phòng"} |
| 932×430 | bicycle | mount | #btnRideT | {"card": false, "mounted": "bike", "title": "Nhà thờ chính tòa Hải Phòng"} |
| 430×932 | sign | place-sign | #ctxBtn | {"card": true, "mounted": null, "title": "Nhà thờ chính tòa Hải Phòng"} |
| 430×932 | bicycle | mount | #btnRideT | {"card": false, "mounted": "bike", "title": "Nhà thờ chính tòa Hải Phòng"} |

Xe đạp fixture được đặt cạnh biển Nhà thờ trong game offline. Biển phía trước được ưu tiên; quay về xe thì hành động đổi sang xe. Trên touch, xe dùng nút riêng `#btnRideT` khi nút tay `#ctxBtn` ẩn; không bấm nút ẩn để kết luận thất bại. Nhãn hiển thị/aria-label được lưu ở `E/prompt_hud.json`.


Phụ đề: 96 mẫu (3 khung × vi/en × 16 câu); 0 mẫu thiếu/ẩn/sai phase, 0 mẫu giao avatar/điều khiển. Lượt này cố định đồng hồ và đối chiếu phase thực với phase yêu cầu. Lượt đo cũ bị clock drift không được dùng làm bằng chứng đủ coverage. L1 là nút hành động giao dải nhiệm vụ, tách khỏi phụ đề.

Bốn mẫu màn ngang ở lượt kế tiếp bị ẩn đúng quy tắc nhường toast tên địa điểm (`css/nq.css:102`); lượt cuối chờ toast thật tắt rồi đo lại, không sửa CSS hoặc cưỡng chế hiện phụ đề. Dữ liệu trước khi chờ toast được giữ ở `E/caption_recheck_before_toast_wait.json`.


| Khung | HUD trước | Điện thoại | Bản đồ | Kết quả trống | HUD sau |
|---|---|---|---|---|---|
| 1366×768 | controls hiện, clock hiện, yard hiện | yard ẩn | yard ẩn | yard ẩn | yard hiện, controls hiện, clock hiện |
| 932×430 | controls hiện, clock hiện, yard hiện | controls ẩn, clock ẩn, yard ẩn | controls ẩn, clock ẩn, yard ẩn | yard ẩn | yard hiện, controls hiện, clock hiện |
| 430×932 | controls hiện, clock hiện, yard hiện | controls ẩn, clock ẩn, yard ẩn | controls ẩn, clock ẩn, yard ẩn | yard ẩn | yard hiện, controls hiện, clock hiện |

HUD: overlay hoa là **mô-đun đóng gói thật với tổng fixture=12**, phối hợp controls/clock trường thật. Kiểm ẩn rồi hiện lại sau đóng modal; đây là kiểm layout/CSS, không phải chứng minh backend tổng hoa ở máy chủ thật. Caption nhường drum được kiểm cả selector và module renderer.


| Form tri ân | Bàn phím mô phỏng | Giao control | Đáy nút gửi | Giới hạn viewport |
|---|---|---|---|---|
| 1366×768 | Không | 0 | 685 | 768 |
| 1366×768 | Có | 0 | 634.5 | 434.4 |
| 932×430 | Không | 0 | 347 | 430 |
| 932×430 | Có | 0 | 191 | 248.5 |
| 430×932 | Không | 0 | 815.5 | 932 |
| 430×932 | Có | 0 | 442 | 524.6 |

Quét mọi scrollTop nguyên của form thật: không control nào bị submit che. Hai khung touch có nút gửi nằm trong visualViewport khi mô phỏng bàn phím; **không phải bàn phím iPhone vật lý**. Hàng PC bật visualViewport giả không được dùng làm tiêu chí keyboard mobile.

Biển THPT: offset 2,65 m, trụ gần trục cổng cách 1,64 m; kiểm metadata dist ở cả T3/T1, kiểm phím qua cổng, Node signpost regression xanh. Kits mặc định `on=false`, không cells/buildings/queue; opt-in `prepareKits` trên module nén trả true và không còn mismatch digest. Đây là đối chứng metadata/gate mặc định; không phải so pixel toàn thành phố với ảnh bản cũ.


life2: 36 join HTTP 200 ghi nhận trong 34 ca có join/life2; số response life2 403 = 0. Trình tự/status từng ca ở `E/results_summary.json` và `E/events.jsonl`; không đọc response xác thực.


NQV3M trên module dist trong browser: `{"names": [{"input": "Lê Hạ Bộ", "ok": true, "review": true}, {"input": "Le Ha Bo", "ok": true, "review": true}, {"input": "Nguyễn Văn An", "ok": true, "review": false}], "reconnect": {"fixture": "real packaged sync with controlled transport, not an end-to-end WAN test", "posts": 1, "sendDelayMs": 0.2999999523162842, "status": "online"}}`. Probe reconnect dùng transport điều khiển và note fixture; không giả làm thử ngắt mạng WAN toàn bộ UI. Node regression bổ sung kiểm hold đúng cụm có/không dấu, tên thường, back-off 5xx/disabled và khoảng cách POST.


## Điều khoản và Quyền riêng tư


| Trang | Ngôn ngữ | Khung | Ngày cập nhật | Chữ nháp | Tràn ngang | mailto trusted |
|---|---|---|---|---|---|---|
| terms | vi | 430×932 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| privacy | vi | 430×932 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| terms | en | 430×932 | Last updated: 19 November 2026 | Không | Không | Có |
| privacy | en | 430×932 | Last updated: 19 November 2026 | Không | Không | Có |
| terms | vi | 932×430 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| privacy | vi | 932×430 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| terms | en | 932×430 | Last updated: 19 November 2026 | Không | Không | Có |
| privacy | en | 932×430 | Last updated: 19 November 2026 | Không | Không | Có |
| terms | vi | 1366×768 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| privacy | vi | 1366×768 | Cập nhật lần cuối: 19/11/2026 | Không | Không | Có |
| terms | en | 1366×768 | Last updated: 19 November 2026 | Không | Không | Có |
| privacy | en | 1366×768 | Last updated: 19 November 2026 | Không | Không | Có |

Đủ heading, wrap từ dài và scrollWidth không vượt viewport ở cả 12 ca. Mailto được kích hoạt bằng click tin cậy rồi chặn điều hướng hệ điều hành; **không mở/gửi email**. Landing và settings: 8 liên kết thực mở đúng terms/privacy và đúng vi/en (`E/legal_links.json`).


| Luồng | Ngôn ngữ | Trạng thái thực / fixture | Đích đã mở | Lỗi probe |
|---|---|---|---|---|
| mặc định | vi | khai tuổi cũ | /privacy.html → vi | — |
| entry2=1 | vi | Reveal existing packaged consent DOM: local identity provider is disabled, so entry2 selects legacy-age | /terms.html?lang=vi → vi, /privacy.html?lang=vi → vi | — |
| mặc định | en | khai tuổi cũ | /privacy.html → en | — |
| entry2=1 | en | Reveal existing packaged consent DOM: local identity provider is disabled, so entry2 selects legacy-age | /terms.html?lang=en → en, /privacy.html?lang=en → en | — |

Gói mặc định `ENTRY_V2_DEFAULT=false`: không có dòng `.entry-consent` trên luồng cũ, có liên kết privacy ở bước khai tuổi. Entry2 bật riêng gặp `legacy-age` vì identity provider local tắt; khi cần, probe chỉ hiện DOM consent đã có trong module đóng gói để bấm các liên kết. Không coi đó là nghiệm thu đăng nhập nhà cung cấp thật.


Đối chiếu câu nhắc giờ / không khóa 16–17 (`E/playtime.json`):

| Age band | Enforce | Reminder rút ngắn | Bộ đếm đã dùng (s) | Blocked | Kết nối cuối |
|---|---|---|---|---|---|
| 16-17 | Không | 5 | 3670 | Không | live |

Toast nhìn thấy: Bạn đã chơi 0 phút hôm nay. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé.; Bạn đã chơi 61 phút hôm nay. Đứng dậy vận động, uống nước và cho mắt nghỉ một chút nhé..

Máy chủ riêng giữ `PLAYTIME_ENFORCE=false`, rút ngắn reminder xuống 5 s sau khi clone config thử nghiệm; cộng 3.660 giây vào bộ đếm cho fixture 16–17 để đi qua ngưỡng 60 phút. Đây là thời gian sử dụng giả lập tại server, không tuyên bố đã ngồi chơi thật 61 phút. Chỉ đánh giá các câu pháp lý kiểm được bằng browser; không suy ra thực thi retention/xóa dữ liệu ở production. Không phát hiện mâu thuẫn pháp lý bổ sung trong các hành vi đã xác minh.


## Mười phút trung tâm


`E/downtown_10_minutes.json`: 600.5075 giây; page errors=0.

| Bước | Kết quả | Lỗi |
|---|---|---|
| spawn_coach | Đạt | — |
| landmark_card_vi_en | Đạt | — |
| map_search_directions | Đạt | — |
| ride_vehicle | Đạt | — |
| city_two_interiors | Đạt | — |
| talk_two_npcs | Đạt | — |

`E/downtown_isolated_10_minutes.json`: 600.5108000000715 giây; page errors=0.

| Bước | Kết quả | Lỗi |
|---|---|---|
| spawn_coach | Đạt | — |
| landmark_card_vi_en | Đạt | — |
| map_search_directions | Đạt | — |
| ride_vehicle | Đạt | — |
| city_two_interiors | Đạt | — |
| talk_two_npcs | Đạt | — |

Lượt gồm spawn/coach, biển và thẻ thông tin, bản đồ/chỉ đường, lên xe, nội thất và NPC; theo dõi đủ 10 phút thực. Có đặt vị trí hỗ trợ và gọi action/API module trong một số bước, không gọi là hành trình đi bộ hoàn toàn tự nhiên. Lượt online đầu trùng thời gian fixture font; lượt offline độc lập được chạy lại để loại nhiễu `__relocate` dùng chung server fixture.


## Bằng chứng, giới hạn và bàn giao


- Gallery `E/owner/index.html`: 62 ảnh GPU thật, chú thích tiếng Việt bằng HTML, không dùng SVG text; `E/owner/tom_tat.txt` đúng 8 dòng. Kiểm ở 1366 px và 430 px: không ảnh hỏng, không tràn ngang (`E/gallery_check.json`).
- JSON thô, observer, script tái hiện, log selector/regression/build và dist đều giữ dưới `E/`; bản bàn giao tại `/Users/macstudio/hp-world-work/jobs-out/NQVERIFY5/`.
- Một timeout popup chưa được catch làm bộ điều khiển Chrome đầu dừng; log `E/driver.log` được giữ. Đã bắt promise và chạy lại phần còn lại qua `E/resume_driver.mjs` trong GPU lease mới. Safari do job khởi chạy tiếp tục, không chiếm/đóng phiên Safari của job khác. Không lấy lỗi harness làm page error sản phẩm.
- Các hỗ trợ đặt pose, module-mounted consumer, synthetic visualViewport/clock/transport/time được công bố ở từng mục. Kết quả không chứng minh WAN, iPhone vật lý hoặc hành vi server production.
- Không sửa sản phẩm, không sửa oracle, không commit `E/`; chỉ commit báo cáo tiếng Việt trên nhánh job. Báo cáo docs/E/jobs-out đồng nhất byte khi bàn giao.


Chốt dữ liệu: 2026-11-19T05:44:21.289432+00:00.

STATUS: GO
