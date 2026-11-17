# CIFIX131 — chia nhỏ việc đọc bản ghi trong street planner

Base duy nhất: `134c5f737c3701e2cfba56fd866f409baf3be1c5`; nhánh `mac/CIFIX131`. Mã đã commit `f26cacf5fd798d48f073db62eec17ed09755d0e0`. Máy native macOS arm64, Node 24.22.2. E = `/Users/macstudio/hp-world-work/jobs-out/CIFIX131`. Đã đọc CLAUDE.md, KNOWLEDGE liên quan, docs/CIFIX125_REPORT.md và đặc tả/tư liệu LTOVAL1 qua MAC_ATTACH. Không dùng ref noibo cục bộ.

## Kết quả trước sửa

**Đã xanh trên `134c5f737c3701e2cfba56fd866f409baf3be1c5`: `tests/gfx_gbre_world.test.mjs`.** Giữ nguyên byte test này, mọi assertion/threshold/clock của nó và `placeStreetAsync`.

Đúng lệnh CI:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbre_world.test.mjs
```

Mac: **1 đạt / 0 hỏng / 0 skip**, exit 0, 148,393 s (`E/before-gfx_gbre_world.log`). Hai plan đều 86.770.615 byte, SHA-256 `c416189382596488324b9cb891fe7af3c39aa1b02ea36905346d223a70d377c2`; 6.271.281 slices, thread CPU resolution 0,001 ms. Wrapper `timeout --kill-after=10s 1100s`, TMPDIR thuộc thư mục riêng của job dưới hp-world-work/tmp.

Đối chứng Linux: image CI `hp-box:3` không có sẵn. Dùng image đã cài `hp-box:2`, Linux aarch64/Node 24.21.0, không pull/network, checkout mount chỉ đọc, RAM container 6 GiB, cùng lệnh Node: **1/0/0**, exit 0, 230,854 s (`E/linux-before-gfx_gbre_world.log`). Hai plan cùng 86.770.646 byte/SHA `afa52442773ee995c46897ef3b4605661f64baf0c1f4ad90985951dee6275c94`. Không so byte giữa hai hệ điều hành: oracle so hai worldSource độc lập trên cùng môi trường. Wrapper ngoài 1200 s, timeout trong container 1100 s, container tự xóa khi hoàn tất.

## Nguyên nhân đã chứng minh và giới hạn quy kết

Attachment CI ghi failure tại admission `js/gfx/street/place.js:41`: `Street planning slice 510.90ms exceeds 300ms`, trước khi so byte. CIFIX125 chỉ sửa validator cgroup NX82; báo cáo đó đã ghi chưa chữa được slice của world. Job này không lặp lại bản sửa validator hoặc đổi clock test.

Lỗ hổng runtime tái hiện trên chính base ghim: `copySteps` dùng `Object.entries(value)` để lấy toàn bộ cặp khóa/giá trị trước khi vòng lặp có thể nhường. Finalizer gọi helper này cho prepared input và choices. Một bản ghi có nhiều lần đọc nhỏ vẫn gom toàn bộ chi phí vào một `steps.next()`.

Regression mới gọi `placeStreetAsync` thật, prepared input đúng schema, profile T1; 96 getter thuần luôn trả cùng số, mỗi lần cộng 510,9/96 ms vào clock tất định. Không sleep hoặc tạo áp lực host. Base đọc cả 96 trước khi nhường, sau pass 8, rồi ném **đúng lỗi 510,90 ms/300 ms**. Đây là lỗi runtime, không phải thiếu import/setup. Đối chứng một getter opaque 510,90 ms đã bị từ chối trên base và phải tiếp tục bị từ chối sau sửa.

Diff LTOVAL1 giữ nguyên mã street planner; thay ground shader/raster, thêm nguồn oval và gỡ decal lanes. `worldSource` có nạp landuse gián tiếp; không được suy rằng nó không nạp chỉ từ import trực tiếp. Diagnostic trước sửa chạy planner thật hoàn tất 6.271.281 slices, max 14,114 ms CPU, không GC >20 ms (`E/planner-diagnostic.json`). Chưa có telemetry phase/GC của lần hp-box:3 để chứng minh eager enumeration chính là đoạn gây 510,90 ms lịch sử. Bản sửa đóng lỗ hổng cooperative copy đã tái hiện; **không tuyên bố tái hiện đầy đủ failure lịch sử hoặc bảo đảm mọi GC/callback dưới 300 ms**.

Ý định LTOVAL1 được giữ nguyên: shader, oval/raster, lanes, geometry, asset và mọi pin cũ không đổi.

## Thay đổi

- `js/gfx/street/slices.js:58`: dùng danh sách khóa rồi đọc từng giá trị giữa các checkpoint; không cấp phát mảng cặp/đọc đồng loạt giá trị. Giữ thứ tự khóa enumerable-own-string, kiểm finite/cycle/nonserializable, bỏ undefined và chuẩn hóa -0.
- `tests/cifix131_street_copy.test.mjs:1`: tự register ở statement đầu, mọi import sau là dynamic. Hai ca Node gồm gradual record và opaque overrun; gradual plan so byte/SHA sync đã chụp trên base trước sửa: 10.174 byte, SHA `877124df5071b6aa03f71bb6d7045b4417d42808ecedb805ecca57122a40be4e`.
- `KNOWLEDGE.md:2`: ghi bẫy eager read, kiểm chứng và giới hạn quy kết.
- Báo cáo này, cùng byte với `E/CIFIX131_REPORT.md`.

## Test oracles updated

Không có. Không sửa, xóa, skip, nới ngưỡng hoặc đổi kỳ vọng của bất kỳ test cũ. Pin mới lấy từ sync planner nguyên bản; không repin asset, shader hay plan cũ.

## Kiểm thử trước/sau

Mọi lệnh từ worktree, có timeout ngoài và TMPDIR riêng. Số theo thứ tự đạt/hỏng/skip.

| Lệnh Node | Trước | Sau | Timeout | Evidence E |
| --- | --- | --- | --- | --- |
| `node --test --test-concurrency=1 --test-reporter=tap tests/cifix131_street_copy.test.mjs` | 1/1/0, exit 1 | 2/0/0, exit 0 | 120 s | `base-regression-plain.tap`, `after-regression-plain.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/cifix131_street_copy.test.mjs` | 1/1/0, exit 1 | 2/0/0, exit 0 | 120 s | `base-regression-preload.tap`, `after-regression-preload.tap` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb5bsl_slices.test.mjs tests/gfx_gbre_yield.test.mjs` | 22/1/0, exit 1 | 22/1/0, exit 1, cùng payload | 120 s | `base-area.tap`, `after-area.tap`, `area-comparison.json` |
| Đúng lệnh world CI ở trên, native Mac | 1/0/0, 148,393 s | 1/0/0, 179,357 s | 1100 s | `before-gfx_gbre_world.log`, `after-gfx_gbre_world.log` |
| Đúng lệnh world CI, Linux arm64/hp-box:2 | 1/0/0, 230,854 s | 1/0/0, 223,203 s | ngoài 1200 s / trong 1100 s | `linux-before-gfx_gbre_world.log`, `linux-after-gfx_gbre_world.log` |
| Hai mode regression Node mới, Linux arm64/hp-box:2 | — | mỗi mode 2/0/0 | ngoài 300 s / trong 120 s | `linux-regression.tap` |

