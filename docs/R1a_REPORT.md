# R1a — Báo cáo dữ liệu vành A Tây Bắc

**NO-GO:** cả hai lượt độc lập dừng ở deep validation ô `-1,-12`. Có 0/146 ô được chấp nhận; 3 ô đã sinh payload nhưng không hợp lệ. Shared `processCell` giữ height/floors `null` trong tuple nhà và plan; detached base tái hiện cùng 254 lỗi và payload gzip khớp nguyên byte. Không tạo index hoặc inventories để làm đủ Provides khi chưa có dữ liệu hợp lệ.

Ngày: 2026-11-13. Base trước mọi sửa đổi và mọi phép diff: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Nhánh: `mac/R1a`. Hợp đồng: APPROACH_R1 đợt 2 được cấp qua MAC_ATTACH. Chi tiết API, khóa, schema `hp.ring-a.sector/1`, inventories dự kiến và giới hạn bàn giao: [R1_NW.md](ring/R1_NW.md).

`OUT=/Users/macstudio/hp-world-work/jobs-out/R1a`; `IN=/Users/macstudio/hp-world-work/macq/jobs/R1a/incoming/inputs/box-attach/R1a-in`. Bản báo cáo trong OUT khớp byte với file này. Commit được ghi ở `OUT/commit.json` và trả trong kết quả cuối; không push hoặc deploy.

## Thay đổi và phần chưa bàn giao

Chỉ thêm năm file trong WRITE_SET: driver, test, fixture nguyên byte, tài liệu quadrant và báo cáo này. Driver có ba export yêu cầu, CLI sinh/check, gate input thuần, ba Worker riêng dùng `runCellQueue`, per-key workDir với `retain:true`, deep validation và stop/report. Nhánh thành công có hashing, inventories từ R0, budget không claim fit và đối chiếu hai lượt; nhánh này chưa được kiểm chứng từ đầu đến cuối vì lỗi hợp đồng dùng chung.

Chưa thêm `content/cityx/ring_a/nw/sector.json`, `seams.json`, `graph.json.gz`, `water.json.gz` hoặc `rows.proposed.json`. Các payload còn ở `OUT/ring_a/nw/cells/` là bằng chứng thất bại, không phải gói R1e được phép nạp. `Provides` của driver và tài liệu khớp; hai Provides của index/seams còn thiếu thật.

## Pin và gate đầu vào

| Nguồn | SHA-256 |
| --- | --- |
| CSV, 91.889.960 byte | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| Sector attachment / fixture | `220862ec4df4135f54e7b0fc5496593c648ef1b669bf8f0fcff8bd36561b89eb` |
| R0 sectors ở base ghim | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| MANIFEST attachment | `6ae2e153f1e94435b6a03c8e38e4f5e75e18739715ba4f2cade85728e0f0f8e6` |
| OVERTURE_MANIFEST | `5a7d19c60e48799f264de469d2596dca051b2ce6c73b1bdaa23fe592190980e9` |
| CSV source sidecar | `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9` |
| Driver cuối | `06e94e6dea439a4c563b379b2ddbd96bdcd60abbb9fd473fc5662464d40b23a1` |
| Test | `7c5c49949120bf153b2d08cf3c5307c7b59070e99b3322ddd29ce3e8fa0fb480` |

A0: 18 REQUIRES và 2 REQUIRES_NOT trên `git show BASE:path` đều đạt; CSV khớp source sidecar, attachment manifest và R0b pin; hash sector khớp base. Bằng chứng: `requires.json`, `inputs.txt`. Không đọc hoặc tạo `final_gate.log` của host để chứng nhận cổng; log gates thuộc preamble host. Các tài liệu hộp đã superseded không dùng để quyết định hợp đồng hoặc sinh dữ liệu.

A1: `git grep -n -E 'ring_a|hp\.ring-a' BASE -- tests tools` được ghi trước khi thêm code. `census.txt`: 13 dòng, 817.043 byte; có các dòng dữ liệu nén dài, không suy thành module R1a đã tồn tại.

