# R1dR — làm lại R1d sau R1aF (2026-11-13)

Đủ 146 ô SE / 53,210 record qua hai lượt partition + cells độc lập; cả hai deep-valid, **876 tệp raw/semantic bằng nhau**, inventories bằng nhau. Commit index `hp.ring-a.sector/1` + inventories, driver/tests/docs. Budget chỉ đo, `claim:"none"`, `fits:null`; 11 mix HOST giữ nguyên. Kết quả gate cuối: **GO**.

## SHAs, đầu vào và phạm vi

- Base ghim: `f3e82085b069b901a3d7742479955adc1f848bf2`; chứa R1aF. Không dùng local noibo ref để diff.
- `git merge fix/R1d`: already up to date (ref ở 079a7d6b7). Sau đó `git merge mac/R1d` giữ driver/tests/inventories từ `0241d419620ecf8a5be353880441a94d7ecb9656`; merge parent `0954dca40fcc2dfea23eff602b8d3d5825ba239b`.
- Nhánh `mac/R1dR`; driver SHA-256 `db79c7a54dc4e59de971808a5877de741f82cf1a13925f1d9628df9ccdd25c12`, test SHA-256 `1b247df77407da70726158793228ed8d94eea3b33e323d47ab47e89072c80d76`.
- Sector index SHA-256 `86849125aa0b3bc6214bdae88fa0bc64843a2c53697e4083a5053b4bc9652d08`; 105 shared imported source hashes nằm trong `sources.toolShas`.
- CSV `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, sectors `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`, attached sector/fixture `bc2d072e0b7fe485088f6f36deaf1ebd34fdf0af0606f93158348f83b38d182f`. `inputs.txt` và `requires.json`: 20 source gates PASS, inputs PASS; mọi module shared khớp base. Không đọc hoặc tổng hợp final_gate.log; log gates do host cấp.
- Chỉ ADD theo diff base, WRITE_SET đúng task. Incidental: **không có**. KNOWLEDGE.md chỉ đọc; bài học bên dưới. Không push/deploy/download/install hoặc gọi API trả phí; không có phép đo GPU.
- Results: `/Users/macstudio/hp-world-work/jobs-out/R1dR`; giữ tên repo R1d. Báo cáo này cũng ở `R1d_REPORT.md` và `R1dR_REPORT.md` trong results.

## PRECONDITION và failing-first

`precondition.mjs` so byte shared modules với pinned BASE, chạy partition + BASE `processCell` cho `0,12`: 3 record có `(height,floors)` = `(17.5,5)`, `(3.5,1)`, `(14.7,4)`, deep schema `ok:true`. Wall 32.810 s; evidence `precondition.json`, `precondition.log`. Blocker null cũ đã được R1aF giải quyết.

Test coverage là test đầu tiên: chạy test mới trên detached pinned BASE, driver/index vắng mặt được guard đúng. `base-red.tap` exit 1 với **`R1d missing 146 owned keys`**, không SyntaxError/skip/timeout. Bản cuối giữ assertion coverage và đổi regression null cũ: xác nhận shared path đã resolve dimensions, sau đó cố ý làm hỏng fixture collision + plan để kiểm từ chối; không hạ validator hoặc bỏ dữ liệu.

## Hai lượt độc lập và tài nguyên

Run 1 **396.401 s**, run 2 **460.256 s**. Mỗi lượt whole-ring partition 437.119 input row / 1.632 key, không invalid/duplicate UUID/exact geometry; source A=150.502, B trong 10 km=186.427, eligible=326.764 và RB band=4.734. Spill peak 519.935.166 byte; 146 owned keys gồm 133 A + 13 B, 53,210 source/accepted records. Run 2 khởi động sau run 1, condition thời gian PASS (`run2-admission.json`).

Peak RSS: run 1 **1.987.264 KiB / 2.034.958.336 byte**, run 2 **1.885.920 KiB / 1.931.182.080 byte**. Wall, partition counts, từng key ở `run1.log`, `run2.log`, `run-metrics.json`; label **darwin-adapter: cgroup=process RSS**, không coi là cgroup measurement. Ba worker 768 MiB, main CLI 2048 MiB. `test-focused-final.log` đo heap thật và corruption guard. Shared builder không throw, không key bị bỏ hoặc retype.

`--check` exit 0: deep validate lại cả 292 cell outputs, raw/semantic bằng nhau trên 876 tệp, inventories và index bằng nhau ngoài determinism block. Index chỉ được promote sau check thành công. Run 2 giữ hashes trong `run2-hashes.json`; scratch và cây output 2 được dọn sau bằng chứng.

## Index và inventories

Index/inventory shapes, 146 keys và exact calls: [R1_SE.md](ring/R1_SE.md). Payload ở results `ring_a/se/cells/`: 876 tệp / 69,581,512 byte, ngoài Git. R1e kiểm raw SHA trước nhận hoặc regenerate. Index + inventory commit **1,449,920 byte**, dưới 4 MiB; không inventory >1,5 MiB.

| Inventory | Byte | SHA-256 raw |
|---|---:|---|
| `seams.json` | 275,439 | `7006e4fecc997498c6d3a0f4de20bfe017c09990c9cfa4c354ba9f2ef82a12d4` |
| `graph.json.gz` | 426,799 | `4636b099013b92983156f063346431ff8125d4322e1ffde2719e28c0e7a708ee` |
| `water.json.gz` | 13,069 | `5c8228d074fb965f15e8ca7052858bc79ecfc933bad57f37ee77d70fe0724268` |
| `rows.proposed.json` | 227,390 | `46762007b62b839e2336e6965a6635bc0983f3cd073d2b820af06c2ef141cfd9` |

812 seam (455 cell / 357 radial), 7,992 node, 10,721 edge, 38 bridge layer + `rendered:false`, 77 water polygon / 3 hole, 689 candidate / 16 ineligible có lý do. Các inventory chỉ dùng readRing, giữ IDs/geometry/holes/wetland và bỏ raw tags/names. Không có gameplay row hoặc surface mesh.

## Budget và HOST

Mỗi bộ ba: calls / tris / geometryBytes. Sector p95/max/sum trên đủ 146 ô; index còn lưu maxKeys và mọi ratio p95/max/sum. `claim:"none"`, `fits:null`.

| Tier | p95 | max | sum | p95 / options | p95 / RING_BUDGET.source |
|---|---|---|---|---|---|
| T3 | 5 / 9,781 / 3,505,804 | 6 / 30,486 / 4,471,018 | 594 / 686,569 / 241,200,097 | 1.0000 / 1.2143 / 1.1731 | 1.0000 / 1.2143 / 1.1731 |
| T2 | 5 / 9,781 / 3,505,804 | 6 / 30,486 / 4,471,018 | 594 / 686,569 / 241,200,097 | 1.0000 / 1.2143 / 1.1731 | 1.0000 / 1.2143 / 1.1731 |
| T2M | 4 / 9,652 / 3,491,770 | 5 / 11,701 / 4,197,961 | 512 / 656,527 / 236,871,565 | 1.0000 / 1.2159 / 1.1922 | 1.0000 / 1.2159 / 1.1922 |
| T1 | 4 / 9,652 / 3,491,770 | 5 / 11,701 / 4,197,961 | 512 / 656,527 / 236,871,565 | 1.0000 / 1.2159 / 1.1922 | 1.0000 / 1.2159 / 1.1922 |
| T0 | 1 / 9,534 / 3,461,278 | 1 / 11,627 / 4,181,121 | 146 / 645,906 / 234,066,638 | 1.0000 / 1.2094 / 1.2072 | 1.0000 / 1.2094 / 1.2072 |

`ring_budget --check` candidate/base cùng exit 1 và JSON byte-equivalent (`budget_check_comparison.json`): **base/env** theo A4. Shared fingerprints/ledger/environment evidence đã có cùng lỗi ở pinned BASE; không thay ledgers hoặc budgets để nhận fit.

Mix nguyên compact; không-waived over-cap:

| Loại | Key | Family | Count / n | Share | Waived |
|---|---|---|---:|---:|---|
| HOST | `0,13` | f10_suburban | 186/193 | 0.963731 | false |
| HOST | `1,13` | f10_suburban | 331/346 | 0.956647 | false |
| HOST | `1,7` | tube | 230/269 | 0.855019 | false |
| HOST | `11,7` | f10_suburban | 372/408 | 0.911765 | false |
| HOST | `12,0` | tube | 63/74 | 0.851351 | false |
| HOST | `12,5` | f10_suburban | 407/429 | 0.948718 | false |
| HOST | `13,1` | f10_suburban | 141/165 | 0.854545 | false |
| HOST | `13,2` | f10_suburban | 245/285 | 0.859649 | false |
| HOST | `2,13` | f10_suburban | 316/331 | 0.954683 | false |
| HOST | `2,5` | tube | 380/447 | 0.850112 | false |
| HOST | `8,9` | tube | 52/60 | 0.866667 | false |

## Lệnh và exits

Mọi lệnh dài qua deadline.mjs; thời gian bảng gồm wrapper. Không chạy full suite. Log riêng giữ mọi failure ban đầu. A3: **14 pass / 0 fail / 0 skip** ở cả plain và preload. Named regression: **114 pass / 0 fail / 1 existing skip**, BASE **100 pass / 0 fail / 1 skip** (`test-counts.json`).

| Gate | Exit | Wall | Evidence |
|---|---:|---:|---|
| run1 | 0 | 396.401 s | `run1.log` / `.json` |
| run2 | 0 | 460.256 s | `run2.log` / `.json` |
| check | 0 | 18.377 s | `check.log` / `.json` |
| final | 0 | 2.762 s | `final.log` / `.json` |
| final-plain | 0 | 2.256 s | `final-plain.log` / `.json` |
| budget_check | 1 | 0.160 s | `budget_check.log` / `.json` |
| budget_check_base | 1 | 0.174 s | `budget_check_base.log` / `.json` |
| regression-final | 0 | 8.270 s | `regression-final.log` / `.json` |
| regression-base | 0 | 8.479 s | `regression-base.log` / `.json` |
| brand_check | 0 | 15.796 s | `brand_check.log` / `.json` |
| selected-cli | 1 | 1742.196 s | `selected-cli.log` / `.json` |
| selected-supplement | 0 | 127.622 s | `selected-supplement.log` / `.json` |
| selected-base-root | 1 | 25.479 s | `selected-base-root.log` / `.json` |
| selected-base-v2 | 1 | 237.148 s | `selected-base-v2.log` / `.json` |
| selected-base-pages | 1 | 283.328 s | `selected-base-pages.log` / `.json` |
| fence | 0 | 0.360 s | `fence.log` / `.json` |

```sh
/usr/bin/time -l node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input /Users/macstudio/hp-world-work/macq/jobs/R1dR/incoming/inputs/box-attach/R1d-in --out /Users/macstudio/hp-world-work/jobs-out/R1dR/ring_a/se --scratch /Users/macstudio/hp-world-work/macq/wt/R1dR/.r1dr-s1-u942ufj5
```

```sh
/usr/bin/time -l node --max-old-space-size=2048 tools/data/ring_a_se.mjs --input /Users/macstudio/hp-world-work/macq/jobs/R1dR/incoming/inputs/box-attach/R1d-in --out /Users/macstudio/hp-world-work/macq/wt/R1dR/.r1dr-s2-fz5gsf17/again --scratch /Users/macstudio/hp-world-work/macq/wt/R1dR/.r1dr-s2-fz5gsf17/p
```

```sh
node tools/data/ring_a_se.mjs --check /Users/macstudio/hp-world-work/jobs-out/R1dR/ring_a/se /Users/macstudio/hp-world-work/macq/wt/R1dR/.r1dr-s2-fz5gsf17/again
```

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/ring_a_se.test.mjs
```

