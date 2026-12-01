# FIX1 — r186 GLSL và framing xe nâng sân QA

Hai phần sửa và các gate chức năng A4/A5, B4/B5 đã đạt; regression mục tiêu 104/104. Trạng thái chung NO-GO vì yêu cầu brand-grep 0 hit vẫn vướng một hit có sẵn ngoài allowlist.

06/11/2026. Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước tiên. Baseline là nội dung snapshot dispatch `3dec3aac5b06738abeb72f7a5be1bbf5e65e08ef`, sao chép các tệp đang có vào `/work/fix1-base` trước sửa; không suy luận tổ tiên từ Git. Bằng chứng ở `/work/evidence/fix1/`; `baseline.json`, `baseline-sha256.json.gz` và `base-sources/` giữ điều kiện đầu vào. Mốc dừng feature: 18:48:02 UTC (phút 150 từ 16:18:02).

## Preconditions

| Điều kiện | Kết quả theo nội dung tệp |
|---|---|
| P1 | Đạt: leaf có lời gọi năm đối số, chưa có shadowIntensity |
| P2 | Đạt: street có `totalEmissiveRadiance *= vColor;` |
| P3 | Đạt: vendor có chữ ký sáu đối số, shadowIntensity thứ ba; core REVISION 186 |
| P4 | Đạt: shooter có crop chỉ portrait; stage có cameraFraming và multiplier 1,85 |

## A — sửa và guard

`leaf_light.js` chỉ thêm `directionalLightShadows[0].shadowIntensity` giữa mapSize và bias. `street/materials.js` chỉ chọn `.rgb`. Gating T3/T2, profile truyền sáng, hằng số và các chương trình khi cờ tắt giữ nguyên. Commit sớm A: `a8689c8`.

Guard mới `tests/gfx_r186_glsl.test.mjs` parse cả ba overload `getShadow` trong vendor: đều N=6, tên tham số thứ ba `shadowIntensity`. Bộ đếm có ngoặc lồng và xuống dòng; kiểm GLSL phát ra qua T3/T2/T2M/T1/T0. `git grep -n 'getShadow(' -- js/` chỉ thấy `js/gfx/veg/leaf_light.js:7`; không có emitter khác. Scan mọi tệp `js/**/*.js` cùng các site `onBeforeCompile` không tìm thấy đích vec3 gán/nhân bare `vColor` nào khác. Danh mục ở `shader-inventory.json`, `getshadow-emitters.log`, `bare-vcolor.json`, scan thô `onbeforecompile-vcolor-scan.txt`.

Trên BASE chỉ overlay test mới, `node --test tests/gfx_r186_glsl.test.mjs`: **4 pass / 5 fail**, đúng hai profile T3/T2 thiếu đối số, kiểm emitter, opaque/emit sai RGB; không phải lỗi dependency. Trên FINAL: **9 pass / 0 fail/skip/TODO**. Log `a-base-red.log`, `a-base-red-command.json`, `a-final-green.log`.

`--compat-preexisting` vẫn được nhận; mỗi override chỉ đăng ký khi nguồn thực sự đổi. Trên nguồn FIX1 không đăng ký route, `qaShaderOverrides: []` cùng ghi chú no-op; trên nguồn base vẫn hai replacement. Đã chạy chính khối setup của harness với route recorder, lưu `compat-check.mjs` và `compat-check.json`. Không thay đường kiểm khác của harness.

## A — browser và cờ tắt

| gfx2=1 profile | Actual tier BASE/FINAL | Console errors B/F | Warnings B/F | Page errors B/F | GLSL B/F |
|---|---:|---:|---:|---:|---:|
| T3 | 3/3 | 12 / 9 | 97 / 67 | 0 / 0 | 3 / 0 |
| T2 | 2/2 | 14 / 9 | 103 / 67 | 0 / 0 | 3 / 0 |
| T2M | 2/2 | 6 / 5 | 82 / 67 | 0 / 0 | 1 / 0 |
| T1 | 1/1 | 1 / 0 | 82 / 67 | 0 / 0 | 1 / 0 |

