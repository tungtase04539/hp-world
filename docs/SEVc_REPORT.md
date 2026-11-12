# SEVc — nến quán trà khi mất điện

Ngày 2026-11-13. Base và HEAD trước sửa: `5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99`; nhánh `mac/SEVc`. E = `/Users/macstudio/hp-world-work/jobs-out/SEVc`. Feature hoàn thành trước T+25, trong mốc T+100. Mã commit cuối được ghi trong `E/commit.json` sau commit; các blob triển khai dưới đây nhận diện chính xác nguồn đã kiểm.

Đã nối trang trí nến vào I1/G15 từ lịch seeded đang dùng chung với server. Phần triển khai, 14 test mới, 216 test hồi quy chỉ định và bốn ảnh Metal đã đạt. GO áp dụng cho deliverable SEVc theo MAC TEST RULE; các lỗi nền và giới hạn lượt rộng được ghi rõ dưới đây. Không thay server, kinh tế, scheduler, copy hay dữ liệu.

## API và vòng đời

- `CANDLE_DECOR_VERSION=1`.
- `candleSites(tables, active)`: pure; chỉ nhận row có `effects.candleDecor===true`, nối tea stall cùng zone theo `render.pose`, bỏ type lạ, dedupe và trả mảng/site frozen, sắp id.
- `candleParts(tables, site, tier)`: pure; lấy mặt trên `tea_box_frame` từ `streetModelParts`, tâm local `[-0.85,0.83,-0.45]`. Khay, nến, đèn lồng và halo nằm trong inset 0,04 m; khoảng hở AABB với phần khác ≥0,02 m ở cả 7 stall/T1/T3.
- `startCandleDecor(ctx, game, {active,hooks,alive,realNow,reducedMotion})`: trả `root`, `update(force)`, `stats()`, `dispose()`. Root `sevc-candles` chỉ vào scene khi có site trong visibleM 40/80 m. Re-evaluate ở giây game mới hoặc di chuyển ≥2 m; merge theo body/flame/halo; không rebuild khi tập site không đổi.
- Material được tạo một lần và tái dùng khi stream; halo texture tạo lười lúc cần. Hết sự kiện/ra xa tháo root và giải phóng geometry. `alive()` false hoặc dispose giải phóng cả listener, material và texture; dispose lặp lại không làm gì. Không thêm light hoặc shadow caster. Flicker chỉ đổi opacity material flame, đóng băng ở tier thấp/reduced motion.
- I1 thêm đúng option import động `loadCandles` và block sau street-news/trước backend. Sau await kiểm `current()`, truyền `world.events.active()` và `{on}`, đăng ký disposer vào owner hiện tại. Static imports, vùng `shareI1StreetPrograms` và mọi byte trước `startI1World` giữ nguyên.

## Lịch và site

Probe nạp đủ `world_v2.streetSeed`, epoch 1793552400000, seed `v2-street-events`; không có drift. N=1793579904166 → `k7.3.0`, K7, 19:59 (19–21 h game); D=1793562564583 → `k8.1.0`, K8, 09:59 (9–11 h); Q=1793570337500 → không có biến cố K7/K8. Không dùng marker sự kiện nằm trên đường để đặt nến.

| Stall | Zone | x | z | yaw | sellerOnly |
|---|---|---:|---:|---:|---|
| obj.chuahang-tea | K7 | -662.33 | 1161.47 | -1.522 | true |
| obj.tea_stall.k7.01 | K7 | -315.52 | 1031.02 | 2.529 | false |
| obj.tea_stall.k7.02 | K7 | -760.3 | 822.6 | 0.204 | false |
| obj.tea_stall.k7.03 | K7 | 353.31 | 932.53 | 1.783 | false |
| obj.lachtray-tea | K8 | 973.7 | 1163.97 | -1.157 | true |
| obj.tea_stall.k8.01 | K8 | 682.02 | 816.2 | 2.432 | false |
| obj.tea_stall.k8.02 | K8 | 751.8 | 842.4 | -0.71 | false |

ID build = `event.id:stall.id`; gốc y luôn lấy `game.surfaceY(x,z,pState.pos.y)` rồi cộng local anchor.

## Ngân sách