Fixture có đúng 146 khóa: 133 A và 13 B-border; quadrant theo x<0,z<0, hình vuông đóng 450 m giao đĩa 6.000 m. Không bỏ/thêm khóa, không đổi nhãn B. Danh sách trạng thái đủ từng khóa ở `key-status.json`; cả 143 khóa chưa bắt đầu đều được ghi rõ.

## Hai lượt sinh và đối chứng base

Mọi lệnh dài dùng `OUT/deadline.mjs`: child detached, timeout TERM rồi KILL sau 2 giây, chỉ signal sau khi xác minh ancestry/cwd. Scratch mới nằm ngoài OUT nhưng trong worktree; đã xóa sau khi giữ partition, counts và hashes. Hai lượt chạy nối tiếp; điều kiện thời gian cho lượt 2 đạt với run-1 wall 35 giây, còn hơn 40 phút dự phòng trước T+170.

```sh
dl(){ node "$OUT/deadline.mjs" "$@"; }
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$OUT/ring_a/nw" --scratch "$S1"
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
dl 600 node tools/data/ring_a_nw.mjs --check "$OUT/ring_a/nw" "$S2/again"
```

| Lệnh | Exit | Wall | Khóa deep-valid | Bằng chứng |
| --- | --- | --- | --- | --- |
| Run 1 | 1 | 35,0 s | 0/146 | `run1.log`, `ring_a/nw/failure.json` |
| Run 2, scratch và partition độc lập | 1 | 33,7 s | 0/146 | `run2.log`, `run2-failure.json` |
| `--check` | 1 | 0,1 s | Không có index để kiểm | `check.json`, `check.stderr`, `check.exit` |
| Gọi shared processCell trực tiếp ở detached BASE | 0 = tái hiện lỗi thành công | 2,3 s | Ô vẫn không hợp lệ | `base-probe.log`, `base-cell-validation.json` |

Hai lần kiểm tra khởi động trước run 1 đã phát hiện regex provenance nhầm chuỗi import được sinh trong source thành import thật; đã sửa trước khi partition. Giữ `startup1.log`, `startup2.log` để không che lịch sử lỗi của driver.

Phân vùng cả vành giống nhau ở hai lượt: 437.119 dòng CSV; 1.632 khóa; 326.764 eligible cộng 4.734 RB band; spill peak 519.935.166 byte. Counts A/B CSV là 150.502/186.427, core 21.602, band CSV core-owned 3.876. Đây là counts toàn partition, không phải census 146 ô hợp lệ. Bằng chứng: `run1-partition.json`, `run2-partition.json`.

Resource evidence đúng tên `darwin-adapter: cgroup=process RSS`. Peak RSS **quan sát được** ở partition run 1 là 1.334.976 KiB; ở worker lỗi run 2 là 1.706.512 KiB. Không có bộ đo peak toàn vòng độc lập cho các lượt đã abort, nên không chứng nhận một trần peak RSS đầy đủ. Không gọi các trường tương thích này là cgroup memory.

Ba Worker được cấu hình `maxOldGenerationSizeMb:768`, heap parent CLI 2048 MiB. Đã loại cờ heap khỏi `execArgv` truyền sang Worker, nhưng V8 của Node trên host vẫn trả heap limit 2.348.810.240 byte trong run 2; probe không có cờ heap parent trả 1.006.632.960 byte. Cấu hình không chứng minh giới hạn old heap hiệu lực 768 MiB; giữ điểm HOST này, không tuyên bố đã đạt giới hạn tài nguyên đó.

| Khóa đã bắt đầu | records / sourceRecords | Main / FULL gzip byte | Null height nhà / plan / floors plan | Deep validation |
| --- | --- | --- | --- | --- |
| `-1,-10` | 448 / 448 | 261021 / 672 | 448 / 448 / 448 | FAIL, 300 lỗi được giữ, chạm cap validator |
| `-1,-11` | 630 / 630 | 372429 / 13450 | 630 / 630 / 630 | FAIL, 300 lỗi được giữ, chạm cap validator |
| `-1,-12` | 122 / 122 | 82154 / 6306 | 122 / 122 / 122 | FAIL, 254 lỗi |

