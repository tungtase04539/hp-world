# CIFIX92 — hồi quy LTSTADEXT trong CI

Base ghim: `0f63fe2dec947361933f46599895f34776109081`; nhánh `mac/CIFIX92`.
Chứng cứ: `/Users/macstudio/hp-world-work/jobs-out/CIFIX92`.

## Nguyên nhân và sửa đổi

Merge thủ phạm `61a4a13` thêm hai audit trình duyệt với `--use-angle=metal` và assertion GPU Apple/Metal. CI được chỉ định chạy trong hp-box Linux không có Metal; attachment ghi đúng hai lỗi `THREE.WebGLRenderer: Error creating WebGL context` (15 đạt / 2 hỏng / 0 skip). LTSTADEXTFU trong base hiện tại vẫn giữ cấu hình này.

`tools/qa/ltstadext/run.mjs:55,62,71,164,278` nay chạy audit chức năng mặc định bằng Chromium/SwiftShader, dùng `CHROME_PATH` hoặc executable của Playwright, ghi backend và kiểm renderer thật. Không thay pixel/geometry/worker/cache logic. API `{native:true}` và CLI `--raster --gpu` / `--worker --gpu` giữ GPU lease, Metal và fallback Chrome hệ thống cũ trên Mac, từ chối renderer phần mềm/thiếu renderer và không fallback sang software. Capture/perf native giữ nguyên. Trong attachment `culprit.diff`, hai cờ Metal nằm tại dòng 3859/3945 và các oracle Apple tại 3662/3681, chứng minh chúng được đưa vào bởi LTSTADEXT.

Base hiện tại còn lỗi fixture ở mode `default`: toàn thế giới có bảy terrace, gồm bốn khán đài và ba terrace Nhà Kèn; fixture ghim tổng thế giới bằng bốn. Sửa fixture kiểm đúng bốn W/E/NW/SE, đối chiếu descriptor đã publish với plan sân, đồng thời thêm phép so chính xác toàn bộ terrace đã cài với toàn bộ plan để bắt thiếu/trùng/hỏng cả landmark khác.

## Test oracles updated

Ngoại lệ có căn cứ từ mục 3 của CIFIX92: chỉ sửa test khi chứng minh chính test sai. LTSTADEXT A1 yêu cầu **“Raster: real browser canvas”**, kiểm pixel/budgets/publication; A6 riêng yêu cầu GPU Metal cho đo perf. Lệnh CI của CIFIX92 bắt buộc chạy trong **“container hp-box:3 … --network none”**. Ghim Apple/Metal trong đường chức năng mặc định là phụ thuộc sai nền tảng. Native acceptance vẫn có đường riêng, không suy SwiftShader là bằng chứng GPU/perf.

- `tests/ltstadext_integration.test.mjs:33`: GPU Apple/Metal và cấm SwiftShader → backend chính xác `swiftshader` và tên renderer phải chứa SwiftShader. Mọi assertion pixel, chữ, palette, alpha, tam giác, calls, transparent order, material hydration và lỗi trang giữ nguyên.
- `tests/ltstadext_integration.test.mjs:54`: worker GPU Apple/Metal → cùng backend/renderer chức năng rõ ràng. Worker thật, không fallback/lỗi, cold/warm IndexedDB, digest atlas, 3/10 removals, 12 solids, 810 seats, 4 terraces và camera slab giữ nguyên.
- `tests/fixtures/ltstada/hook_probe.mjs:85` (trước:84): `world.decks.terraces.length === 4` → `stadiumTerraces.length === 4`, lọc đúng W/E/NW/SE tại :84. LTSTADEXT §2 yêu cầu **“Freeze terraces/seats/zones/camSlabs”** và **“Default/only/worker/cold/warm-cache/fallback …”**; không yêu cầu xóa terrace của landmark khác. `js/lm/nhaken.js:62,75` đăng ký `nhaken_deck` và hai `nhaken_steps_*` hợp lệ; `docs/NHAKEN2_REPORT.md:31` xác nhận **“three published support terraces”**. Không đổi giá trị bốn của sân.
- Cùng fixture tại :88 (trước:87): `deepEqual(world.decks.terraces,p.terraces)` → `deepEqual(stadiumTerraces,p.terraces)`; :89 thêm phép so nguyên mảng terrace thế giới với tất cả plan, không mất/nhân đôi descriptor của landmark khác. Cùng căn cứ phạm vi sân ở trên. Ba mutation thiếu/trùng/sai chiều cao terrace W đều bị từ chối (`terrace-negative-controls.json`).

