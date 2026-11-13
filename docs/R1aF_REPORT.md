# R1aF — Báo cáo sửa và hoàn tất vành A Tây Bắc

**GO cho phần bàn giao dữ liệu:** 146/146 ô deep-valid trong cả hai lượt độc lập, 37.359/37.359 bản ghi được giữ. `--check` exit 0: 874 tệp payload, bốn inventory và index khớp raw/semantic hash. Gói commit 1161301 byte (<4 MiB). Không tuyên bố fit ngân sách hoặc hoàn tất tích hợp runtime.

Ngày: 2026-11-13. Lane: Darwin arm64, Node v24.22.2, GPU=0 cho gate mới. Nhánh riêng: mac/R1aF. Base ghim cho mọi diff/đối chứng: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Commit R1a bị từ chối đã merge: `bf2b102b044fc69eab4ed22f181839d4e4f7a345`; merge commit của lượt này: `153967004ec5bfe4e07499f54ecec4406f7b9d7f`. Commit code đã nghiệm thu: `9e8c933d7be79d0388aa3d112f3fc93018a5a5af`; commit báo cáo được ghi sau trong E/commit.json.

`E=/Users/macstudio/hp-world-work/jobs-out/R1aF`; `IN=/Users/macstudio/hp-world-work/macq/jobs/R1aF/incoming/inputs/box-attach/R1a-in`. Báo cáo docs/R1aF_REPORT.md và E/R1aF_REPORT.md khớp byte. Không push/deploy/installs/network fetch/paid API hoặc tác tử con.

## Step 0, pin và phạm vi

`git merge --no-ff fix/R1a` exit 0 nhưng trả Already up to date: ref đó trên Mac là `079a7d6b7b106f66647e370bc1d227f7f7a529a4`, chưa có driver. `git log --all -- tools/data/ring_a_nw.mjs` tìm đúng commit R1a bf2b102b0 (năm file, mô tả đúng lỗi bị từ chối). Merge --no-ff commit này exit 0, không xung đột; driver có buildRingASector, verifyInputs, quadrantKeys và không gọi trực tiếp buildCityxGfx. Bằng chứng: step0.log, merge-r1a.log, exports.txt. Không dùng ref noibo cũ.

A0: đọc CLAUDE.md, KNOWLEDGE.md (tọa độ/địa hình/kiểm thử/§8e/CITYX/XB8b1/XB8c1), APPROACH_R1 và R1a đầy đủ. 18 REQUIRES + 2 REQUIRES_NOT kiểm qua git show BASE:path đều PASS (requires.json). Không đọc hoặc tổng hợp final_gate.log; log gate do host cung cấp. A1: census từ pinned BASE trước sửa mã trong census.txt.

| Input | SHA-256 |
| --- | --- |
| CSV, 91.889.960 byte | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| R0 sectors | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| Sector attachment/fixture | `220862ec4df4135f54e7b0fc5496593c648ef1b669bf8f0fcff8bd36561b89eb` |

inputs.txt giữ thêm SHA/byte của hai manifest và CSV source sidecar. CSV khớp source/attachment/R0b pin. Quadrant được tính lại, đúng 133 A + 13 B-border, tổng 146 unique keys; không thêm/bỏ/đổi sourceRing. sources.toolShas trong index giữ 106 dependency tương đối repo.

| Tệp code/fixture | SHA-256 cuối |
| --- | --- |
| tools/data/ring_a_nw.mjs | `fa19288464783e245d987f689b6796845a150b853429e17b69999e270c1dd640` |
| tools/gfx/ring_lib/cell.mjs | `e835d635cc1f10223a21dd24ba22849eae5e9f369f187bfa460d1226334d96a2` |
| tests/ring_a_nw.test.mjs | `5b4d73b6869c355763a0646c37fbedae2f0d51005d50af82e578bd79f3e2c6bb` |
| tests/gfx/ring_cell_nullheight.test.mjs | `25adba3a543e7282f5746972a72f7aafde2bced41949aad8e7d326896f33dfd7` |
| tests/fixtures/ring_a_nw/sector_input.json | `220862ec4df4135f54e7b0fc5496593c648ef1b669bf8f0fcff8bd36561b89eb` |

WRITE_SET đúng 13 đường dẫn khi tính cả file merge R1a và báo cáo. Shared fix chỉ sửa tools/gfx/ring_lib/cell.mjs; chỉ thêm một test shared tests/gfx/ring_cell_nullheight.test.mjs. docs/R1a_REPORT.md giữ NO-GO lịch sử, docs/ring/R1_NW.md đã cập nhật hợp đồng bàn giao hiện tại. KNOWLEDGE.md read-only.

## Task A — tái hiện, sửa và giữ fixture