`processCell`/builder không throw ở ô lỗi đầu tiên, nên `e.ringFailure:null`; driver ghi riêng deep validator errors và measurement. `measureCell` dựng tuple từ raw row height, trong khi layout có eave hữu hạn (plan đầu tiên eave 3,4 m) nhưng raw height/floors vẫn null. Không thay chúng bằng giá trị đoán, không vá payload sau builder, không đổi schema hoặc shared code.

Detached BASE `079a7d6b7…` gọi nguyên shared API với partition được tạo bởi shared source không đổi. Cả 122 tuple nhà và 122 plan có các giá trị null; validator trả đúng 254 lỗi, gzip main khớp run 1. Đây là lỗi hợp đồng có trên base, **không** phải lỗi riêng Mac được miễn để mở GO. `partial-determinism.json` ghi ba ô đã sinh có file raw/semantic bằng nhau; toàn sector và inventories chưa được kiểm chứng. Lượt 2 chỉ giữ hashes và failure/partition evidence, cây output thứ hai đã xóa.

## Chi phí theo tier — không claim fit

Không có sector hợp lệ nên chưa có `budget` block trong index. Nhánh thành công của driver đặt `claim:"none"`, `fits:null`, tính p95/max/sum theo metric và tỷ lệ với cả ring_options và RING_BUDGET.source.perCell. Không dùng mẫu lỗi để thay p95 146 ô.

| Tier | Per-cell ledger calls / tris / geometryBytes | Ô lỗi `-1,-12` calls / tris / geometryBytes | p95 / max / sum sector; ratios |
| --- | --- | --- | --- |
| T3 | 5 / 8055 / 2988370 | 5 / 1323 / 466759 | UNMEASURED |
| T2 | 5 / 8055 / 2988370 | 5 / 1323 / 466759 | UNMEASURED |
| T2M | 4 / 7938 / 2928732 | 4 / 1323 / 466759 | UNMEASURED |
| T1 | 4 / 7938 / 2928732 | 4 / 1323 / 466759 | UNMEASURED |
| T0 | 1 / 7883 / 2867124 | 1 / 1303 / 462333 | UNMEASURED |

`dl 600 node tools/gfx/ring_budget.mjs --check` exit 1. Detached BASE cũng exit 1 và `base-budget_check.json` khớp nguyên byte `budget_check.json`: stale fingerprints và ledger evidence có sẵn chưa đầy đủ. Phân loại **base/env** đúng ngoại lệ A4; không chỉnh ledger, budget.js hoặc ring_options, không tuyên bố ledger consistent hay fit.

Compact mix ô lỗi `-1,-12`: n=122, top tube=120, share=120/122, smallCount=120, `overCap:true`, `waived:true`. Toàn sector chưa đo xong, nên danh sách khóa over-cap không được waiver là **UNMEASURED**, không phải rỗng. Không retype để vượt cổng mix.

## Test và regression

Test được viết trước driver. Trên base chưa sửa và detached BASE chỉ overlay test+fixture, test đầu đỏ đúng `R1a missing 146 owned keys`: 0 đạt / 7 hỏng / 0 skip. Guard import chỉ nhận ERR_MODULE_NOT_FOUND của chính driver; không có SyntaxError, skip hoặc timeout để tạo đỏ.

```sh
dl 600 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/ring_a_nw.test.mjs
dl 600 node --test --test-reporter=tap --test-concurrency=1 tests/ring_a_nw.test.mjs
```

Cả chế độ plain và preload đều exit 1: 2 đạt / 5 hỏng / 0 skip. Hai test key/pin validator đạt. Năm test coverage, quadrant/index, hash/inventories, seams và budget còn đỏ vì thiếu sector/inventories thật; không đổi assertion để che phần bàn giao thiếu. Bằng chứng: `base-red.tap`, `base-red-detached.tap`, `final.tap`, `final-plain.tap`, các file `.exit`.

```sh
dl 2400 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/ring_a_nw.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/ci_brand_grep.mjs
```

