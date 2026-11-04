# A18F — Nhãn thế giới không làm hỏng boot

A18F đã boot và vào game ở TIER 1/3, ngày/đêm, với 63 sprite nhãn và đúng một texture atlas. Probe font thật tái hiện A18 cũ ném `RangeError` ở nhãn thứ 19 trong `buildLandmarkSigns`; bản sửa dựng đủ 27 landmark. A18F sửa tại `js/world_labels.js`; giữ chữ ký `world.makeTextSprite`, font loading, token ngày/đêm, `labels=0` và một texture dùng chung. Chỉ bốn tệp trong phạm vi được sửa: module, test, KNOWLEDGE và báo cáo này.

## Dung lượng, hình học và vòng đời

Atlas 2048×2048 RGBA không mip: 16 MiB raster, một `CanvasTexture`, không có trang phụ. Mười hàng gồm 5 ô 352×88 + 1 ô 240×60, tiếp theo 17 hàng gồm 8 ô 240×60, tổng 196 ô. Gutter ngoài 2 px mỗi cạnh. Một ô nhỏ dành riêng cho fallback; còn **195 ô nhãn** (50 lớn + 145 nhỏ), cao hơn ngân sách 160 khoảng 22%. Ô nào cũng 4:1; pill được canh giữa với lề trong suốt, nên các override 16×4, 11×2,75 và 3,6×0,9 không kéo méo chữ.

Raster tối đa 32 px (thay cho yêu cầu thiết kế 44); NPC 36 và board 31 tương ứng 26 và 23. Atlas đo lại bằng font thật, giảm tối thiểu đến **22 px**, sau đó cắt theo grapheme và thêm “…”, không dùng `fillText(maxWidth)`. Pool lớn và nhỏ có thể mượn nhau; nếu mọi ô lớn đều còn sống, tên dài dùng ô nhỏ ở sàn 22 + ellipsis. Không có bảo đảm hiển thị đầy đủ 195 tên dài bất kỳ. Phép đo Chromium ban đầu cho “Bệnh viện Hữu nghị Việt Tiệp” tại 22 px là 309,563 px, vừa ô lớn (text budget 330 px). Cả 63 nhãn VI hiện có trong game hiển thị đầy đủ; board EN có hai giờ mở cửa dùng ellipsis đúng chính sách.

`ShelfPacker.place` trả `null` khi đầy hoặc quá cỡ. `makeSprite` khi hết cả hai pool trả một sprite thật dùng cùng ô “…” thường trú và cùng texture, chỉ `console.warn` một lần mỗi atlas. Không ghi đè ô của nhãn còn sống. Entry có refcount; dispose material/sprite giảm tham chiếu, idempotent, trả ô ngay khi không còn sprite dùng. `map.dispose()` ở callsite cũ là no-op để không phá map toàn cảnh. VI→EN→VI không tích luỹ tên cũ.

Chỉ entry mới được vẽ. Dirty texture được gộp bằng microtask, một lần cho cả batch tạo/đổi nhãn đồng bộ. Đổi font hoặc theme mới vẽ lại các entry sống và ô fallback. Font vẫn Be Vietnam Pro 600, WOFF2 self-hosted/fallback như A18. Màu chữ/nền/hairline vẫn theo `--ink` / `--glass-solid` / `--line`; không thêm accent theo loại. F3 giữ quyết định màu token để lane art xác nhận. F4: `cityx.js:139–141` vẫn đo Segoe UI 44 ở lane sở hữu; atlas bỏ qua ước lượng quá rộng và tự fit lại, không sửa cityx.

## Kiểm thử tự động và đối chứng

`node --test tests/a18_labels.test.mjs`: **6/6 đạt**. Test đọc 27 tên landmark, 7 NPC gốc, 20 NPC nhiệm vụ, 13 boardName (lấy chính biểu thức từ `npcs.js` + giờ trong JSON), tên mall từ i18n; đủ VI/EN = **136 lượt nhãn trước dedup**. Mô hình rộng 0,60×size×ký tự. Kiểm 180 khoá đồng thời, không chồng ô, một texture, dùng ≤195 ô, bốn vòng VI→EN→VI, tạo-mới-trước-dispose-cũ như callsite thật, bảo vệ tham chiếu chung, fallback khi atlas 512² đầy, warn một lần, 4:1, grapheme/ellipsis và upload theo batch. Log: `/work/evidence/a18F/labels-tests.log`.

