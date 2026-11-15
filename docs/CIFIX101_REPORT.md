# CIFIX101 — sửa oracle RGCLEAN3b trên cây noibo đã gộp

Base ghim: `3429b3f85713bef69d4329381a35f82af81fdac1`; nhánh `mac/CIFIX101`. Mọi diff/đối chứng dùng SHA này, không dùng ref noibo cục bộ. Dispatch lịch sử riêng của RGCLEAN3b là `c189e81ceb28a6e4f6498526b72524ed6d7530d2`.

Evidence `E`: `/Users/macstudio/hp-world-work/jobs-out/CIFIX101`. Báo cáo này và `E/CIFIX101_REPORT.md` có cùng nội dung.

## Nguyên nhân gốc và kết quả

Đúng lệnh CI trên base ghim cho **9 đạt / 2 hỏng / 0 skip**, exit 1 (`base_rgclean3b.tap`), trùng hồ sơ MAC_ATTACH: census `4 !== 33` và đọc `c189e81…:tests/lm/cifix93_baseline.mjs` không có blob. Tệp chưa được sửa xanh trên base.

Hai lỗi nằm trong test mới của merge `9c2b1ea9f4a2e39230514a96820c42de035f8c1d`, không phải painter/thuyền dịch vụ. Test giữ snapshot dispatch 37 diagnostic rồi trừ bốn hàng cảng, đòi 33 hàng mãi mãi; các slice anh em đã chủ đích dọn thêm 29 occurrence. Test bảo vệ lại lấy danh mục `*baseline*` ở hiện tại rồi đọc tất cả tại commit dispatch, kéo vào hai tệp chưa tồn tại khi đó. Sau khi vượt qua lỗi sớm này, phép so SENS1 còn ghim hai SHA đã được owner khác cập nhật sau dispatch.

Mã chạy, bảng nội dung, checker, baseline, cờ và fixture SENS1 giữ nguyên. Áp dụng ngoại lệ mục 3 của CIFIX101 cho đúng hai oracle sai, với bằng chứng từng kỳ vọng dưới đây. Sau sửa, đúng lệnh CI đạt **11/11**, không skip; nhóm bốn tệp preload đạt **29/29**. Cùng nguyên byte regression mới đỏ **3 đạt / 3 hỏng / 0 skip** trên checkout base ghim, xanh **6/6** sau sửa.

## Sửa gì

- `tests/pages/rgclean3b_slice.test.mjs:103`: kê đúng 29 diagnostic anh em đã duyệt. Mỗi mục phải khớp đúng một error và một source occurrence trong ledger trước khi trừ; ledger `DISPATCH_ROWS` và `DISPATCH_ERRORS` nguyên byte.
- `tests/pages/rgclean3b_slice.test.mjs:152`: ghim nguyên một refusal THCSNQ2 đã có trên base, tách khỏi source-context. `:175` vẫn kiểm toàn bộ shipped family qua checker/release/provider thật, so toàn bộ hai multiset bằng `deepEqual`, giữ cả span, lý do và duplicate.
- `tests/pages/rgclean3b_slice.test.mjs:370`: lấy danh mục baseline/fixture từ cây Git dispatch, không lấy danh mục hiện tại. `:379` ghim đúng hai cặp SHA SENS1 trước/sau đã duyệt; `:387` tiếp tục so toàn bộ fixture.
- `tests/pages/cifix101_rgclean3b_oracles.test.mjs:1`: regression tự nạp register ở statement đầu, mọi import repo sau đó đều động. Sáu ca thực thi nguyên callback census/protection lấy từ AST test thật; chỉ cô lập đầu vào checker/read.
- `tests/e10_hermetic_census.test.mjs:34`: một dòng registry cho hợp đồng Git lịch sử của regression mới; xem Incidental.
- `KNOWLEDGE.md:1`: ghi bẫy snapshot sau gộp, danh mục pin lịch sử, hai chuyển đổi SENS1 và ngữ cảnh Git trên Mac nhiều worktree.

