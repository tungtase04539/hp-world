# CIFIX98 — census RGCLEAN3c sau RGCLEAN3e và các slice đã gộp

Base ghim: `5cf861e26e867b739cb9bf3262e35b17c4c931e2`; nhánh `mac/CIFIX98`.

Evidence `E`: `/Users/macstudio/hp-world-work/jobs-out/CIFIX98`.

## Nguyên nhân gốc và lựa chọn sửa

Đúng lệnh CI trên base ghim cho **5 đạt / 1 hỏng / 0 skip**, exit 1: `tests/pages/rgclean3c_slice.test.mjs:203`, actual **4**, expected **36** (`E/base-rgclean3c.tap`). Log đính kèm cũ ghi actual 28; sau đó nhiều slice hợp lệ tiếp tục được gộp, nên base dispatch hiện tại chỉ còn bốn diagnostic facade. Đây là lỗi oracle, không phải lỗi loader hay môi trường Mac.

RGCLEAN3c đóng băng 37 hàng ở thời điểm dispatch, rồi trừ một ordinal của route-sheet để đòi đúng 36 hàng mãi mãi. Merge thủ phạm `3eff349d4a2814120b34f58a497ba31b973c0924` chủ đích xóa hai hàng `buudien.js:93:52` và `94:41`, khiến kỳ vọng này hết đúng ngay khi gộp. Các slice sau xóa thêm 30 hàng. Tổng số hàng đúng hiện tại là **37 − 1 (3c) − 32 (anh em) = 4**.

Đặc tả gốc qua MAC_ATTACH, `orig_spec.md:36`, yêu cầu “register the authored complete title as paired vi/en content … derive glyph UiText using code-point-safe uiSlice” và giữ nguyên skipped spaces, shadow/gold, rotation/radius/kerning/cache. A1 tại `orig_spec.md:50` ghi rõ “candidate source-context count MUST equal B-2; exactly 2 owned source removals and ZERO new rows”. Hai diagnostic `Unresolved binding ch` phải biến mất; khôi phục sink thô để làm test đòi 36 xanh sẽ trái yêu cầu này.

Bản sửa giữ nguyên mã chạy và bảng JSON của RGCLEAN3e. `js/lm/buudien.js` khớp nguyên byte với merge thủ phạm; UiText, checker và release logic không đổi. Chỉ cập nhật oracle sai theo ngoại lệ mục 3 của CIFIX98, với từng hàng được chứng minh ở dưới. Không đổi sang tập con hay nới bất đẳng thức.

## Sửa gì

- `tests/pages/rgclean3c_slice.test.mjs:197`: khai báo đúng 32 diagnostic được các slice đã gộp chủ đích xóa, giữ nguyên toàn bộ ledger dispatch 37 hàng tại dòng 155.
- `tests/pages/rgclean3c_slice.test.mjs:239`: trừ từng occurrence một lần; thiếu/trùng tên trong danh sách duyệt sẽ hỏng ngay. `assertResidual` vẫn so toàn bộ multiset bằng `deepEqual`.
- `tests/pages/rgclean3c_slice.test.mjs:245`: tên ca phản ánh trạng thái đã gộp; count tại dòng 248 lấy từ đúng multiset đã duyệt. Hai assertion facade tại 249/250 không đổi.
- `tests/pages/cifix98_rgclean3c_oracle.test.mjs:23`: thực thi nguyên callback census và hàm residual lấy từ AST của test thật, chỉ tiêm dữ liệu checker cô lập. Ca 48 chấp nhận đúng bốn hàng; ca 54 bắt tái nhập từng hàng trong đủ 33 hàng đã dọn; ca 63 bắt mất/đổi lý do/đổi tọa độ/trùng/thêm hàng, kể cả diagnostic mới ở source trước đó sạch.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và quy tắc giữ ledger lịch sử, chỉ trừ occurrence đã được duyệt.