Cả tám lượt bật cờ hoàn tất. Các lỗi khác đều là tải tài nguyên 404 có sẵn; không có lỗi shader khác để gán file/material/log line. Hai lỗi Lambert ở leaf, log base T3/T2 dòng GLSL 1408/1417; lỗi Standard ở street dòng 1722. GPU mọi lượt là SwiftShader, actual gfx profile đúng T3/T2/T2M/T1 (`source: qaProfile`). Mỗi lượt có một PNG và program sources gzip; raw console gồm cả location nằm trong `a-browser/summary.json`.

| gfx2=0 | Console errors B/F | Warnings B/F | Page errors B/F | Cache keys + vertex/fragment sources |
|---|---:|---:|---:|---|
| T1 | 0 / 0 | 67 / 67 | 0 / 0 | 94 / 94, giống hệt từng byte |
| T3, inventory hoàn tất | 5 / 5 | 67 / 67 | 0 / 0 | 222 / 222, giống hệt từng byte |

So tập đầy đủ `{cacheKey, vertex, fragment}` từ `renderer.info.programs`, không bỏ SHADER_NAME hay chuẩn hóa nguồn. Hash tập T1 `706a2d88ee5fa536ac159a517ebe28e860ba7f42793a748c96400e6973f3fcc8`, T3 `5bf6463dff6e1355c8c0db7058a5c447b8a477af875cfc8ee177915c1412810d`, cùng hash trên BASE/FINAL. Không console error mới. `a-gates-final.json`/`a-gates-final.mjs` đối chiếu raw gzip: cả sáu cặp đạt. Chuẩn hóa chữ ký lỗi bằng `Shader Error <GL>` và số source/line GLSL; không bỏ warning/pageerror khỏi log.

Cờ tắt T3 lượt đầu giữ 182/183 chương trình do deadline warmup 1.500ms trên CPU: cùng cache key Lambert chọn prefix SHADER_NAME `lm_ga_sign`/`lm_sign`, và BASE thiếu một biến thể `lm_museum_zinc`. Lượt mở deadline QA 600.000ms đã warmup complete trên cả hai, 213 chương trình chung giống hệt nhưng FINAL còn thêm một canvas/sRGB Le Chan Standard warm-rim variant. Không coi hai lượt này là identity PASS; giữ `a-off-t3-initial-diff.json`, `a-off-t3-complete-warm-diff.json` và các summary gốc.

Lượt chốt `a-off-t3-canonical/` chờ native warmup `reason: complete`, rồi gọi native `renderer.compileAsync` ở canvas target cho 2.271 scene objects hiện có, xếp theo material name/type/cache key và geometry layout. Cả hai 214 chương trình trước compile, 222 sau compile; shader/cache-key code nguyên trạng, không shader override, không xóa cache hay bỏ chương trình khi so. Exit0, browser đã đóng. Đây là cách hoàn tất inventory và cố định thứ tự cache trên CPU, không phải phép đo hiệu năng.

Diag: `tools/diag.mjs` chạy nguyên assertions qua loader thay launcher bằng kết nối CDP, theo mẫu G0b; cả BASE/FINAL đã chạy tới kết quả, exit1 chỉ vì cùng thiếu `audit/herokit_keep_v1.json` cam kết. Toàn bộ danh sách vấn đề giống hệt trong `diag-verified/comparison.json`, không có lỗi world/traffic/NPC/boat/JS mới. Adapter đầu có lỗi import tuyệt đối từ data URL, đã đổi sang file URL; giữ log lỗi ở `a-browser/diag-{base,final}.log` và kết quả đúng ở `diag-verified/{base,final}.log`. Không chạy launcher Windows.

