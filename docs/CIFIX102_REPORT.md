# CIFIX102 — hồi quy RGCLEAN3n trên noibo hiện tại

Base ghim: `3429b3f85713bef69d4329381a35f82af81fdac1`; nhánh `mac/CIFIX102`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX102`.

## Nguyên nhân và phạm vi sửa

Đã đọc CLAUDE.md, các mục KNOWLEDGE liên quan và orig_spec/failures/ids/culprit_log/culprit.diff qua MAC_ATTACH. Không dùng ref noibo cục bộ làm base.

CI đính kèm báo 10 đạt / 1 hỏng / 0 skip do catalogue live có 390 nhãn, oracle dispatch đòi 391. Commit `9dae2bffc8b745f5d7f919a965874c5f54d9a90c`, đã là ancestor của base ghim, sửa oracle này trước job. `docs/RGCLEAN3n_REPORT.md` ghi: “kiểm thử catalogue nay chịu được noibo tiến thêm: cho phép sibling bỏ hoặc đổi chữ đã có nhãn, giữ trần 391, SHA danh sách dispatch đóng băng, cặp vi/en ổn định và không thêm ngoại lệ sao chép JS.” CIFIX102 không sửa test đích hoặc khôi phục raw sink để tái tạo trạng thái lịch sử.

Chạy đúng lệnh CI trên base hiện tại trước sửa đạt **9/2/0**, exit 1 (`E/base-rgclean3n-plain.log`). Ca catalogue đã xanh; hai ca WHOLE shipped phocang/haiphong3d hỏng vì diagnostic mới tại `js/lm/thcsnq.js`: literal tên trường `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN`. THCSNQ2 (`ae657d60b`, merge `cf6d5494b`) đã đưa literal này vào metadata `signText`; atlas dùng JSON/UiText đúng nhưng metadata chép lại nội dung trong JS, làm release gate thật từ chối và oracle RGCLEAN3n phát hiện.

Sửa `js/lm/thcsnq.js:6`: đăng ký chính `content/lm/thcsnq_signs.json` đã được atlas dùng. Tại `:122`, lấy metadata bằng `uiPlain(contentText(COPY, 'full'))`. Tên trả về vẫn là chuỗi cũ, không đổi JSON, nhãn canvas, buffer, cache, vật liệu, collider, API, asset/ASSETS_SHA hoặc flags. Giữ ý định orig_spec RGCLEAN3n: nhãn tác giả qua bảng UiText, không raw sink hoặc allowance mới. Không sửa checker, ui_text, build_pages, baseline hay tools/ai.

Thêm `tests/pages/cifix102_school_metadata.test.mjs`: statement đầu tự nạp register, sau đó import động repo. Ba ca kiểm release gate thật; mutation khôi phục raw metadata phải bị bắt; build thật giữ metadata serializable và bằng nhãn atlas thực vẽ. KNOWLEDGE ghi bẫy metadata và phân biệt lỗi catalogue lịch sử với lỗi trên base dispatch.

## Test oracles updated

Không có. Mọi test đã tồn tại giữ nguyên byte; không đổi kỳ vọng, ngưỡng, skip hoặc assertion.

## Kiểm thử

Số theo thứ tự đạt/hỏng/skip; mọi lệnh có `timeout -k 5s`.

| Lệnh | Timeout | Trước | Sau | Log E |
| --- | ---: | --- | --- | --- |
| `node --test --test-concurrency=1 tests/pages/rgclean3n_slice.test.mjs` | 900 s | 9/2/0, exit 1 | 11/0/0, exit 0 | `base-rgclean3n-plain.log`, `after-rgclean3n-plain.log` |
| `node --test --test-concurrency=1 tests/pages/cifix102_school_metadata.test.mjs` | 300 s | 2/1/0, exit 1 | 3/0/0, exit 0 | `regression-base-plain.log`, `regression-after-plain.log` |
| Cùng regression với `--import ./tests/net/register.mjs` | 300 s | — | 3/0/0, exit 0 | `regression-after-preload.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/pages/rgclean3n_slice.test.mjs tests/pages/cifix102_school_metadata.test.mjs tests/lm/thcsnq2_integration.test.mjs tests/lm/thcsnq2_photos.test.mjs` | 900 s | — | 22/0/0, exit 0 | `targeted-preload.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs`, sau stage | 180 s | — | 3/0/0, exit 0 | `staged-e10.log`, `staged-e10-final.log` |

Regression mới thực sự đỏ trên source của base ghim ở assertion `checkContent(...).errors === []`, đúng diagnostic đã gây hai lỗi WHOLE shipped; hai ca còn lại vẫn đạt, không lỗi setup/loader.

## Parity và kiểm tra source

`HP_TIER=1` và `HP_TIER=3 timeout -k 5s 120s node E/capture-school.mjs` chạy build trường thật trước/sau. So nguyên byte JSON của info, tất cả builder buffers, solids/colliders/plants, kích thước canvas và toàn trace paint; không bỏ trường hoặc chuẩn hóa dữ liệu. Kết quả `E/school-parity.json`:

| TIER | Byte trước = sau | SHA-256 trước = sau | Tam giác / calls |
| --- | ---: | --- | ---: |
| 1 | 290883 | `c866aef9752a321174e7215bde61a56e409abed809ca1e12cc0b0ff56225f5e0` | 768 / 5 |
| 3 | 405958 | `a56a8cb2ab46623d99e7baaccb9db41ff181fbd703973424d0f69df0483930a3` | 1072 / 5 |

`timeout -k 5s 120s node E/source-audit.mjs` đạt: brand hit 0, i18n JS 1 → 0 (bỏ đúng literal metadata), 0 fingerprint mới. Hash 12 tệp bảo vệ bằng base, gồm cellsink, cell_labels, thcsnq_signs/materials, test đích, ui_text, checker/build_pages/pre_c2c, manifest và các baseline liên quan. Script E ban đầu liệt kê nhầm một baseline content không tồn tại nên ENOENT; sửa danh sách đầu vào rồi chạy lại đạt, không sửa mã repo để che lỗi. `git diff --cached --check` đạt.

## Selector và đối chiếu base

Lệnh bắt buộc đã hoàn tất, được giám sát bởi `E/run-selector.py` (outer timeout 6000 s, inner timeout 5400 s):

```sh
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3429b3f85713bef69d4329381a35f82af81fdac1 --run --no-cache --concurrency 2 --test-timeout 180000
```

Log: `E/test-select-run.log`; argv/cwd/exit và thời gian hoàn tất: `E/selector-result.json`. Dòng admission nguyên văn:

```text
TEST_SELECT_INFO base=3429b3f85713bef69d4329381a35f82af81fdac1 changed=4 selected=715/1873 full=no graph_ms=1670 parsed=5351 reparsed=5351
TEST_SELECT pass=7965 fail=84 files=714 ms=2854988 skip=27
```

Exit selector **1**; 84 lỗi gồm **59 ca lỗi nền/base-env đã có đối chứng** và **25 ca fixture xanh lại trên cả base/candidate sau cô lập Git**, không có lỗi chưa giải thích (`E/failure-classification.json`). Kết quả từng nhóm:

| Nhóm | Tệp | Đạt | Hỏng | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root+net | 194 | 1768 | 11 | 5 | 1 |
| v2 | 173 | 2709 | 15 | 2 | 0 |
| pages+wave7+mapdata | 34 | 390 | 32 | 0 | 0 |
| other | 72 | 1057 | 22 | 15 | 0 |
| server | 241 | 2041 | 4 | 4 | 0 |

Không có cancelled. Footer `skip=27` gồm 26 skip và một TODO theo reporter selector (`E/selector-summary.json`). Preview sau khi cô lập Git dùng cùng base, `--json --no-cache`, timeout 5400 s; `full=false`, đúng bốn changed paths, toàn bộ 715 mục/file/reason bằng preview đầu (`E/selector-plan-parity.json`). Selector tự quarantine một tệp `tests/fix2fu_watchdog.test.mjs` bằng `TEST_SELECT_DARWIN_SKIP`: fixture dùng `/proc`, là base/env và laptop CI chạy lại trên Linux. Thực thi 714 tệp sau quarantine; không chạy full suite.

Clone đối chứng cục bộ `E/pinned-base` ở đúng base ghim; không network/fetch/install. Dùng cùng dependency cài sẵn cho `server/node_modules` và `tools/qa/node_modules`. Các replay chỉ chạy tệp/case đã được selector chọn. Root/v2 có preload register; group other/server chạy plain. Pages chạy cả replay đầy đủ với preload và replay fixture plain như selector.

| Replay / tệp truyền cho `node --test` | Timeout | Kết quả base đạt/hỏng/skip | Bằng chứng E |
| --- | ---: | ---: | --- |
| `tests/a10_lm_night.test.mjs tests/centralstrip_integration.test.mjs` | 600 s | 5/3/0 | `base-early-failures.log` |
| `tests/gfx_xb2c_health_world_t1.test.mjs tests/gfx_xb2c_health_world_t3.test.mjs` | 900 s | 0/2/0 | `base-xb2c-health.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs tests/rel1_worker_imports.test.mjs` | 600 s | 6/5/0 | `base-root-other.log` |
| `tests/rel1_worker_imports.test.mjs`, lặp với cùng dependency link | 120 s | 4/1/0 | `base-rel1-same-deps.log` |
| `tests/world1_ridge_dragons.test.mjs` | 300 s | 0/1/0 | `base-ridge.log` |
| `tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 600 s | 3/6/0 | `base-v2-lifetime.log` |
| `tests/v2/i1e_activation.test.mjs` | 300 s | 10/1/0 | `base-i1e.log`, `run-base-i1e.py` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 300 s | 0/8/0 | `base-nx76.log` |
| Năm tệp LM/tools trong `base-other-result.json` | 900 s | 28/22/0 | `base-other-failures.log` |
| Mười tệp Pages trong `base-pages-result.json` / `candidate-pages-result.json` | 1200 s | base 117/8/0; candidate 118/7/0 | `base-pages-failures.log`, `candidate-pages-replay.log` |
| Bảy tệp Pages, đúng pattern/argv trong `pages-plain-results.json`, không `--import` | 600 s mỗi bản | base **26/0/0**; candidate **26/0/0** | `base-pages-plain.log`, `candidate-pages-plain.log` |
| `server/test/i1a_economy.test.js server/test/i1e_internal.test.js`, chỉ hai case lỗi, pattern/argv trong `base-server-result.json` | 300 s | 0/2/0 | `base-server-failures.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js`, đủ ba case, argv trong các `*-server-nx140-result.json` | 600 s | clone base 2/1/0; candidate 0/3/0 | `base-server-nx140.log`, `candidate-server-nx140.log` |
| NX140 throw, chỉ case đích, ba lượt giữ nguyên assertion, argv trong `base-server-nx140-throw-results.json` | 180 s mỗi lượt | 0/1/0 mỗi lượt | `base-server-nx140-throw-{1,2,3}.log` |
| NX140 clean, chỉ case đích, clone base / base cùng worktree | 300 s mỗi lượt | clone 1/0/0; cùng worktree 0/1/0 | `base-server-nx140-clean.log`, `base-in-place-nx140-clean.log` |