Regression mới tự nạp register ở statement đầu tiên và chỉ import module repo động sau đó. Nó không chạy lại cả suite để kiểm oracle. Test cũ vẫn chạy checker/release thực với toàn bộ provider shipped/public-place, kiểm source nguyên tệp, các sink khôi phục, legacy API, VM, paint/style/DOM/lifecycle, brand và nội dung song ngữ.

## Test oracles updated

Chỉ thay kỳ vọng của **một test**: `tests/pages/rgclean3c_slice.test.mjs`.

| Vị trí base → mới | Trước | Sau | Bằng chứng quyết định |
| --- | --- | --- | --- |
| `:195` → `:238` | Dispatch trừ đúng một hàng 3c, còn 36. | Giữ dispatch nguyên byte; trừ 3c và đúng 32 occurrence duyệt dưới đây, còn 4. | Đặc tả RGCLEAN3e A1 cùng các báo cáo owner đã gộp. |
| `:196` → `:240` | Kiểm ordinal xuất hiện đúng một lần. | Giữ kiểm đúng một lần cho ordinal và từng hàng anh em. | Không bỏ qua hàng thiếu/trùng hay đổi lý do/tọa độ. |
| `:203` → `:248` | `actual.length === DISPATCH_ERRORS.length - 1` (36). | `actual.length === expectedResidual.length` (4); vẫn `assertResidual(actual)`. | Chính xác 37 − 1 − 32; không suy expected từ candidate. |

Danh sách duyệt đầy đủ nằm tại `rgclean3c_slice.test.mjs:197` và từng diagnostic kèm merge/ancestor proof nằm trong `E/scope-and-oracle-audit.json`. Bảng sau giải thích từng nhóm; các tọa độ là tọa độ lịch sử, không chuẩn hóa/strip.

| Owner/quyết định đã gộp | Hàng lịch sử xóa có chủ đích | Count trong residual trước → sau | Trích bằng chứng |
| --- | --- | --- | --- |
| RGCLEAN3e, đặc tả đính kèm dòng 50; `docs/RGCLEAN3e_REPORT.md:20` | `buudien.js:93:52`, `94:41` | 2 → 0 | “exactly 2 owned source removals”; “dispatch minus precisely the two owned occurrences”. |
| RGCLEAN3d, `docs/RGCLEAN3d_REPORT.md:28` | `life2.js:52:295` | 1 → 0 | `String(spot.count)`; “replacement … draws at 54:346”. |
| RGCLEAN3f, `docs/RGCLEAN3f_REPORT.md:43` | `bvviettiep.js:118:309` | 1 → 0 | “dispatch minus exactly the single occurrence above”. |
| RGCLEAN3g, `docs/RGCLEAN3g_REPORT.md:26` | `general_compound.js:158:69` | 1 → 0 | “The only removed row is … Unresolved member text”. |
| RGCLEAN3i, `docs/RGCLEAN3i_REPORT.md:22` | `rap78.js:74:34`, `76:40`, `89:46` | 3 → 0 | “Expression / reason / occurrence removed”; ba style/callsite được nêu riêng. |
| RGCLEAN3b, `docs/RGCLEAN3b_REPORT.md:133` | `pilot.js:215:82`, `289:84`; `pilot_props.js:223:163`, `223:244` | 4 → 0 | “minus exactly the four owned occurrences”; danh sách đúng tại 147–150. |
| RGCLEAN3n, `docs/RGCLEAN3n_REPORT.md:3` | `cellsink.js:163:128`, `163:134`, `163:137`, `164:57`, `164:63`, `164:85` | 6 → 0 | “All six owned source-context occurrences are removed”. |
| RGCLEAN3k, `docs/RGCLEAN3k_REPORT.md:28` | `interior/special/kit.js:80:42`; `chosat.js:118:151`; `nhahat.js:45:88`, `84:37`, `84:72`, `84:86`, `84:102` | 7 → 0 | Bảng từng expression/reason ghi “Removed; entire source errors=[]”. |
| RGCLEAN3hF, `docs/RGCLEAN3hF_REPORT.md:22` | `school_kit.js:175:23`, `175:38` | 2 → 0 | “Removed occurrences”; title/subtitle qua contentText và signMaterial. |
| RGCLEAN3j, `docs/RGCLEAN3j_REPORT.md:30` | `ubnd.js:204:37` | 1 → 0 | “Exactly one owned occurrence is removed”. |
| RGCLEAN3l, `docs/RGCLEAN3l_REPORT.md:3` | `tour-postcard.js:71:164`, `83:13` | 2 → 0 | “Both owned source-context occurrences clear”. |
| RGCLEAN3m, `docs/RGCLEAN3m_REPORT.md:3` | `street_events.js:119:60`, `190:29` | 2 → 0 | “Both owned source-context rows are removed”. |