Phương pháp: ma trận chính 12 context nối tiếp trong một Chromium, service worker bị chặn, 640×360. Hai recapture T3 riêng cũng tuần tự, không có hai Chromium đồng thời; recapture inventory chốt chạy sau B đã đóng. Đây là deviation về số session so với yêu cầu một session A duy nhất. Pose lấy từ `docs/E3bF_REPORT.md:119`: (685,4; 4,2; −323,9), h180, FOV60. Ép `qaTier`/`qaProfile` localhost, ghi actual tier/profile/GPU. QA chỉ đóng băng dt, ngày và RNG giống nhau; không override shader. T2/T3 dùng cùng lite twins được cấp, có danh sách fallback; full-only GLB n2s, horizon và audio thiếu được giữ trong log. PNG là bằng chứng chức năng, không phải GPU look/perf. Chromium 156.0.8078.73; chuỗi GPU nguyên văn mọi lượt: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.

## B — work rect và camera QA

Module thuần `tools/qa/g3b_framing.mjs` không import DOM hoặc Three. Stage và shooter dùng chung selectors cho hint/gauges/step/feedback/ghost/manifest/stick/actions/fork label. Work rect ghi canvas px, vùng trống px+NDC và cạnh chọn cho từng overlay. Xử lý thanh phủ trọn một trục trước, rồi trên xuống/trái sang phải; phân loại lại theo cạnh gần tâm overlay nhất trong NDC của phần còn lại. Nhờ đo theo NDC, action rail ở viewport ngang giữ cạnh phải dù khoảng hở dưới nhỏ hơn theo px. Controls đã nằm dưới hint hoặc ngoài rail không cắt thêm cạnh. Hai ca tổng hợp bổ sung kiểm riêng việc loại controls và action rail ngang; bản đầu đếm HUD hai lần được giữ trong `b-overlay-concern.json`, `b-overlay-unit-red.log`/`b-overlay-unit-rail-red.log`, bản sửa 21/21 ở `b-overlay-unit-green.log`; sau bổ sung case rail theo số đo thực và slot 366×695/820×241/1256×571, guard cuối 22/22 ở `b-unit-final.log`. Fit giải trực tiếp các bất đẳng thức perspective của tám góc Box3 theo hai trục: tìm khoảng cách nhỏ nhất có giao các khoảng offset, rồi dịch look-at theo mặt phẳng camera. Giữ hướng follow/place và FOV từ PORT_DESIGN; margin fit 0,04, kiểm 0,02. Phép chiếu có góc sau camera thất bại rõ ràng.

Camera thay đổi chỉ cho task xe nâng trong sân QA, recompute qua ResizeObserver hiện có. Nhánh không xe nâng giữ phép tính camera hiện tại. Shooter giữ 16 layout cases, overlap/clipping, contrast ≥4,5:1, targets ≥44px, một dòng/ellipsis/title manifest, held row và nhãn tải; giữ cả inset canvas portrait cũ ±0,95. Mọi layout xe nâng thêm kiểm work area và phân biệt `forklift_cropped` / `forklift_under_hud`.

Chạy FINAL checker trên **BASE stage nguyên byte**, kèm hook quan sát `PerspectiveCamera.updateMatrixWorld` để ghi ma trận (không sửa stage/props/UI/CSS): exit1, đúng **14 lỗi xe nâng**, không lỗi layout khác. PC rack bottom −2,4162 NDC; portrait vượt vùng hint. `b-base-red-final.log`, `b-base-red-final-command.json`, `b-base-check-final-overlaid.mjs`, raw `g3b-base-red-final/`.

FINAL `node tools/qa/g3b_shots.mjs --out /work/evidence/fix1/g3b-final`: **exit0, 18 ảnh stage + flag-off, 16/16 layout checks, 14/14 ca xe nâng đạt**, helper exit0. `b-final.log`, `b-final-command.json`, `g3b-final/{qa-summary,layout-checks}.json`. Work rect BASE/FINAL bằng nhau từng số. Bảng sau dùng px work **L,T,R,B** và NDC **L,R,B,T**, làm tròn bốn chữ số; fit/check margin lần lượt **0,04/0,02 cho mọi hàng**. Không góc nào sau camera. Số đầy đủ ở `b-framing-comparison.json`.

| Viewport | Canvas px x,y,w,h BASE = FINAL |
|---|---|
| 390×844 port | 12, 93, 366, 695 |
| 844×390 land | 12, 93, 820, 241 |
| 1280×720 pc | 12, 93, 1256, 571 |

