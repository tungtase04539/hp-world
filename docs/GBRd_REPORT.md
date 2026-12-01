# GBRd — giới hạn glyph của atlas biển đường phố

Base ghim: `e44581fd7d7b6e10479c9a3e67f0e440020d9f56`; HEAD ban đầu trùng base; nhánh `mac/GBRd` sạch trước sửa.

Chỉ đổi dòng từ chối trong `glyphMetrics`: năm trường phải hữu hạn, width >= 0, ascent + descent >= 0. Giữ nguyên lỗi và đối tượng trả về, công thức góc, bleed, layout, atlas, font và kích thước.

Test mới dùng recording/drain gốc, bọc createCanvas để dấu phẩy có ascent âm và dấu gạch nối có descent âm. Bốn style đo `A,-B`; request nguồn `BI-A` được chọn từ SYSTEM lúc chạy, kiểm near/card, tọa độ và descent âm. Hai mươi trường hợp undefined/NaN/±Infinity, width âm, chiều cao âm và hộp SPACE rỗng vẫn được kiểm.

Trước sửa source: test mới 24 đạt / 5 lỗi đúng thông báo `Actual glyph bounds are required`; hồi quy digest đạt. Năm test file bắt buộc gfx_xb5b7, a6_shopsign_atlas, gfx_xb5b2, gfx_xb5b8 và i18n/nx131_js_scan đều exit 0 trên base.

Digest SHA-256 của mảng JSON: layouts `7b34a1a0407c6635aa5f37ceb028faa81a96a18570f9176a9392b0de5e2b8d35` (5.204 hàng); draws `30c483a13bfe76540767428feb31c43ca357dd9f7059318285d774b38d07153f` (47.061 hàng). Chụp trước sửa source, ghim trong test. Bao phủ 64 từ nguồn words/alt, chín frame, T3/T2/T2M/T1/T0 đúng như gfx_xb5b7, near/card và bốn style probe dấu ở mỗi profile; gồm toàn bộ bảng glyph, ascent/descent, bounds, cell rect và UV. Draw được tuần tự hóa khi canvas vẫn có kích thước của biển đó.

Live check skipped: script hard-codes `/Users/macstudio/hp-world-work/macq/wt/GBRa` and `/Users/macstudio/hp-world-work/jobs-out/GBRa`, writes to that output directory, and requires `oracle-async-T1.json` there. Không sao chép/sửa/chạy script; không ghi vào GBRa. macBrowserTTR/slices/yields/cancelledPlans/replans/renderer chưa đo cho live_ready trong job này; không có chứng nhận GPU/readiness mới.

## Kết quả kiểm thử bắt buộc

| Test | Base đạt/lỗi | Final đạt/lỗi | Lỗi mới theo tên |
| --- | --- | --- | --- |
| gfx_gbrd_glyph_bounds | 24/5 | 29/0 | 0 |
| gfx_xb5b7_contract | 29/0 | 29/0 | 0 |
| a6_shopsign_atlas | 8/0 | 8/0 | 0 |
| gfx_xb5b2_contract | 22/0 | 22/0 | 0 |
| gfx_xb5b8_contract | 26/0 | 26/0 | 0 |
| i18n/nx131_js_scan | 13/0 | 13/0 | 0 |

Không skip/cancel/TODO trong các lượt này. Tên của toàn bộ 98 ca hiện hữu khớp base/final. Test mới đỏ đúng năm ca chấp nhận bounds âm; các guard và digest xanh trên cả base lẫn final. `base-new-test.tap` là lượt base sau ghim constants, trước sửa source. `base-digest-capture.tap` là khâu lấy hash ban đầu khi constants còn trống; không dùng lỗi placeholder đó làm bằng chứng hồi quy đỏ.

Lệnh mỗi file được bọc `timeout --signal=TERM --kill-after=5s 900`, chạy `node --import ./tests/net/register.mjs --test --test-concurrency=1 <test-file>`; test mới thêm `--test-reporter=tap`. Không chạy full suite. Bằng chứng tên và exit: `base-neighbours.json`, `final-neighbours.json`, `neighbour-comparison.json`, `base-new-test.tap`, `final-new-test.tap` trong thư mục evidence.

## Phạm vi, scan và môi trường

