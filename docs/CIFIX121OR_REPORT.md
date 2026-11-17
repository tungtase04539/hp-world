# CIFIX121OR — sửa hồi quy audit sau VETCAM1

Base ghim: `f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43`. Nhánh: `mac/CIFIX121OR`.
Commit mã: `3c55a53f4`.
E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX121OR`.
Môi trường: macOS native arm64, Node `v24.22.2`; không cài dependency hoặc fetch mạng.

## Nguyên nhân và phân loại ba ca đỏ

Lệnh CI nguyên bản được chạy trên checkout sạch ở base ghim:

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_patch_audit.test.mjs
```

Trước sửa: **27 ca, 24 đạt / 3 hỏng / 0 skip** (`E/before-gfx_patch_audit.tap`). Sau sửa: **27 đạt / 0 hỏng / 0 skip** (`E/audit-scoped-cache.tap`). Không sửa `tests/gfx_patch_audit.test.mjs`.

1. **X0a WebGL2 only**: VETCAM1 thêm `renderer?.capabilities?.isWebGL2 !== true` tại `js/actor_material.js:29` của base, trái hợp đồng X0a đã bỏ nhánh WebGL1. Three r186 chỉ tạo `WebGLRenderer` với WebGL2: `lib/three.module.js:16098` ghi WebGL1 không được hỗ trợ từ r163; constructor từ chối context WebGL1 và xin context `webgl2`. `capabilities.isWebGL2` chỉ còn là cờ tương thích. Sửa thành kiểm marker công khai `renderer?.isWebGLRenderer !== true`; vẫn gọi hook trước và giữ nguyên shader khi renderer không hỗ trợ.
2. **X0a all static shader targets exist**: target `col *= uGain;` tại `js/gfx/xb4_install.js:356` thực sự có nguồn ở `js/daynight.js:115`. Đây là lỗi phân tích nguồn, không phải shader bầu trời đổi hoặc lỗi Mac. VETCAM1 thêm module shader vào cache trích xuất dùng chung; cache 92 module được sao chép vào mỗi phép chứng minh, rồi chạm giới hạn 128 trước khi nạp caller `js/main.js`. Nhật ký `E/target-current.log` ghi rõ `models=128` và `js/main.js` nằm trong danh sách bị từ chối. Mã bầu trời và audit không đổi giữa `bfb6911` và base ghim; thêm module khiến thứ tự chạm giới hạn đổi.
3. **NX227 material port guarded anchor**: provenance của material port vẫn đúng; assertion tại `tests/gfx_patch_audit.test.mjs:121` đỏ vì tổng `missing` của toàn cây là 1, chính là target bầu trời ở mục 2. Không cần đổi kỳ vọng hoặc nới guard NX227.

Đối chứng bắt buộc với `bfb6911158eaeba5b8701fcc5e3c05b6c55f5b10`: cùng test và audit chạy trên cây `js/`, `lib/`, manifest và đầu vào test đúng byte từ Git, qua `X0A_TEST_TREE=E/base-bfb6911-audit`, đạt **27/27**, cả ba ca nêu trên xanh (`E/base-bfb6911-complete-gfx_patch_audit.tap`). Vì vậy cả ba được xử lý như hồi quy; không gán target bầu trời là base/env. Lần dựng snapshot đầu thiếu `tests/a17_vehicles.test.mjs` được giữ trong log riêng; bổ sung đúng blob từ cùng commit rồi chạy lại đủ 27 ca.

Chuỗi regex `texture2D` trong actor chỉ nhận diện token chunk Three để thay bằng `actorTextureGrad`. Không bị `webgl1Matches` đánh dấu: regression mới còn ép mở prefilter AST bằng comment chứa `isWebGL2`, rồi vẫn yêu cầu không có finding.

## Thay đổi