Trước sửa, partition nguyên bản trên CSV thật qua Darwin adapter, chọn một row eligible của ô -1,-12 có height:null/floors:null. processCell tạo một record nhưng deep validateCityxGfx trả ok:false với chín lỗi TUPLE/PLAN/entry identity. E/repro.txt giữ key, ID, null dimensions và toàn bộ validator errors; E/repro-row giữ đầu vào có nguồn. Sau sửa, cùng row/context chạy lại: ok:true, errors:[], records:1 (repro-after.json). Không nới validator hoặc bỏ hàng/khóa.

measureCell chuẩn hóa tất cả halo rows trước khi tạo buildings tuples và gọi builder; planInput dùng cùng bộ chuẩn hóa. Floors giữ giá trị nguyên >=1, nếu thiếu lấy round(height/3.2) kẹp [1,60] khi height hữu hạn, còn lại lấy số storeys từ layout kit theo class. Height giữ giá trị hữu hạn >0, nếu thiếu lấy lay.eave từ grammar/variant sẵn có, fallback floors*3.2. Dòng đã có dimensions hợp lệ đi qua nguyên trạng; không thêm chính sách height bên ngoài adapter hiện hành.

Test mới viết trước fix: trên BASE 1 PASS / 3 FAIL, lỗi hành vi TUPLE/PLAN và clamp floors (base-nullheight-plain.tap, base-red.tap), không SyntaxError/skip/timeout. Bốn test sau fix PASS 4/4 ở cả plain và --import register; bao phủ (a) finite height + integer floors, (b) null/undefined height + integer floors, (c) finite height + null floors, gồm clamp 1/60, (d) cả hai null/undefined. Mỗi ca gọi processCell và deep validator.

Fixture XB8c1 height:10.5/floors:3 giữ nguyên byte cả năm tệp, sha256 trước = sau (fixture_same.txt):

| Tệp fixture | Byte | SHA-256 trước và sau |
| --- | --- | --- |
| 4_0.full.json.gz | 3534 | `5b3da178f9c27292b021ee67e99bb3143c7ec474aa82323f12b1b71b56c20a77` |
| 4_0.json.gz | 5340 | `f15c39786b99b1ca27297ac22e0d8e3013c1e191ad2b04ab3138eeefe00750a2` |
| build-audit.json | 67 | `ec84a05b872fb3f5141e5301ee468c7c02f5d3a9c2e7c19e26bb89b501afcf34` |
| cards.json.gz | 4802 | `52006d58a08ca3bcf03cacfd566cdc1b6ede6a3f9b895463daf8f8e7ef777ecd` |
| manifest.json | 12962 | `1d282240f15455ce79bd5e7de0d2d049b088293d4a3cbdd214eddb0b0a2e727a` |

Các test XB8b1/XB8c1 có sẵn (regions, scale, budget, schema, contract, e6, workaround): 43 PASS / 0 FAIL / 0 skip, exit 0 (task-a-existing.tap).

## Task B — giới hạn heap hiệu lực

Probe trước sửa chạy cùng parent --max-old-space-size=2048 và Worker resourceLimits 768: heap_size_limit = 2.348.810.240 byte, vượt trần 1.073.741.824 byte (768+256 MiB), dù đã bỏ parent flag khỏi Worker execArgv. E/heap-before.json giữ quan sát này.

Driver chuyển sang đúng ba child processes qua fork, execArgv có --max-old-space-size=768 riêng. Mỗi child ghi V8 heap limit ngay khi khởi động và fail nếu không hữu hạn hoặc vượt 768+256 MiB; parent kiểm lại handshake. --heap-check dùng cùng factory và regression R1a thực sự gọi nó dưới parent 2048 MiB. Ba child đều báo 1.006.632.960 byte = 960 MiB, không vượt 1024 MiB (heap-after.log); mọi cell ở cả hai lượt ghi cùng limit. Đóng IPC và đợi close của từng child khi hết queue, kể cả đường lỗi khởi động. Không signal tiến trình để kết thúc worker bình thường.

## Task C / A2 — hai lượt độc lập

Mọi lệnh dài dùng E/deadline.mjs, chỉ signal sau khi kiểm ancestry của chính phiên và cwd trong worktree/E. Scratch mới nằm ngoài E, trong worktree riêng; run 2 chỉ bắt đầu sau run 1 kết thúc và điều kiện thời gian +40 phút dự phòng đạt. Scratch/partition/output lần hai đã xóa sau khi giữ hashes/counts; E/run2-hashes.json chỉ giữ bằng chứng tệp của lần hai.

