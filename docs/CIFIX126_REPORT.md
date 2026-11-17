# CIFIX126 — sửa hồi quy CSS tab ACTGEAR1FU

Base ghim và HEAD khi tái hiện: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`; nhánh riêng `mac/CIFIX126`. Môi trường: macOS arm64, Node v24.22.2, preload Mac của host. Evidence (E): `/Users/macstudio/hp-world-work/jobs-out/CIFIX126`.

## Nguyên nhân gốc

Cả ba tệp còn đỏ trên base ghim; không có tệp đã xanh để bỏ qua. `culprit.diff:93` ghi nhận ACTGEAR1FU thêm rule mask của tab bag/shop ở cuối `css/ui3/act-hobby.css` (base: dòng 286), sau khối J11:

- Hai gradient dùng literal `#000`, vi phạm yêu cầu token-only đang được `tests/act_style_b_hobby.test.mjs:23` kiểm tra.
- Rule chung của bag/shop nằm sau mốc `/* J11 — a single scroll owner on portrait; default gear and Cast fit together. */`. Oracle `tests/j11_phone_fit.test.mjs:120` sở hữu từ mốc đó tới EOF và yêu cầu guard `body.touch:not(.touch-pc)` hoặc phone portrait. Rule mới không có guard ấy, nên báo `J11 guard: css/ui3/act-hobby.css:286: ...hobby-tabs`.
- NX22 chạy lại nguyên consumer J11 trên các fixture LF/CRLF. Rule sai gây thêm lỗi scope không thuộc mutation đang kiểm tra, làm 17/49 ca đỏ. Đây là lỗi kéo theo cùng một rule, không phải 17 lỗi runtime riêng.

Đặc tả gốc qua MAC_ATTACH, `orig_spec.md` mục 1, yêu cầu hàng hobby tab cuộn ngang trong bag/shop, mục 2 giữ đúng một tab shop active và focus-visible. KNOWLEDGE của ACTGEAR1FU cũng đã ghi CSS phải nằm trước mốc J11; rule fade bổ sung cuối file đã đi ngược ranh giới đó. Không có yêu cầu đổi token-only hay oracle J11.

## Thay đổi

- `css/ui3/act-hobby.css:250`: chuyển rule mask về cạnh các rule tab bag/shop, trước mốc J11; thay cả hai `#000` bằng `var(--ink)`. Giữ selector, fade 24 px, bản `-webkit-mask-image` và bản chuẩn. `--ink` là màu đặc hoàn toàn ở day (`#2A1B17`) và night (`#F2F6FA`); gradient mask dùng alpha, nên hình dạng/độ che của mask giữ nguyên ở cả hai theme. Không đổi kích thước card/tab, layout, giao dịch, catalog hay cổng phát hành sạp.
- `tests/cifix126_hobby_mask.test.mjs:1`: tự register ngay statement đầu và chỉ import động sau đó; chạy được plain/preload. Hai ca replay nguyên callback guard J11 và kiểm cue còn đúng phạm vi bag/shop, hai thuộc tính mask, fade 24 px, token đặc ở day/night. Đối chứng phải từ chối rule trôi xuống EOF, token `--line` trong suốt và mất cue. Không cần browser/GPU, không chứng nhận hình ảnh hay hiệu năng mới.
- `KNOWLEDGE.md:1`: ghi nguyên nhân và bẫy alpha của mask token.

## Test oracles updated

Không có. Ba tệp CI và mọi test cũ giữ nguyên byte; không đổi kỳ vọng, ngưỡng, skip hoặc assertion. Chỉ thêm regression mới.

## Kiểm tra trước/sau

Mỗi ô là **đạt / hỏng / skip**; tất cả các lượt bên dưới đều có cancelled=0, todo=0.

| Tệp / nhóm | Base trước sửa | Sau sửa | Exit trước → sau |
| --- | --- | --- | --- |
| `tests/act_style_b_hobby.test.mjs` | 13 / 1 / 0 | 14 / 0 / 0 | 1 → 0 |
| `tests/j11_phone_fit.test.mjs` | 18 / 1 / 0 | 19 / 0 / 0 | 1 → 0 |
| `tests/nx22_j11_scope.test.mjs` | 32 / 17 / 0 | 49 / 0 / 0 | 1 → 0 |
| ACTGEAR1* + ACT compact | 29 / 0 / 0 | 29 / 0 / 0 | 0 → 0 |
| Regression mới, plain | 0 / 2 / 0 | 2 / 0 / 0 | 1 → 0 |
| Regression mới, preload | 0 / 2 / 0 | 2 / 0 / 0 | 1 → 0 |

