# F1b — cài đặt hỗ trợ tiếp cận và bảng màu bản đồ

Ngày chạy: 2026-11-05, hộp Linux VPS, Node 24.21.0, Chromium 156 + SwiftShader. Base duy nhất là root commit `4423a000bf9956f50d3f182a98a416db3dcaabec` của hộp, tương ứng snapshot noibo được giao; không dùng các SHA lịch sử làm đối chứng. Bằng chứng: `/work/evidence/f1b/`.

## Kết quả và phạm vi

- Item 1 giữ patch đã được duyệt: đổi sáu phím solo, lưu độ nhạy/đảo camera, phụ đề lớn và lựa chọn màu. Commit `a2a7727`.
- Item A sửa đường boot, thêm test TDZ, đưa alias vào bộ cache sẵn có và thêm shooter chẩn đoán. Commit `bbcdbdb`.
- Item B/C/D hoàn thiện bốn bảng màu, hình dạng, legend và kiểm chức năng. Commit `8cc7c81`; sửa tham số CDP và predicate chờ state của shooter trong commit chốt báo cáo sau khi kiểm runtime.
- `js/main.js`, tokens UI3, platform JS, dữ liệu thế giới, Activities, Board host API, fishing/kite và asset đều giữ nguyên. Chất lượng tiếp tục theo TIER; giả lập cảm ứng chỉ đổi UI.
- `render.js` chỉ thay đúng hai dòng: danh sách `names` tại dòng 55 và màu chấm địa danh tại dòng 145. CSS `.map2-poi*` và toàn bộ phần sau `/* J11` trùng byte với base.

## Boot trước, bằng chứng đỏ/xanh

Gate B: `boot1/summary.json` có `pass:true`, 0 pageerror; `__hp` sẵn sàng sau 67.129 ms, solo sau 79.207 ms, có ảnh thế giới `boot1/boot.png`, 0 JS/GLB cùng origin hỏng và 0 GLB có lần tải cuối lỗi. Không cần bisect.

`syncMapPalette()` ở `js/map2/index.js:109` chỉ chốt theme/mode, gọi `refreshPalette(); labelMetrics.clear(); drawLarge();`. `drawLarge()` trả về khi map đang đóng. `drawMinimap()` tại dòng 346 so `dataset.pcColor || 'normal'` với mode đã lưu; vì vậy selector solo, `restoreDisplay()` và tài khoản online đều được nhận ở lượt minimap tiếp theo. Không thêm observer, không gọi provider trong đường khởi tạo.

Đối chứng dùng `git archive` chính root commit, chỉ `js/css/tests`, vào `/work/base`; phụ thuộc được dùng qua liên kết tới bộ đã cài. Ba tệp test mới được chép sang đó và chạy bằng `node --test`:

| Tệp mới | Base | Bản sửa |
|---|---:|---:|
| `f1_a11y_settings.test.mjs` | 3 đạt / 3 trượt | 6/6 đạt |
| `f1_boot_order.test.mjs` | 0 đạt / 3 trượt | 3/3 đạt |
| `f1_cvd_palette.test.mjs` | 1 đạt / 16 trượt | 17/17 đạt |

Các dòng lỗi nguyên văn (bỏ thời gian chạy):

```text
✖ F1 solo PC: all six bindings apply, persist across input reload, reject conflicts and reset
AssertionError [ERR_ASSERTION]: forward has an accessible control
✖ F1 camera: PC and touch save immediately; mount and pure boot helper clamp and restore
AssertionError [ERR_ASSERTION]: solo PC sensitivity slider
✖ F1 solo display: enum and large subtitles persist and restore at boot; solid stays last
AssertionError [ERR_ASSERTION]: solo colour-vision selector
✖ F1b palette sync is safe before pState initialization with a live minimap
AssertionError [ERR_ASSERTION]: missing boot-safe function syncMapPalette
✖ F1b red-green/day/normal: 7 roles pair >=20, land >=15, contrast >=3
AssertionError [ERR_ASSERTION]: missing --map-accent (red-green/day)
```

Log đầy đủ: `a11y_base.txt`, `boot_order_base.txt`, `cvd_base.txt`. Lệnh tập trung đúng yêu cầu với `--import ./tests/net/register.mjs` đạt **26/26**, không skip (`focused_final.txt`). Test CVD chỉ dùng Node/built-in; giữ ma trận Machado, CIEDE2000, tự kiểm Sharma 2005 cặp 1/17 và parser CSS của F1F; không khởi động browser.

