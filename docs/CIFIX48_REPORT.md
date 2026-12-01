# CIFIX48 — hồi quy health thế giới T1/T3

Hai tệp đích đã xanh trên bộ lite đầy đủ của hộp: **2 đạt/0 hỏng/0 skip**; toàn bộ 9 tệp kiểm trực tiếp đạt **44/0/0**. Chưa thể chốt GO cho CI: đối chứng tái tạo thiếu horizon như nhật ký CI vẫn thất bại đúng gate HTTP, dù mọi pha và cả hai lượt streaming/cache đều đạt. Không che lỗi đầu vào bằng skip hoặc sửa predicate.

Base: `4fdb38d72014b61e543a0b9d2139f12ede433f97`, cây ban đầu sạch. Mã được kiểm: commit `deac029` (commit sau chỉ bổ sung báo cáo/kiến thức). Đã đọc primer trước, CLAUDE.md, phần XB2c/CIFIX7 trong KNOWLEDGE.md, đặc tả NX192F và `culprit.diff`; không tìm/dựng lịch sử noibo. Không cài gói, đổi asset/pin, sửa tools/ai, push/deploy hoặc chạy cả suite.

## Nguyên nhân và sửa

1. **Checkpoint renderer chứa nhầm toàn bộ boot.** `culprit.diff` đổi chờ renderer từ 900000 xuống 60000 ms. Predicate `__hp.renderer` chỉ đúng gần cuối dựng thế giới/nhân vật (`js/main.js:1440`), muộn hơn constructor thật (`js/main.js:113`). Trên base hiện tại, cả T1 và T3 hết hạn renderer dù không có page/HTTP error. `tools/qa/gfx/xb2chfu_health.mjs:171` thêm hook chỉ trong HTTP harness, ghi nhận chính đối tượng renderer sau constructor; `:223` chờ checkpoint đó. Công việc dựng thế giới vẫn phải hoàn tất trong readiness, hạn renderer vẫn 60000 ms, không tạo renderer giả hoặc thay renderer production.
2. **Traversal đụng việc mở rộng ô boot.** NX192F giữ rAF `animate` trên tiêu đề và đặt hạn LOD0 5000 ms. Start công bố gói 4 nhà, rồi drain mở rộng thêm 451 nhà của ô `0,0`; khi dịch chuyển, worker vẫn bận việc đó. Bằng chứng base `base-stream-progress.json`: tâm viewer đã là `[423.36302909505565,-1513.216375245106]`, queue đầu là `lod0:1,-6` có 1 nhà, còn worker xử lý `lod0:0,0` 451 nhà. `tools/qa/gfx/xb2chfu_health.mjs:231` nay join phần mở rộng boot đã xếp hàng trong readiness cũ; `:264` tiếp tục gọi tick production `world.updateFarHide` khi render bị giữ, để rescan/fade không phụ thuộc một tick dịch chuyển có thể nằm trong khoảng chặn rescan. Không đổi geometry, streaming radius, worker/cache deadline hoặc LRU.
3. **Model NPC tùy chọn làm hỏng readiness T3.** Nhật ký CI có page error 404 `npc4_P1_l0_f0.glb`; `late_warm.ready` reject trước `kitsReady()`, nên tăng hạn readiness không giải quyết được. `js/gfx/late_warm.js:37` nay chỉ cho HTTP 404 đúng hai model warm `npc4_P1_l0_f0.glb`/`npc4_P2_l0_f0.glb` tiếp tục với các owner còn lại. Đây là đường thiếu model ngoài Git đã có trong hợp đồng CIFIX7; model được cung cấp vẫn đi qua cùng factory/depth registration. HTTP 500, model malformed, NPC texture thiếu và kit texture thiếu vẫn reject. Không đổi bộ lọc HTTP/console/page error của health.

## Tái hiện và kết quả trước/sau