Ba lệnh CI được chạy riêng, đúng tham số trên cả base và bản sửa (wrapper `timeout 15m`):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/act_style_b_hobby.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/j11_phone_fit.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/nx22_j11_scope.test.mjs
```

Lệnh test khu vực, trước/sau (wrapper `timeout 15m`):

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/actgear1*.test.mjs tests/act_compact.test.mjs
```

Fails-on-base của regression: thêm test mới trước khi sửa CSS, rồi chạy hai lệnh sau với wrapper `timeout 10m`. Khi ấy HEAD vẫn là base ghim; hash Git của CSS trên đĩa và blob base đều là `b5e9c7f9a2531021ac022eb10e643b94f557d129`, `E/before-runtime.diff` rỗng. Cùng byte test (blob `297ffaa425ad4d86d0d79f99e85bb86e2f1c8024`) đỏ 2/2 ở cả hai chế độ, sau sửa xanh 2/2. Xem `E/baseline-runtime.txt`, `E/base-regression-{plain,preload}.log`, `E/after-regression-{plain,preload}.log`.

```sh
node --test tests/cifix126_hobby_mask.test.mjs
node --import ./tests/net/register.mjs --test tests/cifix126_hobby_mask.test.mjs
```

Log ba tệp CI: `E/{before,after}-act-style.log`, `E/{before,after}-j11.log`, `E/{before,after}-nx22.log`. Log khu vực: `E/{before,after}-actgear-compact.log`.

## Regression selector

Đã lập danh sách trước khi chạy: 4 tệp đổi, chọn 91/1991 tệp, `full=no` (`E/selector-plan.json`, `E/selector-plan.log`). Chỉ chạy tập bị selector chọn và nhóm ACTGEAR/compact nêu trên; không chạy full suite.

```sh
timeout 100m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --json
timeout 100m node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run
```

Dòng kết quả nguyên văn (`E/test-select.log`, exit 1):

```text
TEST_SELECT_INFO base=d5d3464759205afd2d73020cf5d58c1bb8a2a3fa changed=4 selected=91/1991 full=no graph_ms=678 parsed=5668 reparsed=0
TEST_SELECT pass=1254 fail=12 files=90 ms=716013 skip=18
```

91 tệp được chọn, 90 tệp thực thi; `tests/fix2fu_watchdog.test.mjs` được quarantine sẵn qua `TEST_SELECT_DARWIN_SKIP` do watchdog Linux dùng `/proc` (WDMAC), ghi base/env. Slot thực nhận tại `TEST_SELECT_WAIT 1 slot=3/6`; thời gian toàn lượt khoảng 11 phút 56 giây. Không có `FULL`.

Node ghi tổng 1284 case: 1254 đạt, 12 hỏng, 17 skip có sẵn và 1 TODO có sẵn; selector cộng skip/TODO thành `skip=18`. Hai skip R0 thiếu attachment/env, tám skip thiếu Python/Pillow, bảy skip thiếu attachment gltfpack/WASM. Không thêm skip hoặc TODO. Test E9 real-font được chạy **headless** theo selector và đạt (2498,55 ms); không dùng kết quả đó làm chứng nhận GPU/perf cho việc này.

Năm tệp đỏ: NX86, Pages build, I1e, NX07, NX75. Mọi tên case lỗi và nguyên nhân đã trùng ở base ghim trong các control bên dưới (`E/selector-result.json`, `E/base-env/comparison.json`). Ba tệp CI của CIFIX126, regression mới và nhóm ACTGEAR/compact đều xanh. `E/verification.json` lưu số trước/sau, hash regression và đối chiếu byte ba test cũ.


## Đối chứng base/env của selector

Năm tệp phụ đỏ trên Mac đã được chạy lại với mã base ghim, đúng chế độ preload/plain của từng nhóm selector. `E/base-env/base-entry.mjs` thay các lượt đọc CSS/KNOWLEDGE bằng blob base, còn load hook đối chiếu byte từng module repo được nạp với Git base và giữ nguyên biến đổi compatibility của host. Không đổi checkout hoặc oracle. `E/base-env/module-audit.ndjson`, `read-audit.json` và `comparison.json` lưu bằng chứng: đúng **12 tên case lỗi** và các dấu lỗi dưới đây trùng giữa candidate/base.