A3c dựng riêng index của F1F trong `/work/f1f`, không làm bẩn `/work/base`, rồi chạy đúng `observePalette()` với provider chưa được khởi tạo. `tdz_proof.mjs` / `tdz_proof.txt` ghi:

```text
PASS: rejected F1F reproduces the boot failure under the pre-pState stubs.
ReferenceError: Cannot access 'pState' before initialization
    at Object.provider (.../tdz_proof.mjs:6:58)
    at pos (.../tdz_proof.mjs:7:25)
    at sync (eval ..., <anonymous>:7:48)
    at observePalette (eval ..., <anonymous>:21:3)
```

Bài học: `initMinimap()` ở `main.js:376` chạy trước `const pState` tại dòng 394. `pos()` đồng bộ trên đường này làm module main reject; bootguard bắt lỗi nên không nhất thiết có pageerror/console error. Shooter chờ cả `__hp.teleport` lẫn `#bootLoopDialog`, và khi lỗi dùng lại `import(new URL('js/main.js',location.href).href)` với race 15 s để lấy lỗi evaluation đã cache, hoặc ghi `pending: main.js still evaluating` nếu còn treo.

## Schema solo và thứ tự ưu tiên

Record JSON `localStorage['hp3d.ui3.display']` được merge từng trường, không ghi đè lựa chọn khác:

| Trường | Dạng / mặc định | Solo | Khi online áp dụng tài khoản |
|---|---|---|---|
| `keys` | `forward:KeyW, back:KeyS, left:KeyA, right:KeyD, jump:Space, interact:KeyE` | Lưu ngay; nạp lúc module input khởi tạo | `setBindings(v.keys || {})` thắng local |
| `cameraSensitivity` | số 0,2–3; mặc định camera hiện tại/1 | PC slider 0,2–3; touch 0,25–2; helper clamp 0,2–3 | giá trị tài khoản thắng local |
| `invertCamera` | boolean, mặc định false | PC chỉnh; helper khôi phục vào camera được truyền vào | giá trị tài khoản thắng local |
| `colorVision` | `normal`, `red-green`, `blue-yellow`; mặc định `normal` | restore vào `dataset.pcColor` và selector lưu ngay | `v.colorVision || 'normal'` thắng local |
| `largeSubtitles` | boolean, chỉ `true` bật | restore vào `dataset.pcSubtitle` | tài khoản thắng local |
| `textScale` | số 1–1,5; mặc định 1 | giữ cỡ chữ local | local hợp lệ có ưu tiên |
| `reduceMotion` | boolean | giữ lựa chọn local kể cả false | local có trường thì thắng tài khoản |
| `solid` | boolean | lựa chọn panel local qua theme API | không có trường tương ứng trong payload account này |

Trong các trường dùng chung với account, **chỉ `textScale` và `reduceMotion` giữ ưu tiên local**. `uiTheme` là hợp đồng theme riêng đã có, không thêm vào schema solo này.

`input.js:24` có `saveBindings()` kiểm action/code hợp lệ và trùng phím rồi lưu; `loadSavedBindings()` tại dòng 32 bỏ dữ liệu hỏng và trả mặc định. Lời gọi tại dòng 120 đặt sau toàn bộ state mà `releaseKeys()` dùng, trước `initInput()`. Nhờ vậy nạp lại module/boot nhận phím đã lưu, không tạo TDZ mới. Esc huỷ bắt phím, Defaults khôi phục sáu phím và keycap có nhãn truy cập/focus ring.

Hook camera **còn chờ tích hợp**, chỉ được ghi tài liệu theo phạm vi F1b. Thêm import trong `js/main.js`:

```js
import { applyStoredCamera } from './phone/settings4.js';
```

Ngay sau anchor hiện ở dòng 897:

```js
initPhone({ game: gameCtx, keys: releaseKeys });
applyStoredCamera(cam);
```

Hiện helper đã dùng khi mở Settings solo. Trước khi host thêm hook này, không khẳng định camera local được phục hồi ngay đầu game khi chưa mở Settings.

## Bảng màu và ngưỡng