Regression chỉ định: exit 1, 102 đạt / 5 lỗi R1a / 1 skip có sẵn `R0_OV not set`; các test cũ trong danh sách không có failure. Brand grep: exit 0, content 0 hit / 21 file. `regression.tap`, `regression.exit`, `brand.log`, `brand.exit` giữ bằng chứng.

Sau stage, chạy lại E10 census và script hygiene để các file mới thực sự nằm trong tập `git ls-files`: exit 0, 90 đạt / 0 hỏng / 0 skip (`poststage-census.tap`).

```sh
dl 180 node "$MAC_ATTACH_DIR/box-attach/primer/test_select.mjs" --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --json --no-cache
dl 2400 node "$OUT/selector-fallback.mjs" --run
```

JSON selector exit 0 nhưng quyết định FULL: fixture mới được 46 test dùng (>40), tổng suite 1.657 file. **SELECTOR_FULL_SKIPPED** theo ngoại lệ host: không chạy lệnh `--run` có thể mở full suite. Hai bản selector ở đường dẫn primer host và MAC_ATTACH khớp SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

Fallback không sửa selector: dùng exports stock `buildGraph/reach/modesOf/stemHits` cho từng file đổi, hợp 55 file, assert bằng đúng `selectedBeforeFull=55`, rồi gọi `runTests` stock với concurrency 1. `selection.json`, `selection-per-file.json`, `selector-fallback.mjs` ghi đầy đủ tập chọn và phương pháp. JSON trước khi xóa scratch ở `selection-with-scratch.json` là lần thăm dò đã loại khỏi quyết định cuối.

```text
TEST_SELECT pass=779 fail=21 files=55 ms=1153381 skip=10
```

Selector exit 1: **779 đạt / 21 hỏng / 10 skip / 55 file**. Có 5 lỗi R1a do thiếu gói bàn giao; 16 lỗi test cũ tái hiện trên detached BASE và được phân loại base/env. Không dùng nhóm base/env làm lý do NO-GO cho deliverable.

| Test cũ | Failure giống base | Bằng chứng đối chứng |
| --- | --- | --- |
| FIX2FU watchdog | 3 lỗi ENOENT scandir `/proc`; file không tự settle sau lỗi | `base-fix2fu.tap`, guard cleanup/force-exit được ghi rõ |
| NX86 negative fixture | 4 lỗi thiếu symbol Linux `prctl` | `base-nx86.tap` |
| I1e smoke child lifecycle | 1 lỗi ENOENT scandir `/proc` | `base-i1e.tap` |
| NX07 migration scope | 2 lỗi supervisor không hỗ trợ Darwin | `base-nx07-nx75-parity.tap` |
| NX75 lifetime | 4 lỗi: startup không được giữ / supervisor chỉ hỗ trợ Linux | `base-nx07-nx75-parity.tap` |
| Pages HEAD plan và dry-run stub | 2 lỗi source-context có sẵn; dry-run trả 1 thay vì 2 vì các refusal đó | `base-pages.tap`, `base-pages-parity.json` |

Các lệnh base chỉ chạy những file/tên test hỏng ở selector: `node --test --test-force-exit tests/fix2fu_watchdog.test.mjs`; `node --import ./tests/net/register.mjs --test tests/nx86_mackit_negative_fixture.test.mjs`; `node --test --test-force-exit --test-name-pattern='I1e smoke timeout cleans a real detached grandchild' tests/v2/i1e_activation.test.mjs`; `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs`; `node --test --test-concurrency=1 --test-name-pattern='kế hoạch dựng từ HEAD:|deploy_pages: giữ' tests/pages/build_pages.test.mjs`. Đều được bọc deadline, ghi TAP và exit 1. Hai lượt lifecycle dùng cleanup guard riêng trong OUT; đây là vệ sinh tiến trình cho lỗi `/proc`, không thay assertion. Lượt NX07/NX75 ban đầu thiếu dependency trên worktree base mới; sau khi nối dependencies có sẵn, đối chứng parity trả đúng 6 lỗi, 3 đạt. Pages refusal diff và dry-run refusal list cũng khớp nguyên nội dung sau chuẩn indentation. Không chỉnh các file text guard dùng chung để làm finding biến mất.