| Tier | Profile | Calls ngày/đêm | Tris/site ngày/đêm | Halo đêm | Texture ngày/đêm | Lights |
|---|---|---:|---:|---|---:|---:|
| 0 | T1 | 2 / 2 | 60 / 60 (cap 64) | không | 0 / 0 B | 0 |
| 1 | T1 | 2 / 2 | 60 / 60 (cap 64) | không | 0 / 0 B | 0 |
| 2 | T3 | 2 / 3 | 344 / 346 (cap 400) | radial 32² | 0 / 4096 B | 0 |
| 3 | T3 | 2 / 3 | 344 / 346 (cap 400) | radial 64² | 0 / 16384 B | 0 |

`budget.json` đo recipe/runtime thật. D ở K8.01 có 2 stall trong bán kính 80 m của tier cao: tổng 688 tris, vẫn 2 calls và 344 tris/site. Test nhiều site cũng giữ đúng 2/3 calls. Geometry/site T1 = 7920 B, T3 đêm = 45672 B. Texture từng tạo ban đêm được giữ tới khi owner dispose để tái dùng material.

## Ảnh Metal

Bốn lệnh A3 dùng gpulock, Chrome từ `CHROME_PATH`, Playwright qua `tools/qa/pw.mjs`, ANGLE Metal trên arm64; HTTP riêng `127.0.0.1:0`. Viewer gọi REAL `startWorldMeshes` + `startCandleDecor`, fixed game/real time, environment không có light. Đây là bằng chứng hình ảnh và counters, không phải chứng nhận FPS toàn game.

| Ảnh | Exit | Calls/tris nến | Halo | Luma stddev | Mean patch 5×5 | Console errors |
|---|---:|---:|---|---:|---:|---:|
| candle_t1_N.png + .json | 0 | 2 / 60 | false | 13.877 | 0.939 | 0 |
| candle_t1_D.png + .json | 0 | 0 / 0 | false | 29.814 | — | 0 |
| candle_t3_N.png + .json | 0 | 3 / 346 | true | 14.634 | 0.944 | 0 |
| candle_t3_D.png + .json | 0 | 0 / 0 | false | 33.016 | — | 0 |

Camera theo TASK luôn ở `obj.tea_stall.k7.03`: D mất điện ở K8 nên K7 không có nến. Test I1 riêng xác minh K8 ban ngày có nến, không halo. Mọi ảnh có stddev ≥4; hai patch đêm ≥0,6; renderer không phải software; 0 lights. Đã xem đủ bốn PNG. Các ảnh lỗi ban đầu được giữ với hậu tố `.initial`/`.warmup`/`.pre-review`; lỗi đường dẫn catalog và lượt khởi tạo environment đã sửa trước bộ ảnh cuối.

## A0–A5

`dl` = `node E/deadline.mjs`; mọi lệnh dài có timeout. Deadline chỉ signal group con sau khi xác minh ancestry và cwd thuộc worktree/E.

| Gate | Lệnh / exit | Bằng chứng |
|---|---|---|
| A0 | đọc CLAUDE + KNOWLEDGE liên quan; kiểm `git show BASE:path`: 14/14, exit 0; probe exit 0 | requires.json, setup.json, probes.json |
| A1 | `git grep -n -I` trên BASE trong tests/tools/server: exit 0, 20 matches; không cần sửa ngoài WRITE_SET | census.txt |
| A2 base | `dl 600 node --test --test-concurrency=1 tests/v2/sevc_candle_decor.test.mjs`: exit 1, 0 pass/1 fail/0 skip | base-red.tap |
| A2 final | cùng lệnh: exit 0, 14/0/0; thêm preload: exit 0, 14/0/0 | final.tap, final-preload.tap |
| A3 | 4 lệnh `dl 600 node tools/qa/gpulock.mjs run -- node tools/sevc/candle_shot.mjs ...`: exit 0 cả bốn | gpu-exits.json, 4 PNG+JSON |
| A4 named | đúng 14 tệp hồi quy được giao, preload, serial, timeout 1500: exit 0, 216/0/0 trên nguồn cuối | regression-final.tap |
| A4 i18n JS | `dl 300 node tools/check_i18n_js.mjs --ci`: exit 1; BASE cũng 1; finding giống nhau, 0 finding ở cả hai file runtime thay đổi | i18n-js.log, base-i18n-js.log, i18n-summary.json, i18n-base-comparison.json |
| A4 content / brand | `dl 300 node tools/check_i18n_content.mjs --ci`: 0; `dl 300 node tools/ci_brand_grep.mjs`: 0, 0 hits/0 stale | i18n-content.log, brand.log |
| A4 selector JSON | `dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 --json --no-cache`: exit 0, full=false, 525/1588 files | selection.json, selection.stderr |
| A4 selector rộng | đúng lệnh `dl 2700 node .../test_select.mjs --base 5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 --run --no-cache`: exit 124 sau 2700 s; bốn nhóm đầu xong, nhóm server bị ngắt ở j6_shutdown_spool; 14 test SEVc đã đạt | selected.tap, regression-exits.json |
| A4 selector thu hẹp | lượt thứ hai/thứ cuối, thêm `--files tests/v2/sevc_candle_decor.test.mjs`, temp riêng trong E: exit 1, 565 pass/14 fail/10 skip/38 files, full=false. Đủ 14 fail ở 6 file khớp BASE; 14 test SEVc đạt, 0 skip | selected-narrow.tap, base-env-narrow.json, TEST_SELECT.txt |
| A5 | 6 file đúng WRITE_SET; Provides đủ; static imports + shader-sharing byte-identical; `git diff --check` và scanBrandText phần thay đổi sạch | a5.json, diff-stat.txt, changed-brand.json |