Hai lượt regression đỏ trên checkout tại HEAD đúng base, chỉ có test mới untracked; `E/base-regression-proof.json` xác nhận helper, planner, worldSource và test CI nguyên byte base. `E/copy-pin-base.json` lưu pin chụp trước sửa. Hai mode hỏng đúng assertion admission, không phải setup. Không gọi đối chứng lịch sử là fails-on-base. Đã replay lại đúng byte test cuối trên auxiliary worktree sạch `E/pinned-base`, HEAD đúng base ghim: plain/preload đều 1/1/0; bỏ overlay sau replay, xác nhận sạch (`E/clean-base-regression-proof.json`). SHA test cuối `8f3d6b58a009a7e1d956f93e7339bd4a4096f89d1f534e5a91daba8c096fa803`.

Lỗi area đã có trước sửa: `XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes`, cùng 206.449 byte nhưng SHA arm64 `c665cb47…` khác pin `8344fb6b…`; giữ nguyên oracle. Candidate và selector giữ nguyên tên/trạng thái/payload lỗi; `E/area-comparison.json` đối chiếu đầy đủ. Linux arm64 cũng đỏ cùng pin (`E/linux-base-area-pin.tap`); chỉ kết luận base-red, không gán riêng cho macOS.

Thời gian trên là từng lượt dưới tải host chia sẻ, không dùng làm benchmark hay claim tăng tốc. Byte/SHA world trước/sau không đổi trong từng môi trường. `node --check` cho helper/test mới và `git diff --check` đều đạt. `E/source-integrity.json` xác nhận phạm vi bốn path và các nguồn/test quan trọng nguyên byte base.