| Case | Viewport | Work px L,T,R,B (BASE = FINAL) | Work NDC L,R,B,T | Forklift BASE NDC L,R,B,T | Forklift FINAL NDC L,R,B,T | BASE problem |
|---|---|---|---|---|---|---|
| forklift-rack-rain-night | 1280×720 | 232, 340, 1038, 517 | -0.6497, 0.6338, -0.4851, 0.1349 | -0.6213, 0.2472, -2.4162, 0.1786 | -0.0635, 0.0947, -0.4451, 0.0949 | forklift_cropped |
| foreman | 1280×720 | 232, 315.5, 1038, 517 | -0.6497, 0.6338, -0.4851, 0.2207 | -0.4469, 0.1934, -0.7377, 0.6814 | -0.0871, 0.1476, -0.4451, 0.1807 | forklift_under_hud |
| chu-active | 1280×720 | 232, 315.5, 1038, 517 | -0.6497, 0.6338, -0.4851, 0.2207 | -0.4469, 0.1934, -0.7377, 0.6814 | -0.0871, 0.1476, -0.4451, 0.1807 | forklift_under_hud |
| t0-landscape | 844×390 | 247.453, 129, 558, 313 | -0.4257, 0.3317, -0.8257, 0.7012 | -0.3898, 0.2593, -0.5558, 1.1902 | -0.2962, 0.1902, -0.7857, 0.6612 | forklift_cropped |
| t0-foreman-portrait | 390×844 | 12, 392, 378, 486 | -1.0000, 1.0000, -0.1309, 0.1396 | -0.8075, 0.4288, -0.3324, 0.3795 | -0.1342, 0.1734, -0.0909, 0.0996 | forklift_under_hud |
| t0-foreman-landscape | 844×390 | 173.219, 129, 558, 313 | -0.6068, 0.3317, -0.8257, 0.7012 | -0.2889, 0.1250, -0.7377, 0.6814 | -0.3064, 0.1169, -0.7857, 0.6612 | forklift_under_hud |
| foreman-portrait | 390×844 | 12, 392, 378, 486 | -1.0000, 1.0000, -0.1309, 0.1396 | -0.8075, 0.4288, -0.3324, 0.3795 | -0.1342, 0.1734, -0.0909, 0.0996 | forklift_under_hud |
| foreman-landscape | 844×390 | 173.219, 129, 558, 313 | -0.6068, 0.3317, -0.8257, 0.7012 | -0.2889, 0.1250, -0.7377, 0.6814 | -0.3064, 0.1169, -0.7857, 0.6612 | forklift_under_hud |
| touch-hold-portrait | 390×844 | 12, 414.5, 378, 486 | -1.0000, 1.0000, -0.1309, 0.0748 | -0.8344, 0.4953, -0.1971, 0.4053 | -0.1357, 0.1258, -0.0909, 0.0348 | forklift_under_hud |
| touch-cancel-portrait | 390×844 | 12, 413.5, 378, 486 | -1.0000, 1.0000, -0.1309, 0.0777 | -0.8344, 0.4953, -0.1971, 0.4053 | -0.1389, 0.1288, -0.0909, 0.0377 | forklift_under_hud |
| touch-hold-landscape | 844×390 | 173.219, 159, 558, 313 | -0.6068, 0.3317, -0.8257, 0.4523 | -0.2408, 0.1512, -0.3905, 0.7057 | -0.3424, 0.0391, -0.7857, 0.4123 | forklift_under_hud |
| touch-cancel-landscape | 844×390 | 104, 161, 558, 313 | -0.7756, 0.3317, -0.8257, 0.4357 | -0.2408, 0.1512, -0.3905, 0.7057 | -0.4235, -0.0500, -0.7857, 0.3957 | forklift_under_hud |
| touch-hold-pc | 1280×720 | 232, 340, 1038, 517 | -0.6497, 0.6338, -0.4851, 0.1349 | -0.3725, 0.2339, -0.3905, 0.7057 | -0.1528, 0.1130, -0.4451, 0.0949 | forklift_under_hud |
| touch-cancel-pc | 1280×720 | 232, 337, 1038, 517 | -0.6497, 0.6338, -0.4851, 0.1454 | -0.3725, 0.2339, -0.3905, 0.7057 | -0.1559, 0.1157, -0.4451, 0.1054 | forklift_under_hud |