Regression bắt tái nhập đủ 33 hàng đã dọn (bốn owned + 29 anh em), mất/đổi/trùng/thêm diagnostic, đổi line/column/start/end/expression/reason/occurrence, và mất/đổi/trùng refusal THCSNQ2. Nó còn kiểm từng pin trong 39 đường dẫn bảo vệ với ba đối chứng: đổi byte, mất tệp hiện tại, mất blob lịch sử; kiểm field SENS1 ngoài phạm vi và từ chối hoàn nguyên/giả mạo hai pin đã duyệt. Không có fallback, skip hay nới ngưỡng.

## Test oracles updated

Chỉ hai test có sẵn trong `tests/pages/rgclean3b_slice.test.mjs` đổi kỳ vọng. Chín ca painter/forwarder/purity/service/VM còn lại giữ nguyên. Không sửa runtime để khôi phục diagnostic mà các owner đã chủ đích loại bỏ.

| Vị trí base → mới | Trước | Sau | Căn cứ |
| --- | --- | --- | --- |
| `:101` → `:103`; `:128` → `:181` | Dispatch trừ bốn owned, đòi 33 source-context row. | Giữ dispatch 37; trừ bốn owned và đúng 29 occurrence đã duyệt, còn 4. | RGCLEAN3b TASK 1/A1 và quyết định các owner trong bảng dưới. |
| `:129` → `:182` | Toàn bộ errors cũng phải có đúng 33 hàng dispatch cũ. | Đúng 4 refusal facade + đúng 1 refusal THCSNQ2 kế thừa, tổng 5. | THCSNQ2 đã gộp tại `cf6d5494b`; raw census base/candidate giống hệt nhau. Không thêm allowance vào checker. |
| `:316` → `:370` | `git ls-files` hiện tại chọn 32 baseline/fixture, rồi đòi cả 32 có tại dispatch. | `git ls-tree -r --name-only c189e81…`, lọc đúng 30 đường dẫn của dispatch và kiểm đủ 30. | Đặc tả RGCLEAN3b yêu cầu baseline byte-identical với dispatch; tệp thêm sau dispatch không có blob lịch sử để so. |
| `:321` → `:376`; `:323` → `:387` | Mọi field SENS1 ngoài hai painter phải bằng dispatch mãi mãi. | Chỉ chấp nhận thêm hai chuyển đổi SHA cố định của GFX2FIXaFUFU/NHAKEN2H; các field khác vẫn exact. | Merge `c58394dd6`, `3ad3d62c2`, và `docs/NHAKEN2H_REPORT.md:129`. |

Đặc tả gốc qua MAC_ATTACH yêu cầu “replace the buoy number conversion … with contentText + uiFormat … then drawUiText”, đồng thời A1 yêu cầu “candidate source-context count MUST equal B-4; exactly 4 owned source removals and ZERO new rows”. Phần PARALLEL ghi “any subset of other siblings may already be merged”; A1 đồng thời ghi “Siblings retain DISPATCH state; cleared rows stay clear”. Đây là delta của lát cắt tại dispatch, không phải yêu cầu hoàn nguyên các slice được gộp sau. Báo cáo gốc `docs/RGCLEAN3b_REPORT.md:133` ghi rõ bốn hàng cảng bị xóa; intent đó giữ nguyên.