Brand scan `node tools/ci_brand_grep.mjs --json`: base/final cùng 0 hit, 77 allowed, 0 stale; output byte-identical. Quét thêm bốn file thay đổi và phần append KNOWLEDGE: 0 hit. `git diff --check` đạt; diff source bằng chính xác một phép thay predicate, gồm nguyên vẹn finite-fields, error, return object và corners. KNOWLEDGE chỉ append một dòng §8e; write set đúng bốn file được cấp.

Source SHA-256: base `0feff8ade83b44246c692f123841983f38b37d40c33a09b49ad53a7440c23500`; final `872bcca36cc476d06af411b2619e1781b88cca12324ac69baa4ab3787ea9f5c0`. Script live được đọc có SHA-256 `3f241b4e3c6caed889777a5ebb98a1415cf71e5a73ec0c21b542b98e4c5ed5ba`; giữ nguyên tại GBRa.

Native darwin/arm64, Node v24.22.2. Chỉ dùng dependency có sẵn; không install, push, deploy, release, restart server hiện hữu, child agent hoặc API spend.

## Test selector

Chạy đúng base ghim, timeout 4.200 giây:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e44581fd7d7b6e10479c9a3e67f0e440020d9f56 --run --no-cache
```

Plan: 429/1.418 file, `full=false`; đã chạy hết, exit 1. Giữ nguyên số đếm thô, không trừ lỗi kế thừa:

```text
TEST_SELECT pass=4985 fail=35 files=429 ms=3997675 skip=17
```

34 ca lá lỗi: 32 ca tái hiện cùng tên và cùng lỗi trên base sạch, hai handoff không được miễn thành base/env. Số 35 của Node còn gồm một parent G17b thất bại do subtest; ca lá `1280 px night` và parent cùng tái hiện trên base. Base còn lỗi `390 px day` trong G17b, được giữ trong log; không đổi test để làm xanh.

Trước replay, lưu bốn file final vào evidence, đưa cả bốn về đúng cây base ghim và xác nhận `git status --porcelain` rỗng. Mỗi file replay chạy tên lỗi gốc với `node --test --test-concurrency=1`, đúng chế độ register/plain như selector, bọc 900 giây; G17b chạy parent để khai báo đủ subtest. Khôi phục byte final trong `finally`. Lệnh, exit, thời lượng và tên: `base-replays.json`; trạng thái sạch/khôi phục: `base-replay-state.json`, `base-replay-restored.json`. Chi tiết so sánh từng tên: `selector-comparison.json`.

I1e đọc `/proc` trên Mac, đã báo lỗi nhưng còn hai timer fixture detached. Xác minh CWD, cây PID và source fixture của riêng selector này rồi gửi SIGTERM cho hai group của fixture; giữ lỗi gốc. Lượt base làm cùng cleanup sau lỗi. Chứng cứ: `i1e-fixture-cleanup.json`, `base-i1e-cleanup-12.json`; không sửa fixture hoặc giả lập `/proc`.

32 ca **base/env**:

| File | Tên ca lỗi | Phân loại và chứng cứ khớp |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` | E10 every pinned Git, host or box input declares its environment contract | base/env — same two ungated host-path inputs |
| `tests/gfx_xb5b5_contract.test.mjs` | immutable authored provenance, pass1/2 bytes, source words and no caller mutation | base/env — same immutable wires provenance actual/expected SHA |
| `tests/gfx_xb5bsl_slices.test.mjs` | XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | base/env — same dispatch byte count and actual/expected SHA |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 actual original consumer passes inside a three-slot outer environment | base/env — same missing Linux prctl symbol |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | base/env — same missing Linux prctl symbol |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | base/env — same missing Linux prctl symbol |
| `tests/nx86_mackit_negative_fixture.test.mjs` | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | base/env — same missing Linux prctl symbol |
| `tests/v2/g17b_cups_tab_dom.test.mjs` | 1280 px night | base/env — same named SVG use-size assertion (0 versus 18) |
| `tests/v2/i1e_activation.test.mjs` | I1e smoke timeout cleans a real detached grandchild before returning | base/env — same missing Linux /proc census; verified owned timer children cleaned |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: migration 220 target accepts current catch-up | base/env — same explicit Linux-only supervisor refusal |
| `tests/v2/nx07_migration_scope.test.mjs` | NX07 migration scope: G9r migration 240 target accepts current catch-up | base/env — same explicit Linux-only supervisor refusal |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | base/env — same named startup barrier assertion |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | base/env — same explicit Linux-only supervisor refusal |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | base/env — same explicit Linux-only supervisor refusal |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | base/env — same explicit Linux-only supervisor refusal |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority setup fault is asserted and all owned disposers run | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 real authority dispose fault is asserted and all owned disposers run | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env — same before-hook NX08 startup exit 1; temporary directory suffix differs |
| `tests/pages/build_pages.test.mjs` | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env — same full error message and decoded source-context refusals |
| `tests/pages/build_pages.test.mjs` | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env — same authentication refusal assertion; no release performed |
| `tests/pages/glb_parts.test.mjs` | kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env — same full error message and decoded source-context refusals |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | base/env — same named fixture failure and child file; primary assertion values checked where exposed |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 independent real build outputs clean success, refusal and error siblings | base/env — same named fixture failure and child file; primary assertion values checked where exposed |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | NX83 interruption fails the owned child and reaps descendants before scratch deletion | base/env — same named fixture failure and child file; primary assertion values checked where exposed |
| `server/test/i1a_economy.test.js` | I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | base/env — same missing /work restart fixture path |
| `server/test/i1e_internal.test.js` | I1e rejected options and startup timeout leave no generated fixture or child | base/env — same missing Linux task/children path; process IDs differ |
| `server/test/nx140_gateway_seq_fuzz.test.js` | NX140 observes a swallowed synchronous handler throw | base/env — same named assertion actual=false/expected=true |