Cả 14 hàng FINAL không có problem. Margin thấp nhất 0,039999999999999 NDC (sai số float quanh 0,04), vượt checker 0,02; khoảng hở tới hint thấp nhất 4,82px. 330 mẫu contrast min 11,300381:1; 192 targets min 44×44px; scene ngang giữ 55,366% canvas. Completion valid quality1,25, một kết quả, held rỗng, input/camera/hook và CSS sau cleanup đều 0. Không pageerror/HTTP/request stage hỏng. `b-comparison-summary.json` giữ phép tổng hợp.

Đã tự mở **cả 14 PNG xe nâng** qua view_image: toàn bộ xe nâng, gồm vùng hai bánh sau, nằm trọn phía trên thanh gợi ý ở PC, dọc và ngang, không bị HUD cắt bánh. Giữ góc nhìn hiện có nên thân xe/hàng có thể tự che mặt phía xa; xác nhận này nói về framing. Danh sách ảnh/nhận xét lưu `b-visual-review.json`; SwiftShader chỉ là bằng chứng framing.

Các ảnh không xe nâng `carrying`, `aligned`, `cargo-t2`, `cargo-t3` có **đủ ma trận world/view/projection giống BASE từng số**, không tolerance. Cả ma trận BASE/FINAL và SHA256 lưu `b-nonfork-camera-identity.json`. Nhánh không xe nâng giữ số học camera BASE.

Reader manifest cũ đọc textOverflow ở li (`clip`) và trộn element rect với glyph rect khác y, trong khi BASE đã có hai flex spans. Shooter nay đọc `.pc-stevedore-manifest-name` (chủ ellipsis) và text-node fragments; **thêm assert lineCount===1**, giữ mọi ngưỡng cũ. BASE/FINAL đều label ellipsis, rawRangeLineCount2/textLineCount1. Đây là chỉnh reader theo DOM hiện có, không đổi app/CSS hoặc né lỗi thật. Lần BASE red đầu với reader cũ giữ ở `g3b-base-red/`; red chốt chỉ còn 14 lỗi framing.

Guard mới có 22 ca Node: overlay tổng hợp ba viewport, ghost nội thất, rect lệch gốc, controls đã bị hint loại; fit theo follow/place cho ba viewport và ba slot thực. Mọi góc được kiểm bằng `THREE.PerspectiveCamera` độc lập với solver; có margin, direction identity, asymmetric area, corner behind-camera và input không hợp lệ.

## Tests, regression và scope

Lượt cuối `node --import ./tests/net/register.mjs --test --test-concurrency=1` trên 20 tệp dưới đây: **104/104**, 0 fail/cancel/skip/TODO. Log/exact command: `regression-final.log`, `regression-final-command.json`, `regression-files.json`. Riêng lệnh yêu cầu `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3b_*.test.mjs`: **39/39 = 17 hiện có + 22 mới**, 0 fail/cancel/skip/TODO (`g3b-unit-final.log`, `g3b-unit-final-command.json`). Các lượt đầu 101/101 và G3b36/36 vẫn giữ log lịch sử, không dùng thay số chốt.

```text
tests/gfx_r186_glsl.test.mjs
tests/gfx_water2.test.mjs
tests/gfx_street_data.test.mjs
tests/gfx_street_flag.test.mjs
tests/gfx_street_hook.test.mjs
tests/gfx_street_parts.test.mjs
tests/gfx_street_place.test.mjs
tests/gfx_street_qa.test.mjs
tests/gfx_veg_flag.test.mjs
tests/gfx_veg_grass.test.mjs
tests/gfx_veg_season.test.mjs
tests/gfx_veg_trees.test.mjs
tests/gfx_xb6_identity.test.mjs
tests/gfx_xb6f_grass.test.mjs
tests/gfx_xb6f_trees.test.mjs
tests/e3b_polish.test.mjs
tests/v2/g3b_framing.test.mjs
tests/v2/g3b_mount.test.mjs
tests/v2/g3b_props.test.mjs
tests/v2/g3b_rules.test.mjs
```