- `js/actor_material.js:29`: kiểm loại renderer r186 thay capability cũ. Công thức `textureSize`/`dFdx`/`dFdy`/`textureGrad`, cap **1,5**, năm map, key `actor_lod_clamp_v1:1.5`, texture và fill giữ nguyên.
- `tools/gfx/patch_audit.mjs:809`: mỗi phép chứng minh bắt đầu từ model consumer, tải caller/producer có liên quan khi cần. Không sao chép toàn bộ cache trích xuất vào ngân sách của nó.
- `tools/gfx/patch_audit.mjs:539`: nạp rõ các producer `ShaderLib` toàn cục khi chứng minh shader thư viện, giữ được bằng chứng shader do `post.js` cài trước như kiểm tra chess-fx hiện có. **Không đổi** bất kỳ giới hạn depth/steps/variants/text/modules, tiêu chí found/self/guarded/missing hay logic guard. Không sửa shader bầu trời.
- `tests/cifix121or.test.mjs:1`: ba regression Node, tự nạp register ở câu đầu; kiểm renderer công khai không đọc legacy capability, audit WebGL2 và regex, cache 128 module với producer có thật. Đối chứng âm đổi producer sang anchor khác vẫn phải báo `missing=1`, consumer không thể tự chứng minh từ replacement của mình.
- `tests/vetcam1.test.mjs:9`: cập nhật duy nhất mock renderer, chi tiết bên dưới.
- `KNOWLEDGE.md:1338`: ghi bẫy renderer và ngân sách cache audit trong mục nhân vật VETCAM1.
- `content/cityx/ring_a/ne/sector.json:408` và `content/cityx/ring_a/sw/sector.json:394`: cập nhật hai dòng pin nguồn của audit; chi tiết mục Incidental. Không tái sinh payload.

`E/sky-final-provenance.json` ghi target bầu trời có `status=self`, producer `js/daynight.js:115`; không chuyển target thiếu thành dynamic/skip/allowlist. Các kiểm tra âm NX14/NX227 cũ đều giữ nguyên và đạt.

## Test và bằng chứng trước/sau

| Gate | Trước/base | Sau | Log trong E |
|---|---:|---:|---|
| Audit CI nguyên bản | 24 đạt / 3 hỏng / 0 skip | 27 đạt / 0 hỏng / 0 skip | `before-gfx_patch_audit.tap`, `audit-scoped-cache.tap` |
| Audit tại bfb6911 | 27 đạt / 0 hỏng / 0 skip | — | `base-bfb6911-complete-gfx_patch_audit.tap` |
| VETCAM1 hiện có | 4 đạt / 0 hỏng / 0 skip | 4 đạt / 0 hỏng / 0 skip | `before-vetcam1.tap`, `after-focused-{plain,register}.tap` |
| Ba regression CIFIX121OR, plain | 0 đạt / 3 hỏng / 0 skip | 3 đạt / 0 hỏng / 0 skip | `final-fails-on-base-plain.tap`, `after-focused-plain.tap` |
| Ba regression CIFIX121OR, preload | 0 đạt / 3 hỏng / 0 skip | 3 đạt / 0 hỏng / 0 skip | `final-fails-on-base-register.tap`, `after-focused-register.tap` |
| XB7 + NPCIDLE3/4 | Hai lỗi NPCIDLE3/4 giống hệt tại base | 137 đạt / 2 hỏng / 0 skip | `actor-regressions.tap`, `base-preexisting-root.tap` |
| CIFIX83 + R1b/R1c sau refresh pin | Selector ban đầu đỏ ba assertion hash do tool vừa đổi | 21 đạt / 0 hỏng / 0 skip | `after-source-pins.tap` |

Focused plain/preload mỗi lượt gồm cả CIFIX121OR và VETCAM1: **7 đạt / 0 hỏng / 0 skip**. VETCAM1 giữ kiểm đủ các loại vật liệu, năm sampler, hook nguồn + cloth/fade NPC4, `this`/renderer, key cache, actor look bật/tắt, idempotence, đường không hỗ trợ và vật liệu không liên quan.