Hai assertion Pages về kế hoạch dựng có toàn bộ error message byte-identical, SHA-256 `3ccec24a32f2fe65a59a08d5ec068f55ad3945501950d3f79ac1057c083cc025`; 1.534 source-context strings giải mã được khớp hoàn toàn, không thêm/bớt. Hai ca NX83 giữ cùng child file, child exit 0 và đúng hai lỗi barrier/input-helper; ca interruption giữ cùng assertion false/true. NX76 giữ cùng before-hook NX08 exit 1; suffix thư mục tạm thay đổi và không được nhận làm lỗi mới.

Hai handoff, **không** gắn nhãn base/env:

- `tests/gfx_xb2c_health.test.mjs` / `browser world cache: reload after streamed LOD0 has hits and no worker/cache/GL timeouts`: T1 cả hai lượt đạt, cache second-load có hit; T3 chờ kits-ready hết 900.000 ms tại `xb2chfu_health.mjs:136`, có 404 `assets_lite/npc4_P1_l0_f0.glb`. Lượt selector dùng `gfx2=kits`; không phải lane atlas đường phố hoặc live_ready. Case kéo dài 1.092,286 giây; ngân sách job 90 phút không đủ cho một lượt base tương đương sau khi selector hoàn tất. Không retry browser check. Giữ `final-world-health.json`, `final-world-health-summary.json`; cần handoff owner kit/assets. Không dùng số này làm macBrowserTTR hoặc chứng nhận GPU.
- `server/test/nx140_gateway_seq_fuzz.test.js` / `NX140 seeded valid sequences preserve policies, canary and cleaned memory`: selector báo `child-rss-ceiling` tại `resource-baseline`. Case này đạt trong replay base có lọc tên. Replay candidate cùng lệnh lọc tên vẫn lỗi; giữ nguyên là handoff chưa được miễn. Không miễn lỗi thô của selector. Log base `base-replay-3-nx140_gateway_seq_fuzz.test.tap`, candidate `final-replay-nx140.tap`, metadata `final-replay-nx140.json`; handoff owner resource/fuzzer.

GBRd đạt các cổng acceptance của thay đổi: test mới 29/29, năm file bắt buộc 98/98 với 0 lỗi mới theo tên, digest base giữ nguyên, source chỉ sửa một dòng throw và brand scan không đổi. GO áp dụng cho deliverable glyph-bounds; các handoff rộng hơn ở trên còn mở.


Bằng chứng đầy đủ: `/Users/macstudio/hp-world-work/jobs-out/GBRd`.

STATUS: GO
