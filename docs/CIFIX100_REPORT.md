# CIFIX100 — khôi phục test RGCLEAN3d

Base ghim: `3429b3f85713bef69d4329381a35f82af81fdac1`; nhánh riêng `mac/CIFIX100`.
Evidence E: `/Users/macstudio/hp-world-work/jobs-out/CIFIX100`.

## Nguyên nhân và kết quả

Đã đọc CLAUDE, KNOWLEDGE liên quan và tư liệu MAC_ATTACH. Đúng lệnh CI trên base hiện tại đỏ **10 đạt / 1 hỏng / 0 skip**; sau sửa đạt **11/0/0**, không thay test cũ. Regression mới cuối cùng đỏ **3/1/0** trên base ghim và xanh **4/0/0** sau sửa, cả plain lẫn register preload.

Hai lỗi trong attachment (9/2/0) đã được sửa trước dispatch: `b26eaa7e6` liệt kê baseline bằng `git ls-tree BASE`, tránh đọc tệp mới tại SHA lịch sử; `b820ad2a0` chấp nhận sibling cleanup trong census, giữ guards hàng mới/đổi/trùng và facade. Cả hai là ancestor của base ghim. Diff: `E/prior-historical-baseline-fix.diff`, `E/prior-census-fix.diff`.

Lỗi còn lại trên base hiện tại do THCSNQ2 `cf6d5494b` thêm literal `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN` vào metadata `js/lm/thcsnq.js:118`. Census toàn shipped source của RGCLEAN3d phát hiện đúng một fresh-sign diagnostic ở đây. Atlas đã vẽ cùng tên từ JSON/UiText; metadata còn lặp literal. Đây là lỗi mã thực, không phải loader hoặc môi trường Mac.

Giữ ý định RGCLEAN3d: `orig_spec.md:35` yêu cầu đưa `spot.count` qua nametags/disc UiText, giữ thresholds, water clustering, icon positions, loaded zones và fishing/kite split. `js/life2.js` cùng toàn bộ test RGCLEAN3d giữ nguyên byte. Tên chính thức THCSNQ2 và chữ atlas giữ nguyên theo `docs/THCSNQ2_REPORT.md:35`.

## Thay đổi cuối cùng

- `js/lm/thcsnq_materials.js:119`: thêm helper nội bộ `schoolTitle()` trả `contentText(COPY, 'full')` từ bảng JSON đã được atlas đăng ký. Chỉ nối helper ở cuối; toàn bộ phần cũ, gồm import, registration, font initialization và mã vẽ, giữ nguyên byte.
- `js/lm/thcsnq.js:4`: import helper và named `uiPlain` (`:6`); metadata tại `:119` dùng `uiPlain(schoolTitle())`. Giá trị vẫn là string serializable; API build/suppress, hình học và gameplay giữ nguyên.
- `tests/pages/cifix100_rgclean3d_release.test.mjs:1`: statement đầu tự nạp register, repo imports đều động. Bốn ca tại `:32`, `:37`, `:46`, `:52` kiểm checker/provider shipped thật, metadata bằng chữ atlas thực vẽ và serialize được, import caller qua manifest thật, và restoring literal bị checker từ chối đúng một finding.
- `KNOWLEDGE.md:1`: ghi nguyên nhân, cách chia sẻ UiText của atlas và bẫy import JSON chưa ship. Báo cáo này có bản đồng nhất tại E.

Không import lại JSON ở caller. Lượt thử ban đầu làm phát sinh một release-reference mới vì bảng đã được atlas dùng nhưng chưa có trong manifest. Helper cuối cùng tránh cạnh mới đó; `E/release-refs-witness.json` chứng minh checker tham chiếu thật bắt lượt thử và nhận caller cuối. Không sửa manifest/allowlist hoặc che finding. Các log không có tiền tố `final-` có thể thuộc lượt thử; các gate cuối được chỉ rõ bên dưới.

## Test oracles updated

Không có. Không sửa, xoá, skip, đổi ngưỡng hay kỳ vọng của bất kỳ test cũ nào. Không có incidental edit.

## Kiểm thử trực tiếp và fails-on-base

Lệnh chạy tại gốc worktree, bọc `timeout -k 5s`; số liệu là đạt/hỏng/skip. Không chạy full suite.