Giữ chính xác `facade_atlas.js:417:16`, `417:64` và **hai occurrence** `1207:26`, cùng nguyên lý do `Unresolved member t`. Hàng không nằm trong duyệt vẫn phải còn nguyên; hàng đã dọn tái xuất hiện cũng hỏng. Không sửa expectation paint/style/lifecycle/brand/i18n, không xóa/skip ca nào.

## Test trước/sau và lệnh đã chạy

Mọi lệnh chạy từ worktree chính trừ đối chứng base nêu rõ. Tất cả có timeout. Định nghĩa `T=tests/pages/rgclean3c_slice.test.mjs`, `R=tests/pages/cifix98_rgclean3c_oracle.test.mjs` trong bảng chỉ để rút gọn trình bày; lệnh thực dùng đường dẫn đầy đủ.

| Lệnh | Trước: đạt/hỏng/skip; exit | Sau: đạt/hỏng/skip; exit | Evidence trong E |
| --- | --- | --- | --- |
| `timeout -k 5s 900s node --test --test-concurrency=1 T` (đúng lệnh CI) | 5/1/0; 1 (`4 !== 36`) | 6/0/0; 0 | `base-rgclean3c.tap`, `final-exact-rgclean3c.tap` |
| `timeout -k 5s 900s node --test --test-concurrency=1 R` | 2/1/0; 1 (`4 !== 36`) | 3/0/0; 0, nằm trong nhóm dưới | `base-regression-plain.tap`, `final-targeted-plain.tap` |
| `timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 R` | 2/1/0; 1 (`4 !== 36`) | 3/0/0; 0, nằm trong nhóm dưới | `base-regression-preload.tap`, `final-targeted-preload.tap` |
| `timeout -k 5s 900s node --test --test-concurrency=1 T R` | — | 9/0/0; 0 | `final-targeted-plain.tap` |
| `timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 T R` | — | 9/0/0; 0 | `final-targeted-preload.tap` |

Cùng nguyên byte regression cuối được copy sang checkout detached `E/base`, HEAD đúng base ghim; chạy riêng plain và preload đều **2/1/0, exit 1**, đúng assertion `4 !== 36`, không phải lỗi import. `base-final-regression-{plain,preload}.tap` và SHA-256 identity trong `scope-and-oracle-audit.json` chứng minh fails-on-base.

Hai lệnh `timeout -k 5s 60s node --check` cho T/R đều exit 0. `git diff --check` đạt. Audit xác nhận `PAINT` và `DISPATCH_ERRORS` nguyên byte so base; chín source/checker/table/manifest/baseline được kiểm hash không đổi. Không đổi asset/ASSETS_SHA hay tools/ai.

## Regression selector

Preview:

```text
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --json --no-cache
TEST_SELECT_INFO base=5cf861e26e867b739cb9bf3262e35b17c4c931e2 changed=4 selected=77/1861 full=no graph_ms=1861 parsed=5327 reparsed=5327
```

Run:

```text
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 5cf861e26e867b739cb9bf3262e35b17c4c931e2 --run --no-cache --concurrency 2 --test-timeout 180000
```