```sh
CIFIX121OR_TMP_ROOT="$E" timeout 180 node --test --test-concurrency=1 tests/cifix121or.test.mjs tests/vetcam1.test.mjs
CIFIX121OR_TMP_ROOT="$E" timeout 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix121or.test.mjs tests/vetcam1.test.mjs
timeout 180 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb7_look.test.mjs tests/npcidle3.test.mjs tests/npcidle4.test.mjs
```

Fails-on-base dùng **cùng byte test mới**, `CIFIX121OR_ACTOR_MODULE=file://$E/base-f88fc05/js/actor_material.js` và `CIFIX121OR_AUDIT_MODULE=file://$E/base-f88fc05/tools/gfx/patch_audit.mjs`; cả cây nguồn và lib được lấy nguyên blob từ base ghim bằng `git archive`, không cài dependency hay tải mạng. Cả plain và preload đều hỏng đúng ba assertion/hành vi được sửa, không hỏng import. Hai log `fails-on-base-{plain,register}.tap` ban đầu chỉ chứa hai ca renderer; log `final-fails-on-base-*` chứa đủ ba ca cuối.

## Test selector bắt buộc

```sh
CIFIX121OR_TMP_ROOT="$E" timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 --run --test-timeout 180000
```

Lượt chính hoàn tất, exit 1; log `E/test-select-run.log`. Nguyên văn các dòng tổng kết:

```text
TEST_SELECT_INFO base=f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43 changed=5 selected=666/1977 full=no graph_ms=626 parsed=5642 reparsed=1
TEST_SELECT pass=6785 fail=39 files=665 ms=3769514 skip=63
```