| Lệnh sau `node` | Timeout | Trước → cuối | Exit | Log E |
| --- | ---: | --- | --- | --- |
| `--test --test-concurrency=1 tests/pages/rgclean3d_slice.test.mjs` — đúng lệnh CI | 900 s | 10/1/0 → 11/0/0 | 1 → 0 | `before.tap`, `final-after.tap` |
| Regression CIFIX100 cuối, plain và `--import ./tests/net/register.mjs`, trên checkout base ghim | 180 s mỗi lượt | 3/1/0 ở cả hai | 1, 1 | `final-base-regression-{plain,preload}.tap`, receipt `.json` |
| `--test --test-concurrency=1` với test CI gốc, regression mới và hai tệp THCSNQ2 dưới | 900 s | cuối: 23/0/0 | 0 | `final-area-plain.tap` |
| `--import ./tests/net/register.mjs --test --test-concurrency=1` với cùng bốn tệp và `tests/pages/rgclean3dfu_oracles.test.mjs` | 900 s | cuối: 28/0/0 | 0 | `final-area-preload.tap` |
| `--test --test-concurrency=1 tests/lm/thcsnq2_photos.test.mjs tests/lm/thcsnq2_integration.test.mjs` | 300 s | 8/0/0 → 8/0/0 | 0 → 0 | `pinned-base-school.tap`, `school-plain.tap`; cuối cũng nằm trong hai gate trên |
| `--import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs` | 180 s | 3/0/0 sau stage | 0 | `e10-staged.tap` |

Checkout đối chứng `E/pinned-base` có đúng HEAD ghim, status sạch trước replay; chỉ liên kết dependency đã cài, không install/fetch (`base-checkout.json`). Regression cuối được chép nguyên byte vào đó, SHA-256 `50b4d11426b669c8b759b54c6051ed461895ae029dc3dcb3b980d9fe8119d1af`. Base đỏ do assertion fresh-sign tên trường; ba ca còn lại đều thực thi và đạt. Đây không phải lỗi nạp module hoặc skip.

`timeout -k 5s 180s python3 -` điều phối tám lệnh `HP_TIER=<0|1|2|3> node E/school-parity.mjs <file-URL-gốc-cây>` trên hai cây: hash metadata, geometry buffers, lệnh text/arc của atlas, solids và colliders đều bằng nhau ở bốn tier (`school-parity-final.json`, có argv/exit). Test THCSNQ2 còn kiểm geometry, cold/warm cache, metadata-only worker, codec và negative controls. Gate mới và kiểm tra riêng là Node-only; không dùng chúng chứng nhận GPU/performance.

Brand: `timeout -k 5s 300s node tools/ci_brand_grep.mjs --json`, exit 0 cả hai cây, JSON bằng nhau, 0 hits/0 stale (`base-brand.json`, `final-brand.json`). I18n JS: cùng timeout với `tools/check_i18n_js.mjs --ci --json`, base exit 1, cuối exit 0; 9040 → 9039 findings, 0 fingerprint mới/0 owner growth. Chỉ bỏ fingerprint `e07936c5835ffd02aa2f816139b0590fda04c0ea7bc7674516bf3488f0ad5793`, owner `js/lm/thcsnq.js` 1 → 0 (`final-i18n-delta.json`). I18n content: `tools/check_i18n_content.mjs --ci --json`, exit 0 và JSON bằng nhau trên hai cây; không thay JSON/inventory/baseline.

Syntax ba tệp code/test qua `timeout -k 5s 60s node --check` và `git diff --check` đạt. `scope-audit-final.json` kiểm 36 protected paths byte-identical (test cũ, LIFE2, checker/UI authority, manifest, JSON và mọi baseline). Gỡ đúng import/expression metadata mới và helper mới trả hai module trường về nguyên byte base.

## Selector

Lệnh bắt buộc, với TMPDIR riêng `E/tmp`, qua `E/run-selector.py`:

```sh
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3429b3f85713bef69d4329381a35f82af81fdac1 --run
```

Đã nhận slot: `TEST_SELECT_WAIT 1 slot=2/6`. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env theo host; laptop CI chạy lại Linux. Browser test có sẵn chạy headless theo selection; không coi đó là chứng nhận GPU.

Preview cuối cùng dùng cùng timeout 5400 s và `--json`: **715/1873, full=false**, năm tệp thay đổi. Selection trùng nguyên 715 tệp với lượt run khởi động khi có bốn tệp thay đổi; thêm helper không thêm/bớt test (`selector-plan-helper.json`, `selector-scope-comparison.json`). Lượt run dùng regression ba ca ban đầu; regression bốn ca và toàn bộ gate khu vực đã chạy lại sau hoàn thiện helper. Những ca Pages đọc HEAD đã đối chứng lại trên commit chứa mã cuối. Không chạy lại các test không bị ảnh hưởng bởi phần hoàn thiện này.