Lệnh toàn suite đúng đề bài đã được chạy:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Nó giữ tiến trình ở lỗi PGlite của `ld_queue_frontage` hơn 5 phút; log nguyên trạng và ghi chú dừng ở `full-tests-exact-stalled.log/.txt`. Chạy lại cùng suite, thêm `--test-force-exit` để tiến trình lỗi không giữ handle: **1.184 test, 1.171 đạt, 7 lỗi, 6 skip** (`full-tests.log`). Không sửa test/server/dependency ngoài phạm vi.

Hộp chỉ có snapshot `d180cb6` (A18 đầu lượt), không có ref/object `box/A18`, `noibo`, `02115bbc` hay log `/work/evidence/a18/full-tests.log` của lượt A18 trước. Vì vậy không suy ra danh sách 8 lỗi cũ từ con số trong báo cáo cũ và không khẳng định đã tái chứng minh trên noibo. Thay vào đó, tạo worktree sạch `/work/a18F-base` tại `d180cb6`, chạy **từng tệp lỗi** trên đó với cùng dependency cài sẵn qua loader ngoài repo. Cả 7 lỗi dưới đây tái hiện cùng nguyên nhân; tên đầy đủ + hai kết quả + stack ở `failure-comparison.md/.json`, `base-first-failures.log`, `base-rest-failures.log`.

| Test lỗi | Nhánh sửa | Snapshot A18 gốc |
| --- | --- | --- |
| `a7_audio`: A7 serializer is byte-identical to the supplied base package output | Thiếu object `e5a50f2` | Cùng lỗi |
| `act_compact`: activities retain actual state counts and every authored coach key | Thiếu object `74050a34` | Cùng lỗi |
| `ld_invite`: first page code transfer delta stays under 10 KiB and art references have provenance | Không đọc được `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html` | Cùng lỗi |
| `ld_queue_frontage`: mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | PGlite `undefined.substring` khi tạo DB | Cùng lỗi |
| `ld_queue_server`: disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | PGlite `undefined.substring` | Cùng lỗi |
| `preship_fixset`: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | PGlite `undefined.substring` | Cùng lỗi |
| `tour_overlay_policy`: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Đường Chrome Windows không có trong hộp Linux | Cùng lỗi |

`git diff --stat box/A18` không chạy được do thiếu ref; lỗi lưu ở `diff-box-A18.log`. Đối chứng phạm vi dùng snapshot thật `d180cb6`.

## Boot, font thật và ảnh

Công cụ gốc `/opt/box/game-shot.mjs`, `quality=lite&qaTier=1`, `--time 10 --font-check`, 640×360: **PASS**, có `window.__hp`, đã vào game, 0 pageerror, 0 console error, 0 request JS/GLB hỏng, font tải đúng. Kết quả ở `/work/evidence/a18F/shots/boot_t1_day/summary.json`. Ví dụ lệnh đã chạy:

```sh
node /opt/box/game-shot.mjs --name boot_t1_day --path '/index.html?quality=lite&qaTier=1&server=off&aq=0' --time 10 --shots 1 --w 640 --h 360 --settle-s 40 --frames 0 --title-shot off --font-check --ready-timeout-s 900 --timeout-s 1200 --chrome-arg --remote-debugging-port=9222 --out /work/evidence/a18F/shots
```

