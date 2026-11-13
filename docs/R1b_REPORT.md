# R1b — báo cáo dữ liệu vành A góc Đông Bắc (2026-11-13)

GO cho dữ liệu ngoại tuyến: 146/146 ô deep-valid ở cả hai lượt độc lập, 21492 records, raw/semantic hashes và inventories khớp. Chỉ commit index hp.ring-a.sector/1 cùng bốn inventory; payload ô được giữ trong evidence. Budget claim:"none", fits:null.

## SHA, nguồn và phạm vi

- Base ghim trước sửa: `f3e82085b069b901a3d7742479955adc1f848bf2`; branch riêng `mac/R1bFU`. SHA commit cuối ở `$E/commit.txt` sau commit. Diff và baseline đều dùng SHA này.
- CSV SHA256 `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91889960 byte; sectors R0 SHA256 `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Attachment sector SHA256 `ee4b46370e9c1019a093e7158971174a89c33d450155a7acadc42b4732c0fa1c`, fixture bằng byte. Snapshot ghi trong attachment là `2440c54a82c66f7059d8624fe6a51b05bc7630c5`; pin nội dung sectors vẫn khớp.
- Binding APPROACH_R1.md qua MAC_ATTACH; đã đọc CLAUDE.md, KNOWLEDGE.md phần R0a/R0b/CITYX/XB8c1/§8e. Chỉ sector.json, MANIFEST.json, OVERTURE_MANIFEST.json và overture/* là đầu vào. 18 source REQUIRES trên pinned BASE đạt; REQUIRES_NOT của lần tạo driver đã được follow-up thay bằng precondition nội dung.
- Phần thay đổi: năm file dữ liệu NE, bật đủ tám test, cập nhật R1_NE và báo cáo này. Driver đã gộp được dùng nguyên byte; shared code, runtime, mapdata và nguồn STREET_PLAN giữ nguyên. Native arm64, Node v24.22.2; công việc riêng không dùng GPU, cài đặt, network fetch, push, deploy hoặc child agent.

## Precondition và A2

Precondition qua helper của driver và shared code: processCell key 0,-12 tạo 260 building tuples có height hữu hạn, 260 plan có floors nguyên ≥1; deep validateCityxGfx PASS, 0 errors. Chỉ dùng nội dung, không kiểm lịch sử merge. Evidence: precondition.json/log/stderr.

`dl` dưới đây là `node "$E/deadline.mjs"`; E = jobs-out/R1bFU, IN = box-attach/R1b-in qua MAC_ATTACH. Scratch mới trong worktree, ngoài E; các lệnh có deadline và signal guard ancestry/cwd. Không timeout nào cần signal ở các gate riêng đã xong.

`dl 3000 node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$E/ring_a/ne" --scratch "$S1"`

`dl 3000 node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input "$IN" --out "$S2/again" --scratch "$S2/p"`

`dl 600 node tools/data/ring_a_ne.mjs --check "$E/ring_a/ne" "$S2/again"`

| Lượt | Exit | Wall, gồm startup | Maximum RSS (byte, time -l) | Deep-valid | Records |
|---|---:|---:|---:|---:|---:|
| 1 | 0 | 198.429 s | 2557591552 | 146/146 | 21492 |
| 2 | 0 | 286.248 s | 2430107648 | 146/146 | 21492 |

Run 2 chỉ bắt đầu sau run 1 đóng; gate elapsed + run1 wall + 40 phút ≤170 phút PASS (run2-time-gate.json). Đúng ba Worker qua runCellQueue, cấu hình maxOldGenerationSizeMb:768; main heap 2048 MiB. RSS là số đo tiến trình dùng chung bởi các worker threads, không cộng thành peak cây hoặc gọi là cgroup memory. Nhãn resourceEvidence: darwin-adapter: cgroup=process RSS.

Cả hai partition: 437119 dòng, 1632 khóa, eligible 326764 + RB band 4734; A/B CSV 150502/186427; core 21602, bandCsvCoreOwned 3876, spill peak 519935166 byte. R0b ownership: A 150502, B 200749, coreOwned 25478, outside 60390. Không bỏ khóa hoặc record để đạt. --check exit 0: 292 deep validations; 863 file mỗi lượt giống raw và semantic, inventory/index giống nhau trừ block determinism trước khi ghi verified:true.

Payload lượt một: 31649763 byte, gồm main gzip 14112510 và FULL sidecars 822030 byte, tại `$E/ring_a/ne/cells/**`. Lượt hai chỉ giữ sector/inventory/file hashes trong run2-hashes.json; scratch S1/S2 đã được xóa sau kiểm tra.

## Index và inventories

146 khóa gồm 133 A +13 B-border, sourceRing không đổi. Index ghim nguồn/tool import closure, descriptors bytes/raw/semantic, records/sourceRecords, profiles/mix, inventory hashes/locations, budget, hostItems và determinism. Mỗi ô có thư mục riêng; descriptors tương đối với cells/<key>. Năm file tổng 948634 byte, dưới 4 MiB; mọi inventory dưới 1,5 MiB.

| File commit | Byte | SHA256 |
|---|---:|---|
| sector.json | 483811 | `312a40cc7a216cb11a756235e87db449106c786b8f549dc364a32720894f7c22` |
| seams.json | 201383 | `2692d4b5976af041b708ef2d7c1802058a2eba2b63287ca3160613469d846583` |
| graph.json.gz | 185653 | `d591990fa76979a292721ca13183fc9c1085beda4b9441650945c38df8dc53ce` |
| water.json.gz | 28403 | `0e82d9e4ee8aadb45a45ce7c0bfdb0a882e72dc03152d3cbd43829e4ae7a7fd5` |
| rows.proposed.json | 49384 | `7d0cffaabac69868e54e25bab7e1a29211bdf379bc4c201ca9fd6c612c36d459` |

Inventories đọc từ readRing R0, clip theo owned keys và giữ ID/hình học: 520 seam ports (203 radial tại 1600/1750/1850/6000 m); graph 3409 node/4158 edge kèm endpoint ngoài ô; water 225 polygon có holes/wetland; 47 cầu layer giữ nguyên, rendered:false; 149 row candidates có eligibility/rejection reason/sourceRing, candidatesOnly:true. Không đăng ký gameplay hoặc thứ tự tuyến.

## Ngân sách theo tier và HOST

MEASURED trên đủ 146 ô. Triple = calls / tris / geometryBytes. Cả hai reference perCell được giữ riêng trong JSON, kèm ratio p95/max/sum và maxKeys. claim:"none", fits:null, basis:hp.gfx.ring-options/1. Số đo này không mở budget/radius gate.

| Tier | p95 | max | sum | ring_options perCell | RING_BUDGET source.perCell | p95/options |
|---|---|---|---|---|---|---|
| T3 | 5 / 8659 / 3087151 | 6 / 10054 / 3589854 | 514 / 264024 / 94088840 | 5 / 8055 / 2988370 | 5 / 8055 / 2988370 | 1 / 1.074984 / 1.033055 |
| T2 | 5 / 8659 / 3087151 | 6 / 10054 / 3589854 | 514 / 264024 / 94088840 | 5 / 8055 / 2988370 | 5 / 8055 / 2988370 | 1 / 1.074984 / 1.033055 |
| T2M | 4 / 8619 / 3087151 | 6 / 10054 / 3589854 | 433 / 261232 / 93686792 | 4 / 7938 / 2928732 | 4 / 7938 / 2928732 | 1 / 1.08579 / 1.054091 |
| T1 | 4 / 8619 / 3087151 | 6 / 10054 / 3589854 | 433 / 261232 / 93686792 | 4 / 7938 / 2928732 | 4 / 7938 / 2928732 | 1 / 1.08579 / 1.054091 |
| T0 | 1 / 8506 / 3056958 | 1 / 9882 / 3534016 | 133 / 256277 / 92418525 | 1 / 7883 / 2867124 | 1 / 7883 / 2867124 | 1 / 1.079031 / 1.066211 |

`dl 600 node tools/gfx/ring_budget.mjs --check` exit 1; detached pinned BASE exit 1 và JSON giống nguyên byte (budget-compare.json). Đây là ngoại lệ base/env của A4: stale fingerprints và evidence ledger thiếu đã có trên BASE. Không sửa budget/ledger/options.

HOST mix over-cap không waiver, lấy nguyên compact mix, không đổi classification:

| Key | n | Top family | Top share | Small share | Waived |
|---|---:|---|---:|---:|---|
| 0,-14 | 463 | f10_suburban | 0.9697624190064795 | 0.019438444924406047 | false |
| 1,-14 | 144 | f10_suburban | 0.9722222222222222 | 0.020833333333333332 | false |
| 10,-9 | 84 | f10_suburban | 0.9642857142857143 | 0.023809523809523808 | false |
| 11,-8 | 109 | f10_suburban | 0.908256880733945 | 0.03669724770642202 | false |
| 7,-4 | 88 | tube | 0.8522727272727273 | 0.8295454545454546 | false |
| 8,-11 | 70 | f10_suburban | 0.9714285714285714 | 0.02857142857142857 | false |

Index giữ toàn bộ các mix HOST dưới hostItems; quyết định thuộc RB1 → owner → XB8c1G.

## Tests và regression / A3–A5

Test được bật trước khi tạo dữ liệu. Trên detached pinned BASE, cùng test cuối đỏ đúng `R1b missing 146 owned keys`: 3 PASS /5 FAIL /0 skip, không SyntaxError/timeout. Evidence base-detached-red.tap; base-red.tap ghi red trong worktree trước generation. Bốn skip:noIndex và return sớm ở quadrant test đã bị loại.

`dl 600 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs`

`dl 600 node --test --test-concurrency=1 tests/ring_a_ne.test.mjs`

Regression A5 chạy nguyên danh sách 15 file: ring_a_ne, gfx_xb8c1_regions, gfx_xb8c1_scale, gfx_xb8c1_budget, nx207r_ring_options, gfx_xb8b1_schema, gfx_xb8b1_contract, gfx_xb1r_cellmix, ring_prep_common, ring_prep_final_data, cityx_data, qa/nx186_ring_env_probe, e10_hermetic_census, nx225_hermetic_census, asset1_brand_grep. `R0_OV="$IN"` bật input đã cấp, tránh skip R0_OV. Deadline 2400 s; lệnh đầy đủ nằm trong regression.sh.

```sh
node "$E/deadline.mjs" 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs > "$E/regression.tap" 2>&1
```

| Gate / lệnh | Timeout | Exit | Kết quả | Evidence trong E |
|---|---:|---:|---|---|
| A0: source REQUIRES + pins | 60 s | 0 | 18/18 REQUIRES; 4/4 pins; fixture byte-equal | requires.json, inputs.txt, census.txt |
| Precondition processCell 0,-12 | 600 s | 0 | 260 finite heights/floors; deep PASS | precondition.json |
| A2: generation run 1 / run 2 | 3000 s | 0 / 0 | 146/146 deep-valid mỗi lượt | run1.log/stderr, run2.log/stderr, run*-partition.json |
| A2: --check | 600 s | 0 | 292 validations; raw/semantic/inventories/index equal | check.json, run2-hashes.json |
| A3: same final test on detached BASE | 600 s | 1 | Expected red: R1b missing 146 owned keys; 0 skip | base-detached-red.tap |
| A3: final register / plain | 600 s | 0 / 0 | 8/8 PASS mỗi mode; 0 skip | final.tap, final-plain.tap |
| A4: ring_budget --check | 600 s | 1 | base/env; JSON byte-identical pinned BASE | budget_check*.json, budget-compare.json |
| A5: exact named regression | 2400 s | 0 | 109 PASS /0 FAIL /0 skip | regression.sh, regression.tap |
| A5: ci_brand_grep | 300 s | 0 | 0 hits | brand.log |
| A5: selector --json --no-cache | 180 s | 0 | full:false; 84/1669 files | selection.json, selection.log |
| A5: selector --base --run --no-cache | 2400 s | 1 | 1102 PASS /22 raw FAIL /9 skip; 18 base/env +4 source-capture resolved | selector-run.log, selector-parity-summary.json |
| A5: NX111/NX112 targeted replay after unstaging new data | 900 s | 0 | 10 PASS /0 FAIL /0 skip; all four capture checks resolved | server-clean.tap, server-index-state.json |
| A6: write fence + Pages + Provides | 60 s | 0 | 8 allowed paths; 948634 bytes; 0 Pages files; inherited enum parity | fence.json, pages_check.json, data-audit.json |

Selector dùng `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base f3e82085b069b901a3d7742479955adc1f848bf2 --run --no-cache`; bản qua MAC_ATTACH được đối chiếu SHA. Selection JSON và dòng TEST_SELECT được giữ. full=false, 84 tests được chọn trước escalation / 1669 tổng. Không chạy full suite.

```text
TEST_SELECT pass=1102 fail=22 files=84 ms=1441667 skip=9
```

Selector ghi 22 failure events: 18 events tái lập cùng tên/chữ ký lỗi trên detached pinned BASE, và 4 source-capture checks do tệp mới đã staged nhưng chưa tồn tại trong HEAD. Sau khi bỏ stage của năm file dữ liệu, cùng ba file NX111/NX112 chạy lại 10/10 PASS (server-clean.tap), trước commit; không sửa các test/controller này. Không còn failure chưa giải quyết của deliverable. Bằng chứng chuẩn hóa đường dẫn nằm trong selector-parity-summary.json và các *-parity.json; không sửa shared code hay các test đó. FIX2FU giữ fixture/polling handles sau lỗi thiếu /proc: chỉ cleanup PID của chính phiên sau khi kiểm ancestry/cwd; selector-fixture-*-cleanup.json và các replay cleanup logs giữ bằng chứng. Các nhánh GPU/browser opt-in không được bật thêm; selector chạy nguyên các mode đã chọn. Toàn bộ 84 file được chạy trước commit, không full suite.

## Fence, Pages và tự duyệt / A6

`git diff --name-only f3e82085b069b901a3d7742479955adc1f848bf2` cộng untracked được so với WRITE_SET; kết quả trong fence.json. Chỉ tám đường dẫn dự kiến thay đổi, intersection STREET_PLAN_SOURCE_PATHS rỗng; SHA js/mapdata.js bằng BASE. Grep content/cityx/ring_a trong js/index.html/sw.js rỗng; grep rộng ring_a có đúng ba nhãn zone enum V2 giống nguyên byte với BASE (ring_lots.js:81/88, zones.js:13), không có import dữ liệu NE mới. Yêu cầu grep rộng rỗng của spec cũ được ghi là inherited; fence kiểm không thêm match và không đổi runtime. selectFiles(changed,compileRules(tools/pages_manifest.json)).files=[] (pages_check.json). Provides khớp driver/index/seams/doc. Incidental: không có.

self_review.md đối chiếu TASK 1–6 và A0–A6, ghi PASS/FAIL, lệnh và evidence; mọi required FAIL phải giải quyết trước GO. Cây baseline detached đã được xóa sau đối chứng; chỉ commit WRITE_SET trên branch riêng. SHA sau commit và trạng thái sạch nằm ở commit.txt/postcommit-status.txt.

## Cổng mở và giới hạn bàn giao

R1e lấy năm file commit và kéo payload từ `jobs-out/R1bFU/ring_a/ne/cells/**`, kiểm raw/semantic hashes hoặc tái sinh. Các khóa B-border giữ nguyên cho R2. Publication, budget/radius thuộc bước tích hợp; còn XB8b2, XD7 approved:true, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G, XH3 +XH3_OK. Builder chỉ dựng building cells với meshes:{} và alleys:[]; mặt đất/đường/nước/cầu vành chưa có mesh. Gaps của quadrant dữ liệu: không còn required FAIL chưa giải quyết. Không suy chứng nhận hình ảnh/GPU/điện thoại hay runtime từ kết quả Node.

## R1b (2026-11-13)

Sau khi dimension adapter của shared processCell được sửa, precondition một ô thật bắt lỗi null ngay trước generation. Chỉ công nhận toàn quadrant sau hai partition độc lập, deep validation từng ô và kiểm raw/semantic/inventory/index. Bật coverage trước generation giữ regression đỏ vì thiếu dữ liệu trên base; index và inventories nhỏ giúp R1e tái tạo payload mà không đưa dữ liệu trung gian lớn vào lịch sử Git. KNOWLEDGE.md giữ read-only theo WRITE_SET.

## Số lượng từng khóa

| Key | Source | Records | Source records | Payload files | Deep validation cả hai lượt |
|---|---|---:|---:|---:|---|
| 0,-10 | A | 419 | 419 | 6 | PASS |
| 0,-11 | A | 445 | 445 | 6 | PASS |
| 0,-12 | A | 260 | 260 | 6 | PASS |
| 0,-13 | A | 33 | 33 | 6 | PASS |
| 0,-14 | B | 463 | 463 | 6 | PASS |
| 0,-4 | A | 18 | 18 | 6 | PASS |
| 0,-5 | A | 4 | 4 | 6 | PASS |
| 0,-6 | A | 58 | 58 | 6 | PASS |
| 0,-7 | A | 33 | 33 | 6 | PASS |
| 0,-8 | A | 154 | 154 | 6 | PASS |
| 0,-9 | A | 15 | 15 | 6 | PASS |
| 1,-10 | A | 747 | 747 | 6 | PASS |
| 1,-11 | A | 885 | 885 | 6 | PASS |
| 1,-12 | A | 88 | 88 | 6 | PASS |
| 1,-13 | A | 24 | 24 | 6 | PASS |
| 1,-14 | B | 144 | 144 | 6 | PASS |
| 1,-3 | A | 0 | 0 | 5 | PASS |
| 1,-4 | A | 17 | 17 | 6 | PASS |
| 1,-5 | A | 24 | 24 | 6 | PASS |
| 1,-6 | A | 176 | 176 | 6 | PASS |
| 1,-7 | A | 256 | 256 | 6 | PASS |
| 1,-8 | A | 404 | 404 | 6 | PASS |
| 1,-9 | A | 476 | 476 | 6 | PASS |
| 10,-1 | A | 146 | 146 | 6 | PASS |
| 10,-2 | A | 0 | 0 | 5 | PASS |
| 10,-3 | A | 2 | 2 | 6 | PASS |
| 10,-4 | A | 24 | 24 | 6 | PASS |
| 10,-5 | A | 1 | 1 | 6 | PASS |
| 10,-6 | A | 1 | 1 | 6 | PASS |
| 10,-7 | A | 20 | 20 | 6 | PASS |
| 10,-8 | A | 71 | 71 | 6 | PASS |
| 10,-9 | B | 84 | 84 | 6 | PASS |
| 11,-1 | A | 0 | 0 | 5 | PASS |
| 11,-2 | A | 0 | 0 | 5 | PASS |
| 11,-3 | A | 1 | 1 | 6 | PASS |
| 11,-4 | A | 4 | 4 | 6 | PASS |
| 11,-5 | A | 2 | 2 | 6 | PASS |
| 11,-6 | A | 0 | 0 | 5 | PASS |
| 11,-7 | A | 1 | 1 | 6 | PASS |
| 11,-8 | B | 109 | 109 | 6 | PASS |
| 12,-1 | A | 0 | 0 | 5 | PASS |
| 12,-2 | A | 1 | 1 | 6 | PASS |
| 12,-3 | A | 0 | 0 | 5 | PASS |
| 12,-4 | A | 0 | 0 | 5 | PASS |
| 12,-5 | A | 3 | 3 | 6 | PASS |
| 12,-6 | B | 7 | 7 | 6 | PASS |
| 13,-1 | B | 1 | 1 | 6 | PASS |
| 13,-2 | B | 3 | 3 | 6 | PASS |
| 13,-3 | B | 2 | 2 | 6 | PASS |
| 2,-10 | A | 421 | 421 | 6 | PASS |
| 2,-11 | A | 268 | 268 | 6 | PASS |
| 2,-12 | A | 46 | 46 | 6 | PASS |
| 2,-13 | A | 32 | 32 | 6 | PASS |
| 2,-14 | B | 34 | 34 | 6 | PASS |
| 2,-2 | A | 0 | 0 | 5 | PASS |
| 2,-3 | A | 43 | 43 | 6 | PASS |
| 2,-4 | A | 0 | 0 | 5 | PASS |
| 2,-5 | A | 6 | 6 | 6 | PASS |
| 2,-6 | A | 5 | 5 | 6 | PASS |
| 2,-7 | A | 135 | 135 | 6 | PASS |
| 2,-8 | A | 149 | 149 | 6 | PASS |
| 2,-9 | A | 553 | 553 | 6 | PASS |
| 3,-1 | A | 253 | 253 | 6 | PASS |
| 3,-10 | A | 28 | 28 | 6 | PASS |
| 3,-11 | A | 11 | 11 | 6 | PASS |
| 3,-12 | A | 29 | 29 | 6 | PASS |
| 3,-13 | A | 49 | 49 | 6 | PASS |
| 3,-2 | A | 682 | 682 | 6 | PASS |
| 3,-3 | A | 447 | 447 | 6 | PASS |
| 3,-4 | A | 40 | 40 | 6 | PASS |
| 3,-5 | A | 2 | 2 | 6 | PASS |
| 3,-6 | A | 6 | 6 | 6 | PASS |
| 3,-7 | A | 5 | 5 | 6 | PASS |
| 3,-8 | A | 32 | 32 | 6 | PASS |
| 3,-9 | A | 15 | 15 | 6 | PASS |
| 4,-1 | A | 826 | 826 | 6 | PASS |
| 4,-10 | A | 50 | 50 | 6 | PASS |
| 4,-11 | A | 62 | 62 | 6 | PASS |
| 4,-12 | A | 19 | 19 | 6 | PASS |
| 4,-13 | A | 44 | 44 | 6 | PASS |
| 4,-2 | A | 784 | 784 | 6 | PASS |
| 4,-3 | A | 411 | 411 | 6 | PASS |
| 4,-4 | A | 752 | 752 | 6 | PASS |
| 4,-5 | A | 1 | 1 | 6 | PASS |
| 4,-6 | A | 5 | 5 | 6 | PASS |
| 4,-7 | A | 43 | 43 | 6 | PASS |
| 4,-8 | A | 203 | 203 | 6 | PASS |
| 4,-9 | A | 372 | 372 | 6 | PASS |
| 5,-1 | A | 716 | 716 | 6 | PASS |
| 5,-10 | A | 120 | 120 | 6 | PASS |
| 5,-11 | A | 52 | 52 | 6 | PASS |
| 5,-12 | A | 31 | 31 | 6 | PASS |
| 5,-13 | B | 63 | 63 | 6 | PASS |
| 5,-2 | A | 492 | 492 | 6 | PASS |
| 5,-3 | A | 294 | 294 | 6 | PASS |
| 5,-4 | A | 736 | 736 | 6 | PASS |
| 5,-5 | A | 135 | 135 | 6 | PASS |
| 5,-6 | A | 0 | 0 | 5 | PASS |
| 5,-7 | A | 20 | 20 | 6 | PASS |
| 5,-8 | A | 236 | 236 | 6 | PASS |
| 5,-9 | A | 133 | 133 | 6 | PASS |
| 6,-1 | A | 630 | 630 | 6 | PASS |
| 6,-10 | A | 1 | 1 | 6 | PASS |
| 6,-11 | A | 30 | 30 | 6 | PASS |
| 6,-12 | A | 30 | 30 | 6 | PASS |
| 6,-2 | A | 402 | 402 | 6 | PASS |
| 6,-3 | A | 488 | 488 | 6 | PASS |
| 6,-4 | A | 262 | 262 | 6 | PASS |
| 6,-5 | A | 18 | 18 | 6 | PASS |
| 6,-6 | A | 6 | 6 | 6 | PASS |
| 6,-7 | A | 5 | 5 | 6 | PASS |
| 6,-8 | A | 74 | 74 | 6 | PASS |
| 6,-9 | A | 1 | 1 | 6 | PASS |
| 7,-1 | A | 628 | 628 | 6 | PASS |
| 7,-10 | A | 56 | 56 | 6 | PASS |
| 7,-11 | A | 75 | 75 | 6 | PASS |
| 7,-12 | B | 62 | 62 | 6 | PASS |
| 7,-2 | A | 467 | 467 | 6 | PASS |
| 7,-3 | A | 439 | 439 | 6 | PASS |
| 7,-4 | A | 88 | 88 | 6 | PASS |
| 7,-5 | A | 0 | 0 | 5 | PASS |
| 7,-6 | A | 2 | 2 | 6 | PASS |
| 7,-7 | A | 7 | 7 | 6 | PASS |
| 7,-8 | A | 24 | 24 | 6 | PASS |
| 7,-9 | A | 102 | 102 | 6 | PASS |
| 8,-1 | A | 596 | 596 | 6 | PASS |
| 8,-10 | A | 71 | 71 | 6 | PASS |
| 8,-11 | B | 70 | 70 | 6 | PASS |
| 8,-2 | A | 485 | 485 | 6 | PASS |
| 8,-3 | A | 72 | 72 | 6 | PASS |
| 8,-4 | A | 3 | 3 | 6 | PASS |
| 8,-5 | A | 16 | 16 | 6 | PASS |
| 8,-6 | A | 6 | 6 | 6 | PASS |
| 8,-7 | A | 3 | 3 | 6 | PASS |
| 8,-8 | A | 10 | 10 | 6 | PASS |
| 8,-9 | A | 3 | 3 | 6 | PASS |
| 9,-1 | A | 481 | 481 | 6 | PASS |
| 9,-10 | B | 45 | 45 | 6 | PASS |
| 9,-2 | A | 96 | 96 | 6 | PASS |
| 9,-3 | A | 0 | 0 | 5 | PASS |
| 9,-4 | A | 7 | 7 | 6 | PASS |
| 9,-5 | A | 3 | 3 | 6 | PASS |
| 9,-6 | A | 18 | 18 | 6 | PASS |
| 9,-7 | A | 16 | 16 | 6 | PASS |
| 9,-8 | A | 45 | 45 | 6 | PASS |
| 9,-9 | A | 32 | 32 | 6 | PASS |

STATUS: GO