Lượt run đã hoàn tất, exit **1**, elapsed **4443,57 s**, không timeout. Dòng nguyên văn:

```text
TEST_SELECT pass=7987 fail=62 files=714 ms=4441588 skip=27
```

| Nhóm | Đạt | Hỏng | Skip | Todo |
| --- | ---: | ---: | ---: | ---: |
| `root+net (register)` | 1768 | 11 | 5 | 1 |
| `v2` | 2707 | 17 | 2 | 0 |
| `pages+wave7+mapdata` | 415 | 7 | 0 | 0 |
| `other` | 1057 | 22 | 15 | 0 |
| `server` | 2040 | 5 | 4 | 0 |

Node ghi 26 skip và 1 todo; footer selector ghi `skip=27`. Một tệp Darwin quarantine được loại theo host, nên thực chạy 714/715 tệp preview. Toàn bộ **62 ca đỏ / 24 tệp** có đối chứng: 60 ca có lỗi trên base/base-env, hai ca path host tạm thời đã xanh khi chạy lại trên cả hai cây. Không có fail/skip mới ở các gate cuối của deliverable. Không tuyên bố selector toàn xanh. Bằng chứng: `E/test-select-run.log`, `E/selector-receipt.json`, `E/selector-failure-coverage.json`, `E/selector-failed-list-audit.json`; audit khớp toàn bộ 24 dòng `TEST_SELECT_FAILED` với replay, không bỏ tệp đỏ.

## Đối chứng lỗi selector có sẵn

`timeout -k 5s 1850s python3 E/replay-pair.py <nhãn> <register|plain|server> <tệp...>` chạy base rồi candidate; mỗi Node có timeout 900 s, concurrency 1, hai reporter spec/JSONL giữ error/actual/expected. Root/v2 dùng register; pages/other plain; server plain từ cwd `<cây>/server`, như selector. Chỉ chuẩn hóa root checkout, thời gian, temp/PID đã ghi rõ; không bỏ assertion. Bảng dưới liệt kê mọi nhóm lỗi đã đối chứng, không biến lượt đỏ thành xanh.