Harness `game-shot-labels.mjs` trong evidence là bản công cụ hộp có thêm callback `capture-world.mjs` để chụp nhiều góc sau khi vào game; giữ kiểm boot/request/font của công cụ gốc. Tất cả chạy tuần tự, một Chromium mỗi lúc, cùng module/asset trong repo. Các lượt dùng `--time 10` / `--time 21`, `--font-check`, viewport 640×360, `&qaTier=1` / `&qaTier=3`. Nó đo renderer thật bằng cách owner-dispose rồi init lại ngay **cùng map** trong một tác vụ đồng bộ. Mọi lượt dưới đây có **63 sprite**, **55→55→55 entry** khi VI→EN→VI, **0 overflow**, **0 pageerror**, **0 request JS/GLB lỗi cuối**:

| Lượt | Texture trước / tạm bỏ atlas / init lại | Atlas đóng góp | Kết quả boot |
| --- | --- | --- | --- |
| `t1_day_clear` | 116 / 115 / 116 | 1 | PASS |
| `t1_night` | 108 / 107 / 108 | 1 | PASS |
| `t1_rap78_clear` | 108 / 107 / 108 | 1 | PASS |
| `t3_day` | 124 / 123 / 124 | 1 | PASS |
| `t3_night_clear` | 130 / 129 / 130 | 1 | PASS |
| `t3_rap78_day_clear` | 124 / 123 / 124 | 1 | PASS |

TIER 3 **dùng GLB lite do hộp cung cấp**: harness ánh xạ request GLB full sang tệp lite tương ứng và ghi từng thay thế vào `assetSubstitutions` của summary. Hộp không có bộ full; các lượt TIER 3 có 5–9 request horizon/audio full 404 (không phải JS/GLB), được giữ nguyên trong log. Đây là chứng minh boot/render nhãn ở TIER 3 với asset lite; không chứng nhận bộ asset full hoặc hiệu năng GPU thật. TIER 1 không có request hỏng. Không dùng thời gian/FPS/draw call SwiftShader để kết luận hiệu năng.

`evidence-index.json` là danh sách **16 ảnh được chọn**, kèm SHA-256, camera, tier, theme, text, cỡ chữ và đóng góp texture. Cả ba địa danh và NPC có ảnh ngày/đêm ở hai tier:

| Nhóm | Rạp Tháng Tám | Lê Chân / UBND / NPC Linh |
| --- | --- | --- |
| TIER 1 ngày | `shots/t1_rap78_clear/proc_lm_rap78.png` | `shots/t1_day_clear/` |
| TIER 1 đêm | `shots/t1_rap78_clear/proc_lm_rap78_night.png` | `shots/t1_night/` |
| TIER 3 ngày | `shots/t3_rap78_day_clear/proc_lm_rap78.png` | `shots/t3_day/` |
| TIER 3 đêm | `shots/t3_night_clear/proc_lm_rap78.png` | `shots/t3_night_clear/` |

Trong ba cột ảnh dùng chung thư mục, tên tệp là `proc_lm_lechan.png`, `proc_lm_ubnd.png`, `npc_guide.png`. Mỗi lượt có `fontcheck.png`, `label-probe.json`, `world-captures.json`, `summary.json`. Ảnh NPC thật là Linh gần camera; NPC4 hiện còn đặt scale 3,6×0,9, vẫn đúng 4:1. Chú Sáu nằm ngoài vùng NPC dựng của lượt game này, nên tên đó được kiểm bằng sprite thật của module trong probe DPR3 bên dưới.

Đã xem ảnh bằng mắt, không dùng cờ `visible` thay cho kiểm che khuất. Các góc đầu của Rạp bị mái Nhà hát che, được thay bằng camera gần hơn với đường nhìn kiểm bằng `footprints.topAt`. Góc đầu NPC ở ngoài ngưỡng 12 m đã được chụp lại gần hơn. File `t3_night_clear/proc_lm_rap78_day.png` đổi ánh sáng nhưng còn theme đêm cũng không được chọn; chụp ngày chuẩn bằng lượt `--time 10` riêng. Ảnh thử vẫn giữ để truy vết; chỉ `evidence-index.json` là tập nghiệm thu. Không sửa vị trí nhãn hay mã camera của game.

Probe độc lập `/work/evidence/a18F/atlas-browser-probe.mjs` chạy **module thật, Three.js thật, font WOFF2 thật** trong Chromium:

- `buildLandmarkSigns` của snapshot A18: **19 sprite rồi `RangeError: World label atlas is full at 19 labels`**; cùng hàm với atlas A18F: **27 sprite, không lỗi**.
- Toàn bộ VI+EN: **136 lượt / 88 entry**, không overflow; thêm tên dự phòng đạt **180 entry**, không chồng ô. Toàn catalog có cả NPC ngoài vùng chơi/mall: VI→EN→VI = **59→59→59**. Game thực tế dùng tập nhỏ hơn (55 entry).
- Atlas 512² bị ép đầy: 11 entry + 5 sprite fallback, **một warn**, fallback được renderer vẽ thành công. Một atlas trên renderer trống: **0→1 texture**.
- Viewport điện thoại **390×480 CSS, DPR3**; mỗi sprite scale **11×2,75**, chiếm 180×45 CSS px. “Tượng đài Nữ tướng Lê Chân” và “Bệnh viện Hữu nghị Việt Tiệp” hiển thị đủ ở **23 px native**, “Chú Sáu — Ngư dân Đồ Sơn” ở **24 px**, “Nhà hát lớn Hải Phòng” ở **30 px**, “Ủy ban nhân dân” ở **26 px**. Board EN hai giờ giữ **22 px + ellipsis**. Dấu tiếng Việt không bị cắt, chữ không bóp ngang. Đây là probe nhãn DPR3, chưa phải chạy toàn game trên điện thoại vật lý 390×844.

JSON đầy đủ: `atlas-browser-probe.json`; log: `atlas-browser-probe.log`. Ảnh trong `/work/evidence/quality/`:

- `a18F-phone-dpr3-day.png`, `a18F-phone-dpr3-night.png`: chữ/dấu/pill trong renderer thật, đã kiểm mắt.
- `a18F-packed-180.png`: atlas đã chứa 180 entry với font thật.
- `a18F-world-label-crops.png`: crop ngày/đêm của ba địa danh và NPC TIER 1.
- `a18F-reference-lechan-day.png`: reference chỉ đọc và A18F cạnh nhau, có chú thích camera khác nhau; không coi là so pixel cùng góc.

Màu token ngày/đêm và hairline đã được kiểm chức năng/ảnh trong hộp; quyết định mỹ thuật F3 vẫn để lane art xác nhận. Không có trang texture phụ, không sửa NPC/cityx/asset. Bằng chứng hiện khoảng 10 MB, dưới trần 50 MB, chỉ ở `/work/evidence/a18F/` và `/work/evidence/quality/`.

Checkpoint **`fda6731`** được tạo lúc 02:10 UTC (phút 22, trước mốc 40 phút), sau khi code/test/boot TIER 1 đã đạt. Commit kết thúc bổ sung báo cáo và kết quả TIER 3/DPR3; không đổi code đã được kiểm. Phạm vi diff so snapshot `d180cb6`: đúng bốn tệp được phép. Không push/deploy.

STATUS: GO


## Vòng sửa A18F-R1 (rà soát art)

- Medium (đã sửa): bảng tin EN hai khung giờ bị cắt “…” ở ô 352×88. Thêm lớp ô rộng 504×126 (4:1, 8 ô, chỉ atlas ≥1024²); chuỗi không vừa ô lớn ở sàn 22 px dùng ô rộng trước, ô nhỏ cuối cùng. Dung lượng 195 → 185 (vẫn ≥160, kiểm thử 180 khoá không tràn). Test mới: mọi boardName thật VI/EN hiện đủ, không ellipsis, ô 4:1.
- Low (chấp nhận, không sửa): nhãn cận cảnh trên điện thoại DPR3 hơi mềm (ô 352×88 phóng ≈2,5×). Tăng raster cần siêu mẫu (ô lớn hơn) mà kích thước chữ trong thế giới tỉ lệ nghịch với độ rộng ô, nên đổi cả bố cục nhãn; ngân sách 2048² không đủ cho ≥160 ô ở độ phân giải gấp đôi. Để ngoài phạm vi, độ tương phản/dấu vẫn đạt.