```sh
dl(){ node "$E/deadline.mjs" "$@"; }
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$E/ring_a/nw" --scratch "$S1"
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_nw.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
dl 600 node tools/data/ring_a_nw.mjs --check "$E/ring_a/nw" "$S2/again"
```

| Lượt | Exit | Builder wall | Deep-valid | Peak RSS main / child quan sát (KiB) |
| --- | --- | --- | --- | --- |
| Run 1 | 0 | 262.25549925 s | 146/146 | 1354304 / 803632 |
| Run 2 | 0 | 256.494080583 s | 146/146 | 1204496 / 771824 |
| --check | 0 | xem check.stderr | 146/146 ở mỗi cây | 874 raw + semantic files bằng nhau |

Partition cả hai lượt: 437.119 dòng, 1.632 keys; 326.764 eligible + 4.734 RB band; A/B CSV 150.502/186.427; spill peak 519.935.166 byte. counts và resource snapshots ở run1-partition.json, run2-partition.json. resourceEvidence là `darwin-adapter: cgroup=process RSS`: RSS của tiến trình, không gọi là cgroup memory hoặc peak cộng đồng thời của cả cây.

Retained cell payload: 50.455.197 byte / 874 files, gồm main 23.482.668 byte và FULL 835.531 byte cùng manifest/cards/compact/audit. Chỉ ở E/ring_a/nw/cells/**; không commit payload ô. Không có deep-validation failure còn lại hoặc builder ringFailure. Hai ô -2,-3 và -4,-5 có zero records vẫn được giữ, deep-valid và tính vào đủ 146 khóa.

## Index và inventories / TASK 1–3

Index hp.ring-a.sector/1 có toàn bộ key/source pins/toolShas/cell file bytes+raw+semantic hashes/profiles/mix/inventory hashes/budget/determinism/status. --check deep-valid lại từng ô ở cả hai output, recompute mọi hash và kiểm index trừ block determinism; independentRuns:2, rawEqual/semanticEqual/inventoriesEqual/indexEqual:true.

| Tệp commit | Byte | SHA-256 |
| --- | --- | --- |
| graph.json.gz | 231935 | `319173cf84c96ebd0f42fceb9598142afe1b1ccb3d5407c23bba407f4ac5ae14` |
| rows.proposed.json | 113614 | `6370c53aa475ada8e4f691a807e25d50224fd9fda5bec09ea3c4b8d98179ee1f` |
| seams.json | 301860 | `2465403621b57488b17c2720b1cfbb841512512e60e8c314e22ea5d011ca19ca` |
| sector.json | 501224 | `b6bf6fe9fef2da02f6238fb0efbd493ac2c189c66879e99e92beaf07f3af8693` |
| water.json.gz | 12668 | `ef7cdd76a6af234ecb977a27aad43ed616f25ac4a6697316990c9137c51cca07` |

Tổng 1161301 byte; không inventory nào >1,5 MiB, externalInventories:[], dưới 4 MiB/quadrant. Inventories chỉ đọc readRing R0: 677 seams graph/road/alley với IDs/layer/oneway/bridge/crossing/fromKey/toKey/toQuadrant/two sides/midpoint owner; đủ radial 1600/1750/1850/6000 m. Graph giữ 4.212 nodes / 5.549 edges nguyên IDs và 42 bridge rendered:false. Water giữ 41 polygons/holes, giữ loại wetland. 412 row candidates có sourceRing và eligibility/rejection reason, candidatesOnly:true. Không có tên/tag/operator/brand thô hoặc gameplay/runtime registration.

## Budget và mix / TASK 4 / A4

MEASURED trên đủ 146 ô. Triple là calls / tris / geometryBytes. Hai mẫu số options và RING_BUDGET.source.perCell hiện bằng nhau, nên cột limits/ratios áp dụng cho cả hai; JSON giữ riêng hai basis. claim:"none", fits:null, basis:hp.gfx.ring-options/1. Không dùng số đo riêng quadrant để mở fit gate.

| Tier | p95 | max | sum | perCell limit | p95 / limit |
| --- | --- | --- | --- | --- | --- |
| T3 | 5 / 7268 / 2596896 | 5 / 11583 / 4131675 | 579 / 445067 / 158985585 | 5 / 8055 / 2988370 | 1 / 0.9022967101179392 / 0.8690008265375438 |
| T2 | 5 / 7268 / 2596896 | 5 / 11583 / 4131675 | 579 / 445067 / 158985585 | 5 / 8055 / 2988370 | 1 / 0.9022967101179392 / 0.8690008265375438 |
| T2M | 4 / 7268 / 2596896 | 5 / 11583 / 4131675 | 486 / 445067 / 158985585 | 4 / 7938 / 2928732 | 1 / 0.9155958679768204 / 0.886696358697211 |
| T1 | 4 / 7268 / 2596896 | 5 / 11583 / 4131675 | 486 / 445067 / 158985585 | 4 / 7938 / 2928732 | 1 / 0.9155958679768204 / 0.886696358697211 |
| T0 | 1 / 7112 / 2554044 | 1 / 11461 / 4101311 | 144 / 435405 / 156730381 | 1 / 7883 / 2867124 | 1 / 0.9021945959660028 / 0.890803467167796 |

Mọi tris/geometry max tại -7,-3; các maxKey calls cụ thể giữ trong index. `dl 600 node tools/gfx/ring_budget.mjs --check` exit 1; pinned BASE cũng exit 1, JSON giống nguyên byte (budget-compare.json): stale fingerprints và evidence ledger thiếu có sẵn. Phân loại base/env đúng ngoại lệ A4; không sửa budget.js, ledger hoặc ring_options.

HOST mix over-cap không waiver, giữ nguyên classification:

| Key | n | Top family | Top share | Small share | Waived |
| --- | --- | --- | --- | --- | --- |
| -1,-14 | 336 | f10_suburban | 0.9613095238095238 | 0.023809523809523808 | false |
| -10,-10 | 285 | f10_suburban | 0.9578947368421052 | 0.02456140350877193 | false |
| -12,-8 | 438 | f10_suburban | 0.958904109589041 | 0.02054794520547945 | false |
| -14,-2 | 294 | f10_suburban | 0.9421768707482994 | 0.023809523809523808 | false |
| -14,-3 | 255 | f10_suburban | 0.9294117647058824 | 0.027450980392156862 | false |
| -2,-14 | 568 | f10_suburban | 0.926056338028169 | 0.03345070422535211 | false |
| -3,-14 | 351 | f10_suburban | 0.9002849002849003 | 0.05128205128205128 | false |
| -6,-13 | 153 | f10_suburban | 0.9869281045751634 | 0.006535947712418301 | false |
| -9,-11 | 236 | f10_suburban | 0.9788135593220338 | 0.00847457627118644 | false |

## Tests và selector / TASK 5 / A3–A5

R1a coverage trên detached pinned BASE (overlay cùng test+fixture) đỏ đúng R1a missing 146 owned keys: 0 PASS / 7 FAIL, exit 1; base-sector-red.tap. Cuối: 7/7 PASS, 0 skip ở cả plain và preload (final.tap, final-plain.tap), bao gồm heap regression dưới parent flag thực. New shared test 4/4 PASS cả hai chế độ (nullheight-after-plain.tap, nullheight-after-register.tap).

```sh
dl 600 node --test --test-concurrency=1 tests/gfx/ring_cell_nullheight.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx/ring_cell_nullheight.test.mjs
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_nw.test.mjs
dl 600 node --test --test-concurrency=1 tests/ring_a_nw.test.mjs
```

Danh sách regression A5 nguyên đặc tả:

```sh
dl 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_nw.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
```

15 files, exit 0: 107 PASS / 0 FAIL / 1 skip có sẵn R0_OV not set. Exact command và exit trong regression.tap (DEADLINE footer). `dl 300 node tools/ci_brand_grep.mjs` exit 0, content 0 hits / 21 files (brand.log).

Selector chuẩn được kiểm với `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d05b30ab25d4f1cdb481c4381459d480289bbbba --json --no-cache`. Quyết định FULL vì fixture được 47 test đọc (>40). **SELECTOR_FULL_SKIPPED:** không thực thi `--base d05b30ab25d4f1cdb481c4381459d480289bbbba --run` trực tiếp vì nó mở cả suite, trái ràng buộc host. Thay bằng E/selector-fallback.mjs: dùng exports stock buildGraph/reach/modesOf/stemOf/stemHits cho từng file đổi, hợp chính xác selectedBeforeFull=93, rồi runTests stock với concurrency 1. selection.json và selection-per-file.json giữ lý do theo từng file; CLI chạy lại sau khi dọn scratch vẫn cho đúng 13 đường dẫn / selectedBeforeFull=93 (selection-cli.json, selection-cli-parity.json). Không sửa selector, không chạy full suite.

```text
TEST_SELECT pass=1172 fail=25 files=93 ms=1297702 skip=10
```

Selector trước commit exit 1 có 25 failure events: 21 khớp pinned BASE trong bảng dưới và bốn failure source-capture trước commit. Sau commit code, bốn ca NX111/NX112 được chạy lại riêng và PASS 4/4, exit 0 (postcommit-server.tap); không còn failure chưa giải quyết của deliverable hoặc test mới. base-env-parity.json tách rõ hai nhóm.

| Nhóm | Số failure events | Lý do có sẵn | Base evidence |
| --- | --- | --- | --- |
| FIX2FU watchdog | 3 | ENOENT /proc; stock Linux watchdog | base-lifecycle.tap |
| I1e lifecycle | 1 | ENOENT /proc; stock lifecycle collector | base-lifecycle.tap |
| CITYX traffic oracle (direct + NX78 import) | 2 | strict equality differs by one floating-point step: 26.710436557693374 vs 26.71043655769337 | base-cityx-traffic.tap |
| NX78 descriptor fixture | 1 | ENOENT /usr/bin/prlimit on Darwin | base-cityx-traffic.tap |
| NX86 negative fixture | 4 | missing native prctl symbol | base-platform.tap |
| NX07 migration scope | 2 | supervisor requires Linux /proc/prctl | base-platform.tap |
| NX75 fixture lifetime | 4 | Linux supervisor unavailable; startup hold assertion + unsupported Darwin paths | base-platform.tap |
| Pages HEAD plan / dry-run auth stub | 2 | same inherited source-context findings; stub exits 1 instead of 2 | base-pages.tap |
| Existing NXJc/NXJcc browser regression | 2 | same GPU lease timeout, three slots busy; no Chromium launched | base-browser.tap, selected-browser.json |

Hai lifecycle files FIX2FU/I1e được chạy với --test-force-exit và preload vệ sinh riêng (own-fixture-guard.mjs), giữ nguyên assertions. Guard chỉ TERM/KILL descendants của chính test process, kiểm start identity + ancestry hiện tại + cwd worktree/E trước từng signal; fixture-cleanup-*.json ghi PIDs đã xử lý. Đối chứng BASE dùng cùng flags. Không signal/kill theo tên, port, command line hoặc base SHA.

Selector đã gọi nguyên hai regression browser có sẵn với headless:true, acquireGpu và ANGLE Metal, cổng ephemeral. Cả candidate và pinned BASE đều hết 180 giây chờ cùng lease (3 slots busy), browserLaunches:0. Bằng chứng: selected-browser.json, selected-browser/summary.json, base-browser/summary.json, base-browser.tap. Đây là base/env trước khi mở Chromium; không có pixel/perf/GPU claim và không can thiệp lease hoặc tiến trình của job khác.

Bốn failure trước commit: NX111 ride cadence + social gọi git ls-files rồi git show HEAD cho content mới đã stage nhưng chưa có trong HEAD; NX112 cohort + reconciliation yêu cầu worktree sources khớp tracked Git blobs. Đây là trạng thái trước commit, không gộp base/env. Commit code đưa đủ năm tệp content vào HEAD; chạy lại đúng bốn tên test trong ba file server bằng node --test --test-concurrency=1 --test-name-pattern (được bọc dl 1000) đã PASS 4/4. Không sửa harness hoặc source-hash guards. Lệnh đầy đủ, thời gian và exit ở postcommit-server.tap.

## Counts per key

PASS/PASS là deep validation ở run 1/run 2. Bản máy đọc đầy đủ: E/key-status.json và sector.cells. Main/FULL là gzip bytes, không phải tổng mọi tệp retained.

| Key | Source ring | Records / sourceRecords | Main / FULL byte | Deep run 1 / 2 |
| --- | --- | --- | --- | --- |
| -1,-10 | A | 448 / 448 | 270947 / 7267 | PASS / PASS |
| -1,-11 | A | 630 / 630 | 374057 / 8646 | PASS / PASS |
| -1,-12 | A | 122 / 122 | 81987 / 4772 | PASS / PASS |
| -1,-13 | A | 279 / 279 | 174684 / 6277 | PASS / PASS |
| -1,-14 | B | 336 / 336 | 221724 / 11573 | PASS / PASS |
| -1,-4 | A | 64 / 64 | 46734 / 14893 | PASS / PASS |
| -1,-5 | A | 22 / 22 | 19468 / 2785 | PASS / PASS |
| -1,-6 | A | 22 / 22 | 24242 / 3384 | PASS / PASS |
| -1,-7 | A | 21 / 21 | 79710 / 25905 | PASS / PASS |
| -1,-8 | A | 23 / 23 | 17843 / 486 | PASS / PASS |
| -1,-9 | A | 28 / 28 | 27989 / 6339 | PASS / PASS |
| -10,-1 | A | 461 / 461 | 289330 / 6247 | PASS / PASS |
| -10,-10 | B | 285 / 285 | 187815 / 8835 | PASS / PASS |
| -10,-2 | A | 248 / 248 | 163976 / 613 | PASS / PASS |
| -10,-3 | A | 290 / 290 | 187865 / 6127 | PASS / PASS |
| -10,-4 | A | 480 / 480 | 283546 / 6718 | PASS / PASS |
| -10,-5 | A | 343 / 343 | 226393 / 9220 | PASS / PASS |
| -10,-6 | A | 63 / 63 | 44810 / 2912 | PASS / PASS |
| -10,-7 | A | 11 / 11 | 12832 / 3975 | PASS / PASS |
| -10,-8 | A | 41 / 41 | 32721 / 3834 | PASS / PASS |
| -10,-9 | A | 160 / 160 | 97141 / 2271 | PASS / PASS |
| -11,-1 | A | 723 / 723 | 428908 / 10470 | PASS / PASS |
| -11,-2 | A | 194 / 194 | 127790 / 4399 | PASS / PASS |
| -11,-3 | A | 470 / 470 | 278572 / 4592 | PASS / PASS |
| -11,-4 | A | 655 / 655 | 383589 / 8725 | PASS / PASS |
| -11,-5 | A | 303 / 303 | 194916 / 10384 | PASS / PASS |
| -11,-6 | A | 77 / 77 | 55879 / 9665 | PASS / PASS |
| -11,-7 | A | 20 / 20 | 18497 / 2717 | PASS / PASS |
| -11,-8 | A | 24 / 24 | 21647 / 3288 | PASS / PASS |
| -11,-9 | B | 9 / 9 | 12461 / 5254 | PASS / PASS |
| -12,-1 | A | 532 / 532 | 325113 / 7790 | PASS / PASS |
| -12,-2 | A | 291 / 291 | 189619 / 7745 | PASS / PASS |
| -12,-3 | A | 97 / 97 | 66664 / 3403 | PASS / PASS |
| -12,-4 | A | 511 / 511 | 307585 / 8634 | PASS / PASS |
| -12,-5 | A | 121 / 121 | 80328 / 2797 | PASS / PASS |
| -12,-6 | A | 106 / 106 | 77976 / 8410 | PASS / PASS |
| -12,-7 | A | 148 / 148 | 94448 / 3332 | PASS / PASS |
| -12,-8 | B | 438 / 438 | 278117 / 9145 | PASS / PASS |
| -13,-1 | A | 493 / 493 | 289488 / 5816 | PASS / PASS |
| -13,-2 | A | 537 / 537 | 319863 / 9752 | PASS / PASS |
| -13,-3 | A | 78 / 78 | 57886 / 580 | PASS / PASS |
| -13,-4 | A | 294 / 294 | 187723 / 11044 | PASS / PASS |
| -13,-5 | A | 212 / 212 | 133491 / 3443 | PASS / PASS |
| -13,-6 | B | 110 / 110 | 84903 / 7698 | PASS / PASS |
| -14,-1 | B | 8 / 8 | 9258 / 1194 | PASS / PASS |
| -14,-2 | B | 294 / 294 | 189093 / 4968 | PASS / PASS |
| -14,-3 | B | 255 / 255 | 166405 / 4786 | PASS / PASS |
| -2,-10 | A | 403 / 403 | 243184 / 4157 | PASS / PASS |
| -2,-11 | A | 879 / 879 | 515692 / 9401 | PASS / PASS |
| -2,-12 | A | 377 / 377 | 228929 / 4233 | PASS / PASS |
| -2,-13 | A | 531 / 531 | 323637 / 10926 | PASS / PASS |
| -2,-14 | B | 568 / 568 | 376806 / 13326 | PASS / PASS |
| -2,-3 | A | 0 / 0 | 219 / 0 | PASS / PASS |
| -2,-4 | A | 176 / 176 | 98634 / 2359 | PASS / PASS |
| -2,-5 | A | 91 / 91 | 60398 / 2647 | PASS / PASS |
| -2,-6 | A | 73 / 73 | 50678 / 3121 | PASS / PASS |
| -2,-7 | A | 70 / 70 | 49985 / 3371 | PASS / PASS |
| -2,-8 | A | 259 / 259 | 160373 / 4478 | PASS / PASS |
| -2,-9 | A | 474 / 474 | 285719 / 6630 | PASS / PASS |
| -3,-10 | A | 310 / 310 | 205560 / 8480 | PASS / PASS |
| -3,-11 | A | 314 / 314 | 199070 / 6446 | PASS / PASS |
| -3,-12 | A | 198 / 198 | 132047 / 6873 | PASS / PASS |
| -3,-13 | A | 170 / 170 | 119242 / 3467 | PASS / PASS |
| -3,-14 | B | 351 / 351 | 227342 / 6602 | PASS / PASS |
| -3,-2 | A | 3 / 3 | 5929 / 1406 | PASS / PASS |
| -3,-3 | A | 54 / 54 | 43536 / 4665 | PASS / PASS |
| -3,-4 | A | 7 / 7 | 10127 / 5263 | PASS / PASS |
| -3,-5 | A | 30 / 30 | 25715 / 3251 | PASS / PASS |
| -3,-6 | A | 109 / 109 | 73233 / 3588 | PASS / PASS |
| -3,-7 | A | 227 / 227 | 139985 / 4260 | PASS / PASS |
| -3,-8 | A | 278 / 278 | 172760 / 6166 | PASS / PASS |
| -3,-9 | A | 288 / 288 | 172505 / 5564 | PASS / PASS |
| -4,-1 | A | 433 / 433 | 271028 / 8239 | PASS / PASS |
| -4,-10 | A | 91 / 91 | 67541 / 5772 | PASS / PASS |
| -4,-11 | A | 352 / 352 | 214230 / 7267 | PASS / PASS |
| -4,-12 | A | 67 / 67 | 43006 / 2776 | PASS / PASS |
| -4,-13 | A | 87 / 87 | 60562 / 3405 | PASS / PASS |
| -4,-2 | A | 236 / 236 | 151276 / 11980 | PASS / PASS |
| -4,-3 | A | 219 / 219 | 149583 / 4984 | PASS / PASS |
| -4,-4 | A | 96 / 96 | 70318 / 10587 | PASS / PASS |
| -4,-5 | A | 0 / 0 | 220 / 0 | PASS / PASS |
| -4,-6 | A | 143 / 143 | 91044 / 2506 | PASS / PASS |
| -4,-7 | A | 294 / 294 | 175772 / 6518 | PASS / PASS |
| -4,-8 | A | 472 / 472 | 282218 / 6726 | PASS / PASS |
| -4,-9 | A | 319 / 319 | 190333 / 4410 | PASS / PASS |
| -5,-1 | A | 561 / 561 | 371789 / 16262 | PASS / PASS |
| -5,-10 | A | 155 / 155 | 99974 / 2475 | PASS / PASS |
| -5,-11 | A | 483 / 483 | 283963 / 7205 | PASS / PASS |
| -5,-12 | A | 86 / 86 | 58073 / 2628 | PASS / PASS |
| -5,-13 | A | 101 / 101 | 71212 / 5887 | PASS / PASS |
| -5,-2 | A | 196 / 196 | 138606 / 2986 | PASS / PASS |
| -5,-3 | A | 209 / 209 | 146537 / 5025 | PASS / PASS |
| -5,-4 | A | 450 / 450 | 277340 / 7791 | PASS / PASS |
| -5,-5 | A | 97 / 97 | 67283 / 3677 | PASS / PASS |
| -5,-6 | A | 6 / 6 | 7633 / 2729 | PASS / PASS |
| -5,-7 | A | 440 / 440 | 255450 / 6028 | PASS / PASS |
| -5,-8 | A | 826 / 826 | 470375 / 12668 | PASS / PASS |
| -5,-9 | A | 636 / 636 | 364233 / 8892 | PASS / PASS |
| -6,-1 | A | 139 / 139 | 91196 / 2849 | PASS / PASS |
| -6,-10 | A | 302 / 302 | 177903 / 4324 | PASS / PASS |
| -6,-11 | A | 137 / 137 | 88444 / 3652 | PASS / PASS |
| -6,-12 | A | 7 / 7 | 10199 / 4370 | PASS / PASS |
| -6,-13 | B | 153 / 153 | 103498 / 5419 | PASS / PASS |
| -6,-2 | A | 257 / 257 | 165786 / 4688 | PASS / PASS |
| -6,-3 | A | 748 / 748 | 435947 / 9280 | PASS / PASS |
| -6,-4 | A | 363 / 363 | 234404 / 6455 | PASS / PASS |
| -6,-5 | A | 69 / 69 | 62031 / 2447 | PASS / PASS |
| -6,-6 | A | 10 / 10 | 11587 / 3361 | PASS / PASS |
| -6,-7 | A | 200 / 200 | 120250 / 2565 | PASS / PASS |
| -6,-8 | A | 465 / 465 | 292750 / 4618 | PASS / PASS |
| -6,-9 | A | 565 / 565 | 327146 / 7811 | PASS / PASS |
| -7,-1 | A | 173 / 173 | 119440 / 2765 | PASS / PASS |
| -7,-10 | A | 238 / 238 | 141185 / 3096 | PASS / PASS |
| -7,-11 | A | 26 / 26 | 21891 / 2828 | PASS / PASS |
| -7,-12 | A | 20 / 20 | 19510 / 4738 | PASS / PASS |
| -7,-2 | A | 493 / 493 | 293006 / 4298 | PASS / PASS |
| -7,-3 | A | 1028 / 1028 | 589664 / 12257 | PASS / PASS |
| -7,-4 | A | 534 / 534 | 339691 / 6180 | PASS / PASS |
| -7,-5 | A | 131 / 131 | 88343 / 8351 | PASS / PASS |
| -7,-6 | A | 28 / 28 | 24274 / 2369 | PASS / PASS |
| -7,-7 | A | 37 / 37 | 30339 / 3926 | PASS / PASS |
| -7,-8 | A | 173 / 173 | 104591 / 3688 | PASS / PASS |
| -7,-9 | A | 440 / 440 | 253887 / 4704 | PASS / PASS |
| -8,-1 | A | 391 / 391 | 264677 / 6487 | PASS / PASS |
| -8,-10 | A | 399 / 399 | 234913 / 6346 | PASS / PASS |
| -8,-11 | A | 149 / 149 | 92035 / 3221 | PASS / PASS |
| -8,-12 | B | 37 / 37 | 30666 / 2063 | PASS / PASS |
| -8,-2 | A | 461 / 461 | 293016 / 8484 | PASS / PASS |
| -8,-3 | A | 491 / 491 | 296180 / 3920 | PASS / PASS |
| -8,-4 | A | 430 / 430 | 261305 / 4311 | PASS / PASS |
| -8,-5 | A | 291 / 291 | 188122 / 4791 | PASS / PASS |
| -8,-6 | A | 70 / 70 | 60004 / 6802 | PASS / PASS |
| -8,-7 | A | 11 / 11 | 11814 / 2688 | PASS / PASS |
| -8,-8 | A | 100 / 100 | 65992 / 2543 | PASS / PASS |
| -8,-9 | A | 604 / 604 | 353133 / 11731 | PASS / PASS |
| -9,-1 | A | 385 / 385 | 256185 / 6218 | PASS / PASS |
| -9,-10 | A | 253 / 253 | 154106 / 2543 | PASS / PASS |
| -9,-11 | B | 236 / 236 | 150641 / 581 | PASS / PASS |
| -9,-2 | A | 281 / 281 | 186833 / 8810 | PASS / PASS |
| -9,-3 | A | 326 / 326 | 204796 / 8458 | PASS / PASS |
| -9,-4 | A | 88 / 88 | 67654 / 2395 | PASS / PASS |
| -9,-5 | A | 278 / 278 | 189805 / 11949 | PASS / PASS |
| -9,-6 | A | 42 / 42 | 37487 / 6171 | PASS / PASS |
| -9,-7 | A | 69 / 69 | 48961 / 3589 | PASS / PASS |
| -9,-8 | A | 182 / 182 | 115441 / 2464 | PASS / PASS |
| -9,-9 | A | 377 / 377 | 225003 / 4714 | PASS / PASS |

## Fence, self-review, gaps / TASK 6 / A6

E/fences.json: changed + untracked đều trong WRITE_SET; không sửa js/, index.html, sw.js; không giao STREET_PLAN_SOURCE_PATHS; git grep ring_a trong runtime rỗng. js/mapdata.js khớp BASE SHA-256 `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`. selectFiles(added paths,compileRules(pages_manifest)).files=[] (pages_check.json). Bốn Provides đều PASS. Incidental: không có. Scratch/output lần hai và detached BASE đã được dọn; chỉ giữ cell tree lần một và bằng chứng trong E.

E/self_review.md rà TASK 1–6, Task A/B/C và A0–A6 với lệnh/bằng chứng; không có required FAIL chưa giải quyết. Regression base/env không bị dùng để hạ validator hoặc sửa các source text/build/Pages guards.

Gaps thuộc tích hợp: 9 HOST mix items ở trên; RB1/owner quyết định ngân sách/bán kính, không fit claim. R1e nhận index/inventories và kéo payload bằng hash; vẫn cần các cổng XB8b2, XD7, G0R/G15R, R1h, RING_READY, XH3 theo APPROACH. Chưa có merged ring ground/road/water/bridge mesh builder; bridges rendered:false, rows/graph chưa đăng ký gameplay/traffic. Không có GPU/perf/phone certification cho dữ liệu này.

## R1a (2026-11-13)

Fixture chỉ có height/floors hợp lệ không chứng minh adapter chấp nhận Overture thiếu dữ liệu. Chuẩn hóa trước cả tuple lẫn plan và deep-validate ngay tại từng key; giữ nhánh hợp lệ byte-identical. Heap phải đo dưới cờ parent thực: resourceLimits được cấu hình không chứng minh V8 limit hiệu lực. Tách telemetry khỏi deterministic payload, giữ đủ mọi key kể cả zero records, và luôn lưu hashes lần hai trước khi dọn scratch.

STATUS: GO