| Tệp | Candidate đạt/hỏng/skip | Base đạt/hỏng/skip | Lý do base/env |
| --- | --- | --- | --- |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 2 / 4 / 0 | 2 / 4 / 0 | Python `prctl`: `dlsym(RTLD_DEFAULT, prctl): symbol not found` |
| `tests/v2/i1e_activation.test.mjs` | 10 / 1 / 0 | 10 / 1 / 0 | `ENOENT ... scandir '/proc'` |
| `tests/v2/nx07_migration_scope.test.mjs` | 1 / 2 / 0 | 1 / 2 / 0 | Supervisor yêu cầu Linux, `unsupported platform: darwin` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 2 / 4 / 0 | 2 / 4 / 0 | Cùng supervisor Linux; startup witness hết 35 giây: `real migration 220 startup must be held` |
| `tests/pages/build_pages.test.mjs` — riêng case HEAD plan | 0 / 1 / 0 | 0 / 1 / 0 | Ledger CDE ghim 42.648 byte; blob base có 10.650 byte |

Lệnh control chính, wrapper `timeout 15m` cho hai lượt đầu và lượt Pages:

```sh
node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX126/base-env/base-entry.mjs --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nx86_mackit_negative_fixture.test.mjs
node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX126/base-env/base-entry.mjs --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs
timeout 5m python3 /Users/macstudio/hp-world-work/jobs-out/CIFIX126/base-env/run_i1e_full_control.py
node --import /Users/macstudio/hp-world-work/jobs-out/CIFIX126/base-env/base-entry.mjs --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='^kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD$' tests/pages/build_pages.test.mjs
```

Runner I1e chạy nguyên tệp bằng cùng prefix Node/control trên, với `TMPDIR/TMP/TEMP=E/base-env/i1e-tmp`, giới hạn nội bộ 30 giây; argv/cwd/exit trong `E/base-env/i1e-full-control.meta.json`. Bốn lượt control đều exit 1; tổng 27 case, 15 đạt/12 hỏng/0 skip. Log: `E/base-env/{nx86-matched-mode,nx07-nx75-matched-mode,i1e-full-matched-mode}.log`. Lượt Pages lọc đúng case lỗi, `E/base-env/build-pages-matched-mode.log`: 0/1/0, cùng `10650 !== 42648` tại `tests/pages/build_pages.test.mjs:263`. `E/base-env/cde-pin-audit.json` xác nhận HEAD lúc chạy vẫn là base ghim, metadata nguyên byte base và blob ảnh `7697c76b36c796bfbd88c3bb7612ac44c81e2650` dài 10.650 byte. Đây là lệch ledger có sẵn trong dữ liệu base; không quy nguyên nhân cho Darwin.

Các lượt thăm dò sớm cũng được lưu: `nx86.log` 2/4/0; `nx07-nx75.log` chạy plain 3/6/0; `i1e-matched-mode.log` lọc riêng case lỗi 0/1/0 (`--test-name-pattern=^I1e smoke timeout cleans a real detached grandchild before returning$`). Bốn tệp Linux dùng các lượt preload đủ tệp; case Pages dùng plain như selector.

I1e tạo hai child chạy vô hạn trước khi quét `/proc` lỗi. Sau khi case đã đỏ, dọn đúng hai PID của lượt selector và hai PID cho mỗi control I1e, kiểm ancestry về tiến trình do job tự khởi động, PID identity và cwd trong worktree/E ngay trước từng SIGTERM. Không dọn tiến trình job khác. Audit: `E/selector-i1e-cleanup.json`, `E/base-env/i1e-{control,full-control}.meta.json`; `E/cleanup-final.json` xác nhận cả sáu PID đã thoát. Giữ nguyên kết quả lỗi trong log.

Theo MAC TEST RULE, đây là base/env; CI laptop chạy lại Linux. Không dùng chúng làm lý do NO-GO cho bản sửa CSS này.

## Incidental

Không có sửa census/registry/snapshot ngoài phạm vi.

Không đổi asset/ASSETS_SHA, tools/ai hoặc checker text. Không cài đặt/fetch, push, deploy hay dùng tác tử con. Báo cáo trong repo và `E/CIFIX126_REPORT.md` có cùng nội dung. `E/final-git.json` ghi commit và kiểm tra phạm vi cuối cùng.

STATUS: GO