## Kiểm tra trước và sau

Mọi lệnh dài được bọc `timeout`; không chạy full suite. Lệnh gốc:

`timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstadext_integration.test.mjs`

| Kiểm tra | Trước (đạt/hỏng/skip) | Sau (đạt/hỏng/skip) | Bằng chứng |
|---|---:|---:|---|
| Đúng lệnh CI trên Mac base ghim | 15/4/0 | 19/0/0 | `before-integration.tap`, `final-integration.tap` |
| Regression mới plain Node | 4/10/0 | 14/0/0 | `final-base-regression.tap`, `final-regression-plain.tap` |
| Regression mới preload register | — | 14/0/0 | `final-regression-preload.tap` |

Các lệnh regression: `timeout 180 node --test tests/lm/cifix92_ltstadext_ci.test.mjs` và `timeout 180 node --import ./tests/net/register.mjs --test tests/lm/cifix92_ltstadext_ci.test.mjs`. Đối chứng lặp lại trên detached worktree `E/base` đúng SHA ghim, chỉ chép thêm đúng tệp regression cuối làm witness, vẫn **4/10/0** (`final-base-regression.tap`); không đổi helper/fixture ở base.

Hai lỗi default của lượt gốc là `7 !== 4`; hai lỗi browser là base/env: Apple GPU lease có ba slot đang bận, mỗi ca chờ 180 giây rồi hết hạn. Không đụng process/lock của job khác. Lỗi Metal trên Linux được chứng minh bởi attachment và regression orchestration giả lập platform Linux; chưa chạy Linux thực trên Mac này.

Lượt sau dùng browser thật headless, không GPU claim: T1/T3 3577/14899 tam giác, 5 calls; net holes 0.87890625/0.8935546875; dugout alpha 0.3490196078; đủ tám glyph, glyph nhỏ nhất 24.247 px; palette đỏ/hồng 0.99895069, xanh 0; worker/cache cold/warm đều không fallback, atlas digest khớp, không lỗi trang.

Regression dùng audit orchestration thật, chỉ giả boundary Chromium/GPU lease, bắt cấu hình Linux/Mac, giữ native Metal/lease trên Darwin, native Linux không ghim Apple, từ chối software/renderer rỗng và không tự relaunch. Hai ca default dựng publication thật T1/T3. Tệp tự nạp register ở câu đầu để chạy plain và preload.

## Selector

`SELECTOR_FULL_SKIPPED`: metadata `--base 0f63fe2dec947361933f46599895f34776109081 --json` yêu cầu FULL vì `tests/fixtures/ltstada/hook_probe.mjs được 61 test dùng (> 40)`. Chủ dự án cấm full suite và cho phép union per-file. Không chạy 1816 tệp của FULL.

Lấy đúng dependency/name reach bằng API của primer cho từng tệp: KNOWLEDGE 45, báo cáo 42, fixture 61, regression mới 57, integration 57, helper 69. Union cùng các regression Lạch Tray/NX142 là **92 tệp** (`per-file-test-selection.json`). Giữ các tệp đổi thật làm seed, chỉ thay trigger FULL của helper bằng những test còn thiếu; kiểm lại selector cho **93 tệp/full=no**, gồm đúng union và thêm consumer `tests/cifix77_traffic_payload.test.mjs`. Seed/manifest lưu tại `bounded-selector-seeds.txt`, `bounded-selector.json`.

Lệnh đã chạy (timeout 90 phút, có slot queue):

`timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 0f63fe2dec947361933f46599895f34776109081 --files-from /Users/macstudio/hp-world-work/jobs-out/CIFIX92/bounded-selector-seeds.txt --run`

Log ghi `TEST_SELECT_INFO base=files changed=9 selected=93/1816 full=no`; `base=files` là hành vi chính thức khi truyền `--files-from`, base ghim thực được giữ trong manifest gốc. Chờ slot 30068 ms. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo quarantine chính thức, laptop CI chạy lại Linux; sau quarantine còn 92 tệp thực chạy. Các test browser được chọn chạy headless, không loại khỏi regression. Dòng thô, exit 1:

`TEST_SELECT pass=1175 fail=16 files=92 ms=912660 skip=18`