Normal dùng sáu alias trực tiếp tới token gốc; bốn override chỉ ghi alias và `--map-route`. Không override `--accent`, `--teal`, `--sun`, `--sun-ink`, `--ink-2`, `--green`. Nền đất giữ `#F4ECDA` ban ngày / `#111F2D` ban đêm.

| Alias | Normal ngày | Normal đêm | Đỏ-lục ngày | Đỏ-lục đêm | Xanh-vàng ngày | Xanh-vàng đêm |
|---|---|---|---|---|---|---|
| `--map-accent` | `#CF2B1B` | `#FFB347` | `#360303` | `#836846` | `#db1429` | `#f79d24` |
| `--map-teal` | `#1B7A80` | `#3DD6C6` | `#2185b2` | `#34f1fc` | `#1d8a8c` | `#54d8c9` |
| `--map-sun` | `#F6B93B` | `#FFD27A` | `#a87c03` | `#f2edd2` | `#9d7b5e` | `#c6e71d` |
| `--map-sun-ink` | `#9A5A06` | `#FFD27A` | `#753c01` | `#bd9506` | `#7d3b08` | `#969833` |
| `--map-ink-2` | `#6B5A50` | `#9FB3C8` | `#474a55` | `#7c8cff` | `#514a52` | `#a99cff` |
| `--map-green` | `#2F7D5B` | `#5FD39A` | `#668a7c` | `#5fa194` | `#7a8830` | `#169060` |
| `--map-route` | `#1B7A80` | `#FFB347` | `#010737` | `#fefd1b` | `#044c54` | `#fce4b6` |

Thiết kế: ngày dùng tuyến navy/petrol sâu, nâu đất và vàng già trên nền kem; đêm giữ nền xanh tối, tuyến vàng hoặc kem sáng nhất, tách cyan/periwinkle khỏi nhóm ấm. Đã thử giảm độ bão hoà và làm dịu màu, rồi chọn mức còn dư ngưỡng: không ép cặp màu về cùng sắc chỉ để giống UI mặc định. `cvd/candidates.json` giữ các thử nghiệm chưa đạt, `cvd/final.json` giữ quyết định cuối. Mọi cặp của 7 màu đều kiểm, không chỉ những cặp thuận lợi.

| Chế độ | Theme | Mô phỏng | ΔE00 cặp thấp nhất | ΔE00 so đất thấp nhất | Contrast thấp nhất (không mô phỏng) |
|---|---|---|---:|---:|---:|
| red-green | day | normal | 22.7793 | 33.1326 | 3.2179:1 |
| red-green | day | deutan | 21.1142 | 30.3129 | 3.2179:1 |
| red-green | day | protan | 21.6825 | 27.7694 | 3.2179:1 |
| red-green | night | normal | 22.4581 | 36.3024 | 3.2071:1 |
| red-green | night | deutan | 21.8441 | 38.6426 | 3.2071:1 |
| red-green | night | protan | 21.5411 | 35.0685 | 3.2071:1 |
| blue-yellow | day | normal | 21.6038 | 31.2964 | 3.2896:1 |
| blue-yellow | day | tritan | 21.0047 | 31.3146 | 3.2896:1 |
| blue-yellow | night | normal | 21.2731 | 43.7636 | 4.1284:1 |
| blue-yellow | night | tritan | 21.0551 | 36.1545 | 4.1284:1 |

Ngưỡng test không hạ: ΔE00 cặp ≥20, với đất ≥15, WCAG contrast ≥3,0:1. L* tuyến đường cách màu gần nhất theo chiều sáng ít nhất 3,08 ở bốn bảng; tuyến tối nhất ngày và sáng nhất đêm theo thị giác thường. Nét tuyến giữ 5 px ngày / 5,5 px đêm, có casing/glow sẵn có; chỉ CVD thêm nét đứt `card` ở giữa. Normal không đổi giá trị màu hay kiểu tuyến; khác biệt hình học chủ ý là square/diamond/teardrop.

## Kiểm toán đỏ/lục và tín hiệu ngoài màu