Nguyên nhân các lỗi nền đã đối chiếu: geometry/count/hash cũ (A10, CENTRALSTRIP, ridge); NX86/NX07/NX75 cần Linux `/proc`/`prctl`; NX76 thiếu `/opt/box/game-shot.mjs`; I1e đọc `/proc`; server I1a cần `/work`. REL1/esbuild IIFE từ chối top-level await đã có tại `js/lm/thcsnq_materials.js:27`, tệp này giữ nguyên byte. CIFIX93 ghim metadata nhà hát cũ; M2L5 ghim hash registry cũ; NHAKEN2G đòi hai cây lửa nhưng base có một; NX142 còn đòi registry không có `hoanbien`; TSPORT đòi logger `job=-` trong khi lane kế thừa `job=CIFIX102`.

Hai health test browser hiện có được chạy headless theo selector và replay trên base. Cả hai cùng lỗi 404 horizon `land.png` tại ASSETS_SHA không đổi; renderer/profile, page errors, resource failures, worker timeouts và cache-error/upload-error verdict khớp. So sánh không coi trace thời gian/cache thô là bằng từng byte (`E/base-comparison.json`). Đây là kiểm thử software hiện hữu, không dùng làm chứng nhận GPU/look/perf.

NX140 dao động quanh trần OS peak RSS 1.073.741.824 byte trên native Mac: control bị `child-rss-ceiling` làm `minimizedReplay.verified=false`; clean run cũng có cùng lỗi `resource-baseline`. Clone base ban đầu đạt hai ca mà selector hỏng, nhưng hỏng ca async; ba replay throw trên base đều tái hiện đúng assertion false → true. Clean clone tiếp tục đạt nên **không** lấy đó làm bằng chứng lỗi giống base. Đã chạy lại clean với HEAD ghim và toàn bộ `js/server/tools/content` bằng base ngay trong **cùng cwd/dependency của candidate**: chỉ tạm trả tệp production duy nhất đã đổi về blob base, kiểm diff production rỗng, chạy case rồi `finally` khôi phục candidate. Lượt này tái hiện cùng `child-rss-ceiling`, fault/child/runtime payload và actual/expected/operator; khác phần đuôi stack do lọc case. SHA-256 candidate trước và sau đều `6ec89ab56bce5488f1b31c79a6ed8002d739f56fc1fdffc26bd0ab6acd30ebdb`. Bằng chứng đầy đủ: `base-in-place-nx140-clean-result.json`, `nx140-resource-summary.json`, các log replay giữ cả lượt đạt/hỏng. Không nâng trần, sửa harness hoặc sửa test NX140.