Base-red đúng assertion: `SEVc candle root missing for k7.3.0 at obj.tea_stall.k7.03`; không skip, timeout hoặc SyntaxError. Test được viết và chạy đỏ trước mọi sửa runtime.

I18n JS có 9149 strict findings và 20 finding cũ chưa nằm trong baseline, ở lm/index, phone/house, phone/quan, phone/wallet, solo/player_rep. Hai lần chạy chỉ khác số owner 921→922 do module nến mới có 0 finding; toàn bộ dòng finding giống nhau. Không sửa baseline.

Hai lượt selector đều full=false; không chạy full suite. Lượt rộng chưa hoàn tất 232 file server khi hết budget, nên không nhận toàn bộ 525 file đã đạt. Lượt thu hẹp hoàn tất, 14 lỗi đều là base/env đã kiểm từng tên/assertion. 10 skip là test cũ; test mới và bộ hồi quy chỉ định đều 0 skip. CI Linux vẫn cần chạy lại các kiểm tra nền sau merge.

Dòng nguyên văn:

```text
TEST_SELECT_INFO base=5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99 changed=6 selected=525/1588 full=no graph_ms=2009 parsed=4725 reparsed=4725
TEST_SELECT_INFO base=files changed=1 selected=38/1588 full=no graph_ms=1762 parsed=4725 reparsed=4725
TEST_SELECT pass=565 fail=14 files=38 ms=530487 skip=10
```

Đối chiếu lỗi nền: 32 ca ở 15 tệp khớp detached BASE; một ca host flake đã được giải quyết bằng input temp riêng. Không có waiver theo nhóm.

| Tệp | Fail ở lượt rộng | Phân loại và bằng chứng khớp BASE |
|---|---:|---|
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 | base/env: horizon/land.png và ambience-street.ogg thiếu; mọi phase runtime đạt, không page error (candidate-health-T1.json; base-health/world/T1/health.json) |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 | base/env: assets/horizon/land.png thiếu; mọi phase runtime đạt, không page error (candidate-health-T3.json; base-health/world/T3/health.json) |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: Darwin không có prctl trong libc; cùng bốn exception (base-nx86.tap) |
| tests/world1_ridge_dragons.test.mjs | 1 | base/env: cùng hash actual 170ccab5… và expected c9644952… của builder Chua Du Hang (base-ridge.tap) |
| tests/v2/g16a_ingestion.test.mjs | 1 | base/env: cùng byte drift content/v2/so16/art.json (base-g16a.tap) |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: cùng ENOENT scandir /proc; fixture đã được dừng sau kiểm ancestry/cwd (base-i1e-activation.tap) |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: supervisor yêu cầu Linux/proc/prctl, từ chối darwin (base-nx07.tap) |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | base/env: cùng byte drift content/v2/so16/art.json (base-v2-extra.tap) |
| tests/v2/nx48_asset_manifest.test.mjs | 1 | base/env: cùng i1_manifest_pin_invalid ở repo SHA-256 (base-v2-extra.tap) |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: cùng lỗi startup marker/supervisor Linux (base-v2-extra.tap) |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | base/env: cùng NX08 session startup code 1 ở tám ca (base-v2-extra.tap) |
| tests/pages/build_pages.test.mjs | 2 + 1 host flake | base/env: hai assertion planner/deploy-stub giống byte sau chuẩn hóa repo path; NX106 riêng đã rerun xanh (base-pages-i18n.tap) |
| tests/pages/glb_parts.test.mjs | 1 | base/env: assertion planner giống byte sau chuẩn hóa repo path (base-pages-i18n.tap) |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env: cùng append barrier/input-helper issues; cùng false/true ở ca interruption (base-pages-i18n.tap) |
| tests/i18n/nx131_js_scan.test.mjs | 1 | base/env: cùng ratchet false do nợ i18n đã có trên BASE (base-pages-i18n.tap) |