| Vị trí | Màu/cue hoặc lý do giữ nguyên |
|---|---|
| `js/map2/render.js:55` | Sáu alias vào cùng cache key theo giá trị CSS; đổi mode làm mới tile, không thêm cache màu riêng. |
| `js/map2/render.js:145` | Chấm địa danh tìm thấy/chưa tìm thấy dùng map-green/map-accent. Vẫn là chấm nhỏ, được phân biệt bằng palette đã mô phỏng; không đổi hình ngoài phạm vi hai dòng render. |
| `js/map2/index.js:170` | Nhiệm vụ dùng map-sun; các marker lớn vẫn có glyph/nhãn. |
| `js/map2/index.js:176` | Ăn uống map-sun-ink + tròn; việc làm map-teal + vuông. DOM lớn giữ bát ăn/cặp tài liệu. |
| `js/map2/index.js:178` | Bãi xe map-ink-2, chấm nhỏ và nhãn khi đủ chỗ. |
| `js/map2/index.js:184` | Bạn bè map-teal; ngoài rìa map-sun và kích thước/vị trí mép. DOM lớn có glyph bạn bè. |
| `js/map2/index.js:186` | Ghim giữ `pin.color` do người dùng chọn, chỉ giá trị rỗng mới fallback map-accent; hình giọt nước. Không hứa contrast/ΔE cho màu tự chọn. |
| `js/map2/index.js:187` | Điểm đã tìm được dùng map-accent, điều kiện found/layer giữ nguyên. |
| `js/map2/index.js:188` | Trải nghiệm dùng map-sun, chấm lớn/nhãn. |
| `js/map2/index.js:190` | Điểm đến map-accent + thoi, cả điểm nằm ngoài minimap. |
| `js/map2/index.js:191` | Người chơi map-teal + mũi tên viền card. |
| `js/map2/index.js:151` | Tuyến đường map-route, casing/glow và nét đứt CVD phân biệt với các điểm. |
| `js/map2/index.js:228,343` | Ô chọn màu ghim và màu khởi tạo ghim giữ hợp đồng base; màu lưu là lựa chọn riêng, không bị bảng màu đè lên. |
| `js/map2/index.js:385` | Mũi tên dẫn đường trong thế giới giữ `#ffe2a1`/`#ffe1a0`; không có cặp màu đối lập, độ sáng cao theo các mô phỏng đã giao. |
| `css/map2.css:199` và các rule `.map2-poi*` | Giữ nguyên toàn bộ marker DOM; glyph/check/số, fill, ring và trạng thái truy cập đã có. Không thêm override CVD hay pseudo-element chọn mới. |
| `css/map2.css:250` | Legend chỉ hiển thị trong hai mode CVD, 8 hàng vi/en qua `local()`; tất cả fill lấy từ SET. |
| `css/platform.css` / `css/map2.css:47` | Xoá đúng hai filter cũ; chuyển nguyên rule phụ đề lớn sang CSS được solo nạp, đúng một bản. |

## Bằng chứng trình duyệt

Lần full đầu (`shots_attempt1/`) đã vào solo, 0 pageerror nhưng shooter dừng khi tắt touch: Chromium 156 từ chối `maxTouchPoints:0`. `boot_error.json` ghi `mainImport:"ok"`, loop dialog false, pageerrors/consoleErrors/failedJSRequests đều rỗng. Đã sửa thành điểm chạm hợp lệ 1 cả khi `enabled:false`; đây chỉ là tham số giả lập. Giữ log lỗi, không ghi đè bằng chứng.

Lượt full thứ hai (`shots_attempt2/`) xác nhận PC/touch không tràn, đổi phím hoạt động (KeyI 0,57663 m; KeyW 0,00076 m), nhưng predicate `async` trong `waitForFunction` trả Promise truthy quá sớm trên Playwright 1.48.2. Runtime palette vẫn đang ở mode trước nên assertion đã bắt lỗi. Đã sửa shooter giữ tham chiếu tới `map2State` thật và chờ bằng predicate đồng bộ; cả hai lỗi shooter đều có `mainImport:"ok"`, 0 pageerror. Bài giữ phím chạy ở viewport 640×360 để giảm tải CPU, bản đồ/ảnh PC vẫn 960×540; không thay TIER hay tốc độ game.

Lượt full cuối `shots/summary.json`: **pass:true**, 0 pageerror, 0 console error, 0 JS/GLB cùng origin thất bại, 0 lỗi cuối trong assetFetchLog. Có **12 PNG**, tổng **2,149,160 byte** (<25 MB). `__hp` sẵn sàng sau 61.499 s, vào solo sau 85.735 s. Đây là thời gian chờ chức năng trên CPU, không phải số đo hiệu năng.