```sh
node --test --test-concurrency=1 --test-reporter=tap tests/ring_a_se.test.mjs
```

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_se.test.mjs tests/gfx_xb8c1_regions.test.mjs tests/gfx_xb8c1_scale.test.mjs tests/gfx_xb8c1_budget.test.mjs tests/nx207r_ring_options.test.mjs tests/gfx_xb8b1_schema.test.mjs tests/gfx_xb8b1_contract.test.mjs tests/gfx_xb1r_cellmix.test.mjs tests/ring_prep_common.test.mjs tests/ring_prep_final_data.test.mjs tests/cityx_data.test.mjs tests/qa/nx186_ring_env_probe.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/asset1_brand_grep.test.mjs
```

```sh
node /Users/macstudio/hp-world-work/jobs-out/R1dR/selected-run.mjs cli
```

```sh
node /Users/macstudio/hp-world-work/jobs-out/R1dR/selected-run.mjs supplement
```

## Selector và phân loại regression

**SELECTOR_FULL_SKIPPED**: `tests/fixtures/ring_a_se/sector_input.json` được 48 test đọc (>40). Task cấm full suite; dùng graph/reach/modesOf/stemOf/stemHits/selectTests của selector gốc để lấy đúng hợp per-file trước FULL: **94 tệp**. `selection.json` ghi decision gốc; `selection-targeted.json` ghi closure từng file và lý do. Hai bản selector ở đường host và MAC_ATTACH khớp SHA (`selector_identity.json`). CLI `--base PIN --run --files-from selection-safe-changes.txt` chạy 90 tệp, bốn tệp fixture-only chạy bằng exported `runTests` cùng selector. Full=false cho lệnh restricted, không sửa selector.

```text
TEST_SELECT pass=1179 fail=21 files=90 ms=1740498 skip=14
TEST_SELECT pass=34 fail=0 files=4 ms=127421
```

Phân loại từng failure ở `selector-classification.json` và detached-base logs. Chỉ lỗi có cùng assertion/signature trên pinned BASE được miễn; không miễn failure mới. 21/21 failure cùng tên/assertion, error signature và source bytes trên BASE; newFailures=0.

| File | Failure cases | BASE evidence | Loại |
|---|---:|---|---|
| `tests/cityx_traffic_data.test.mjs` | 2 | `selected-base-root.log` | base/env |
| `tests/fix2fu_watchdog.test.mjs` | 3 | `watchdog-base-bounded.log` | base/env |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 | `selected-base-root.log` | base/env |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 | `selected-base-root.log` | base/env |
| `tests/pages/build_pages.test.mjs` | 2 | `selected-base-pages.log` | base/env |
| `tests/v2/fixtures/nxjc/rendered.test.mjs` | 2 | `selected-base-v2.log` | base/env |
| `tests/v2/i1e_activation.test.mjs` | 1 | `selected-base-v2.log` | base/env |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 | `selected-base-v2.log` | base/env |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 | `selected-base-v2.log` | base/env |

Aggregate hai selector runs (94 tệp):

```text
TEST_SELECT pass=1213 fail=21 files=94 ms=1867919 skip=14
```

Các regression browser có sẵn được gọi headless đúng selection với repo gpulock. Hai case NXJc/NXJcc bị **GPU lock timeout: 3 slots busy** trước launch, không đo được browser/GPU; không đọc hoặc thu hồi lease của job khác. Không có GPU/performance claim, không dùng SwiftShader hoặc D3D11 để thay thế. Gate/test mới chỉ Node. Fixture Linux watchdog thiếu /proc: evidence-only preload dọn đúng descendants có ancestry/cwd đã xác minh trước từng signal và chấm dứt timer teardown sau failure gốc. Không sửa assertions/modules hoặc bỏ test; cùng helper trên candidate/base. Một probe đầu có timeout 60 s được giữ trong `watchdog-base-probe.log`, probe bounded cuối tái hiện ba lỗi /proc trong 1,8 s. `fixture-cleanup.jsonl` giữ mọi proof. Không signal process job khác.

## Fence và bàn giao R1e

`fence_check.json` / `pages_check.json`: js/mapdata.js khớp base, không runtime payload reference, không giao STREET_PLAN_SOURCE_PATHS, Pages `selectFiles(...).files=[]`; mọi ADD nằm WRITE_SET, content ≤4 MiB, fixture khớp attachment. Literal grep `ring_a` có ba dòng zone names trong js/shared/v2/ring_lots.js và zones.js, **giống hệt pinned BASE**, không phải đường payload quadrant. Literal-empty check gốc được giữ ở `fence-initial.log`; check cuối yêu cầu grep khớp base, đường content/cityx/ring_a không được tham chiếu và toàn bộ runtime giữ nguyên. Đây là naming collision có sẵn, không sửa shared v2 để xóa grep. Không cell payload/raw CSV/tags/names trong commit. Scratch/base worktree cleanup có log riêng. `self_review.md` rà TASK 1–6, A0–A6 từng PASS/ngoại lệ có bằng chứng; không REQUIRED FAIL khi GO.

R1e còn cần XB8b2, XD7 approved, G0R/G15R, R1h, RING_READY sau RB1/XB8c1G, XH3/XH3_OK. Ground/road/water/bridge surface builder và nơi xuất bản payload do R1e/R1h/RB1 quyết định. 11 mix HOST và budget fit/radius vẫn mở; không suy Gate C lịch sử thành runtime approval.

## Số lượng từng key

| Key | Source ring | Source records | Accepted | Files | Deep |
|---|---|---:|---:|---:|---|
| `0,10` | A | 59 | 59 | 6 | VALID ×2 |
| `0,11` | A | 81 | 81 | 6 | VALID ×2 |
| `0,12` | A | 3 | 3 | 6 | VALID ×2 |
| `0,13` | B | 193 | 193 | 6 | VALID ×2 |
| `0,3` | A | 573 | 573 | 6 | VALID ×2 |
| `0,4` | A | 991 | 991 | 6 | VALID ×2 |
| `0,5` | A | 556 | 556 | 6 | VALID ×2 |
| `0,6` | A | 238 | 238 | 6 | VALID ×2 |
| `0,7` | A | 656 | 656 | 6 | VALID ×2 |
| `0,8` | A | 589 | 589 | 6 | VALID ×2 |
| `0,9` | A | 108 | 108 | 6 | VALID ×2 |
| `1,10` | A | 43 | 43 | 6 | VALID ×2 |
| `1,11` | A | 153 | 153 | 6 | VALID ×2 |
| `1,12` | A | 5 | 5 | 6 | VALID ×2 |
| `1,13` | B | 346 | 346 | 6 | VALID ×2 |
| `1,2` | A | 2 | 2 | 6 | VALID ×2 |
| `1,3` | A | 685 | 685 | 6 | VALID ×2 |
| `1,4` | A | 724 | 724 | 6 | VALID ×2 |
| `1,5` | A | 451 | 451 | 6 | VALID ×2 |
| `1,6` | A | 566 | 566 | 6 | VALID ×2 |
| `1,7` | A | 269 | 269 | 6 | VALID ×2 |
| `1,8` | A | 112 | 112 | 6 | VALID ×2 |
| `1,9` | A | 156 | 156 | 6 | VALID ×2 |
| `10,0` | A | 282 | 282 | 6 | VALID ×2 |
| `10,1` | A | 529 | 529 | 6 | VALID ×2 |
| `10,2` | A | 485 | 485 | 6 | VALID ×2 |
| `10,3` | A | 195 | 195 | 6 | VALID ×2 |
| `10,4` | A | 484 | 484 | 6 | VALID ×2 |
| `10,5` | A | 798 | 798 | 6 | VALID ×2 |
| `10,6` | A | 559 | 559 | 6 | VALID ×2 |
| `10,7` | A | 298 | 298 | 6 | VALID ×2 |
| `10,8` | B | 79 | 79 | 6 | VALID ×2 |
| `11,0` | A | 239 | 239 | 6 | VALID ×2 |
| `11,1` | A | 534 | 534 | 6 | VALID ×2 |
| `11,2` | A | 602 | 602 | 6 | VALID ×2 |
| `11,3` | A | 385 | 385 | 6 | VALID ×2 |
| `11,4` | A | 572 | 572 | 6 | VALID ×2 |
| `11,5` | A | 549 | 549 | 6 | VALID ×2 |
| `11,6` | A | 448 | 448 | 6 | VALID ×2 |
| `11,7` | B | 408 | 408 | 6 | VALID ×2 |
| `12,0` | A | 74 | 74 | 6 | VALID ×2 |
| `12,1` | A | 376 | 376 | 6 | VALID ×2 |
| `12,2` | A | 410 | 410 | 6 | VALID ×2 |
| `12,3` | A | 629 | 629 | 6 | VALID ×2 |
| `12,4` | A | 646 | 646 | 6 | VALID ×2 |
| `12,5` | B | 429 | 429 | 6 | VALID ×2 |
| `13,0` | B | 2 | 2 | 6 | VALID ×2 |
| `13,1` | B | 165 | 165 | 6 | VALID ×2 |
| `13,2` | B | 285 | 285 | 6 | VALID ×2 |
| `2,1` | A | 1 | 1 | 6 | VALID ×2 |
| `2,10` | A | 77 | 77 | 6 | VALID ×2 |
| `2,11` | A | 54 | 54 | 6 | VALID ×2 |
| `2,12` | A | 18 | 18 | 6 | VALID ×2 |
| `2,13` | B | 331 | 331 | 6 | VALID ×2 |
| `2,2` | A | 77 | 77 | 6 | VALID ×2 |
| `2,3` | A | 626 | 626 | 6 | VALID ×2 |
| `2,4` | A | 343 | 343 | 6 | VALID ×2 |
| `2,5` | A | 447 | 447 | 6 | VALID ×2 |
| `2,6` | A | 618 | 618 | 6 | VALID ×2 |
| `2,7` | A | 142 | 142 | 6 | VALID ×2 |
| `2,8` | A | 48 | 48 | 6 | VALID ×2 |
| `2,9` | A | 48 | 48 | 6 | VALID ×2 |
| `3,0` | A | 76 | 76 | 6 | VALID ×2 |
| `3,1` | A | 778 | 778 | 6 | VALID ×2 |
| `3,10` | A | 242 | 242 | 6 | VALID ×2 |
| `3,11` | A | 155 | 155 | 6 | VALID ×2 |
| `3,12` | A | 203 | 203 | 6 | VALID ×2 |
| `3,2` | A | 391 | 391 | 6 | VALID ×2 |
| `3,3` | A | 622 | 622 | 6 | VALID ×2 |
| `3,4` | A | 477 | 477 | 6 | VALID ×2 |
| `3,5` | A | 518 | 518 | 6 | VALID ×2 |
| `3,6` | A | 344 | 344 | 6 | VALID ×2 |
| `3,7` | A | 36 | 36 | 6 | VALID ×2 |
| `3,8` | A | 95 | 95 | 6 | VALID ×2 |
| `3,9` | A | 255 | 255 | 6 | VALID ×2 |
| `4,0` | A | 206 | 206 | 6 | VALID ×2 |
| `4,1` | A | 740 | 740 | 6 | VALID ×2 |
| `4,10` | A | 158 | 158 | 6 | VALID ×2 |
| `4,11` | A | 135 | 135 | 6 | VALID ×2 |
| `4,12` | A | 92 | 92 | 6 | VALID ×2 |
| `4,2` | A | 936 | 936 | 6 | VALID ×2 |
| `4,3` | A | 794 | 794 | 6 | VALID ×2 |
| `4,4` | A | 474 | 474 | 6 | VALID ×2 |
| `4,5` | A | 598 | 598 | 6 | VALID ×2 |
| `4,6` | A | 684 | 684 | 6 | VALID ×2 |
| `4,7` | A | 94 | 94 | 6 | VALID ×2 |
| `4,8` | A | 220 | 220 | 6 | VALID ×2 |
| `4,9` | A | 340 | 340 | 6 | VALID ×2 |
| `5,0` | A | 704 | 704 | 6 | VALID ×2 |
| `5,1` | A | 486 | 486 | 6 | VALID ×2 |
| `5,10` | A | 5 | 5 | 6 | VALID ×2 |
| `5,11` | A | 5 | 5 | 6 | VALID ×2 |
| `5,12` | B | 18 | 18 | 6 | VALID ×2 |
| `5,2` | A | 204 | 204 | 6 | VALID ×2 |
| `5,3` | A | 437 | 437 | 6 | VALID ×2 |
| `5,4` | A | 703 | 703 | 6 | VALID ×2 |
| `5,5` | A | 614 | 614 | 6 | VALID ×2 |
| `5,6` | A | 837 | 837 | 6 | VALID ×2 |
| `5,7` | A | 556 | 556 | 6 | VALID ×2 |
| `5,8` | A | 206 | 206 | 6 | VALID ×2 |
| `5,9` | A | 7 | 7 | 6 | VALID ×2 |
| `6,0` | A | 464 | 464 | 6 | VALID ×2 |
| `6,1` | A | 66 | 66 | 6 | VALID ×2 |
| `6,10` | A | 6 | 6 | 6 | VALID ×2 |
| `6,11` | A | 19 | 19 | 6 | VALID ×2 |
| `6,2` | A | 257 | 257 | 6 | VALID ×2 |
| `6,3` | A | 99 | 99 | 6 | VALID ×2 |
| `6,4` | A | 313 | 313 | 6 | VALID ×2 |
| `6,5` | A | 603 | 603 | 6 | VALID ×2 |
| `6,6` | A | 706 | 706 | 6 | VALID ×2 |
| `6,7` | A | 572 | 572 | 6 | VALID ×2 |
| `6,8` | A | 421 | 421 | 6 | VALID ×2 |
| `6,9` | A | 69 | 69 | 6 | VALID ×2 |
| `7,0` | A | 816 | 816 | 6 | VALID ×2 |
| `7,1` | A | 676 | 676 | 6 | VALID ×2 |
| `7,10` | A | 7 | 7 | 6 | VALID ×2 |
| `7,11` | B | 47 | 47 | 6 | VALID ×2 |
| `7,2` | A | 499 | 499 | 6 | VALID ×2 |
| `7,3` | A | 416 | 416 | 6 | VALID ×2 |
| `7,4` | A | 353 | 353 | 6 | VALID ×2 |
| `7,5` | A | 675 | 675 | 6 | VALID ×2 |
| `7,6` | A | 924 | 924 | 6 | VALID ×2 |
| `7,7` | A | 675 | 675 | 6 | VALID ×2 |
| `7,8` | A | 414 | 414 | 6 | VALID ×2 |
| `7,9` | A | 50 | 50 | 6 | VALID ×2 |
| `8,0` | A | 715 | 715 | 6 | VALID ×2 |
| `8,1` | A | 859 | 859 | 6 | VALID ×2 |
| `8,10` | B | 7 | 7 | 6 | VALID ×2 |
| `8,2` | A | 466 | 466 | 6 | VALID ×2 |
| `8,3` | A | 804 | 804 | 6 | VALID ×2 |
| `8,4` | A | 669 | 669 | 6 | VALID ×2 |
| `8,5` | A | 324 | 324 | 6 | VALID ×2 |
| `8,6` | A | 592 | 592 | 6 | VALID ×2 |
| `8,7` | A | 351 | 351 | 6 | VALID ×2 |
| `8,8` | A | 105 | 105 | 6 | VALID ×2 |
| `8,9` | A | 60 | 60 | 6 | VALID ×2 |
| `9,0` | A | 611 | 611 | 6 | VALID ×2 |
| `9,1` | A | 639 | 639 | 6 | VALID ×2 |
| `9,2` | A | 634 | 634 | 6 | VALID ×2 |
| `9,3` | A | 314 | 314 | 6 | VALID ×2 |
| `9,4` | A | 670 | 670 | 6 | VALID ×2 |
| `9,5` | A | 446 | 446 | 6 | VALID ×2 |
| `9,6` | A | 253 | 253 | 6 | VALID ×2 |
| `9,7` | A | 182 | 182 | 6 | VALID ×2 |
| `9,8` | A | 56 | 56 | 6 | VALID ×2 |
| `9,9` | B | 10 | 10 | 6 | VALID ×2 |

## R1d (2026-11-13)

R1aF sửa dimensions ở shared path; quadrant job chỉ kiểm base, không tự vá height/floors hoặc nới schema. Giữ test fail-closed bằng fixture corruption sau một output hợp lệ, để test không phụ thuộc lỗi cũ phải còn tồn tại. Chỉ deep validation đủ mọi ô và hai fresh partitions với raw/semantic hashes mới chứng minh deterministic sector. Source fixture riêng vẫn kích FULL bởi census quét thư mục; ghi SELECTOR_FULL_SKIPPED và giữ đúng per-file closure.

STATUS: GO