Cả **16/16** ca hỏng, thuộc đúng bảy tệp, được tái hiện trên base ghim; không có ca hỏng mới (`base-comparisons.json`). Không đổi dòng kết quả đỏ thành xanh. Sau selector, rà cuối giữ lại đúng fallback executable Chrome native trên Mac và thêm assertion bảo vệ nó (`final-native-compatibility.diff`); nhánh CI không đổi. Đã chạy lại lệnh CI và cả hai chế độ regression trên mã cuối, như bảng trên.

Các lỗi đã đối chứng trên `E/base` đúng SHA ghim:

| Tệp | Kết quả base | Phân loại / bằng chứng |
|---|---:|---|
| `tests/e10_hermetic_census.test.mjs`, `tests/nx142_lm_budget.test.mjs` | 2 đạt / 3 hỏng | Base/inherited: E10 thiếu gate Git của NQOCQ3; cả T1/T3 vượt tổng ngân sách landmark. Cùng assertion như candidate, không sửa game/ngân sách. `base-e10-nx142.tap`. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 đạt / 4 hỏng | Base/env: Darwin không có `prctl`, cùng traceback supervisor. `base-nx86.tap`. |
| `tests/v2/i1e_activation.test.mjs` (ca timeout) | 0 đạt / 1 hỏng | Base/env: cùng `ENOENT … scandir '/proc'`. `base-i1e.tap`. |
| `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 3 đạt / 6 hỏng | Base/env: cùng hai target migration không hỗ trợ Darwin và bốn lỗi lifetime/supervisor Linux. `base-v2.tap`. Lượt đầu thiếu liên kết dependency server được giữ riêng ở `base-v2-missing-deps.tap`, không dùng làm bằng chứng. |
| `tests/pages/build_pages.test.mjs` (hai ca hỏng được chọn) | 0 đạt / 2 hỏng | Base/inherited: cùng 44 finding release-plan, đúng thứ tự và cả entry trùng; dry-run sau đó thoát 1 thay vì 2 vì release gate. `base-pages.tap`, `base-comparisons.json`. Chỉ dùng stub wrangler của test, không đăng nhập/phát hành. |

Lệnh base controls (cwd `E/base`, dùng liên kết `tools/qa/node_modules` và `server/node_modules` có sẵn, không cài):

- `timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx142_lm_budget.test.mjs`
- `timeout 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs`
- `timeout 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`
- `timeout 180 python3 E/start-base-i1e.py`: exec đúng `node --import ./tests/net/register.mjs --test --test-name-pattern 'I1e smoke timeout' tests/v2/i1e_activation.test.mjs`, ghi identity để dọn descendant sở hữu sau lỗi.
- `timeout 900 node --test --test-name-pattern 'kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng' tests/pages/build_pages.test.mjs`

Ba mutation terrace chạy bằng `timeout 240 node E/terrace-negative-controls.mjs`, cả ba bị assertion bắt. Lượt đầu của riêng harness mutation thiếu anchor do cách giải mã source loader được giữ ở `terrace-negative-controls-setup-error.log`; không tính setup error đó là bắt được mutation. Các đối chứng sau dùng TMPDIR trong E. `git diff --check` và staged diff check đều sạch; không có incidental census/count update.

Test I1e để lại hai timer do chính lượt selector tạo sau lỗi `/proc`; chỉ SIGTERM hai PID 73510/73507 khi kiểm lại start identity, ancestry tới shell selector 46595 và cwd trong worktree ngay trước từng signal (`selector-process-history.json`, `owned-i1e-cleanup.json`). Đối chứng base cô lập cũng gặp lỗi trước cleanup; dọn hai descendant sở hữu 95399/95398 bằng cùng kiểm tra, cwd trong `E/base` (`base-i1e-owner.json`, `base-i1e-cleanup.json`). Không signal process job khác hoặc kill theo tên/port/group. Snapshot cuối không còn process giữ log selector hoặc descendant của shell đó.

## Phạm vi và giới hạn

Không sửa mã game, asset/ASSETS_SHA, registry, scanner text, tools/ai, camera, geometry hay ngân sách. Không tải/cài phụ thuộc, không push/deploy và không child agent. Chỉ sửa helper QA, hai oracle sai phạm vi/nền tảng, thêm regression, KNOWLEDGE và báo cáo. Không có incidental edit. Các kiểm tra cấu hình native dùng browser/lease giả; chưa có phép đo GPU/perf native mới, chưa chạy Linux thật và không chứng nhận lại A5/A6 của việc làm mô hình sân.

STATUS: GO
