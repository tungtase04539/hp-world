# R1d — Vành A góc Đông Nam: báo cáo đợt 2

**NO-GO: chưa có index hoặc bộ 146 ô hợp lệ.** Đường shared đã ghim giữ collision height và plan height/floors bằng `null`; deep schema từ chối cả ba payload đầu. Bản base tách riêng sinh lại `0,12` với SHA payload giống hệt và cùng 13 lỗi. Driver dừng đúng trước khi công nhận dữ liệu; không sửa shared code hay điền chiều cao.

## Mã, nguồn và phạm vi

- Base duy nhất: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`; nhánh `mac/R1d`. Không dùng ref noibo cục bộ làm đích diff. Commit triển khai là commit chứa báo cáo này; SHA sau commit được ghi tại `$E/commit.json`.
- APPROACH_R1 đợt 2 đã đọc trước hướng dẫn repo; CLAUDE.md và KNOWLEDGE.md phần ring/CITYX/§8e đã đọc. Bỏ qua toàn bộ hợp đồng và mô tả box-era đã bị thay thế.
- 20/20 source REQUIRES/REQUIRES_NOT trên `git show BASE:path` đạt (`requires.json`). REQUIRES_LOG do host giữ; không đọc hoặc tạo final_gate.log.
- Native Node 24.22.2 / darwin / arm64; GPU=0, không có GPU/performance claim.
- Chỉ thêm 9 tệp trong WRITE_SET: driver, 4 inventory, test + fixture, tài liệu SE và báo cáo. Không có incidental.
- Không có runtime wiring, loader, ground/road/water/bridge mesh, v2 gameplay rows hoặc combined manifest.

| Đầu vào | SHA-256 |
|---|---|
| ov_ring.csv, 91.889.960 byte | `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11` |
| ov_ring.source.json | `65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9` |
| sector.json / fixture nguyên byte | `bc2d072e0b7fe485088f6f36deaf1ebd34fdf0af0606f93158348f83b38d182f` |
| BASE sectors.json | `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768` |
| OVERTURE_MANIFEST.json | `5a7d19c60e48799f264de469d2596dca051b2ce6c73b1bdaa23fe592190980e9` |

CSV được đối chiếu đồng thời với MANIFEST đính kèm, OVERTURE_MANIFEST, source.sha256 và R0b csvSha. Sector source pin khớp base mặc dù metadata commit lịch sử trong attachment cũ hơn. Không commit CSV, raw tags hay tên. `inputs.txt`, `content-safety.json` giữ bằng chứng.

| Tệp triển khai | SHA-256 |
|---|---|
| `tools/data/ring_a_se.mjs` | `db79c7a54dc4e59de971808a5877de741f82cf1a13925f1d9628df9ccdd25c12` |
| `tests/ring_a_se.test.mjs` | `8005a7442d2bbf0b4c5c3a2097256d64d6149f07cdc407a86ffebcc8def52e13` |
| `tests/fixtures/ring_a_se/sector_input.json` | `bc2d072e0b7fe485088f6f36deaf1ebd34fdf0af0606f93158348f83b38d182f` |

## Sinh ô và chặn hợp đồng

API `buildRingASector({input,out,scratch})`, `verifyInputs`, `quadrantKeys` và CLI đã có. Toàn vành được partition trong Darwin adapter; đúng ba worker riêng đi qua `runCellQueue`, mỗi key có workDir riêng, gọi `processCell(...retain:true)` rồi validator deep. Driver kiểm pin/keys trước generation, không bỏ key; compact loại timing/RSS khỏi dữ liệu ổn định. Khi đạt hết key, code mới sinh index `hp.ring-a.sector/1`, inventory pins và budget block.

```sh
node "$E/deadline.mjs" 3000 node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input "$IN" --out "$E/ring_a/se" --scratch "$S1"
```

- Run 1: exit **1**, wall **25.229 s**; `/usr/bin/time -l` maximum RSS **1.726.218.240 byte**. Partition ghi peakRSSKiB **1.278.368**, RSS tại mẫu **1.339.085.984 byte**.
- Resource evidence: `darwin-adapter: cgroup=process RSS`; tên trường cgroupBytes của adapter là RSS tiến trình trên Mac, không phải đo cgroup. Spill peak **519.935.166 byte**.
- Partition: 437.119 dòng, 0 invalid, 0 duplicate UUID/geometry; A=150.502, B trong 10 km=186.427, RB band=4.734, eligible=326.764. Toàn bộ 146 key SE có **53.210** source record eligible theo partition.
- Ba worker đã phát sinh 3 key / 143 record / 15 tệp / 232.278 byte, nhưng **0 key deep-valid** và **0 record được chấp nhận**. `failed-payload-inventory.json` giữ raw + semantic SHA của các tệp INVALID.
- `0,12`: 3 collision height null, 3 plan height/floors null → 3 TUPLE building, 3 PLAN record, 7 PLAN entry identity. `0,10`: 126 lỗi; `0,11`: 169 lỗi. Shared builder trả về, không throw; e.ringFailure ban đầu là null. Driver cuối gắn ringFailure riêng cho lần validator từ chối (`driver-failure.json`).
- `base-cell-reproduction-result.json`: base processCell tái sinh `0,12` từ cùng partition, raw payload SHA giống candidate; validator base cho đúng cùng lỗi. Đây là reproducer lỗi, không phải run 2 độc lập.
- Run 2 và `--check A B`: **NOT_RUN** sau hard validation failure (`run2.log`, `check-output.json`). Điều kiện thời gian cho run 2 vẫn dư; lý do dừng là dữ liệu không hợp lệ. Không công bố determinism hai lượt, không tạo hoặc commit sector.json giả.
- Lượt 1 chạy trước sửa giới hạn worker cuối. Node kế thừa cờ main 2048 MiB và có thể lấn resourceLimits; driver cuối lọc execArgv, đặt lại default V8 cho isolate mới, giữ heap main hiện hữu. Regression đo thực: main heap limit 2.348.810.240 byte trước/sau; worker heap limit 1.006.632.960 byte, old generation 768 MiB. Đây là sửa ở driver, không chỉnh shared modules; chưa chạy lại toàn generation với driver cuối.

| Key INVALID | Source ring | Record phát sinh | Collision height null | Plan floors null | Lỗi deep |
|---|---|---:|---:|---:|---:|
| 0,10 | A | 59 | 59 | 59 | 126 |
| 0,11 | A | 81 | 81 | 81 | 169 |
| 0,12 | A | 3 | 3 | 3 | 13 |

## Inventory phụ trợ đã kiểm

Bốn inventory lấy bằng `readRing` qua driver `buildInventories`, lọc giao các ô SE và bỏ tên/raw tags. Đã sinh riêng hai lần, so byte và SHA; không dùng phép so này thay hai lượt cell. Các tệp đã commit đủ nhỏ; tổng **942.697 byte**, mỗi tệp <1,5 MiB. Không có external inventory.

| Tệp | Byte trên đĩa | Entry chính | SHA-256 raw |
|---|---:|---:|---|
| `seams.json` | 275439 | 812 | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| `graph.json.gz` | 426799 | 10721 | `4636b099013b92983156f063346431ff8125d4322e1ffde2719e28c0e7a708ee` |
| `water.json.gz` | 13069 | 77 | `5c8228d074fb965f15e8ca7052858bc79ecfc933bad57f37ee77d70fe0724268` |
| `rows.proposed.json` | 227390 | 689 | `46762007b62b839e2336e6965a6635bc0983f3cd073d2b820af06c2ef141cfd9` |

- Seams: 812 = 455 crossing ô + 357 radial tại 1600/1750/1850/6000 m; từ/to key, owner midpoint, edge/node IDs, layer, oneway, bridge và hướng được ghi. R1e ghép bằng ID nguồn và điểm.
- Graph: 7.992 node, 10.721 edge giữ w/s/a/b và hình học nguồn; giữ endpoint ngoài SE để tham chiếu đủ. 38 bridge có layer và `rendered:false`.
- Water: 77 polygon và 3 hole; không có wetland giao SE trong dữ liệu nguồn này, bộ lọc không đổi kind wetland.
- Rows: 689 candidate = 10 market / 548 front / 91 bus stop / 40 destination; 16 stop unsnapped bị đánh ineligible với lý do. Không quota, stop order hay content/v2 edit.
- `inventories` SHA trong sector index chưa hiện diện vì chưa có index được chấp nhận. Ba Provides đạt; Provides sector.json không đạt.

## Bảng chi phí theo tier

**Không có chi phí sector đã được chấp nhận.** `budgetRecord` đã có code và unit test p95/max/sum/ratios với hai nguồn tham chiếu; index budget block chưa được xuất. Semantics cố định `claim:"none", fits:null`. Không suy p95 từ ba ô INVALID, không đổi budget hoặc nhận fit.

| Tier | Reference perCell calls / tris / geometryBytes | Sector p95 | Sector max | Sector sum | Ratios |
|---|---|---|---|---|---|
| T3 | 5 / 8055 / 2988370 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T2 | 5 / 8055 / 2988370 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T2M | 4 / 7938 / 2928732 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T1 | 4 / 7938 / 2928732 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |
| T0 | 1 / 7883 / 2867124 | UNMEASURED | UNMEASURED | UNMEASURED | UNMEASURED |

Reference ring_options perCell khớp RING_BUDGET.source.perCell trong test; không phải số budget mới. `ring_budget --check` exit **1**, 16 lỗi, JSON candidate bằng hệt base, exit base cũng **1** → **base/env** theo ngoại lệ A4; gồm stale fingerprints và whole-ring/environment evidence chưa đủ. Đây không phải lý do duy nhất hoặc lý do chính của NO-GO.

HOST: shared dimension/schema mismatch tại 0,12 (và hai ô đang chạy); R1e cần owner XB8c1/XB8b1 sửa rồi regenerate. Mix over-cap không-waived toàn 146 ô **UNMEASURED**, không tuyên bố không có; driver sẽ ghi từng key thành HOST item, không retype.

## Lệnh, exits và regression

Tất cả lệnh dài đi qua deadline.mjs; không chạy full suite. Base-red được chạy khi tracked HEAD còn đúng BASE, trước khi có driver/index; test import được guard đúng module bị thiếu, không SyntaxError/skip/timeout.

| Gate / lệnh | Exit | Bằng chứng / kết quả |
|---|---:|---|
| A0 source gate + input SHA | 0 | requires.json, inputs.txt |
| A1 git grep BASE tests/** tools/** | 0 | census.txt; có tham chiếu lịch sử ring_a, không có driver SE |
| A2 run1 (lệnh ở trên) | 1 | run1.log/json; key 0,12 bị deep validator từ chối |
| A2 run2; --check A B | NOT_RUN | run2.log; check-output.json |
| A3 base-red root test | 1 | base-red.tap: R1d missing 146 owned keys |
| A3 final --import register --test tests/ring_a_se.test.mjs | 1 | final.tap: tests=14, pass=9, fail=5, skipped=0 |
| Plain node --test tests/ring_a_se.test.mjs | 1 | final-plain.tap: tests=14, pass=9, fail=5, skipped=0 |
| Worker real-heap focused regression | 0 | worker-memory-green.tap; filter-only red ghi trong worker-memory-filter-red.tap |
| A4 node tools/gfx/ring_budget.mjs --check | 1, base 1 | budget_check.json, budget_check_base.json, budget_check_comparison.json: equal=true |
| A5 named 15-file regression đúng task | 1 | regression-final.log/json: tests=115, pass=109, fail=5, skipped=1; 9.709 s |
| Named existing 14 files trên detached BASE | 0 | regression-base.log: tests=101, pass=100, fail=0, skipped=1 |
| A5 node tools/ci_brand_grep.mjs | 0 | brand_check_final.log/exit; 0 hits |
| A5 selector --base PIN --json --no-cache | 0 | selection.json; original full=true |
| A5 per-file dependency closure + runTests, unchanged selector | 1 | selected.log/json; selection-targeted.json |
| A6 fence / Pages | 0 | fence_check.json, pages_check.json |

Named regression command:

```sh
node "$E/deadline.mjs" 2400 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_se.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
```

**SELECTOR_FULL_SKIPPED**: tests/fixtures/ring_a_se/sector_input.json được 46 test dùng (> 40). Full suite bị task cấm; không chạy lệnh --base PIN --run sẽ mở toàn suite. Dùng chính buildGraph/reach/modesOf/stemOf/stemHits/runTests được export từ selector đã đính kèm, lấy hợp dependency/name từng tệp trước bước FULL escalation: **87 tệp**, concurrency=1. Named regression task vẫn chạy riêng. Không sửa selector hay luật chọn.

```text
TEST_SELECT pass=1106 fail=29 files=87 ms=1694889 skip=10
```

Lượt selector bắt đầu trước sửa heap cuối; final 14-test suite (plain và register) cùng named 15-file regression đã chạy lại sau sửa. Danh sách chọn được kiểm lại trước commit; các shared dependency không đổi.

Phân loại 29 fail: **5** assertion R1d thiếu index; **19 base/env** tái hiện trên detached BASE; **4** do new inventory đang staged nhưng chưa có blob trong HEAD; **1** GBRc intermittent, không được miễn. Mười skip thuộc test có sẵn; test mới có 0 skip. `selector-classification.json` ghi đủ bằng chứng.
Base/env: float strict-equality của CITYX traffic (cả file gốc và consumer NX78), /proc của FIX2FU/I1e, thiếu prlimit của NX78, thiếu prctl của NX86, source-text findings trong Pages và missing-history/Linux supervisor ở migration scope/lifetime. Pages có cùng **756** source-context finding giữa candidate và base; giữ nguyên toàn bộ tool/source nằm ngoài WRITE_SET. Các kiểm tra deploy trong test chỉ dùng dry-run + stub_wrangler đã commit; không có tài khoản hoặc triển khai thật.
Bốn failure Git snapshot không phải base/env: NX111 dùng ls-files rồi show HEAD cho file mới; NX112 yêu cầu diff HEAD ở content rỗng. Đã bỏ staging bốn inventory trong lúc kiểm lại, không sửa byte tệp hoặc assertion. Hai case NX112 đã pass trong server-census-recheck.log; hai case NX111 pass trong server-census-untracked.log (exit 0, 4 test pass, 0 skip, wall 299,291 s). Cả bốn failure staging đã được tái kiểm thành công trước khi stage lại để commit; dữ liệu và assertion giữ nguyên.
GBRc có một TypeError missing readiness status trong selector; isolated candidate và base đều pass. Giữ nguyên failure gốc và ghi intermittent/unwaived; không nhận tất cả regression xanh.

FIX2FU và I1e để lại fixture sau lỗi /proc. Chỉ dọn PID đã khởi chạy trong lượt này, xác minh lại chuỗi parent tới selected runner và cwd trong worktree trước từng signal; giữ log fixture-cleanup, fixture-test-cleanup, i1e-fixture-cleanup. Reproducer base có parent-monitor chỉ để giới hạn vòng đời orphan; ba assertion FIX2FU vẫn báo nguyên ENOENT /proc. Không signal tiến trình job khác.

## Fence, Incidental và bàn giao

- js/mapdata.js SHA-256 base/candidate đều `d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0`.
- `git diff --name-only BASE` + untracked chỉ thuộc WRITE_SET; tất cả là ADD. Không js/, index.html, sw.js; git grep ring_a trên runtime rỗng.
- Import STREET_PLAN_SOURCE_PATHS để kiểm giao: rỗng. Shared tools, mapdata, hiện hữu CITYX/GFX/v2 và các góc khác không đổi.
- Pages selectFiles(added, compileRules(manifest)).files = []; refused = []; payload Pages không đổi. Committed content 942.697 byte <4 MiB, không chứa cell payload.
- Incidental: **không có**. KNOWLEDGE.md giữ nguyên, bài học đặt ở báo cáo này.
- R1e: inventory chỉ là phụ trợ. Chưa lấy payload INVALID để tích hợp. Cần merge sửa dimension ở owner shared, chạy hai lượt mới, deep validate đủ 146 key, check mọi raw/semantic SHA và sinh index trước khi nhận Provides.
- Scratch S1/S2 và detached BASE worktree đã được xóa sau khi lưu evidence (`scratch-cleanup.json`, `base-worktree-cleanup.exit`).
- Các cổng tiếp theo còn mở: XB8b2, XD7 approval, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G, XH3/XH3_OK; surface builder và nơi xuất bản payload vẫn do R1e/R1h/RB1. Không tuyên bố Gate C hiện hữu là runtime approval.

## Số lượng từng key

Eligible là số từ whole-ring partition, không phải record được chấp nhận. Dấu — là chưa gọi xong builder cho key; accepted=0 cho mọi key. Tổng eligible **53.210**.

| Key | Ring nguồn | Eligible partition | Phát sinh | Accepted | Deep |
|---|---|---:|---:|---:|---|
| 0,10 | A | 59 | 59 | 0 | INVALID |
| 0,11 | A | 81 | 81 | 0 | INVALID |
| 0,12 | A | 3 | 3 | 0 | INVALID |
| 0,13 | B | 193 | — | 0 | NOT_RUN |
| 0,3 | A | 573 | — | 0 | NOT_RUN |
| 0,4 | A | 991 | — | 0 | NOT_RUN |
| 0,5 | A | 556 | — | 0 | NOT_RUN |
| 0,6 | A | 238 | — | 0 | NOT_RUN |
| 0,7 | A | 656 | — | 0 | NOT_RUN |
| 0,8 | A | 589 | — | 0 | NOT_RUN |
| 0,9 | A | 108 | — | 0 | NOT_RUN |
| 1,10 | A | 43 | — | 0 | NOT_RUN |
| 1,11 | A | 153 | — | 0 | NOT_RUN |
| 1,12 | A | 5 | — | 0 | NOT_RUN |
| 1,13 | B | 346 | — | 0 | NOT_RUN |
| 1,2 | A | 2 | — | 0 | NOT_RUN |
| 1,3 | A | 685 | — | 0 | NOT_RUN |
| 1,4 | A | 724 | — | 0 | NOT_RUN |
| 1,5 | A | 451 | — | 0 | NOT_RUN |
| 1,6 | A | 566 | — | 0 | NOT_RUN |
| 1,7 | A | 269 | — | 0 | NOT_RUN |
| 1,8 | A | 112 | — | 0 | NOT_RUN |
| 1,9 | A | 156 | — | 0 | NOT_RUN |
| 10,0 | A | 282 | — | 0 | NOT_RUN |
| 10,1 | A | 529 | — | 0 | NOT_RUN |
| 10,2 | A | 485 | — | 0 | NOT_RUN |
| 10,3 | A | 195 | — | 0 | NOT_RUN |
| 10,4 | A | 484 | — | 0 | NOT_RUN |
| 10,5 | A | 798 | — | 0 | NOT_RUN |
| 10,6 | A | 559 | — | 0 | NOT_RUN |
| 10,7 | A | 298 | — | 0 | NOT_RUN |
| 10,8 | B | 79 | — | 0 | NOT_RUN |
| 11,0 | A | 239 | — | 0 | NOT_RUN |
| 11,1 | A | 534 | — | 0 | NOT_RUN |
| 11,2 | A | 602 | — | 0 | NOT_RUN |
| 11,3 | A | 385 | — | 0 | NOT_RUN |
| 11,4 | A | 572 | — | 0 | NOT_RUN |
| 11,5 | A | 549 | — | 0 | NOT_RUN |
| 11,6 | A | 448 | — | 0 | NOT_RUN |
| 11,7 | B | 408 | — | 0 | NOT_RUN |
| 12,0 | A | 74 | — | 0 | NOT_RUN |
| 12,1 | A | 376 | — | 0 | NOT_RUN |
| 12,2 | A | 410 | — | 0 | NOT_RUN |
| 12,3 | A | 629 | — | 0 | NOT_RUN |
| 12,4 | A | 646 | — | 0 | NOT_RUN |
| 12,5 | B | 429 | — | 0 | NOT_RUN |
| 13,0 | B | 2 | — | 0 | NOT_RUN |
| 13,1 | B | 165 | — | 0 | NOT_RUN |
| 13,2 | B | 285 | — | 0 | NOT_RUN |
| 2,1 | A | 1 | — | 0 | NOT_RUN |
| 2,10 | A | 77 | — | 0 | NOT_RUN |
| 2,11 | A | 54 | — | 0 | NOT_RUN |
| 2,12 | A | 18 | — | 0 | NOT_RUN |
| 2,13 | B | 331 | — | 0 | NOT_RUN |
| 2,2 | A | 77 | — | 0 | NOT_RUN |
| 2,3 | A | 626 | — | 0 | NOT_RUN |
| 2,4 | A | 343 | — | 0 | NOT_RUN |
| 2,5 | A | 447 | — | 0 | NOT_RUN |
| 2,6 | A | 618 | — | 0 | NOT_RUN |
| 2,7 | A | 142 | — | 0 | NOT_RUN |
| 2,8 | A | 48 | — | 0 | NOT_RUN |
| 2,9 | A | 48 | — | 0 | NOT_RUN |
| 3,0 | A | 76 | — | 0 | NOT_RUN |
| 3,1 | A | 778 | — | 0 | NOT_RUN |
| 3,10 | A | 242 | — | 0 | NOT_RUN |
| 3,11 | A | 155 | — | 0 | NOT_RUN |
| 3,12 | A | 203 | — | 0 | NOT_RUN |
| 3,2 | A | 391 | — | 0 | NOT_RUN |
| 3,3 | A | 622 | — | 0 | NOT_RUN |
| 3,4 | A | 477 | — | 0 | NOT_RUN |
| 3,5 | A | 518 | — | 0 | NOT_RUN |
| 3,6 | A | 344 | — | 0 | NOT_RUN |
| 3,7 | A | 36 | — | 0 | NOT_RUN |
| 3,8 | A | 95 | — | 0 | NOT_RUN |
| 3,9 | A | 255 | — | 0 | NOT_RUN |
| 4,0 | A | 206 | — | 0 | NOT_RUN |
| 4,1 | A | 740 | — | 0 | NOT_RUN |
| 4,10 | A | 158 | — | 0 | NOT_RUN |
| 4,11 | A | 135 | — | 0 | NOT_RUN |
| 4,12 | A | 92 | — | 0 | NOT_RUN |
| 4,2 | A | 936 | — | 0 | NOT_RUN |
| 4,3 | A | 794 | — | 0 | NOT_RUN |
| 4,4 | A | 474 | — | 0 | NOT_RUN |
| 4,5 | A | 598 | — | 0 | NOT_RUN |
| 4,6 | A | 684 | — | 0 | NOT_RUN |
| 4,7 | A | 94 | — | 0 | NOT_RUN |
| 4,8 | A | 220 | — | 0 | NOT_RUN |
| 4,9 | A | 340 | — | 0 | NOT_RUN |
| 5,0 | A | 704 | — | 0 | NOT_RUN |
| 5,1 | A | 486 | — | 0 | NOT_RUN |
| 5,10 | A | 5 | — | 0 | NOT_RUN |
| 5,11 | A | 5 | — | 0 | NOT_RUN |
| 5,12 | B | 18 | — | 0 | NOT_RUN |
| 5,2 | A | 204 | — | 0 | NOT_RUN |
| 5,3 | A | 437 | — | 0 | NOT_RUN |
| 5,4 | A | 703 | — | 0 | NOT_RUN |
| 5,5 | A | 614 | — | 0 | NOT_RUN |
| 5,6 | A | 837 | — | 0 | NOT_RUN |
| 5,7 | A | 556 | — | 0 | NOT_RUN |
| 5,8 | A | 206 | — | 0 | NOT_RUN |
| 5,9 | A | 7 | — | 0 | NOT_RUN |
| 6,0 | A | 464 | — | 0 | NOT_RUN |
| 6,1 | A | 66 | — | 0 | NOT_RUN |
| 6,10 | A | 6 | — | 0 | NOT_RUN |
| 6,11 | A | 19 | — | 0 | NOT_RUN |
| 6,2 | A | 257 | — | 0 | NOT_RUN |
| 6,3 | A | 99 | — | 0 | NOT_RUN |
| 6,4 | A | 313 | — | 0 | NOT_RUN |
| 6,5 | A | 603 | — | 0 | NOT_RUN |
| 6,6 | A | 706 | — | 0 | NOT_RUN |
| 6,7 | A | 572 | — | 0 | NOT_RUN |
| 6,8 | A | 421 | — | 0 | NOT_RUN |
| 6,9 | A | 69 | — | 0 | NOT_RUN |
| 7,0 | A | 816 | — | 0 | NOT_RUN |
| 7,1 | A | 676 | — | 0 | NOT_RUN |
| 7,10 | A | 7 | — | 0 | NOT_RUN |
| 7,11 | B | 47 | — | 0 | NOT_RUN |
| 7,2 | A | 499 | — | 0 | NOT_RUN |
| 7,3 | A | 416 | — | 0 | NOT_RUN |
| 7,4 | A | 353 | — | 0 | NOT_RUN |
| 7,5 | A | 675 | — | 0 | NOT_RUN |
| 7,6 | A | 924 | — | 0 | NOT_RUN |
| 7,7 | A | 675 | — | 0 | NOT_RUN |
| 7,8 | A | 414 | — | 0 | NOT_RUN |
| 7,9 | A | 50 | — | 0 | NOT_RUN |
| 8,0 | A | 715 | — | 0 | NOT_RUN |
| 8,1 | A | 859 | — | 0 | NOT_RUN |
| 8,10 | B | 7 | — | 0 | NOT_RUN |
| 8,2 | A | 466 | — | 0 | NOT_RUN |
| 8,3 | A | 804 | — | 0 | NOT_RUN |
| 8,4 | A | 669 | — | 0 | NOT_RUN |
| 8,5 | A | 324 | — | 0 | NOT_RUN |
| 8,6 | A | 592 | — | 0 | NOT_RUN |
| 8,7 | A | 351 | — | 0 | NOT_RUN |
| 8,8 | A | 105 | — | 0 | NOT_RUN |
| 8,9 | A | 60 | — | 0 | NOT_RUN |
| 9,0 | A | 611 | — | 0 | NOT_RUN |
| 9,1 | A | 639 | — | 0 | NOT_RUN |
| 9,2 | A | 634 | — | 0 | NOT_RUN |
| 9,3 | A | 314 | — | 0 | NOT_RUN |
| 9,4 | A | 670 | — | 0 | NOT_RUN |
| 9,5 | A | 446 | — | 0 | NOT_RUN |
| 9,6 | A | 253 | — | 0 | NOT_RUN |
| 9,7 | A | 182 | — | 0 | NOT_RUN |
| 9,8 | A | 56 | — | 0 | NOT_RUN |
| 9,9 | B | 10 | — | 0 | NOT_RUN |

## R1d (2026-11-13)

Bộ đo có thể tạo buffer và cost hợp lệ cục bộ nhưng vẫn lưu collision height/plan dimensions null từ CSV. Giữ deep validation trên từng payload thực; không suy nghiệm thu từ dòng GFX2 hoặc từ measureFixture có sẵn chiều cao. Không bỏ record hoặc nới schema khi shared contract sai.

Worker resourceLimits cần đo heap thật trong tiến trình có cùng cờ main: Node/V8 có thể giữ global CLI max-old-space-size dù execArgv đã lọc. Fixture nhỏ xác nhận cả main giữ nguyên và worker được chặn. Inventory determinism độc lập không chứng minh cell determinism.

## Khoảng trống bắt buộc

Chưa có sector.json, bộ 146 payload deep-valid, hai lần generation độc lập, cell hashes trong index, hay per-tier sector budget. Năm assertion cuối cố ý còn đỏ đúng các phần thiếu; không skip, không sửa assertion để chấp nhận thiếu dữ liệu. self_review.md liệt kê FAIL; deliverable này chưa đủ điều kiện GO hoặc merge như dữ liệu hoàn chỉnh.

STATUS: NO-GO: shared cell path emits null height/floors; no deep-valid 146-key index or independent double run