### Sự cố Git chung của host và Pages

Trong selector, `core.worktree` ở cấu hình Git chung từng trỏ sang một job khác; các lỗi fixture ghi chính đường dẫn đó. Không đọc/sửa checkout hoặc cấu hình của job đó. Chỉ đặt override `core.worktree` trong config **riêng CIFIX102**, rồi `git sparse-checkout reapply` theo pattern sẵn có `/*`, `!/audit/`. Khôi phục skip-worktree cho 12.441 mục audit vốn không được checkout; không xóa file audit, không stage deletion (`E/host-git-isolation.json`).

32 lỗi Pages đầu được replay trên candidate/base ổn định: **25 ca cùng xanh lại**, **7 ca còn lại lỗi bằng nhau** sau chuẩn hóa PID/thời gian/prefix checkout. Replay plain xác nhận **26/26 trên cả hai bản**, gồm 25 ca đó và một witness GLB NX106 đã xanh. Không đổi expectation, logic hoặc skip của fixture. Bảy lỗi nền: hai plan HEAD còn bốn facade rows và dependency JSON trường chưa được manifest phát hành; deploy dry-run/stub dừng ở kiểm plan; RGCLEAN3b còn ghim census 33 thay vì 4 và đòi baseline mới trong commit cũ; RGCLEAN3hF VM thiếu binding `G1`; RGCLEAN3j ghim hash `school_kit.js` đã đổi trước job. Các plan HEAD đọc **commit base đang checkout**, không dùng dirty source làm candidate.