NX106 kiểm toàn bộ tên hp-pages-catalog-* trong os.tmpdir chung, nên có race với công việc khác trên shared host. Baseline trong batch không lỗi ca này. Rerun riêng đúng ca NX106 với TMPDIR riêng trong E: candidate exit 0, BASE exit 0, 1/0/0 cả hai (nx106-current.tap, nx106-base.tap); không gán ca này thành base/env. Không sửa assertion hay xóa temp của công việc khác.

E/base-env.json, base-env-narrow.json, base-page-assertion-comparison.json và nx83-comparison.json ghi đầy đủ so sánh. Test I1e /proc giữ fixture sống trên Mac: đã xác minh ancestry + cwd trước từng SIGTERM của đúng bốn PID fixture; fixture-cleanup.json ghi đủ. Không sửa test/producer ngoài phạm vi.

## SHA nguồn triển khai

| File | Git blob SHA-1 |
|---|---|
| js/v2/candle_decor.js | f6d00bb52f729678fadb51b1ddcbdd0b01d9a387 |
| js/v2/integration/world.js | 40acb3685c5400fb0374acebff3dbed6093f85eb |
| tests/v2/sevc_candle_decor.test.mjs | 589a9e43c34d92458cdcf7a6903b5345ef2efd55 |
| tools/sevc/candle_view.html | bafb57e0a354e7032bf221188f019a6762756515 |
| tools/sevc/candle_shot.mjs | 3116eb3714fc3d470bf1368d3e199920cd345dfb |

SHA-256 và kích thước evidence ở `evidence-hashes.json`; nguồn và snapshot gate ở `a5.json`. `self_review.md` ghi từng PASS/FAIL, lệnh và evidence trước commit. Hai bản báo cáo repo/E giữ cùng byte.

## Khoảng trống và patch trace

Bóng đèn quán hiện có vẫn sáng trong mất điện; chủ phần này cần quyết định riêng. `docs/v2/gdd_trace_rows.json` và `docs/v2/GDD_TRACE.md` là read-only, vì vậy row vẫn MISSING_PRODUCER cho tới khi owner cập nhật. Patch đề xuất cho row `street_event_candle_decor`:

```json
{
  "producer": {"file":"js/v2/candle_decor.js","pattern":"export function startCandleDecor"},
  "test": {"file":"tests/v2/sevc_candle_decor.test.mjs","pattern":"candleDecor"}
}
```

Không push/deploy/release, không install, không API trả phí; không coi bằng chứng này là owner approval.

## SEVc (2026-11-13)

Đề xuất lesson cho KNOWLEDGE (file giữ read-only): dùng `transit_geo.objects[].render.pose` để trang trí stall, không dùng marker biến cố trên đường. Tủ bán hàng có mặt trên riêng, không chiếm bàn trà; giữ inset 4 cm và khoảng hở AABB 2 cm. Khi probe lịch phải nạp `world_v2.streetSeed`, nếu thiếu sẽ nhận invalid_street_seed. Emissive/quad không thêm light vào scene, tránh biên dịch lại mọi shader lit. Warm renderer trước khi đo delta call/triangle để không tính lượt dựng environment. Test v2 tự đăng ký loader ở câu lệnh đầu và import module repo động để chạy được cả plain/preload.

STATUS: GO