Mỗi tệp đích được chạy riêng từ gốc repo, đúng lệnh CI, cả trước và sau sửa:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t3.test.mjs
```

Lượt sau chỉ thêm `XB2CHF_HEALTH_OUT=/work/evidence/cifix48/after-boot` để giữ JSON, không đổi tùy chọn game/test.

| Tệp | Trước: đạt/hỏng/skip | Sau: đạt/hỏng/skip | Exit trước → sau | Bằng chứng |
|---|---:|---:|---:|---|
| world T1 | 0/1/0 | 1/0/0 | 1 → 0 | `before-t1.tap`, `after-boot-t1.tap` |
| world T3 | 0/1/0 | 1/0/0 | 1 → 0 | `before-t3.tap`, `after-boot-t3.tap` |
| worker health | 2/0/0 | 2/0/0 | 0 → 0 | `before-worker.tap`, `after-worker.tap` |
| NX192 budget | 9/0/0 | 9/0/0 | 0 → 0 | `before-budget.tap`, `after-unit-boot.tap` |
| GBFXa late warm | 18/0/0 | 18/0/0 | 0 → 0 | `before-late.tap`, `after-unit-boot.tap` |
| CIFIX48 mới, bản cuối | chưa có | 8/0/0 | — → 0 | `after-unit-boot.tap` |
| X0d OFF/phone + compare | không chạy ở base | 5/0/0 | — → 0 | `after-adjacent.tap` |

Cả hai tệp đích trước sửa đều lỗi `xb2c_phase_timeout:renderer:60000`, tổng thời gian lệnh T1/T3 lần lượt 72,975/72,530 s. Không có tệp đích nào đã xanh trên base hiện tại. JSON lỗi được tách nguyên vẹn ở `before-t1.json`, `before-t3.json`; lỗi CI gốc được tách từ log đầy đủ thành `ci-t1.json`, `ci-t3.json`.

Bảng sau dùng mili giây native để kiểm hạn chức năng, không dùng làm số đo hiệu năng/FPS/GPU:

| Profile/load | renderer / hạn 60000 | kits_ready / hạn riêng | LOD0 / hạn 5000 | post_frames / hạn 15000 |
|---|---:|---:|---:|---:|
| T1 first | 2904,9 | 94629,2 / 150000 | 1950,6 | 5663,7 |
| T1 second | 1786,7 | 92053,2 / 150000 | 268,5 | 6331,4 |
| T3 first | 1648,7 | 123082,1 / 240000 | 1796,5 | 10695,8 |
| T3 second | 2406,8 | 121378,4 / 240000 | 122,4 | 10970,4 |

Health total T1 **211858,7/565000 ms**, T3 **282985,2/745000 ms**; mọi phase row `ok:true`. Reload có lần lượt **6/7 cache hit**, 0 page error, unexpected HTTP/console/resource error, worker timeout, cache error và GL upload error. Cả hai lần tải đều vào game thật, đi tới ô LOD0 mới khác boot và quan sát đủ sáu render. Dữ liệu: `after-boot/world/{T1,T3}/health.json`, `world-summary.json`.

Các lệnh kiểm vùng sửa đều dùng tiền tố `node --import ./tests/net/register.mjs --test --test-concurrency=1`:

```text
tests/gfx_xb2c_health.test.mjs
tests/nx192_xb2c_budget.test.mjs
tests/gfx_gbfxa_late.test.mjs
tests/cifix48_xb2c_health.test.mjs
tests/cifix48_xb2c_health.test.mjs tests/nx192_xb2c_budget.test.mjs tests/gfx_gbfxa_late.test.mjs
tests/gfx_x0dfu_off.test.mjs tests/gfx_x0dfu_phone.test.mjs tests/gfx_xb2c_compare.test.mjs
```

## Test mới và việc giữ hợp đồng

Không sửa test cũ hoặc đổi kỳ vọng/ngưỡng của bất kỳ test nào. Chỉ thêm `tests/cifix48_xb2c_health.test.mjs`: 8 ca kiểm 404 NPC tùy chọn, HTTP 500, texture kit/NPC thiếu, model malformed, checkpoint renderer, tick streaming khi giữ frame và join boot expansion. Vì không đổi kỳ vọng cũ nên không dùng ngoại lệ “test sai”.

Trước sửa mã, bản mới ban đầu có 3 đạt/3 hỏng/0 skip (`first-red-corrected.tap`): missing NPC 404, checkpoint renderer và tick giữ frame đều đỏ. Sau bổ sung kiểm texture NPC và boot expansion, ca boot expansion vẫn đỏ trước phần sửa tương ứng: 7/1/0 (`boot-expansion-red.tap`); sau sửa là 8/0/0. Lượt đầu `first-red.tap` có lỗi cú pháp fixture, được sửa trước khi lấy kết quả đỏ chức năng, không dùng làm bằng chứng hồi quy. Nhóm ba tệp trung gian đạt 33/0/0 rồi 35/0/0 (`after-unit-initial.tap`, `after-unit-boot.tap`). Lượt world trung gian sau sửa checkpoint còn đỏ LOD0 5 s (`after-initial-t1.tap`); join boot expansion mới giải quyết lỗi này.

`unchanged-contracts.json` xác nhận hai test đích, worker health, budget test và `js/assets.js` giữ nguyên byte so với base; toàn bộ block phase/budget/profile deadline cũng giữ nguyên byte. Tổng budget cộng margin 60 s vẫn T1 **625000**, T3 **805000**, worker + ENV **145000 ms**, đều <= 840000 ms. Không thêm skip/todo, hạ quality, bỏ profile hoặc giảm số lần reload/render. Các ca timeout/budget-exhausted của NX192 vẫn đạt.

## Bộ chọn và kiểm tra phạm vi

Đã chạy plan, không chạy cả tập chọn rộng:

```sh
node /work/attach/primer/test_select.mjs --base 4fdb38d72014b61e543a0b9d2139f12ede433f97 --json --no-cache
```

Plan ban đầu chọn 353/1461 tệp, full=false (`selector-plan-initial.json`); nhiều test server bị kéo gián tiếp qua scanner thương hiệu. Theo chỉ dẫn CIFIX48 chỉ kiểm vùng sửa, chạy hai world riêng, worker riêng và 6 tệp trực tiếp còn lại bằng chính `runTests`/`loadSerial` của bộ chọn, giữ preload/concurrency mặc định. Không nhận 353 là số tệp đã chạy; không chạy server hoặc suite ngoài vùng. Output nguyên văn trong `selector-scoped-unit.log`:

```text
TEST_SELECT pass=40 fail=0 files=6 ms=13181
```

Cộng worker và hai world là **44 đạt/0 hỏng/0 skip trên 9 tệp khác nhau**. `node --check` cho 3 JS/MJS sửa/thêm đạt; `git diff --check` đạt; `scanBrandText` cho 3 tệp mã/test có 0 hit (`brand-scan.json`). KNOWLEDGE.md cập nhật nguyên nhân/bẫy trong cùng commit mã. Không có thay đổi asset/pin, dependency, đường dẫn bị cấm, symlink hoặc tools/ai.

## Gate đầu vào CI còn chặn

NX192F F2 ghi rõ: **“Fix the INPUT SET, not the predicate”**, và **“If the inputs cannot be completed, STATUS: NO-GO: inputs with exact missing list.”** Báo cáo NX192F nghiệm thu với 1684 horizon file khôi phục ngoài Git; điều đó không cung cấp chúng cho checkout sạch của CI. `phaseD/noibo_ci.mjs:429` dùng `git clean -ffdx -e node_modules`; phần mount tại `:543` không cấp asset. Chỉ đọc CI để đối chiếu, không sửa cơ chế chạy/đầu vào host.

Hộp được cấp đủ **842/842 tệp horizon lite**, kích thước và SHA-256 khớp `content/horizon/manifest.json` (`lite-horizon-verified.json.gz`). Cohort full vắng, được HTTP fallback lite sẵn có phục vụ trong lane này. Không coi full vắng là blocker của hai lượt đã đạt; không thay asset để lấy kết quả. Danh mục đầy đủ hiện có/vắng: `horizon-input-inventory.json.gz`.

Nhật ký CI gốc xác nhận tối thiểu các request bắt buộc này 404 (pin `0120be106238e95d8db230ce960061a1defa15ec`):

```text
T1: /assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
T3: /assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
```

Không suy rằng cả cohort CI đều thiếu chỉ từ các request này; cần cấp và kiểm cohort lite theo manifest để tránh phát hiện thiếu lớp/core/tile ở bước sau.

Đối chứng không sửa/di chuyển asset:

```sh
node /work/evidence/cifix48/diagnose.mjs candidate-ci-inputs T3 --ci-horizon-missing
```

Script dùng `modelRoot` rỗng sẵn có của health, route Playwright trả 404 cho horizon để tái tạo đầu vào CI, giữ các deadline/profile/viewport/SwiftShader. Kết quả **exit 1 đúng dự kiến**, `pass:false`, không phase timeout; mọi phase và hai profile-load pass, reload **7 hit**, 0 worker/cache/GL/page error; **26 HTTP model 404** vẫn hiện trong nhóm optional sẵn có, còn **6 HTTP + 6 console error của đúng horizon/land.png** vẫn unexpected. Dữ liệu: `candidate-ci-inputs/health.json`, `candidate-ci-inputs.log`, `ci-input-negative-summary.json`. Đây là đối chứng âm về đầu vào, không tính vào 44 ca dương.

Bản vá đã sửa các lỗi checkpoint/readiness/streaming có thể kiểm trong phạm vi mã. CI thiếu horizon sẽ vẫn đỏ đúng hợp đồng; cần cấp cohort ghim cho runner rồi chạy lại nguyên hai lệnh CI. CIFIX48 cấm đổi asset/ASSETS_SHA và tools/ai; không mở rộng bản vá sang hạ gate, tải/vendoring asset hoặc thay chính sách CI. Không chứng nhận GPU/performance/visual hoặc toàn suite.

STATUS: NO-GO: CI còn thiếu input horizon ghim; cần cấp cohort lite cho runner và chạy lại