| Owner / merge đã là ancestor của base | Occurrence lịch sử được trừ thêm, mỗi hàng 1 → 0 | Trích quyết định |
| --- | --- | --- |
| RGCLEAN3c / `d5a5b2aaa` | `route_sheet.js:42:247` | `docs/RGCLEAN3c_REPORT.md:19`: “Removed occurrence”, `String(i + 1)`. |
| RGCLEAN3d / `157592365` | `life2.js:52:295` | `docs/RGCLEAN3d_REPORT.md:28`: `String(spot.count)` được thay bằng UiText. |
| RGCLEAN3e / `3eff349d4` | `buudien.js:93:52`, `94:41` | `docs/RGCLEAN3e_REPORT.md:20`: “minus precisely the two owned occurrences”. |
| RGCLEAN3f / `fcef17a81` | `bvviettiep.js:118:309` | `docs/RGCLEAN3f_REPORT.md:43`: “minus exactly the single occurrence”. |
| RGCLEAN3g / `cbf39e900` | `general_compound.js:158:69` | `docs/RGCLEAN3g_REPORT.md:26`: “only removed row”, `Unresolved member text`. |
| RGCLEAN3hF / `5cf861e26` | `school_kit.js:175:23`, `175:38` | `docs/RGCLEAN3hF_REPORT.md:22`: hai “Removed occurrences”, title/subtitle qua contentText/signMaterial. |
| RGCLEAN3i / `47a66b5e7` | `rap78.js:74:34`, `76:40`, `89:46` | `docs/RGCLEAN3i_REPORT.md:22`: bảng expression/reason/occurrence bị loại. |
| RGCLEAN3j / `00e06b719` | `ubnd.js:204:37` | `docs/RGCLEAN3j_REPORT.md:30`: “Exactly one owned occurrence is removed”. |
| RGCLEAN3k / `918a041fe` | `kit.js:80:42`; `chosat.js:118:151`; `nhahat.js:45:88`, `84:37`, `84:72`, `84:86`, `84:102` | `docs/RGCLEAN3k_REPORT.md:28`: từng hàng “Removed; entire source errors=[]”. |
| RGCLEAN3l / `dca6c4649` | `tour-postcard.js:71:164`, `83:13` | `docs/RGCLEAN3l_REPORT.md:3`: “Both owned source-context occurrences clear”. |
| RGCLEAN3m / `c41b09af6` | `street_events.js:119:60`, `190:29` | `docs/RGCLEAN3m_REPORT.md:3`: “Both owned source-context rows are removed”. |
| RGCLEAN3n / `4ebc00f3a` | `cellsink.js:163:128`, `163:134`, `163:137`, `164:57`, `164:63`, `164:85` | `docs/RGCLEAN3n_REPORT.md:3`: “All six owned source-context occurrences are removed”. |

`scope-and-oracle-audit.json` liệt kê riêng đủ 29 hàng với expression/reason/span/occurrence, SHA merge đầy đủ và kiểm ancestry. Bốn facade row còn nguyên: `417:16`, `417:64`, và **hai occurrence** `1207:26`, cùng lý do `Unresolved member t`.

THCSNQ2 thêm metadata tên chính thức trong `js/lm/thcsnq.js:118`, sau dispatch. `docs/THCSNQ2_REPORT.md:35` ghi chính xác “TRƯỜNG TRUNG HỌC CƠ SỞ”, “NGÔ QUYỀN” và tên kết hợp, qua bảng `content/lm/thcsnq_signs.json`. Census thật trên base và candidate đều có cùng **một** refusal tên kết hợp này, ngoài source-context (`base_census.json`, `census.json`, `base-proof.json`). Oracle nay giữ nguyên toàn thông báo đó, không sửa checker/manifest/bảng chữ hay xóa finding. Đây là ghim trạng thái noibo kế thừa, không phải chứng nhận release cho THCSNQ2. Phép tính toàn bộ errors là **37 − 4 − 29 + 1 = 5**; source-context là **37 − 4 − 29 = 4**.

Hai baseline thêm sau dispatch là `tests/lm/cifix93_baseline.mjs` và `tools/qa/centralstrip/baseline.json`. `protection-audit.json` chứng minh cả hai không thuộc cây dispatch; đủ 30 baseline/fixture lịch sử và chín tệp bảo vệ/cờ kiểm thêm đều còn khớp byte. Blob lịch sử thiếu vẫn gây lỗi, không được bỏ qua.

Hai chuyển đổi SENS1 được ghim độc lập với candidate:

| Field `files` | SHA dispatch → SHA đã duyệt | Căn cứ |
| --- | --- | --- |
| `js/citygen.js` | `c4642f94113b87786646a74acd39bf049c9bfae6a46e55f0c78410a2ffccab2a` → `cf3df0351cb7ea174db97d9226884f404a2ff9635fd0e1ce51c0a9aacd1beea5` | Diff SENS1 của merge GFX2FIXaFUFU `c58394dd6`; commit `853de176c` sửa full-look restore/tree shadows. |
| `js/landmarks.js` | `62332f30934d65a0ce3cded0c98bb59574ada00b76e854f8c9252729b01a3917` → `ddb695c8a03b1ab0cd423c9ce1ddca631767b6ef5c867173454d5797db45e5b8` | `docs/NHAKEN2H_REPORT.md:129`: chỉ bỏ ba submission discovery-sign của Nhà Kèn, owner yêu cầu pins consistent. |

Audit so cả SHA source tại merge và source hiện tại với các hằng trên. Fixture SENS1 hiện tại nguyên byte so base ghim; không repin fixture trong CIFIX101. Regression từ chối cả SHA cũ lẫn SHA giả ở từng field.

## Lệnh kiểm thử và kết quả trước/sau

Mọi lệnh từ worktree chính trừ hai lượt base nêu rõ. Mọi lệnh dài có timeout; không chạy full suite. Gọi `T=tests/pages/rgclean3b_slice.test.mjs`, `R=tests/pages/cifix101_rgclean3b_oracles.test.mjs` chỉ để rút gọn bảng; log dùng đường dẫn đầy đủ.

| Lệnh | Trước: đạt/hỏng/skip; exit | Sau: đạt/hỏng/skip; exit | Log trong E |
| --- | --- | --- | --- |
| `timeout -k 5s 900s node --test --test-concurrency=1 T` — đúng lệnh CI | 9/2/0; 1 | 11/0/0; 0 | `base_rgclean3b.tap`, `final_exact_rgclean3b.tap` |
| `timeout -k 5s 300s node --test --test-concurrency=1 R` | Cùng regression cuối trên base: 3/3/0; 1 | 6/0/0; 0 | `base_final_regression_plain.tap`, `final_regression_plain.tap` |
| `timeout -k 5s 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 R` | Cùng regression cuối trên base: 3/3/0; 1 | 6/0/0; 0 | `base_final_regression_preload.tap`, `final_regression_preload.tap` |
| `timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 T R tests/e10_hermetic_census.test.mjs tests/sensitive_sites.test.mjs` | — | 29/0/0; 0 | `final_targeted_preload.tap` |

Base đối chứng là checkout detached `E/base`, HEAD đúng `3429b3f85`, dùng lại dependency preinstalled; chỉ copy regression mới sang, không sửa source/test cũ của base. SHA-256 regression ở hai cây cùng là `77dd3a61602057bf43933f3db00f867580a3ccaa9bff4f9ac66eab56bf0c0b78`. Hai lượt base đỏ tại đúng ba oracle: residual 4 khác 33, danh mục lẫn baseline mới, và chấp nhận SHA SENS1 cũ. Không phải lỗi loader/import. `base-proof.json` và `scope-and-oracle-audit.json` lưu provenance và identity.

Ba lệnh `timeout -k 5s 60s node --check` cho T, R và E10 đều exit 0; `git diff --check` đạt. Test cũ vẫn kiểm paint/style/geometry/RNG, stroke-before-fill/width 3/north N, numeric bounds, empty context, canonical service table/song ngữ/brand, impurity controls và VM không ambient services. Không thêm browser/GPU gate riêng.

## Regression selector

Lệnh cuối, timeout **5400 giây**, bao gồm thời gian chờ Mac-wide slot:

```text
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3429b3f85713bef69d4329381a35f82af81fdac1 --run --no-cache --concurrency 2 --test-timeout 180000
TEST_SELECT_INFO base=3429b3f85713bef69d4329381a35f82af81fdac1 changed=5 selected=93/1873 full=no graph_ms=1620 parsed=5351 reparsed=5351
TEST_SELECT pass=1198 fail=37 files=92 ms=795211 skip=18
```

Exit `1`; đã chờ shared slot **545093 ms**, không timeout. Chọn 93/1873 tệp, `full=no`; một tệp `tests/fix2fu_watchdog.test.mjs` có `TEST_SELECT_DARWIN_SKIP`, base/env vì dùng `/proc`, laptop CI chạy lại trên Linux. 92 tệp còn lại giữ nguyên chế độ/preload của selector. Không loại test browser khỏi selection; các test dùng browser giữ chế độ headless của harness. Kết quả này không được dùng làm chứng nhận GPU/perf. Evidence: `selector_final.stdout`, `selector_final.stderr`, `selector_preview.json`.

Có một lượt trước khi cố định ngữ cảnh Git, cùng lệnh/selection, exit 1:

```text
TEST_SELECT pass=1198 fail=37 files=92 ms=767123 skip=18
```

Log gốc giữ tại `selector_run.stdout`/`.stderr`. Trong lúc đó, `core.worktree` ở cấu hình Git chung đã bị trỏ sang checkout của job khác. `git status/diff` nhìn nhầm cây và một lượt I1e đối chứng báo sai resource path. Các tệp CIFIX101 thực tế không mất; patch staged và bytes còn nguyên. Chỉ ghim `core.worktree` trong **config.worktree riêng** của CIFIX101 và `E/base` (extensions.worktreeConfig đã bật), kiểm lại show-toplevel, reapply sparse metadata của checkout sở hữu và audit đúng năm tệp. Không sửa config chung hay tệp của job khác. Lượt selector cuối và toàn bộ đối chứng sau đó dùng ngữ cảnh đã cố định; các artifact đối chứng ban đầu được giữ riêng trong `replay-before-git-context/` và không dùng để miễn lỗi.

## Đối chứng các tệp selector còn đỏ

Mỗi tệp được chạy nguyên tệp trên base ghim và candidate, cùng preload, `--test-concurrency=2`, `--test-timeout=180000`, cùng dependency preinstalled. `timeout -k 5s 1800s python3 E/replay.py <13 tệp>` điều phối tuần tự hai cây, giới hạn mỗi child 1200 giây; argv/cwd/exit nằm trong từng `.meta.json`, raw stdout/stderr và structured case/error/cause/actual/expected đều được giữ.

| Tệp chạy nguyên vẹn | Base: đạt/hỏng/skip | Candidate: đạt/hỏng/skip | Nguyên nhân kế thừa |
| --- | --- | --- | --- |
| `tests/lm/nx142_wave3_register.test.mjs` | 9/15/0 | 9/15/0 | base kế thừa: 15 ca registry activation có thêm hoanbien so snapshot. |
| `tests/nx20_hermetic_inputs.test.mjs` | 24/2/0 | 24/2/0 | base/env: fixture G5b khác khoảng 2e−16 trên ARM64; ca tổng hợp hỏng theo. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4/0 | 2/4/0 | base/env: supervisor Python gọi prctl của Linux, không có trên Darwin. |
| `tests/pages/build_pages.test.mjs` | 32/2/0 | 32/2/0 | base kế thừa: release plan còn refusal facade/THCSNQ2 và import UiText THCSNQ2; ca cổng deploy hỏng theo plan. |
| `tests/pages/rgclean3c_slice.test.mjs` | 5/1/0 | 5/1/0 | base kế thừa: 5 errors khác snapshot 4 vì refusal THCSNQ2. |
| `tests/pages/rgclean3e_slice.test.mjs` | 9/1/0 | 9/1/0 | base kế thừa: refusal THCSNQ2 nằm ngoài dispatch cũ. |
| `tests/pages/rgclean3h_slice.test.mjs` | 6/1/0 | 6/1/0 | base kế thừa: VM parity ném ReferenceError: G1 is not defined. |
| `tests/pages/rgclean3i_slice.test.mjs` | 8/1/0 | 8/1/0 | base kế thừa: refusal THCSNQ2 nằm ngoài dispatch cũ. |
| `tests/pages/rgclean3l_slice.test.mjs` | 8/1/0 | 8/1/0 | base kế thừa: refusal THCSNQ2 nằm ngoài dispatch cũ. |
| `tests/pages/rgclean3n_slice.test.mjs` | 9/2/0 | 9/2/0 | base kế thừa: cả hai build phocang/haiphong3d gặp refusal THCSNQ2. |
| `tests/v2/i1e_activation.test.mjs` | 10/1/0 | 10/1/0 | base/env: scandir /proc → ENOENT; cleanup fixture sở hữu có proof riêng. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2/0 | 1/2/0 | base/env: NX75 supervisor yêu cầu Linux /proc + prctl. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4/0 | 2/4/0 | base/env: NX75 supervisor yêu cầu Linux; startup không được giữ. |