Tổng cộng 4 lần mở browser trong phiên: Gate B + 3 lượt full, trong đó 2 lượt dừng vì lỗi shooter đã nêu; không có boot bisect. Mỗi lượt chỉ một browser/boot, không reload. Hai kết quả nghiệm thu là `boot1/summary.json` và `shots/summary.json`, đều `pass:true`.

| Ảnh (dưới `shots/`) | Nội dung |
|---|---|
| `boot.png` | Đã vào thế giới solo, màn tiêu đề ẩn |
| `touch_settings_controls.png` | Điều khiển cảm ứng, 390×540 |
| `touch_settings_display.png` | Chữ/hiển thị và selector màu, 390×540 |
| `pc_settings_controls.png` | Keycap có focus ring, forward đã đổi KeyI, 960×540 |
| `pc_settings_display.png` | Chữ/hiển thị PC, 960×540 |
| `map_normal_day.png` | Map normal ban ngày, đích và route đã được dựng |
| `map_red-green_day.png` | Đỏ-lục ban ngày |
| `map_blue-yellow_day.png` | Xanh-vàng ban ngày |
| `map_normal_night.png` | Normal ban đêm |
| `map_red-green_night.png` | Đỏ-lục ban đêm |
| `map_blue-yellow_night.png` | Xanh-vàng ban đêm |
| `map_legend.png` | Legend đỏ-lục ban đêm, panel đã cuộn xuống |

Cả PC/touch đều không tràn ngang: nhóm hiển thị scrollWidth/clientWidth **356/356**, màn Settings **388/388**; document width **960/960** ở PC và **390/390** ở touch. Keycap `:focus-visible` đúng, outline 2 px; hàng Chế độ màu dùng font-weight 600 như nhóm toggle.

Rebind qua control thật rồi đóng điện thoại và chờ hai khung: **KeyI giữ 10.780 s, displacement 0.576629 m (>0,5 m)**; KeyW nhắm cùng thời gian, giữ thực tế **10.789 s**, displacement **0.000712 m (<0,2 m)**. Camera được chờ ổn định trước phép thử KeyW để không nhận nhầm phần nội suy còn lại.

`tokens_runtime` **=** `tokens_node` cho 8 token × 6 mode/theme, so trim và không phân biệt chữ hoa thường. Route thật dài **431.499 m**. Hash canvas (cùng 932×460) khác ở mọi mode trong từng theme:

| Theme | Normal | Đỏ-lục | Xanh-vàng |
|---|---:|---:|---:|
| day | 832641640 | 3990556026 | 2914453303 |
| night | 3462527152 | 3012849273 | 142001794 |

Mỗi lần đổi selector giữ nguyên bộ đếm sự kiện theme, chứng minh cập nhật từ dataset check. Legend computed display là `none` ở normal, `grid` ở hai CVD; có đủ 8 hàng.

Shooter mỗi lượt chỉ mở một browser và boot một lần, đổi touch trong trang, không reload. Chọn màu qua `[data-color-vision]`, mở lại Maps rồi chờ `map2State.colorVision` đúng string hoặc null. Không dùng số khung cố định để xác nhận bảng màu. Node parser được chạy trước full boot để xuất `shots/tokens_node.json`; browser xuất `shots/tokens_runtime.json` và so từng giá trị đã trim/không phân biệt hoa thường.

## Kiểm hồi quy và phạm vi Git

Test ghim cuối: **88 bài, 85 đạt, 1 lỗi nền, 2 skip**, trùng base. Lỗi duy nhất:

```text
✖ rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice
TypeError: Cannot read properties of undefined (reading 'substring')
  at .../server/node_modules/@electric-sql/pglite/dist/index.js:1:6977
  at async createDb (.../server/src/db/db.js:147:3)
  at async TestContext.<anonymous> (.../tests/preship_fixset.test.mjs:133:14)
```

`pinned_base.txt` và `pinned_final.txt` giữ cùng tên/lỗi/stack; cùng thêm cờ `--test-force-exit` để lỗi DB nền không giữ tiến trình mở. Các test j11, map2_dom_perf, ui3_apps4 và tất cả bài ghim khác đều không có lỗi mới; không sửa bài ghim nào.