Bản sửa còn làm ca `RGCLEAN3j full shipped dispatch multiset ...` từ đỏ trên base sang xanh trên candidate: đúng diagnostic metadata trường bị loại bỏ. Không sửa test đó. `E/failure-classification.json` ghi từng file/case và bằng chứng; không chuẩn hóa actual/expected/hash/count để làm lỗi trông giống nhau. CENTRALSTRIP so riêng actual/expected/operator; NX86 giữ cùng lỗi gốc thiếu Linux nhưng phần đuôi async stack có thể khác.

### Tài nguyên và kiểm tra cuối

Fixture I1e lỗi `/proc` giữ pipe của child detached trên macOS. Chỉ dọn bốn PID fixture của hai lượt do phiên này khởi chạy, sau khi xác minh live ancestry tới shell/supervisor của phiên, start identity và cwd trong worktree/E; từng PID đã thoát. Bằng chứng: `selector-live-cleanup.jsonl`, `base-i1e-live-cleanup.jsonl`, `signal-completion.json`. Không signal theo tên, port, SHA hoặc process của job khác.

Không đổi asset/ASSETS_SHA, tools/ai, checker, baseline, flags hoặc test hiện hữu. Không full suite, push/deploy/release, child agents, cài dependency hoặc fetch. Các case có tên deploy dùng `--dry-run`/stub_wrangler, không phát hành. Chỉ bốn tệp giao nộp nêu trên; commit ở nhánh `mac/CIFIX102`, SHA cuối ghi trong `E/commit.json`.

## Incidental

Không có.

STATUS: GO