39 assertion hỏng của lượt đầu gồm **3 pin nguồn đã sửa và kiểm lại xanh (21/21)**, cùng **36 lỗi khớp base** ở đủ năm nhóm. Không còn lỗi chưa phân loại. Selector đã thực thi 665 file; một file trong plan 666 được quarantine bằng `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do fixture `/proc`, laptop CI chạy lại Linux. `skip=63` gồm 60 skip và 3 todo trong tổng kết Node, không có ca cancelled.

Không chạy full suite. Các test browser có sẵn do selector chọn chạy headless theo selector; các gate và regression mới của job chỉ dùng Node. Không đưa ra kết luận GPU/look/perf mới.

Sau khi thêm hai pin metadata và báo cáo, plan cuối là **679/1977, full=no** (`E/selector-report-plan.json`). So plan cùng năm tệp ban đầu có 666 file với plan cuối: thêm 13, không bỏ file nào. Lượt delta chạy 14 file (13 mới và một handoff đã có trong lượt đầu) bằng chính `planRuns/runTests` của primer, concurrency=1, root dùng preload và các thư mục khác dùng plain Node:

```sh
CIFIX121OR_TMP_ROOT="$E" timeout 5400 node "$E/run-selector-delta.mjs"
```

```text
TEST_SELECT_DELTA_SCOPE files=14 full=no
TEST_SELECT pass=178 fail=0 files=14 ms=19192
```

Log `E/test-select-delta.log`; danh sách và so sánh trong `selector-added-files.json`, `selector-original-scope-plan.json`, `selector-report-plan.json`. Dry plan kiểm lại sau cập nhật báo cáo vẫn **679/1977, full=no**, cùng chính xác tập file (`selector-final-plan.json/.log`). Lượt chính + delta thực thi đủ 678 file khác nhau, cộng một quarantine Darwin = đủ plan 679; chứng minh tập hợp trong `selector-selection-coverage.json`. Không chạy lại các file không cần thiết; ba assertion pin đỏ ở lượt đầu đã được kiểm lại bằng toàn bộ ba file liên quan (21/21).

## Đối chứng base/env

Cây Git detached `E/base-checkout` tại đúng `f88fc05fb8abea1b40d748c4bdb3d3791c0a6a43` chỉ dùng đối chứng, không commit. Dùng dependency đã cài của checkout qua symlink, không cài thêm.

| File | Lỗi đã đối chứng | Log base trong E |
|---|---|---|
| `tests/e10_hermetic_census.test.mjs:97` | Cùng hai khai báo input còn thiếu của `actgear2.test.mjs` và `actgear2_rods.test.mjs` | `base-preexisting-root.tap` |
| `tests/entry1_release.test.mjs:62` | Cùng assertion `include` của manifest so dispatch | `base-preexisting-root.tap` |
| `tests/npcidle3.test.mjs:122`, `tests/npcidle4.test.mjs:63` | Cùng hash `js/character.js`: actual `bb64e54d…`, expected `a6b11fb2…`; file này không đổi trong job | `base-preexisting-root.tap` |
| `tests/nx86_mackit_negative_fixture.test.mjs:8,34` | Bốn ca cùng `dlsym(RTLD_DEFAULT, prctl): symbol not found` | `base-nx86.tap` |
| `tests/v2/i1e_activation.test.mjs:153` | Cùng `ENOENT: scandir '/proc'`; lỗi dọn fixture Linux | `base-i1e.tap` |
| `tests/v2/nx07_migration_scope.test.mjs:12,17` | Hai ca cùng yêu cầu Linux `/proc` và `prctl(PR_SET_CHILD_SUBREAPER)` | `base-v2-migration.tap` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs:32,88,107,207` | Bốn ca cùng supervisor không hỗ trợ Darwin; startup-held không thể đạt | `base-v2-migration.tap` |
| `tests/pages/build_pages.test.mjs:175,451`, `tests/pages/glb_parts.test.mjs:156` | Cùng ba finding UI text tại `js/nq/vase/overlay.js:52,54,55`; stub deploy thoát 1 thay vì 2 vì build bị chặn | `base-pages.tap`, `base-pages-extra.tap` |
| `tests/pages/cifix111_rgclean3c_integration.test.mjs:50`, `tests/pages/rgclean3b_slice.test.mjs:136`, `rgclean3c_slice.test.mjs:251`, `rgclean3d_slice.test.mjs:191`, `rgclean3e_slice.test.mjs:392`, `rgclean3n_slice.test.mjs:237` (hai tên miền) | Bảy ca cùng ba finding UI text đã có trên base, không có finding từ file job sửa | `base-pages.tap`, `base-pages-extra.tap` |
| `tests/nq/nq13_integration.test.mjs:220` | Cùng ba finding UI text của vase overlay | `base-nq13.tap` |
| `tests/nq/nqclass2.test.mjs:196`, `tests/nq/nqdanhnhan1.test.mjs:253`, `tests/nq/nqtt2_vase.test.mjs:136` | Cùng ba finding UI text của vase overlay trong release plan hoặc gate nguồn | `base-nq-extra.tap` |
| `tests/nq/nqtt1_timeline.test.mjs:272` | Cùng assertion timer còn 1, expected 0 tại dòng 293 | `base-nq-extra.tap` |
| `tests/nq/nqtt3_classphoto.test.mjs:121,136,179` | Cùng dock không hiện, trạng thái `idle` thay `countdown`, và stage không có NPC | `base-nq-extra.tap` |
| `server/test/i1a_economy.test.js:50` | Base cũng `ENOENT: mkdtemp '/work/i1a-restart-XXXXXX'` | `base-server-i1a.tap` |
| `server/test/i1e_internal.test.js:24` | Base cũng `ENOENT: open '/proc/self/task/<PID>/children'` | `base-server-i1e.tap` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9,24,39` | Base tái hiện hai assertion `minimizedReplay.verified=false` và ca `child-rss-ceiling`, `caseName=resource-baseline` | `base-server-nx140.tap`, `base-server-nx140-throw-repeat.tap` |

Lượt base gồm CIFIX83, E10, ENTRY1 và NPCIDLE3/4 có **143 ca: 139 đạt / 4 hỏng / 0 skip**. CIFIX83 xanh trên base; ba lỗi pin do thay audit đã được sửa, không đánh dấu base/env. NX86 riêng **2 đạt / 4 hỏng / 0 skip**. I1e chạy đúng ca lỗi bằng `--test-name-pattern`, **0 đạt / 1 hỏng / 0 skip**.

NX07/NX75 tại base: **9 ca, 3 đạt / 6 hỏng / 0 skip**. Các lệnh đối chứng dưới chạy với cwd `E/base-checkout`:

```sh
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/cifix83_wlake_integration.test.mjs tests/e10_hermetic_census.test.mjs tests/entry1_release.test.mjs tests/npcidle3.test.mjs tests/npcidle4.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-timeout=180000 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout 180 python3 "$E/run-base-i1e.py"
timeout 600 node --test --test-concurrency=1 --test-timeout=180000 tests/pages/build_pages.test.mjs tests/pages/rgclean3e_slice.test.mjs
timeout 1200 node --test --test-concurrency=4 --test-timeout=180000 tests/pages/cifix111_rgclean3c_integration.test.mjs tests/pages/glb_parts.test.mjs tests/pages/rgclean3b_slice.test.mjs tests/pages/rgclean3c_slice.test.mjs tests/pages/rgclean3d_slice.test.mjs tests/pages/rgclean3n_slice.test.mjs
timeout 300 node --test --test-concurrency=1 --test-timeout=180000 tests/nq/nq13_integration.test.mjs
timeout 1200 node --test --test-concurrency=4 --test-timeout=180000 tests/nq/nqclass2.test.mjs tests/nq/nqdanhnhan1.test.mjs tests/nq/nqtt1_timeline.test.mjs tests/nq/nqtt2_vase.test.mjs tests/nq/nqtt3_classphoto.test.mjs
```

Hai lượt pages tại base gồm **96 ca: 86 đạt / 10 hỏng / 0 skip**; NQ13 có **20 ca: 19 đạt / 1 hỏng / 0 skip**; năm file NQ còn lại có **70 ca: 63 đạt / 7 hỏng / 0 skip**. Test `build_pages` dùng `tests/pages/stub_wrangler.mjs` và cổng dry-run; không đăng nhập hoặc triển khai thật.

Hai file server I1a/I1e tại base: **14 ca, 12 đạt / 2 hỏng / 0 skip**; chạy với cwd `E/base-checkout/server`, đúng cwd của selector:

```sh
timeout 600 node --test --test-concurrency=1 --test-timeout=180000 test/i1a_economy.test.js
timeout 600 node --test --test-concurrency=1 --test-timeout=180000 test/i1e_internal.test.js
timeout 600 node --test --test-concurrency=1 --test-timeout=180000 test/nx140_gateway_seq_fuzz.test.js
timeout 600 node --test --test-concurrency=1 --test-timeout=180000 --test-name-pattern='NX140 observes a swallowed synchronous handler throw' test/nx140_gateway_seq_fuzz.test.js
```

NX140 tại base lượt file đầy đủ **1 đạt / 2 hỏng / 0 skip**: injected throw xanh lần đầu, injected rejection hỏng tại `minimizedReplay.verified` (dòng 33), ca sạch hỏng `child-rss-ceiling`/`resource-baseline`. Do ca injected throw khác kết quả selector, chạy lại đúng ca ấy trên cùng base: **0 đạt / 1 hỏng / 0 skip**, cũng `minimizedReplay.verified=false` tại dòng 18. Giữ cả hai log và không che kết quả xanh ban đầu. Helper không đổi tại `server/test/helpers/nx140_seq_fuzz.mjs:793,801` phân biệt vi phạm RSS nền với lỗi giao thức: cap breach đặt `verified=false`, reason `resource baseline/cap failure; inspect pre-client boot samples, not a protocol crash witness`. Không sửa cap, expected hoặc helper.

`E/compare-selector.py` đối chiếu file/dòng/tên ca, các trường lỗi/actual/expected/code/syscall/path, và toàn bộ thông báo + diff + trường lỗi nhiều dòng. Chỉ bỏ dòng tiêu đề có thời gian và stack frames; chuẩn hóa prefix checkout, PID trong `/proc/self/task/<PID>/children`, và đường dẫn evidence tạm ngẫu nhiên của riêng NX140 (giữ nguyên mọi trường failure/case/fault/runtime/child). Bản kiểm cuối khớp đủ **36 lỗi** root/v2/pages/other/server với base, **`unmatched=[]`**; 35 khớp toàn bộ thông báo trực tiếp sau chuẩn hóa checkout/PID, riêng thông báo NX140 resource-baseline cần chuẩn hóa đường dẫn evidence ngẫu nhiên như nêu trên. Kết quả máy đọc nằm trong `E/selector-base-comparison.json`. Ba assertion pin được ghi riêng là đã sửa và kiểm lại, không trộn vào lỗi base.

Fixture I1e lỗi `/proc` giữ hai tiến trình do chính selector sinh ra, khiến runner không kết thúc file. Trước từng SIGTERM đã kiểm cây cha tới launcher riêng **65442**, cwd chính xác trong worktree và FD của parent trỏ vào log fixture I1e do lượt này tạo. Chỉ dừng **28559, 28558**, không dừng runner; selector tiếp tục. Bằng chứng: `selector-owned-processes.json`, `selector-owned-cleanup.jsonl`. Đối chứng base dùng `run-base-i1e.py`, cũng xác minh cha/cwd trước dọn hai fixture riêng; log `base-i1e-owned-cleanup.jsonl`. Không signal tiến trình job khác hoặc dọn cổng/tệp của job khác.

## Test oracles updated

Chỉ `tests/vetcam1.test.mjs:9`: mock dương từ `{ capabilities: { isWebGL2: true } }` → `{ isWebGLRenderer: true }`. Đây là đầu vào giả cần khớp hợp đồng renderer r186, không phải đổi expected shader, threshold hoặc assertion.

Bằng chứng từ `orig_spec.md` VETCAM1 §1 qua MAC_ATTACH: **“LODMAX = 1,5”**, **“WebGL2 only path; keep the WebGL1/unsupported path unchanged.”** Quyết định chủ/orchestrator trong CIFIX121OR nêu rõ dự án chỉ WebGL2 và audit X0a cấm nhánh WebGL1. `tests/gfx_patch_audit.test.mjs:35` thực thi hợp đồng này; vendor r186 ghi **“WebGL 1 is not supported since r163”** tại `lib/three.module.js:16098` và công bố marker type-test `isWebGLRenderer` tại dòng 16131. Vì vậy mock dương mới mô phỏng đúng renderer thật, còn mock cũ chỉ ghim capability tương thích mà runtime không cần phân nhánh nữa. Bốn test VETCAM1 và mọi assertion gốc giữ nguyên, gồm cap 1,5 và đường renderer không hỗ trợ không sửa shader. Không sửa test audit hoặc fixture expected nào khác.

## Incidental

Hai dòng metadata phát sinh do sửa tool audit: pin `sources.toolShas["tools/gfx/patch_audit.mjs"]` trong `content/cityx/ring_a/ne/sector.json:408` và `content/cityx/ring_a/sw/sector.json:394`, `be097bd2…` → `18d3ea29…`. `E/source-pin-refresh.json` chứng minh mọi giá trị khác của hai descriptor bằng base; không đổi inventory, payload, geometry, texture hoặc thông số render. Không sửa assertion để bỏ qua pin.

Không có sửa census/count/snapshot khác. Không đổi asset, GLB, texture, ASSETS_SHA, tools/ai hoặc các tool kiểm chữ/build/deploy. Không push, deploy, release, restart server sản phẩm, cài package, tải mạng, dùng child agent hoặc đọc auth home/credential. Bản base chỉ phục vụ đối chứng trong E; commit chỉ trên nhánh `mac/CIFIX121OR`.

Audit 27/27, VETCAM1 4/4 và ba regression mới đều xanh; fails-on-base đủ ba ca ở cả hai chế độ. Selector bắt buộc và delta đã hoàn tất, các lỗi còn lại đều có đối chứng base; không còn việc triển khai hoặc gate nào của deliverable chưa hoàn tất. `git diff --check` sạch.

STATUS: GO