Kết quả nguyên văn, exit 1:

```text
TEST_SELECT pass=1050 fail=36 files=76 ms=968066 skip=18
```

Evidence: `selector-preview.{json,stderr}`, `selector-run.{stdout,stderr}`, `selector-plan.json`. Preview chọn 77/1861 tệp, full=false. Một tệp có `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do watchdog dùng `/proc`, phân loại base/env đúng quy tắc host; 76 tệp còn lại đều đã chạy. Chờ suất Mac 1.200.005 ms rồi công cụ tự overflow theo chính sách sẵn có; thời gian chạy sau chờ là 968.066 ms. Timeout 90 phút bao gồm khoảng chờ. Không chạy full suite.

| Nhóm selector | Đạt | Hỏng | Skip | TODO |
| --- | ---: | ---: | ---: | ---: |
| root/net, register | 173 | 9 | 2 | 1 |
| v2, register | 154 | 7 | 0 | 0 |
| pages, plain | 222 | 5 | 0 | 0 |
| other, plain | 473 | 15 | 15 | 0 |
| server | 28 | 0 | 0 | 0 |

Raw `skip=18` tính 17 ca skip và 1 TODO; Darwin quarantine là một tệp riêng, không thuộc 18 ca này. Không có ca cancelled. Toàn bộ chín ca của hai tệp CIFIX98/3c đều PASS trong selector; cả mười ca RGCLEAN3e cũng PASS, gồm glyph/space/style/transform/cache/code-point/legacy/brand/pair controls. Giữ nguyên mọi chế độ do selector chọn; không loại tệp browser nào, không thêm browser/GPU gate riêng và không dùng kết quả này chứng nhận GPU/perf.

## Đối chứng các tệp selector báo lỗi

Chín tệp lỗi đều được chạy nguyên tệp trên base ghim và candidate, với cùng preload/cwd/concurrency=2/test-timeout=180000 theo `selector-plan.json`. Base dùng `E/base`, server dependency link trỏ tới cùng resource preinstalled của checkout chính. Mỗi child có outer timeout 1200 giây, stdout/stderr, case JSON và `.meta.json` ghi argv/cwd/exit thật. Các wrapper chỉ điều phối, giữ cả test exit 1 trong metadata.

| Tệp | Base đạt/hỏng | Candidate đạt/hỏng | Phân loại/bằng chứng |
| --- | --- | --- | --- |
| `tests/gfx_xb10ardy_street.test.mjs` | 23/0 | 23/0 | 5 lỗi của lượt selector có `EADDRINUSE 127.0.0.1:18270`; chạy riêng GREEN/GREEN. Đây là transient, không khẳng định đã tái hiện lỗi gốc trên base. Không dọn port hay sửa test. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | base/env: thiếu Linux `prctl`, cùng error/cause. |
| `tests/v2/i1e_activation.test.mjs` | 10/1 | 10/1 | base/env: `ENOENT` scandir `/proc`, cùng ca/payload; cleanup fixture do phiên này sở hữu được ghi riêng dưới đây. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | base/env: supervisor yêu cầu Linux `/proc` và `prctl`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | base/env: cùng bốn lỗi supervisor/target startup trên Darwin. |
| `tests/lm/nx142_wave3_register.test.mjs` | 9/15 | 9/15 | base: 15 mode cùng fail vì runtime có `hoanbien`, oracle registry lịch sử chưa có. Không thuộc sửa 3c. |
| `tests/pages/rgclean3b_slice.test.mjs` | 9/2 | 9/2 | base: residual snapshot cũ và `git show c189e81…:tests/lm/cifix93_baseline.mjs` chưa có blob. |
| `tests/pages/rgclean3n_slice.test.mjs` | 10/1 | 10/1 | base: catalogue độc lập hiện 390, oracle cũ 391. |
| `tests/pages/build_pages.test.mjs` | 32/2 | 32/2 | base: còn đúng bốn refusal facade; stub login case đòi exit 2 nhưng build refusal trả 1. Login dùng `stub_wrangler`, không account Cloudflare. |

Các lệnh wrapper thực tế (mỗi wrapper có outer timeout 1800 giây):

```text
timeout -k 5s 1800s node E/replay_pair.mjs tests/gfx_xb10ardy_street.test.mjs tests/nx86_mackit_negative_fixture.test.mjs
timeout -k 5s 1800s node E/replay_pair.mjs tests/v2/i1e_activation.test.mjs
timeout -k 5s 1800s node E/replay_pair.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout -k 5s 1800s node E/replay_pair.mjs tests/pages/build_pages.test.mjs tests/pages/rgclean3b_slice.test.mjs
timeout -k 5s 1800s node E/replay_pair.mjs tests/pages/rgclean3n_slice.test.mjs
timeout -k 5s 1800s node E/replay_pair.mjs tests/lm/nx142_wave3_register.test.mjs
```

Trong lệnh thực, `E` được thay bằng đường dẫn tuyệt đối ở đầu báo cáo. Log wrapper là `replay-{root,i1e,v2,pages,rgclean3n,nx142}.log`. `replay-comparisons.json` giữ đầy đủ case/error/cause/actual/expected cho từng cặp. Chỉ chuẩn hóa root checkout, `duration_ms`, ID thứ tự runner (sort vẫn giữ duplicate) và trường `pid` của đúng Error child `git show`. `replay-comparisons-before-pid.json` giữ so sánh trước chuẩn hóa PID; khác biệt duy nhất của RGCLEAN3b là PID child Git. Stack gốc vẫn ở stdout/stderr, không được dùng để xóa khác biệt assertion.

Đối chiếu cuối bằng `timeout -k 5s 60s python3 E/compare_replays.py`: cả chín cặp đều `same_cases_and_payloads=true`, exit base/candidate khớp. `selector-failure-coverage.json` xác nhận đủ chín tệp `TEST_SELECT_FAILED` đã được đối chứng. Trong 36 ca lỗi selector, 31 ca tái hiện giống nhau trên base ghim; năm ca trùng cổng đều xanh khi chạy riêng ở cả hai checkout. Không còn lỗi mới của deliverable hay regression CIFIX98; lỗi nền vẫn được giữ nguyên trong kết quả selector.

## Phạm vi và Incidental

Chỉ bốn tệp: test đích, regression mới, KNOWLEDGE và báo cáo này. Không có incidental census/registry edit. Không push/deploy/release, không install/fetch, không subagent, không đọc credentials/auth homes, không sudo; không can thiệp process của job khác.

## Cleanup fixture thuộc phiên này

Test I1e đã ghi lỗi `/proc` trên Mac trước khi dọn child; hai fixture interval của lượt selector giữ worker không thoát. Cùng lỗi tái hiện trên cả base và candidate replay. Sau khi giữ kết quả lỗi gốc, chỉ SIGTERM từng PID fixture đã xác minh: selector `37500`, `37489`; base replay `43873`, `43871`; candidate replay `82276`, `82273`.

Ngay trước mỗi tín hiệu, kiểm lại PID + thời điểm tạo, ancestry tới đúng launcher do phiên này khởi chạy (`85020` hoặc `42749`, cùng cây session `60007`) và `lsof` cwd trong worktree hoặc `E/base`. Không signal theo tên/command/port/SHA và không dọn port 18270. Evidence: `owned-process-discovery.json`, `owned-i1e-cleanup.json`, `owned-i1e-candidate-cleanup.json`. Selector tiếp tục sau cleanup; không skip test hay sửa helper Linux.

Audit sau cleanup `known-fixtures-closed.json`: cả sáu identity cũ đã thoát; audit không phát tín hiệu.

Báo cáo trong repo và `E/CIFIX98_REPORT.md` có cùng nội dung khi chốt.

STATUS: GO