Selector thực sự chạy hai test browser cũ `tests/v2/fixtures/nxjc/rendered.test.mjs`: cả hai đạt. Helper nguyên bản dùng `headless:true`, `acquireGpu` và ANGLE Metal, cổng ephemeral. Bằng chứng ở `selected-browser.json`, `test-select.log` và thư mục `test-tmp/nxjc-rendered-*`. Đây là regression đã được chọn; không phải kiểm ảnh, perf hoặc admission cho dữ liệu R1a. Các gate mới của R1a vẫn chỉ dùng Node.

Các test `/proc` bị lỗi sau khi sinh fixture được dọn theo PID thuộc đúng phiên này: kiểm lại ancestry tới shell riêng, start identity và cwd trong worktree/OUT ngay trước signal. Không kill theo tên, command line, port hoặc base SHA. Giữ `fixture-cleanup.json`, `watchdog-file-termination.json`, `watchdog-file-escalation.json`, `i1e-fixture-cleanup.json`, `cleanup-status.json`. Đối chứng lifecycle trên base dùng force-exit và guard cleanup chỉ trong OUT để tránh để lại detached fixture; không sửa test hoặc shared code. Baseline dùng symlink tới dependencies có sẵn, không cài hoặc tải gói.

## Fence, self-review và bàn giao

A6: `fences.json`, `pages_check.json` ghi mọi đường dẫn thay đổi đều trong WRITE_SET, chỉ ADD; không sửa existing file; không giao STREET_PLAN_SOURCE_PATHS; `git grep -n ring_a -- js index.html sw.js` rỗng. `js/mapdata.js` khớp base SHA-256 `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`. `selectFiles(addedPaths,compileRules(pages_manifest))` trả `files:[]`. Tổng content mới là 0 byte vì gói chưa được tạo; điều này không phải chứng nhận hoàn tất giới hạn 4 MiB cho một gói thực tế.

Incidental: không có. Không sửa js, runtime/loader, index.html, sw.js, shared gfx/data/QA, Pages manifest, nguồn street plan hoặc KNOWLEDGE.md. Không commit CSV, payload ô, raw tags hoặc tên nguồn. Detached base và hai scratch đã được dọn; `OUT/self_review.md` rà lại TASK 1–6 và A0–A6 với PASS/FAIL, lệnh và bằng chứng. Các FAIL bắt buộc về deep-valid/index/inventories/double-run/final tests còn mở nên cấm GO.

HOST cần xử lý lỗi height/floors ở ranh giới shared partition/cell/builder/schema và giới hạn heap Worker. Sau đó phải sinh lại hai lượt độc lập, đủ 146 khóa deep-valid, kiểm raw/semantic/inventories/index, tính bảng chi phí toàn sector và danh sách mix over-cap không waiver trước khi tạo gói commit. R1e chưa có cổng boundary/seam để nối quadrant này; vẫn cần quyết định RB1, XB8b2, XD7, G0R/G15R, R1h, RING_READY và XH3 theo APPROACH. Ground/road/water/bridge meshes và gameplay/runtime integration nằm ngoài phần này.

## R1a (2026-11-13)

Shared measurement thành công không chứng minh wire schema deep-valid: raw height/floors có thể null dù layout đã có eave và cost. Giữ deep validation ngay tại từng ô để chặn bàn giao sai; không sửa nguyên liệu, retype, bỏ khóa hoặc hạ validator để mở gate. Worker `resourceLimits` phải được kiểm cùng cờ heap parent; cấu hình không tự chứng minh giới hạn hiệu lực. Một fixture riêng vẫn có thể làm selector FULL vì census quét thư mục; dùng tập phụ thuộc trước FULL đúng ngoại lệ và ghi quyết định, không chạy cả suite.

STATUS: NO-GO: shared processCell payload fails deep schema validation; no verified 146-cell sector