Lệnh whole-suite nguyên văn được chạy đầu tiên trên root chưa sửa nhưng treo sau lỗi PGlite của `ld_queue_frontage`; đã giữ `tests_base_initial_hung.txt` và `baseline_hang.txt`. Chạy riêng test này với `--test-force-exit` trả lỗi tương tự trong 1,32 s. Vì vậy **cả base và final thêm cùng cờ `--test-force-exit`**, chỉ buộc thoát sau khi test hoàn tất, không bỏ test hay sửa assertion:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-force-exit tests/*.test.mjs
```

| Whole suite | Tổng | Đạt | Lỗi | Skip | TODO |
|---|---:|---:|---:|---:|---:|
| Root/base | 1802 | 1699 | 86 | 16 | 1 |
| Final | 1828 | 1725 | 86 | 16 | 1 |

So **theo từng tên test** bằng `suite_comparison.json`: **0 lỗi mới**, **0 tên cũ bị mất**, 26 test mới. Tất cả 86 tên lỗi final cũng lỗi trên base; không bỏ test để lấy GO. Log đầy đủ: `tests_base.txt` / `tests_final.txt`; cả hai exit 1 do lỗi kế thừa.

`tools/ci_brand_grep.mjs`: đầu ra base/final trùng từng byte. Cùng 1 hit kế thừa `js/gfx/bench.js:44: iPhone`, 76 allow, 0 stale; không có hit mới. Không sửa allowlist.

`git diff --stat 4423a00` chỉ gồm 12 tệp cho phép: `js/input.js`, `js/phone/settings4.js`, `js/map2/index.js`, `js/map2/render.js`, `css/map2.css`, `css/platform.css`, ba test mới F1, `tools/qa/f1_shots.mjs`, `docs/F1b_REPORT.md`, và `KNOWLEDGE.md`. KNOWLEDGE chỉ append mục F1b ở cuối; mọi byte trước đó giữ nguyên. `render.js` đúng hai dòng thay thế; `platform.css` chỉ xoá ba rule yêu cầu; không có asset/phụ thuộc/symlink trong patch. Bằng chứng: `scope_audit.json` và `diff_stat.txt`.

`tools/diag.mjs`/`tour.mjs` không chạy trong hộp (runtime chỉ map/settings, boot và 0 pageerror đã được chứng minh bằng Gate B và lượt shooter cuối); host chạy chúng khi merge. SwiftShader không dùng để kết luận FPS, thời gian khung hay hiệu năng GPU.

## Tự phê bình và việc còn mở

- Palette đỏ-lục ban ngày buộc accent khá tối, ban đêm cyan/vàng vẫn mạnh để đủ bảy vai trò; host cần xem lại trên màn hình/GPU thật, đặc biệt chấm 3–4 px, vùng nhiều đường và độ chói ban đêm. Các số ΔE mô phỏng không thay trải nghiệm của người có khác biệt thị giác màu.
- Ở khung 960×540, sheet của Maps chiếm nhiều diện tích và notice tạm che một phần bản đồ normal ngày; ảnh app không cho xem toàn tuyến cùng lúc, dù canvas/state xác nhận tuyến đã dựng. Không sửa layout PC hoặc ẩn UI để làm ảnh rộng hơn. Legend 8 hàng dài hơn panel ở độ cao này; ảnh cuối thấy đoạn sau, hai hàng đầu đọc bằng cuộn.
- Legend thêm thông tin trong panel cuộn; cần xem khả năng đọc và thao tác bằng bàn phím/trình đọc màn hình ở độ phân giải thật. Ảnh hộp chỉ kiểm chức năng và bố trí nhỏ, không thay QA thiết bị.
- Những ghim màu tự chọn không nằm trong bảo đảm contrast/ΔE; hình giọt nước được giữ để nhận diện.
- Hook camera trong main còn chờ host thêm đúng anchor ở trên. Đây là việc cố ý để ngoài phạm vi, không được báo như đã tích hợp.
- Lỗi PGlite/fixture/asset/history của base cần các gói sở hữu xử lý; F1b chỉ chứng minh không tạo lỗi mới theo tên.

STATUS: GO
