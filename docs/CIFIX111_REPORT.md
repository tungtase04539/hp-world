# CIFIX111 — kiểm lại hồi quy RGCLEAN3c sau CIFIX98

Base ghim: `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`; nhánh `mac/CIFIX111`.
Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX111`.

## Kết quả trên base hiện tại

**Đã xanh trên `d2a77cf7b889a4b4c4c485865febdddc0ee1e876`.** Trước mọi chỉnh sửa, đúng lệnh CI `node --test --test-concurrency=1 tests/pages/rgclean3c_slice.test.mjs` đạt **6 đạt / 0 hỏng / 0 skip**, exit 0 (`E/base-rgclean3c.tap`). Bước 1 của CIFIX111 yêu cầu “đã xanh ⇒ không đụng”: runtime, bảng JSON và test đích giữ nguyên. Không lặp lại sửa oracle của CIFIX98.

Đã đọc CLAUDE.md, các mục KNOWLEDGE liên quan, docs/CIFIX98_REPORT.md và toàn bộ tư liệu MAC_ATTACH cần thiết. Base/diff của job dùng SHA ghim; không dùng ref noibo cục bộ. Các SHA khác dưới đây chỉ là đối chứng lịch sử được gọi tên cụ thể.

## Nguyên nhân và các bản sửa đã có trước dispatch

RGCLEAN3c đóng băng 37 diagnostic rồi đòi đúng 36 sau khi dọn ordinal của route-sheet. RGCLEAN3e chủ đích chuyển hai pass glyph Bưu điện từ `fillText(ch, ...)` sang JSON/UiText, làm mất hai diagnostic. `orig_spec.md:36` yêu cầu “register the authored complete title as paired vi/en content … derive glyph UiText using code-point-safe uiSlice”; A1 tại `:50` yêu cầu “exactly 2 owned source removals and ZERO new rows”. Khôi phục raw sinks để giữ count cũ sẽ trái ý định đó.

CIFIX98 (`f1d195acf46ae86d8adb1e18fe1e0a701d5fccbb`) đã trừ đúng các sibling được duyệt, còn bốn occurrence facade. Lỗi vòng 2 trong attachment **`5 !== 4`** có thêm một diagnostic ngoài ledger: THCSNQ2 đưa literal tên trường vào `thcsnq.signText`.

Đã dựng checkout detached lịch sử `E/historical-ci-tip` ở **`3429b3f85713bef69d4329381a35f82af81fdac1`** và chạy lại nguyên lệnh CI, có timeout: **5/1/0, exit 1**, đúng `5 !== 4` tại test dòng 248. `E/historical-exact-rgclean3c.tap` giữ toàn bộ kết quả. `E/historical-census.mjs` chạy provider/checker thật với toàn bộ source của checkout đó và ghi `E/historical-ci-census.json`:

- `facade_atlas.js:417:16`, `417:64` và **hai occurrence** `1207:26`: bốn hàng `Unresolved member t`.
- `thcsnq.js`: một literal chưa được đăng ký, `TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN`.

Ba checker `build_pages.mjs`, `source_text_context.mjs`, `pre_c2c_content.mjs` khớp nguyên byte giữa CI tip và base ghim, nên script lịch sử không thay checker để giải thích count (`E/history-source-proof.json`).

Các bản sửa sau đã là ancestor của base ghim (`E/scope-audit.json`):

| Commit | Sửa đã gộp | Kết quả hiện tại |
| --- | --- | --- |
| `1c8974fc02295fcf222387e8b892c0426a6a135f` — RGCLEAN2bFU | Trừ đúng bốn facade occurrence đã dọn khỏi oracle 3c; giữ ledger dispatch và kiểm phục hồi từng hàng. Đăng ký tên trường biểu tượng tại public-place authority. | Facade count/duplicate đều 0. Xem docs/RGCLEAN2bFU_REPORT.md:31. |
| `fa727e39b1edf1192ac975f61313bd2f6628b5bf` — CIFIX102 | Metadata `signText` lấy từ `uiPlain(contentText(COPY, 'full'))`. | Không còn literal metadata; tên trả về giữ nguyên. Xem docs/CIFIX102_REPORT.md. |

Vì tên trường chính xác nay cũng được authority duyệt, khôi phục riêng literal tên đó không còn là negative control hợp lệ của checker. Regression mới chèn nhãn metadata **ngoài** tên đã duyệt để kiểm finding mới. Runtime `buudien.js` và bảng `post_office_labels.json` vẫn khớp nguyên byte với merge thủ phạm `3eff349`; ý định chữ/glyph/layout/cache của RGCLEAN3e được giữ nguyên.

## Thay đổi CIFIX111

- `tests/pages/cifix111_rgclean3c_integration.test.mjs:1`: tự nạp register ở statement đầu, mọi import repo sau đó đều động.
- `:24` và `:50`: AST trích ledger và callback census từ test thật; chạy nguyên callback với toàn bộ shipped source, `releaseText`, `checkContent` và provider thật. Không tiêm diagnostic giả hoặc tự dựng một acceptance policy mới.
- `:56`: phục hồi riêng shadow, riêng gold và cả hai raw glyph pass; checker phải trả đúng 1/1/2 occurrence `Unresolved binding ch`, provenance phải chỉ ra chính expression `ch`, residual oracle phải từ chối.
- `:80`: chèn metadata chưa được duyệt vào source trường không có trong ledger dispatch; checker thật phát hiện một finding và residual oracle từ chối. Không chấp nhận mọi finding chỉ vì source không có trong snapshot.
- `KNOWLEDGE.md:1`: ghi bẫy vòng 2, authority tên trường, và cách phân biệt base đã xanh với đối chứng oracle lịch sử.
- Báo cáo này và bản đồng nhất trong E.

Chỉ ba tệp giao nộp; không đổi mã chạy, asset/ASSETS_SHA, tools/ai, flags, checker, UiText, manifest hoặc baseline. `E/scope-audit.json` kiểm hash 15 tệp bảo vệ bằng base, gồm test đích và regression CIFIX98.

## Test oracles updated

Không có test hiện hữu nào thay đổi trong CIFIX111. Ledger, assertion, ngưỡng và skip của test đích đều giữ nguyên byte so base ghim. Các thay đổi expectation được mô tả ở trên thuộc commit đã gộp trước dispatch, không phải ngoại lệ sửa test của job này.

## Kiểm thử trực tiếp và đối chứng lịch sử

Tất cả lệnh có timeout; số theo thứ tự **đạt/hỏng/skip**. `T=tests/pages/rgclean3c_slice.test.mjs`, `R=tests/pages/cifix111_rgclean3c_integration.test.mjs`, `E` là đường dẫn tuyệt đối đầu báo cáo; log/argv thực giữ tên đầy đủ.

| Lệnh | Kết quả | Evidence trong E |
| --- | --- | --- |
| `timeout -k 5s 900s node --test --test-concurrency=1 T`, base ghim trước sửa | **6/0/0**, exit 0 | `base-rgclean3c.tap` |
| Cùng nguyên lệnh CI sau bổ sung regression | **6/0/0**, exit 0 | `final-exact-rgclean3c.tap` |
| Cùng nguyên lệnh CI trong checkout CI tip lịch sử | **5/1/0**, exit 1, `5 !== 4` | `historical-exact-rgclean3c.tap` |
| `timeout -k 5s 300s node --test --test-concurrency=1 R` | **3/0/0**, exit 0 | `regression-final-plain.tap` |
| `timeout -k 5s 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 T tests/pages/rgclean3e_slice.test.mjs tests/pages/cifix98_rgclean3c_oracle.test.mjs R` | **22/0/0**, exit 0 | `targeted-preload.tap` |
| `timeout -k 5s 300s node E/historical-census.mjs` | Exit 0; chứng minh đúng 4 facade + 1 school finding lịch sử | `historical-ci-census.json`, `historical-census.log` |

`timeout -k 5s 2000s python3 E/history-controls.py` chạy **cùng nguyên byte regression cuối**, cả plain và explicit preload, với oracle đọc nguyên byte từ Git. Overlay E-only chỉ thay kết quả đọc đúng tệp test đích trong child; không ghi đè test/runtime đang xanh. Mỗi child có timeout 300 s, argv/cwd/SHA-256/exit trong `E/history-controls.json`:

| Oracle được đọc | Plain | Preload | Lỗi chứng minh |
| --- | --- | --- | --- |
| Merge thủ phạm `3eff349d4a2814120b34f58a497ba31b973c0924` | **2/1/0**, exit 1 | **2/1/0**, exit 1 | Callback census thật đòi 36, actual hiện tại 0. |
| Bản sửa CIFIX98 `f1d195acf46ae86d8adb1e18fe1e0a701d5fccbb` | **2/1/0**, exit 1 | **2/1/0**, exit 1 | Callback census thật còn đòi bốn facade, actual 0. |
| Base ghim `d2a77cf7b889a4b4c4c485865febdddc0ee1e876` | **3/0/0**, exit 0 | **3/0/0**, exit 0 | Đúng oracle đã gộp. |

Đây là **đối chứng đỏ trên oracle lịch sử**, không phải fails-on-base dispatch và không phải thay toàn bộ runtime về merge thủ phạm. Base ghim đã xanh trước job; yêu cầu bước 1 “đã xanh ⇒ không đụng” được áp dụng. Không tuyên bố đã tạo được regression đỏ trên base ghim đã sửa. Hai negative controls vẫn đạt với oracle lịch sử, nên lỗi đỏ là assertion census, không phải import/setup.

Lượt xây dựng regression đầu có một control đòi tên trường đã được authority duyệt phải bị từ chối, cho **2/1/0** (`regression-plain.tap`). Đã sửa đầu vào control mới thành nhãn chưa được duyệt, không sửa assertion/test hiện hữu. Một script audit E-only ban đầu đọc nhầm trường JSON string thành cặp vi/en; sửa đọc đúng schema rồi audit đạt. Không có thay đổi sản phẩm để làm hai thử nghiệm này qua.

`timeout -k 5s 60s node --check R` và `git diff --cached --check` đạt. Không dùng browser/GPU trong gate mới; phép paint/style/space/rotation/cache T1/T3 của slice Bưu điện được 10 test hiện hữu kiểm ở nhóm 22/22 nói trên.

## Regression selector

Preview và run đều dùng base ghim, không full suite:

```sh
timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --json --no-cache
TMPDIR=/Users/macstudio/hp-world-work/jobs-out/CIFIX111/tmp timeout -k 5s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d2a77cf7b889a4b4c4c485865febdddc0ee1e876 --run --no-cache --concurrency 2 --test-timeout 180000
```

Kết quả nguyên văn, exit 1:

```text
TEST_SELECT_INFO base=d2a77cf7b889a4b4c4c485865febdddc0ee1e876 changed=3 selected=79/1889 full=no graph_ms=1461 parsed=5373 reparsed=5373
TEST_SELECT pass=1078 fail=15 files=78 ms=657816 skip=18
```

Evidence: `selector-plan.json`, `selector-plan.stderr`, `selector-run.stdout`, `selector-run.stderr`, `selector-run.exit`, `selector-summary.json`. Đợi slot 2 ms, được slot 1/6; timeout 90 phút bao gồm cả chờ slot. Preview cuối có cùng base/changed/selected/full/total (`selector-plan-parity.json`); `full=false` ở cả hai preview.

Selector tự phát `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs`: fixture watchdog dùng Linux `/proc`, phân loại **base/env**, CI laptop chạy lại trên Linux. Chạy đủ 78 tệp còn lại, nguyên mode do selector chọn; không tự loại tệp/browser, không chạy full suite hoặc tạo gate GPU mới.

| Nhóm | Tệp | Đạt | Hỏng | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: |
| root+net, register | 18 | 178 | 4 | 2 | 1 |
| v2, register | 13 | 154 | 7 | 0 | 0 |
| Pages, plain | 21 | 232 | 2 | 0 | 0 |
| other, plain | 25 | 486 | 2 | 15 | 0 |
| server, plain | 1 | 28 | 0 | 0 | 0 |

Không có cancelled; footer `skip=18` gồm 17 skip và một TODO hiện hữu, không gồm tệp Darwin quarantine. Test đích 3c **6/0/0**, slice Bưu điện **10/0/0**, regression mới **3/0/0** ngay trong selector.

## Đối chiếu bảy tệp selector báo lỗi

Base replay dùng `E/pinned-base`, detached đúng SHA ghim, chỉ liên kết `server/node_modules` và `tools/qa/node_modules` tới dependency đã cài của worktree. Không fetch/install. Cùng regression được copy nguyên byte vào base để kiểm identity; `regression-identity.json` xác nhận hash trùng với mọi lần đối chứng lịch sử.

`E/replay-pairs.py` chạy nguyên từng tệp trên base và candidate với đúng plain/register/cwd như selector, concurrency 2, Node test timeout 180000 ms và outer timeout 1200 s. Mỗi lượt giữ spec log, JSON case và argv/cwd/exit trong `*.meta.json`. Các lệnh wrapper đã chạy:

```sh
timeout -k 5s 1800s python3 E/replay-pairs.py tests/nx86_mackit_negative_fixture.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/i1e_activation.test.mjs
timeout -k 5s 2400s python3 E/replay-pairs.py tests/pages/cifix102_school_metadata.test.mjs tests/pages/build_pages.test.mjs
timeout -k 5s 900s python3 E/replay-pairs.py tests/tools/tsport_test_select.test.mjs
```

| Tệp | Base đạt/hỏng | Candidate đạt/hỏng | Phân loại và lỗi gốc |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2/4 | 2/4 | **base/env**: Python thiếu `prctl` trên Darwin. |
| `tests/v2/nx07_migration_scope.test.mjs` | 1/2 | 1/2 | **base/env**: supervisor yêu cầu Linux `/proc`/`prctl`. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2/4 | 2/4 | **base/env**: cùng startup/supervisor Linux refusal. |
| `tests/v2/i1e_activation.test.mjs` | 10/1 | 10/1 | **base/env**: `ENOENT`, `scandir`, `/proc`, tại `tools/qa/i1_boot_smoke.mjs:285`. |
| `tests/tools/tsport_test_select.test.mjs` | 14/2 | 14/2 | **base/env**: log có `job=CIFIX111` thay vì `job=-`; inherited `HPW_TEST_SEM_HELD=1` làm lease null. |
| `tests/pages/cifix102_school_metadata.test.mjs` | 2/1 | 2/1 | **base/pre-existing**: control cũ còn đòi đúng tên trường đã được RGCLEAN2bFU duyệt phải tạo finding, actual 0, expected 1. |
| `tests/pages/build_pages.test.mjs` | 33/1 | 33/1 | **base/pre-existing**: asset `assets/art/cde/D_portrait_man_ga.webp` có 10650 byte, pin CDE đòi 42648 tại test dòng 263. Không sửa asset/pin. |

**Cả bảy cặp đã hoàn tất có cùng ca/payload/exit; đủ 15 ca lỗi đều là lỗi nền.** `timeout -k 5s 60s python3 E/compare-replays.py` ghi `replay-comparisons.json`; `selector-failure-coverage.json` kiểm đủ bảy tệp selector báo lỗi, không thiếu hoặc thêm. So sánh chỉ bỏ metadata thời gian runner, stack và PID của Error, chuẩn hóa prefix checkout; riêng chuỗi log semaphore chuẩn hóa timestamp/PID/wait_ms/held_ms, giữ nguyên `job=CIFIX111`, regex `job=-`, slot và mọi assertion. Raw stack/log giữ nguyên. `replay-comparisons-before-timing.json` giữ khác biệt trước chuẩn hóa thời gian của TSPORT. Đã chạy lại đúng tệp TSPORT sau khi reporter bổ sung serialize đầy đủ source/flags của expected RegExp; không đổi test hoặc kỳ vọng. Không chuẩn hóa count diagnostic, kích thước asset, actual/expected của các assertion khác.

## Process ownership và kiểm tra cuối

I1e lỗi `/proc` để lại hai interval fixture trong mỗi lượt selector/base/candidate. Chỉ chọn holder FD 1/2 của đúng `E/tmp/i1e-smoke-child-test-*/child.log` và con của nó; không chọn ancestor test worker. Ngay trước từng SIGTERM, kiểm lại PID/start, live ancestry tới launcher do phiên này khởi chạy, và `lsof` cwd trong worktree/E. Gửi tín hiệu leaf trước parent, sau khi giữ kết quả lỗi gốc. Không signal theo tên/port/SHA, không can thiệp process hoặc temp của job khác.

`selector-cleanup.json`, `base-i1e-cleanup.json`, `candidate-i1e-cleanup.json` ghi đủ sáu PID và chứng cứ. `signals-closed.json` xác nhận cả sáu identity đã thoát. Observer read-only ghi 146 identity thuộc cây selector; `owned-closed.json` xác nhận **0 identity còn sống**. Observer tự kết thúc, không cần signal.

Syntax, staged diff check, scope ba tệp và identity regression đều đạt. Hai bản báo cáo trùng byte, dòng cuối đúng `STATUS: GO`; audit cuối và commit SHA được lưu ở `E/final-audit.json`, `E/commit.json`. Self-review: `E/self_review.md`. Không push/deploy/release, restart server, sudo, child agents, đọc credentials/auth homes, install/fetch hoặc full suite. Các ca có tên deploy/server trong selector dùng fixture/stub, không phát hành thật.

## Incidental

Không có. Không sửa census/registry/count fixture ngoài ba tệp giao nộp.

Test đích đã xanh trước dispatch và vẫn xanh; regression mới đạt plain/preload, từ chối các raw sink/finding mới và đỏ đúng trên hai oracle lịch sử. Không còn lỗi mới của deliverable. Giữ các lỗi nền nêu trên cho owner/CI Linux; không sửa ngoài phạm vi để làm footer selector thành xanh.

STATUS: GO
