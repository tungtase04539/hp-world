# R1cR — chứng nhận lại vành A góc Tây Nam

Base ghim `f3e82085b069b901a3d7742479955adc1f848bf2`; nhánh `mac/R1cR`, native Darwin arm64. APPROACH_R1 wave 2, schema `hp.ring-a.sector/1`.

Hai lượt độc lập đã sinh đủ 146 key (133 A + 13 B), 47698 records; 292 lần deep validation đạt, raw/semantic hashes và inventory bằng nhau. Chỉ năm file index/inventory (1262645 byte) được thêm vào content; 876 file payload (63230136 byte) giữ ở jobs-out/R1cR/ring_a/sw/cells.

## Nguồn và precondition

Đã đọc APPROACH_R1, CLAUDE.md, KNOWLEDGE.md (ring/R0, CITYX, §8e). REQUIRES nguồn 20/20 trên git show BASE; không đọc hoặc tổng hợp final_gate.log. `git merge fix/R1c` trả Already up to date vì ref là tổ tiên; sau đó merge mac/R1c (`61fae15f02896ed6ff23a0b864408c3cd3a52907`) để giữ driver/tests cũ, không conflict. `merge.txt` ghi merge SHA/parents.

Precondition gọi processCell của detached BASE trên key -1,11, partition thật: 11/11 height hữu hạn, floors nguyên >=1, deep schema ok/errors:[] (`precondition.json`, exit 0). Không sửa tools/gfx/** hoặc điền dimension trong driver.

Pin đầu vào (`inputs.txt`, `requires.json`, `census.txt`):

| Nguồn | SHA-256 |
| --- | --- |
| CSV | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| R0 sectors | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| Input fixture | `aa07d394bc5f77878848b0ec6cb6d610a0014900561236b418b9f74aaf2551bd` |
| tools/data/ring_a_sw.mjs | `6002acec90b8aaee0df0ea66b9206969ce783fc5cb755ee367d386d8b594ac1c` |
| tests/ring_a_sw.test.mjs | `7d50caa2aed4376fd41e12f2b2ce44f9c6b81fcf6d97d2333c9be9523ce5ff9b` |
| tools/gfx/ring_lib/cell.mjs | `e835d635cc1f10223a21dd24ba22849eae5e9f369f187bfa460d1226334d96a2` |

sector.sources.toolShas ghim 106 module/data dùng chung; sourceRingByKey giữ 13 B-border. Chỉ đọc các input APPROACH cho phép. Fixture giữ nguyên byte attachment.

## Hai lượt và kiểm chứng

| Lượt | Exit | Wall driver (s) | Partition (s) | Peak RSS Node (KiB) | Key deep-valid |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 510.348 | 166.695 | 1897488 | 146/146 |
| 2 | 0 | 363.767 | 25.957 | 1926464 | 146/146 |

Hai lượt: partition toàn vòng 1632 key, bbox 437119, A/B CSV 150502/186427, eligible 326764, RB-band 4734, spill peak 519935166 byte. Toàn bộ counts trong run1-partition.json/run2-partition.json. Darwin adapter đo process RSS/owned allocated blocks; không gọi số đó là cgroup memory.

Main --max-old-space-size=2048; đúng ba Worker threads, old generation 768 MiB; cả sáu handshake của hai lượt báo heap limit 1006632960 byte (960 MiB, gồm V8 overhead). Chỉ đổi driver owned: startup flag cho isolate mới, khôi phục cờ sau handshake; main heap không đổi. Heap regression đỏ trước sửa ở heap-red.tap, xanh ở driver-final.tap; guard --check từ chối cùng realpath cũng có check-red.tap trước sửa.

run2_time_gate.json: còn đủ dự phòng 40 phút theo A2. Run 2 bắt đầu sau run 1. check.log/check.exit=0 chứng nhận 146 unique keys, 292 deep-valid, 876 file mỗi cây có raw + gunzip/LF hashes trùng, bốn inventory và index bằng nhau trừ determinism. sector.determinism={runs:2,verified:true,...}. Cây lần 2 chỉ giữ hash; scratch đã xóa (scratch_cleanup.json).

output_portability.json quét cả 881 file đầu ra (kể cả gzip): không có host path, Date/ISO timestamp hoặc Math.random. committed_files.json kiểm Git blob của đủ 10 file khớp worktree; đúng năm file content, không có cell payload trong Git. Node native v24.22.2 arm64.

## Index và inventory

Index có ownedKeys/sourceRingByKey/sources/cells/inventories/inventoryFiles/budget/hostItems/determinism/status. Mỗi cells[key] ghi records, sourceRecords, main/FULL gzip bytes, profiles, compact mix và files[{path,bytes,sha256Raw,sha256Semantic}]. Path tương đối cells/<key>/. Compact chỉ bỏ telemetry, không đổi geometry, classifier hoặc mix.

| File commit | Byte | SHA-256 raw |
| --- | ---: | --- |
| sector.json | 494722 | `90048c0a4c64661a26088709d97b091f43fe0660fcc33d786e633cd47ecd6bfb` |
| seams.json | 343283 | `77e1c5a5aba34893f601af6fc6401a63f0a9a098ca9def8a8ecacf10fc179ef5` |
| graph.json.gz | 266576 | `2bad121826ba2d5455b6f6bdbe8a9ba001b898bff4974db8f2d414fd2f646972` |
| water.json.gz | 9826 | `932f78b23a2aa00a9ab6ca50dca5db45b8b14a937b1788bf5c0ddd8480e5c924` |
| rows.proposed.json | 148238 | `1a81816400249c06318ac15e65f5db45f1578411602bfd742c49b3e0dfd54b4a` |

R0 inventory: 660 crossings, 43 bridges rendered:false, 4366 nodes / 5291 edges, 31 water polygons (holes/kind giữ nguyên; sector không có wetland), 495 candidates (470 eligible, còn lại unsnapped). Graph IDs nguyên; chọn geometry giao owned cells. Crossings có fromKey/toKey/toQuadrant, ownerKey theo midpoint chiều dài polyline, node/edge/road IDs, layer/oneway/bridge và radial 1600/1750/1850/6000. Không đưa tên hoặc raw tags vào index/inventory.

Main gzip sum 30064256 byte; FULL sidecars 1016881 byte; tổng retained 63230136 byte gồm manifest/audit/cards/compact. Mọi inventory <1.5 MiB, cả năm file <=4 MiB. Đây là chi phí dữ liệu đo trên Mac, không là GPU/VRAM hoặc resident budget.

## Chi phí theo tier và HOST

Budget basis hp.gfx.ring-options/1, claim:"none", fits:null. p95 dùng ring_budget.p95, so cả options.perCell và RING_BUDGET.source.perCell, không đổi limits. Hai nguồn limits bằng nhau ở BASE.

| Tier | p95 calls / tris / geometryBytes | max | sum | Limits mỗi ô | p95 / limits |
| --- | --- | --- | --- | --- | --- |
| T3 | 5 / 9759 / 3505665 | 5 / 11753 / 4204315 | 603 / 584397 / 209509747 | 5 / 8055 / 2988370 | 1.000000 / 1.211546 / 1.173103 |
| T2 | 5 / 9759 / 3505665 | 5 / 11753 / 4204315 | 603 / 584397 / 209509747 | 5 / 8055 / 2988370 | 1.000000 / 1.211546 / 1.173103 |
| T2M | 4 / 9759 / 3505665 | 5 / 11753 / 4204315 | 499 / 581433 / 209082931 | 4 / 7938 / 2928732 | 1.000000 / 1.229403 / 1.196991 |
| T1 | 4 / 9759 / 3505665 | 5 / 11753 / 4204315 | 499 / 581433 / 209082931 | 4 / 7938 / 2928732 | 1.000000 / 1.229403 / 1.196991 |
| T0 | 1 / 9521 / 3426503 | 1 / 11667 / 4182931 | 146 / 572193 / 206706867 | 1 / 7883 / 2867124 | 1.000000 / 1.207789 / 1.195101 |

Max tris/geometryBytes tại -1,4; maxCell gồm mọi tie và overCapKeys từng tier được ghi trong index. Chín HOST lấy trực tiếp compact.mix.overCap && !waived, không retype hoặc tự waive:

| HOST key | n | top.family | top.share | smallShare | waived |
| --- | --- | --- | --- | --- | --- |
| -1,13 | 404 | f10_suburban | 0.9900990099009901 | 0.009900990099009901 | false |
| -10,9 | 448 | f10_suburban | 0.9352678571428571 | 0.03571428571428571 | false |
| -12,7 | 242 | f10_suburban | 0.987603305785124 | 0.012396694214876033 | false |
| -14,0 | 402 | f10_suburban | 0.9527363184079602 | 0.029850746268656716 | false |
| -14,1 | 62 | f10_suburban | 1 | 0 | false |
| -14,2 | 138 | f10_suburban | 0.8985507246376812 | 0.036231884057971016 | false |
| -2,13 | 586 | f10_suburban | 0.9778156996587031 | 0.017064846416382253 | false |
| -8,11 | 301 | f10_suburban | 0.9667774086378738 | 0.03322259136212625 | false |
| -9,10 | 524 | f10_suburban | 0.8702290076335878 | 0.04389312977099236 | false |

ring_budget --check exit 1; output giống byte detached BASE (budget_check.json/budget_check_base.json, cmp exit 0), phân loại base/env. Fingerprint/evidence ledger chung đã stale/thiếu; không sửa ledger hoặc tuyên bố fit.


## Lệnh và gate

OUT=`/Users/macstudio/hp-world-work/jobs-out/R1cR`;
IN=`/Users/macstudio/hp-world-work/macq/jobs/R1cR/incoming/inputs/box-attach/R1c-in`.
S1/S2 được ghi trong scratch.json, là thư mục mới ngoài OUT trong worktree;
S2/again là cây lần 2, S2/p là partition lần 2. Mọi lệnh dài qua
`node "$OUT/deadline.mjs" <giây> ...`; generation/check bọc thêm `/usr/bin/time -l`.
Wrapper xác minh PID ancestry và cwd trước mọi signal, chỉ nhóm con của session.

```sh
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_sw.mjs --input "$IN" --out "$OUT/ring_a/sw" --scratch "$S1"
dl 3000 node --max-old-space-size=2048 tools/data/ring_a_sw.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"
dl 600 node tools/data/ring_a_sw.mjs --check "$OUT/ring_a/sw" "$S2/again"
dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs
dl 600 node --test --test-concurrency=1 tests/ring_a_sw.test.mjs
dl 600 node tools/gfx/ring_budget.mjs --check
dl 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_sw.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
dl 300 node tools/ci_brand_grep.mjs
SEL=/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs
dl 180 node "$SEL" --base f3e82085b069b901a3d7742479955adc1f848bf2 --json --no-cache
dl 180 node "$OUT/select_filewise.mjs"
dl 180 node "$SEL" --base f3e82085b069b901a3d7742479955adc1f848bf2 --files-from "$OUT/selected_files.txt" --json --no-cache
dl 2400 node --import "$OUT/selector_preload.mjs" "$SEL" --base f3e82085b069b901a3d7742479955adc1f848bf2 --files-from "$OUT/selected_files.txt" --run --no-cache --concurrency 1
```

Selector ở đường dẫn host và bản MAC_ATTACH có cùng SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
Không sửa mã selector. Preload ngoài Git chỉ thêm reporter, --test-force-exit
và after hook vệ sinh fixture cho FIX2FU/I1e. Assertions giữ nguyên; guard
kiểm ancestry + cwd worktree/OUT trước khi signal từng PID con. Các control
BASE dùng cùng flags/guard. fixture-cleanup-*.json giữ PID, ancestry, cwd,
signal và remaining=[]; không chọn PID theo tên, cmdline, port hay base SHA.
Một probe guard ban đầu đếm nhầm chính ps helper đã thoát; đã sửa để loại
spawnSync.pid, giữ chẩn đoán ở guard_probe_false_positive.json.

| Gate | Exit/kết quả | Bằng chứng |
| --- | --- | --- |
| A0/A1 | 20/20 source gates, pin đúng; census pinned BASE | requires.json, inputs.txt, census.txt |
| Precondition | 0; finite heights/integer floors/deep-valid | precondition.json/.log/.exit |
| A2 | run1=0, run2=0, check=0; 146/146 + 146/146 | run1.log, run2.log, check.log, summary.json |
| A3 BASE đỏ | 1; 0 pass/9 fail/0 skip; R1c missing 146 owned keys | base-red.tap |
| A3 final preload/plain | 0/0; mỗi chế độ 9 pass/0 fail/0 skip | final.tap, plain.tap |
| A4 | 1, cùng byte BASE; base/env | budget_check*.json và .exit |
| A5 regression 15 file | 0; 109 pass/0 fail/1 skip R0_OV unset | regression.tap/.exit |
| A5 brand | 0; 0 new hits, 0 stale, content 0 hits/21 files | brand_grep.log/.exit |
| A6 | 10 Add trong WRITE_SET; Provides 4/4; Pages files=[] | fence_check.json, provides.json, pages_check.json |

Tests mới hermetic, không chạy CSV 92 MB trong Node test. Test đầu dùng
fallback ownedKeys:[] khi index chưa có, lỗi hành vi BASE đúng 146 key;
guarded import chỉ bắt ERR_MODULE_NOT_FOUND của chính driver. Cũng kiểm
quadrant, sourceRing/pin/key drift, inventory sha/size, seams, bridges,
budget/hostItems, hai lượt verified, heap thực và check không tự so sánh.
File tự nạp register ở statement đầu và chỉ dynamic-import module repo.

## Flag-off và fence

js/mapdata.js SHA-256 trước/sau:
`d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`.
Không diff js/, index.html, sw.js hoặc giao với 290 STREET_PLAN_SOURCE_PATHS.
Không commit cell payload/CSV/raw tags. selectFiles(added,compileRules(manifest))
cho files=[]; Pages payload không đổi. Tổng content commit 1262645 byte.

Literal `git grep -n ring_a -- js index.html sw.js` không rỗng trên pinned
BASE: ba dòng zone key ở js/shared/v2/ring_lots.js:81/:88 và zones.js:13.
Candidate giống nguyên byte (runtimeReferencesUnchanged:true); không có
tham chiếu content/cityx/ring_a hoặc ring_a/<quadrant> trong runtime.
Đây là match nền đã có, không phải wiring dữ liệu mới; không sửa runtime
chỉ đọc để làm grep rỗng. fence_check.json công khai cả literalEmpty:false
và chứng minh structural flag-off/page exclusion đạt.

## Selector và controls BASE

SELECTOR_FULL_SKIPPED: fixture được 48 test dùng (>40), stock CLI yêu cầu FULL. Không chạy 1670-file suite. Hợp per-file bằng stock buildGraph/reach/modesOf/stemOf/stemHits có 94 test, đúng selectedBeforeFull=94; CLI --files-from mở dependency closure thành 114 file, full:false. selection_full.json giữ quyết định gốc; selection_filewise.json/selection_parity.json và selection.json giữ tập fallback. CLI ghi base=files vì files-from ưu tiên; mọi diff/control dùng pinned f3e82085b069b901a3d7742479955adc1f848bf2.

```text
TEST_SELECT pass=1391 fail=23 files=114 ms=1709843 skip=16
```

Selector exit 1; 23/23 failure events có cùng tên test/file/code và toàn bộ primary error với BASE (chỉ chuẩn hóa repository roots). base_env_comparison.json giữ từng so sánh, không gom khác biệt mới vào base/env.

| Nhóm có sẵn | Failure events | BASE evidence |
| --- | ---: | --- |
| tests/cityx_traffic_data.test.mjs | 2 | base_platform_events.jsonl |
| tests/fix2fu_watchdog.test.mjs | 3 | base_platform_events.jsonl |
| tests/nx20_hermetic_inputs.test.mjs | 2 | base_float_events.jsonl |
| tests/nx78_cityx_fixture_isolation.test.mjs | 1 | base_float_events.jsonl |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base_platform_events.jsonl |
| tests/pages/build_pages.test.mjs | 2 | base_pages_events.jsonl |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | base_browser_events.jsonl |
| tests/v2/i1e_activation.test.mjs | 1 | base_platform_events.jsonl |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base_migrations_events.jsonl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base_migrations_events.jsonl |

Code commit `8b741df3669d57fb3b165c541cb0e7b9f78d84cb` chứa đủ năm file content mới trong HEAD. Replay đúng bốn ca capture NX111/NX112 sau commit đã PASS 4/4, exit 0, 0 skip (postcommit-source-captures.tap, postcommit_source_events.jsonl, postcommit_source_summary.json), xác nhận các reader Git HEAD đọc được dữ liệu mới khi tracked. Không có failure mới cần sửa. Commit báo cáo sau đó chỉ cập nhật tài liệu, code/data giữ nguyên.
Hai chế độ tests riêng: 9/9 pass, 0 fail, 0 skip. Các skip selector đều thuộc tests có sẵn; không có skip R1c.

Các lỗi /proc/prctl/prlimit là yêu cầu Linux; floating-point oracle khác ở một bước làm tròn trên Mac. Pages source-context/stub auth đã có trên base; không sửa tools/source_text_context.mjs, pre_c2c_content.mjs hoặc build_pages.mjs. Budget CLI lỗi ledger chung cũng giống byte trên BASE. Các mục này được ghi base/env, không coi là lỗi deliverable.

Hai test browser có sẵn được selector gọi headless:true, cấu hình ANGLE Metal và acquireGpu. Candidate và pinned BASE cùng hết 180 giây chờ Apple GPU lease (3 slots busy), browserLaunches:0. selected_browser.json/base-browser/summary.json và base_browser_events.jsonl giữ bằng chứng. Không có pixel/perf/GPU claim; không phục hồi lock hoặc can thiệp tiến trình job khác.

## Counts per key

key_status.json và sector.cells giữ bản máy đọc; PASS/PASS là deep validation hai lượt. Main/FULL là gzip bytes, không phải tổng retained.

| Key | Source ring | Records / sourceRecords | Main / FULL byte | Deep run 1 / 2 |
| --- | --- | --- | --- | --- |
| -1,10 | A | 23 / 23 | 19280 / 2281 | PASS / PASS |
| -1,11 | A | 11 / 11 | 12869 / 3880 | PASS / PASS |
| -1,12 | A | 130 / 130 | 86199 / 2774 | PASS / PASS |
| -1,13 | B | 404 / 404 | 261411 / 8451 | PASS / PASS |
| -1,3 | A | 562 / 562 | 336240 / 9337 | PASS / PASS |
| -1,4 | A | 1011 / 1011 | 611350 / 15376 | PASS / PASS |
| -1,5 | A | 647 / 647 | 416286 / 9694 | PASS / PASS |
| -1,6 | A | 464 / 464 | 299916 / 5699 | PASS / PASS |
| -1,7 | A | 671 / 671 | 414912 / 9550 | PASS / PASS |
| -1,8 | A | 373 / 373 | 233132 / 6835 | PASS / PASS |
| -1,9 | A | 39 / 39 | 31311 / 3282 | PASS / PASS |
| -10,0 | A | 338 / 338 | 222964 / 9989 | PASS / PASS |
| -10,1 | A | 121 / 121 | 93453 / 2811 | PASS / PASS |
| -10,2 | A | 87 / 87 | 62677 / 5897 | PASS / PASS |
| -10,3 | A | 97 / 97 | 65917 / 2827 | PASS / PASS |
| -10,4 | A | 413 / 413 | 240243 / 5158 | PASS / PASS |
| -10,5 | A | 232 / 232 | 140034 / 2446 | PASS / PASS |
| -10,6 | A | 11 / 11 | 11464 / 3019 | PASS / PASS |
| -10,7 | A | 174 / 174 | 113544 / 9319 | PASS / PASS |
| -10,8 | A | 329 / 329 | 215407 / 8026 | PASS / PASS |
| -10,9 | B | 448 / 448 | 284616 / 7820 | PASS / PASS |
| -11,0 | A | 315 / 315 | 192717 / 6750 | PASS / PASS |
| -11,1 | A | 363 / 363 | 216630 / 5290 | PASS / PASS |
| -11,2 | A | 352 / 352 | 219014 / 7291 | PASS / PASS |
| -11,3 | A | 199 / 199 | 127885 / 14382 | PASS / PASS |
| -11,4 | A | 308 / 308 | 185717 / 6089 | PASS / PASS |
| -11,5 | A | 592 / 592 | 334842 / 6697 | PASS / PASS |
| -11,6 | A | 296 / 296 | 175443 / 5046 | PASS / PASS |
| -11,7 | A | 41 / 41 | 50744 / 16783 | PASS / PASS |
| -11,8 | B | 283 / 283 | 200990 / 9717 | PASS / PASS |
| -12,0 | A | 330 / 330 | 199007 / 4662 | PASS / PASS |
| -12,1 | A | 209 / 209 | 132092 / 13269 | PASS / PASS |
| -12,2 | A | 396 / 396 | 231637 / 5683 | PASS / PASS |
| -12,3 | A | 141 / 141 | 89559 / 4512 | PASS / PASS |
| -12,4 | A | 140 / 140 | 86199 / 3092 | PASS / PASS |
| -12,5 | A | 176 / 176 | 111363 / 3730 | PASS / PASS |
| -12,6 | A | 31 / 31 | 25572 / 3038 | PASS / PASS |
| -12,7 | B | 242 / 242 | 155446 / 2948 | PASS / PASS |
| -13,0 | A | 274 / 274 | 171406 / 4019 | PASS / PASS |
| -13,1 | A | 145 / 145 | 95236 / 3405 | PASS / PASS |
| -13,2 | A | 451 / 451 | 264093 / 5584 | PASS / PASS |
| -13,3 | A | 43 / 43 | 32647 / 3104 | PASS / PASS |
| -13,4 | A | 80 / 80 | 49181 / 1255 | PASS / PASS |
| -13,5 | B | 43 / 43 | 37167 / 9849 | PASS / PASS |
| -14,0 | B | 402 / 402 | 265705 / 9510 | PASS / PASS |
| -14,1 | B | 62 / 62 | 45179 / 1780 | PASS / PASS |
| -14,2 | B | 138 / 138 | 95202 / 5985 | PASS / PASS |
| -2,10 | A | 5 / 5 | 7480 / 2377 | PASS / PASS |
| -2,11 | A | 6 / 6 | 8603 / 2903 | PASS / PASS |
| -2,12 | A | 217 / 217 | 133663 / 2976 | PASS / PASS |
| -2,13 | B | 586 / 586 | 371444 / 9840 | PASS / PASS |
| -2,2 | A | 5 / 5 | 7229 / 3017 | PASS / PASS |
| -2,3 | A | 607 / 607 | 374841 / 9275 | PASS / PASS |
| -2,4 | A | 791 / 791 | 485759 / 19541 | PASS / PASS |
| -2,5 | A | 690 / 690 | 461229 / 33504 | PASS / PASS |
| -2,6 | A | 452 / 452 | 297760 / 5548 | PASS / PASS |
| -2,7 | A | 655 / 655 | 405511 / 12437 | PASS / PASS |
| -2,8 | A | 232 / 232 | 158077 / 1584 | PASS / PASS |
| -2,9 | A | 24 / 24 | 24535 / 6199 | PASS / PASS |
| -3,1 | A | 5 / 5 | 8145 / 3688 | PASS / PASS |
| -3,10 | A | 40 / 40 | 29904 / 2818 | PASS / PASS |
| -3,11 | A | 5 / 5 | 7953 / 3235 | PASS / PASS |
| -3,12 | A | 10 / 10 | 11389 / 3657 | PASS / PASS |
| -3,13 | B | 10 / 10 | 10791 / 1487 | PASS / PASS |
| -3,2 | A | 596 / 596 | 338160 / 7575 | PASS / PASS |
| -3,3 | A | 837 / 837 | 522704 / 13166 | PASS / PASS |
| -3,4 | A | 878 / 878 | 543870 / 9399 | PASS / PASS |
| -3,5 | A | 672 / 672 | 426971 / 13768 | PASS / PASS |
| -3,6 | A | 385 / 385 | 238092 / 10282 | PASS / PASS |
| -3,7 | A | 71 / 71 | 54078 / 2793 | PASS / PASS |
| -3,8 | A | 63 / 63 | 51169 / 5496 | PASS / PASS |
| -3,9 | A | 12 / 12 | 16097 / 5659 | PASS / PASS |
| -4,0 | A | 353 / 353 | 221048 / 2009 | PASS / PASS |
| -4,1 | A | 714 / 714 | 429291 / 10782 | PASS / PASS |
| -4,10 | A | 140 / 140 | 91830 / 3506 | PASS / PASS |
| -4,11 | A | 157 / 157 | 99320 / 3325 | PASS / PASS |
| -4,12 | A | 350 / 350 | 207951 / 6865 | PASS / PASS |
| -4,2 | A | 863 / 863 | 547191 / 24604 | PASS / PASS |
| -4,3 | A | 899 / 899 | 542771 / 12294 | PASS / PASS |
| -4,4 | A | 625 / 625 | 391369 / 12496 | PASS / PASS |
| -4,5 | A | 125 / 125 | 91916 / 3050 | PASS / PASS |
| -4,6 | A | 166 / 166 | 116017 / 2712 | PASS / PASS |
| -4,7 | A | 104 / 104 | 87155 / 27321 | PASS / PASS |
| -4,8 | A | 132 / 132 | 95048 / 577 | PASS / PASS |
| -4,9 | A | 197 / 197 | 123975 / 4408 | PASS / PASS |
| -5,0 | A | 511 / 511 | 342956 / 5471 | PASS / PASS |
| -5,1 | A | 542 / 542 | 348752 / 9586 | PASS / PASS |
| -5,10 | A | 213 / 213 | 130830 / 5203 | PASS / PASS |
| -5,11 | A | 209 / 209 | 127249 / 2937 | PASS / PASS |
| -5,12 | A | 638 / 638 | 373221 / 11342 | PASS / PASS |
| -5,2 | A | 529 / 529 | 346027 / 15264 | PASS / PASS |
| -5,3 | A | 524 / 524 | 330037 / 6692 | PASS / PASS |
| -5,4 | A | 196 / 196 | 128020 / 3725 | PASS / PASS |
| -5,5 | A | 612 / 612 | 387147 / 12618 | PASS / PASS |
| -5,6 | A | 424 / 424 | 277432 / 6323 | PASS / PASS |
| -5,7 | A | 250 / 250 | 154825 / 3585 | PASS / PASS |
| -5,8 | A | 76 / 76 | 55360 / 4111 | PASS / PASS |
| -5,9 | A | 594 / 594 | 341700 / 7080 | PASS / PASS |
| -6,0 | A | 325 / 325 | 204365 / 5482 | PASS / PASS |
| -6,1 | A | 853 / 853 | 530614 / 13810 | PASS / PASS |
| -6,10 | A | 10 / 10 | 11007 / 2849 | PASS / PASS |
| -6,11 | A | 44 / 44 | 34165 / 3236 | PASS / PASS |
| -6,12 | B | 19 / 19 | 16180 / 494 | PASS / PASS |
| -6,2 | A | 541 / 541 | 336835 / 8028 | PASS / PASS |
| -6,3 | A | 127 / 127 | 90546 / 4237 | PASS / PASS |
| -6,4 | A | 703 / 703 | 421467 / 9035 | PASS / PASS |
| -6,5 | A | 648 / 648 | 388092 / 7075 | PASS / PASS |
| -6,6 | A | 497 / 497 | 307554 / 7793 | PASS / PASS |
| -6,7 | A | 540 / 540 | 327496 / 8062 | PASS / PASS |
| -6,8 | A | 474 / 474 | 284158 / 8308 | PASS / PASS |
| -6,9 | A | 596 / 596 | 345424 / 8197 | PASS / PASS |
| -7,0 | A | 378 / 378 | 263697 / 1200 | PASS / PASS |
| -7,1 | A | 654 / 654 | 423553 / 12996 | PASS / PASS |
| -7,10 | A | 203 / 203 | 126110 / 3742 | PASS / PASS |
| -7,11 | A | 268 / 268 | 162061 / 5466 | PASS / PASS |
| -7,2 | A | 409 / 409 | 276765 / 3973 | PASS / PASS |
| -7,3 | A | 88 / 88 | 65287 / 6628 | PASS / PASS |
| -7,4 | A | 385 / 385 | 238527 / 7067 | PASS / PASS |
| -7,5 | A | 86 / 86 | 64402 / 4894 | PASS / PASS |
| -7,6 | A | 40 / 40 | 31215 / 3275 | PASS / PASS |
| -7,7 | A | 74 / 74 | 59553 / 3810 | PASS / PASS |
| -7,8 | A | 703 / 703 | 433262 / 12638 | PASS / PASS |
| -7,9 | A | 258 / 258 | 158886 / 3587 | PASS / PASS |
| -8,0 | A | 499 / 499 | 338601 / 8152 | PASS / PASS |
| -8,1 | A | 710 / 710 | 427460 / 6241 | PASS / PASS |
| -8,10 | A | 219 / 219 | 132674 / 2446 | PASS / PASS |
| -8,11 | B | 301 / 301 | 195713 / 6870 | PASS / PASS |
| -8,2 | A | 496 / 496 | 303614 / 9645 | PASS / PASS |
| -8,3 | A | 336 / 336 | 204042 / 5808 | PASS / PASS |
| -8,4 | A | 101 / 101 | 72431 / 3138 | PASS / PASS |
| -8,5 | A | 79 / 79 | 52276 / 2692 | PASS / PASS |
| -8,6 | A | 9 / 9 | 11662 / 4121 | PASS / PASS |
| -8,7 | A | 67 / 67 | 48411 / 2878 | PASS / PASS |
| -8,8 | A | 637 / 637 | 395452 / 8918 | PASS / PASS |
| -8,9 | A | 807 / 807 | 480047 / 11991 | PASS / PASS |
| -9,0 | A | 468 / 468 | 301858 / 7885 | PASS / PASS |
| -9,1 | A | 322 / 322 | 217166 / 18617 | PASS / PASS |
| -9,10 | B | 524 / 524 | 355821 / 11067 | PASS / PASS |
| -9,2 | A | 155 / 155 | 99706 / 2448 | PASS / PASS |
| -9,3 | A | 327 / 327 | 200464 / 5189 | PASS / PASS |
| -9,4 | A | 530 / 530 | 315666 / 7697 | PASS / PASS |
| -9,5 | A | 579 / 579 | 334147 / 7665 | PASS / PASS |
| -9,6 | A | 24 / 24 | 19800 / 3051 | PASS / PASS |
| -9,7 | A | 136 / 136 | 94449 / 3665 | PASS / PASS |
| -9,8 | A | 324 / 324 | 210695 / 8315 | PASS / PASS |
| -9,9 | A | 491 / 491 | 303090 / 14449 | PASS / PASS |

## Cổng mở và phạm vi bàn giao

R1e đọc `content/cityx/ring_a/sw/sector.json` và bốn inventory, nhận
`jobs-out/R1cR/ring_a/sw/cells/**` qua bàn giao Mac rồi kiểm sha256Raw,
hoặc tái sinh từ driver. Chỉ index và inventory nhỏ nằm trong Git.
Đây là buildings-only theo XB8c1; còn thiếu mesh nền/đường/nước/cầu,
traffic/bus registration, gameplay rows và loader/flag runtime.
Bridges giữ `rendered:false`; rows chỉ là candidates. R1e vẫn cần XB8b2,
XD7 approved:true, G0R/G15R, R1h, RING_READY/XB8c1G sau RB1, XH3/XH3_OK.
Chín HOST mix được ghi nguyên, quyết định budget/radius còn thuộc owner.
Không có budget fit hoặc owner approval được suy ra từ dữ liệu này.

## Incidental

Không có incidental edit. Tất cả 10 đường dẫn so với base là Add trong
WRITE_SET; không sửa KNOWLEDGE.md hoặc công cụ chung. Scratch S1/S2 được
xóa sau check; chỉ giữ hash của cây lần 2 trong `run2_hashes.json`.
Có một lượt pilot trước hai lượt chứng nhận; `pilot.log`/`pilot-sector.json`
giữ bằng chứng, payload pilot đã xóa. Hai lượt chứng nhận dùng driver cuối,
partition/scratch mới và chạy tuần tự. BASE worktree được gỡ sau controls.
Không push/deploy/release, cài gói, tải input/asset, gọi API trả phí hoặc dùng
child agent. Regression SRVMAC/Pages có sẵn dùng fixture/stub runner;
không khởi động lại dịch vụ hoặc chạy deploy thật.

## R1c (2026-11-13)

Precondition phải chạy trên module BASE và một owned key thật: compact đo
được chưa chứng minh wire deep-valid. R1aF đã sửa null height/floors trong
đường chung; R1cR giữ nguyên fix đó và không điền dimension trong adapter.
Trên Node này, Worker.resourceLimits 768 bị cờ V8 2048 của parent lấn át,
kể cả bỏ execArgv. Đo heap thật trong handshake trước khi chạy queue; giới
hạn startup cho isolate mới rồi khôi phục cờ giúp giữ đúng ba Worker threads
và main heap cũ. Telemetry ở log, tách khỏi compact để hai lượt tái lập byte.
Literal `ring_a` có thể là zone key nền; kiểm cả diff và đường dẫn dữ liệu
thực, đồng thời công khai mọi match có sẵn thay vì sửa file runtime chỉ đọc.

self_review.md rà TASK 1–6/A0–A6; mọi deliverable gate đạt, lỗi nền/lexical matches được ghi rõ. commit.txt ghi SHA cuối trên nhánh riêng.

STATUS: GO