**13/13 tệp** có cùng toàn bộ case/error payload và exit 1; tổng hai lượt đều **125 đạt / 37 hỏng / 0 skip**. Đủ **37/37 ca hỏng của selector** được phủ bằng đối chứng nguyên tệp: 13 base/env, 24 assertion kế thừa ngoài phạm vi CIFIX101. Không có failure mới, không sửa các test/source ngoài phạm vi để làm selector xanh. Cổng riêng của CIFIX101 vẫn xanh 29/29, không skip. GO áp dụng cho deliverable CIFIX101; lượt selector vẫn exit 1 vì các lỗi có sẵn này.

`compare_replays.py` chỉ chuẩn hóa đúng hai prefix checkout thành `<ROOT>`, rồi sort event JSON để bỏ khác biệt thứ tự chạy; vẫn giữ mọi duplicate, line/column, tên ca, skip/TODO, error/cause/code/message/actual/expected và exit. Không chuẩn hóa số đo hay nới sai số 2e-16. `replay_comparisons.json` giữ so sánh đầy đủ. `selector-failure-coverage.json` đối chiếu toàn bộ `TEST_SELECT_FAILED` với các replay.

## Incidental, phạm vi và cleanup

Incidental duy nhất: **một dòng** `tests/e10_hermetic_census.test.mjs:34` đăng ký Git input của test mới. Lý do: E10 quét cả test mới sau khi stage; regression cần lịch sử dispatch bất biến, fail nếu thiếu, không skip. Không đổi assertion/scanner/allowance của tính năng khác, không đổi count snapshot nào.

Năm tệp trong commit: test đích, regression mới, dòng registry E10, KNOWLEDGE và báo cáo. Không đổi asset/ASSETS_SHA, tools/ai, checker/text helpers, manifest, flag, baseline hoặc fixture SENS1. Audit kiểm 15 source/checker/table/flag quan trọng nguyên byte so base, đồng thời hai ledger dispatch nguyên byte. Không install/fetch, không child agent, không push/deploy/release, không đọc credentials/auth homes, không sudo.

I1e trên Darwin ném lỗi `/proc` trước cleanup, để lại hai interval fixture của chính invocation. Chỉ SIGTERM từng PID sau kiểm identity/start time, ancestry sống tới launcher do phiên này tạo, và `lsof` cwd trong worktree CIFIX101 hoặc `E/base`. Lỗi gốc vẫn giữ trong log/case payload; không skip test. Bằng chứng: `owned_selector_inspection.json`, `owned_i1e_cleanup.json`, các `replay-*.cleanup.json`, `selector_final_i1e_cleanup.json`. Không signal theo tên/command/port/SHA, không dọn port hay temp của job khác. Audit chỉ đọc cuối phiên xác nhận đủ 12 identity fixture đã mất, không gửi signal và không tác động PID tái sử dụng (`final-owned-fixture-audit.json`).

STATUS: GO