## Selector

Lệnh chính thức, không full suite:

```sh
TMPDIR=/Users/macstudio/hp-world-work/tmp/CIFIX131 timeout --kill-after=10s 5400s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 134c5f737c3701e2cfba56fd866f409baf3be1c5 --run
```

```text
TEST_SELECT_INFO base=134c5f737c3701e2cfba56fd866f409baf3be1c5 changed=4 selected=637/2024 full=no graph_ms=671 parsed=5726 reparsed=1
TEST_SELECT pass=7383 fail=71 files=636 ms=4057455 skip=25
```

Exit **1**, hoàn tất không timeout, không full suite. **71 trạng thái đỏ trên 19 tệp đều tái hiện trên base**: 48 base-red và 23 base/env; không có lỗi chưa đối chứng hoặc lỗi mới của deliverable. `E/selector-verdict.json` xác nhận số trạng thái và tập đủ mọi `TEST_SELECT_FAILED`, không thiếu tệp.

| Nhóm | Tệp | Đạt | Hỏng | Skip | Todo |
| --- | ---: | ---: | ---: | ---: | ---: |
| root + net, preload | 117 | 1226 | 5 | 3 | 1 |
| v2, preload | 169 | 2624 | 60 | 2 | 0 |
| Pages + wave7 + mapdata | 36 | 419 | 1 | 0 | 0 |
| other | 66 | 1014 | 0 | 15 | 0 |
| server | 248 | 2100 | 5 | 4 | 0 |
| Tổng | 636 | 7383 | 71 | 24 | 1 |

`skip=25` của selector gồm **24 skip + 1 todo** theo Node; các lý do gốc ở `E/selector-skips.txt`. Một tệp watchdog được quarantine trước chạy là phần chênh 637 selected → 636 executed, ghi riêng bên dưới. Test world gốc và hai ca mới đều xanh trong selector. Raw đầy đủ: `E/test_select.stdout`, `E/test_select.stderr`, `E/test_select.exit`; parser/result/base comparison giữ trong E.

Đã chờ slot 76,203 s (`TEST_SELECT_WAIT 76203 slot=3/6`); không coi thời gian này là blocker. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là quarantine base/env có sẵn, CI Linux chạy lại. Không sửa selector, thêm skip hay đổi timeout của test cũ. Các test browser được chọn chạy headless theo mode hiện có qua gpulock; probe NXJc dừng tại GPU lease bận ở cả base và candidate, chưa mở browser, không có GPU claim hoặc thu hồi lock.

## Đối chứng lỗi selector trên base

Chỉ replay các tệp/ca đã đỏ, không replay toàn selection. Auxiliary `E/pinned-base` đã dùng checkout sạch đúng base, cùng sparse rules và dependency symlink đã cài của candidate (root + server), không install. Root/net/v2 dùng cùng preload; Pages/other theo mode selector. Các lệnh đều đặt TMPDIR riêng và timeout. Nhóm đã hoàn tất:

| Tệp (dưới tests/ nếu không ghi server/) | Base đạt/hỏng/skip | Lỗi candidate khớp base |
| --- | --- | --- |
| gfx_xb5bsl_slices.test.mjs + gfx_gbre_yield.test.mjs | 22/1/0 | Pin plan 206.449 byte, SHA thực `c665cb47…`, kỳ vọng `8344fb6b…` |
| nx86_mackit_negative_fixture.test.mjs | 2/4/0 | Darwin thiếu `prctl`, `dlsym(RTLD_DEFAULT, prctl): symbol not found` |
| v2/g3a_isolation.test.mjs | 1/1/0 | `NX21_UNKNOWN_EDGE: js/lm/index.js -> import('./' + file) @9343; possible target js/jobs4/port/crane.js` |
| v2/g3c_isolation.test.mjs + v2/g4{a,b,c,d,e}_isolation.test.mjs | 19/6/0 | G3c cùng unknown edge; năm G4 cùng actual danh sách 12 module `js/shared/v2/jobs/food/*.js`, expected `[]` |
| v2/fixtures/nxjc/rendered.test.mjs | 0/2/0 | `GPU lock timeout`, 3 slots busy; base/env |
| v2/i1e_activation.test.mjs, chỉ ca smoke timeout | 0/1/0 | `ENOENT: scandir '/proc'`, `i1_boot_smoke.mjs:285:13`; base/env |
| v2/nx07_migration_scope.test.mjs + v2/nx75_migration_fixture_lifetime.test.mjs | 3/6/0 | Supervisor đòi Linux `/proc`/`prctl`; ca NX75 startup không được giữ; base/env |
| v2/nx21_port_isolation.test.mjs + v2/nx76_phone_fixture_ownership.test.mjs | 11/44/0 | NX21 bị unknown edge che mutation, thiếu `tools/js/mapdata.js` và thiếu hàng matrix; NX76 thiếu `/opt/box/game-shot.mjs` ở hook, base/env |
| pages/build_pages.test.mjs, chỉ assertion kế hoạch từ HEAD | 0/1/0 | Cùng `assets/art/cde/D_portrait_man_ga.webp`: actual 10.650 byte, ledger expected 42.648 byte; base-red, không đổi asset/ledger |
| server/test/i1a_economy.test.js + server/test/i1e_internal.test.js, chỉ hai ca đỏ | 0/2/0 | `mkdtemp /work/i1a-restart-XXXXXX` và đọc `/proc/self/task/<pid>/children` đều ENOENT trên Darwin; base/env |
| server/test/nx140_gateway_seq_fuzz.test.js | 0/3/0 | Hai assertion `minimizedReplay.verified`: thực tế false, kỳ vọng true; ca clean có `child-rss-ceiling` tại `resource-baseline`, child exit 1, signal null, timeout false, stdout/stderr 0 byte; base-red |

Lệnh replay v2/root (có wrapper timeout) có dạng `node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap FILES`; I1e thêm `--test-name-pattern` để chạy đúng ca đỏ. Pages chạy plain `node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^kế hoạch dựng từ HEAD: không lỗi' tests/pages/build_pages.test.mjs`, wrapper 900 s. Server replay từ cwd `E/pinned-base/server`, plain `node --test --test-concurrency=1 --test-reporter=tap --test-name-pattern='^(I1a durable reopen across VN midnight|I1e rejected options and startup timeout)' test/i1a_economy.test.js test/i1e_internal.test.js`, wrapper 120 s. NX140 chạy plain cùng Node flags, toàn `test/nx140_gateway_seq_fuzz.test.js` từ cwd server, wrapper 300 s. Các FILES ghi đủ trong bảng. TAP/exit giữ ở `E/base-{nx86,g3a,offgraph,nxjc-rendered,i1e,migrations,nx21-nx76,build-pages,server-i1,server-nx140}.*`. Lượt migration đầu thiếu symlink server làm thêm một lỗi setup: đã loại kết quả đó, bổ sung symlink dependency có sẵn và replay lại thành 3/6/0 ở bảng.

`E/base-failure-comparison.json` khớp đủ 71 trạng thái đỏ (root/net 5, v2 60, Pages 1, other 0, server 5), mỗi trạng thái gắn với một sự kiện đỏ base riêng. So tên ca và predicate/giá trị cụ thể, không chỉ thông báo assertion chung. Hai ca G3a/G3c được Node chạy thêm khi NX21 import test của chúng; đó là test event thật. Parent NX21 `subtestsFailed` tính trong fail nhưng không có footer riêng của reporter, đã đối chiếu event với 30 subtest đỏ trên base. Không sửa các test/oracle này.

Fixture I1e cũ trên Darwin bỏ sót child/grandchild vì `/proc` thiếu. Sau khi ghi nguyên failure, chỉ dọn bốn PID do chính lượt selector/base của job sinh; trước từng signal xác minh lại ancestry tới shell job, cwd nằm trong worktree/E và thời điểm tạo. Receipt: `E/selector-i1e-cleanup.json`, `E/base-i1e-cleanup.json`. Không signal job khác hoặc GPU owner.

## Phạm vi và Incidental

Không incidental edit. Không đổi asset/ASSETS_SHA, tools/ai, checker chữ, shader/raster/geometry LTOVAL1 hoặc test cũ; không cài/fetch, child agent, sudo, push/deploy/release hay restart dịch vụ. Container Linux chỉ chạy các test Node nêu trên, không GPU. Đã dừng watcher, xác nhận bốn fixture process cũ không còn, xóa auxiliary worktree sạch `E/pinned-base` và toàn bộ test temp riêng `/Users/macstudio/hp-world-work/tmp/CIFIX131`. Receipt: `E/base-final-proof.json`, `E/final-owned-process-proof.json`, `E/cleanup-proof.json`. Không xóa temp hoặc lock của job khác.

STATUS: GO