| Nhãn E | Tệp | Base → candidate (đạt/hỏng/skip) | Kết luận |
| --- | --- | --- | --- |
| `initial-root` | `tests/a10_lm_night.test.mjs`, `tests/centralstrip_integration.test.mjs` | 5/3/0 → 5/3/0 | base: cùng geometry hash/count cũ |
| `world-cache` | `tests/gfx_xb2c_health_world_t{1,3}.test.mjs` | 0/2/0 → 0/2/0 | base/env: cùng 404 `/assets_lite/horizon/land.png`, `/assets/horizon/land.png` |
| `root-env` | `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/rel1_worker_imports.test.mjs` | 6/5/0 → 6/5/0 | base/env: 4 lỗi Linux `prctl`; base: IIFE không hỗ trợ TLA sẵn có tại `thcsnq_materials.js:27` |
| `ridge` | `tests/world1_ridge_dragons.test.mjs` | 0/1/0 → 0/1/0 | base: cùng hash Chùa Dư Hàng cũ |
| `v2-env` | `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 3/14/0 → 3/14/0 | base/env: 6 lỗi supervisor Linux/startup bị chặn; 8 lỗi thiếu `/opt/box/game-shot.mjs` |
| `v2-i1e` | `tests/v2/i1e_activation.test.mjs` | lượt đầu 10/1/0 → 8/3/0 | 1 base/env `/proc`; 2 lỗi path tạm thời, xem dưới |
| `pages-rgclean` | `tests/pages/rgclean3{b,h,j}_slice.test.mjs` | 23/5/0 → 24/4/0 | 4 lỗi base giữ nguyên; census RGCLEAN3j thêm một ca xanh nhờ bản sửa |
| `pages-final` | 3 ca đỏ trong `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs` | 0/3/0 → 0/3/0 | 7 → 6 diagnostic, chỉ bỏ fresh sign sở hữu; không có diagnostic/reference mới |
| `other-env` | `tests/lm/cifix93_profile_budget.test.mjs`, `tests/lm/m2l5_ben_nghieng.test.mjs`, `tests/lm/nhaken2g_caps.test.mjs`, `tests/lm/nx142_wave3_register.test.mjs`, `tests/tools/tsport_test_select.test.mjs` | 28/22/0 → 28/22/0 | base: 2 metadata Nhà hát, 1 registry hash, 2 queued flame count, 15 registry list; base/env: 2 semaphore job-path fixtures |
| `server-env` | 2 ca đỏ trong `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js` | 0/2/0 → 0/2/0 | base/env: cùng ENOENT `/work/i1a-restart-XXXXXX` và `/proc/self/task/<PID>/children` |
| `server-nx140` | `server/test/nx140_gateway_seq_fuzz.test.js` | 0/3/0 → 1/2/0 | base/env: cùng `child-rss-ceiling` và replay `verified: false`; ca async rejection xanh lại ở candidate |

Mỗi nhãn có `{base,candidate}.{log,jsonl}`, receipt và `*-comparison.json` tương ứng. `pages-rgclean-comparison.json`: cùng `4 !== 33`, cùng baseline không tồn tại ở SHA lịch sử, cùng VM `G1 is not defined`, cùng hash `school_kit.js` (tệp không sửa). `pages-final-comparison.json`: hai release plans còn đúng bốn facade source-context và hai JSON-reference của atlas đã có trên base; stub dry-run vẫn exit 1 thay vì 2 vì các refusal cũ. Không chạy wrangler thật hoặc phát hành. Các ca này chọn bằng `CIFIX100_TEST_PATTERN='^kế hoạch dựng từ HEAD: (không lỗi|bản gốc OVERSIZE)|^deploy_pages: giữ cổng cấm phát hành'` để replay đúng ba ca đỏ. Lượt `pages-build` toàn tệp trước đó cũng lưu tại E; so sánh cuối dùng `pages-final` sau hoàn thiện mã. Server replay chọn đúng hai ca bằng `CIFIX100_TEST_PATTERN='^I1a durable reopen across VN midnight|^I1e rejected options and startup timeout'`; không tạo `/work` hay giả `/proc`.

`server-nx140-comparison.json` giữ actual/expected và chỉ chuẩn hóa root checkout, hậu tố evidence tạm. Hai fail candidate khớp nguyên lỗi base; ca async đã đỏ cả selector và replay base rồi xanh trên candidate. Test/helper byte-identical. `server-nx140-resource-evidence.json` lưu riêng failure category và số RSS của các lượt, gồm control replay chạm `child-rss-ceiling`; không nới giới hạn hoặc sửa runtime ngoài phạm vi.

Hai ca I1e `overlay adds…`, `only writes…` ban đầu nhận builder root là đường dẫn job khác trong lỗi Git. Không đọc/sửa đường dẫn đó. Test và hai module planner đều byte-identical với base; không dùng runtime trường. Chạy lại nguyên hai ca bằng `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-name-pattern='I1e overlay adds|I1e only writes' tests/v2/i1e_activation.test.mjs` (timeout 60 s mỗi cây) đạt **2/0/0 trên cả hai**, không sửa code/assertion/env Git. `repoRoot()` trả lại đúng worktree. Ghi là lỗi host/path tạm thời, chưa xác định cơ chế nhiễu (`i1e-plan-recheck.json`, `i1e-plan-evidence.json`), vẫn giữ hai fail trong tổng selector.

I1e `/proc` giữ fixture child sau fail. Chỉ SIGTERM sáu PID phiên này tạo (6962, 6961; 14247, 14246; 17154, 17153), kiểm ancestry tới shell/supervisor của phiên, start identity và cwd thuộc worktree/E ngay trước từng signal; giữ nguyên fail. Audit: `owned-i1e-audit.jsonl`; `i1e-cleanup-final.json` xác nhận cả sáu đã hết. Không signal worker/browser/job khác. NXJc tự kết thúc, không signal; base `nxjc-base.log` đạt 2/0/0.

## Phạm vi cuối

Đúng năm tệp: hai module trường, một regression mới, KNOWLEDGE và báo cáo. Không có incidental/test oracle edit. Không đổi JSON, asset/ASSETS_SHA, flags, checker, authority, baselines, tools/ai. Không push/deploy/release, restart, install/fetch, sudo, đọc credentials hoặc dùng child agent. Evidence/checkout đối chứng nằm trong E của job.

STATUS: GO