Đây là mọi tệp hiện có khớp gfx_veg*/gfx_xb6*, sáu gfx_street_* và ba g3b_* cũ; không bỏ tệp khớp nào.

`node tools/waterbfs.mjs`: exit0, 5/5 đích tới được; `waterbfs.log`, `water_debug.png`. `node tools/ci_brand_grep.mjs`: **exit1, một hit có sẵn** ở `js/gfx/profile.js:4`; BASE có output giống hệt, 77 allowed / 0 stale. `brand-base.log`, `brand-final.log`, `brand-comparison.json`. Không sửa tệp ngoài allowlist để che hit này; không nhận yêu cầu 0 hit là đã đạt.

Diag dùng mẫu box adapter `tools/qa/g0b_boot_smoke.mjs:39–59`, giữ nguyên assertions, lỗi `herokit` có same-name BASE proof như trên. Không có test regression mới thất bại.

Audit scope theo SHA256 snapshot ban đầu đạt: đúng **12 tệp allowlist**; A1/A2-only đúng phép biến đổi, test cũ nguyên byte, shader notes/G3b report append-only, KNOWLEDGE append đúng một `## FIX1 (2026-11-06)` tại EOF. Không đổi asset/vendor/dependency/symlink hay file ngoài scope. `scope-audit.json`, `diff-stat.log`, `diff-check.log`; `git diff --check` sạch. Các checkpoint sớm: `a8689c8` (A), `4ee6171` (B), `00113db` và `d7be133` (work rect/reader/guards); báo cáo nằm trong commit bàn giao tiếp theo.

## Deviations và giới hạn

- Driver browser thử đầu dừng ngay vì dùng tên `__hp` trước khi global tồn tại. Đã đổi thành `window.__hp`; session thử đã đóng trước session ma trận. Giữ nguyên log/JSON ở `a-browser-driver-error/` và `a-browser-driver-error.log`.
- Inventory T3 cần hai recapture sau ma trận một session, đều một browser tuần tự; giữ cả các kết quả identity thất bại và phương pháp native compile chốt ở phần A.
- Reader manifest chỉnh theo hai spans hiện có và thêm lineCount assertion; không hạ tiêu chuẩn layout. Red chốt chứng minh BASE chỉ còn lỗi framing thật.
- Brand-grep có output BASE/FINAL giống hệt nhưng chưa đạt yêu cầu **0 hit**; hit ngoài allowlist. Không sửa `js/gfx/profile.js`, brand allowlist hoặc matcher để biến gate thành xanh. Diag thiếu fixture có same-name BASE proof.
- Không mạng/download/install/push/deploy/subagents; chỉ dùng gói được cấp. Không sửa asset, vendor, runtime camera, gameplay, Activities, Board host API v1 hay fishing/kite hold split.
- SwiftShader chỉ chứng minh chức năng/framing; GPU thật và tour thuộc host.

## Host-only checks (NOT box acceptance)

1. RTX 4060 under `tools/qa/gpulock.mjs`: `gfx2=1` T3 and T2 at `pano_231` → 0 GLSL errors; `node tools/qa/gfx/xb6f_review.mjs --mode review --followup --hardware` WITHOUT `--compat-preexisting`; eyeball leaf translucency/shadowed canopy (trees no longer missing/black where the program used to fail).
2. GPU recapture of the G3b stage forklift cases at 1280×720 and 390×844 to confirm the framing by eye.
3. `tools/tour.mjs` images before push (CLAUDE.md).

STATUS: NO-GO: ci_brand_grep còn 1 hit có sẵn ở js/gfx/profile.js:4 ngoài allowlist; chưa đạt yêu cầu 0 hit
