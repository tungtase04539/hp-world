# R1b — báo cáo vành A góc Đông Bắc (2026-11-13)

NO-GO cho deliverable dữ liệu. Đường processCell/buildCityxGfx đã gộp sinh height/floors null trên dữ liệu thật; deep validation bắt lỗi trước khi ghi index. Đã tái lập trực tiếp bằng module trên detached base, cùng byte payload với lượt một. Không sửa shared code, không điền giá trị thay thế và không công bố index/inventory chưa qua hai lượt kiểm.

## SHA và phạm vi

- Base trước chỉnh sửa: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`; branch riêng `mac/R1b`. Không dùng local noibo làm diff target. SHA commit cuối được lưu ở `$OUT/commit.txt` sau commit.
- CSV SHA256: `32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11`, 91.889.960 byte.
- R0 sectors SHA256: `51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768`.
- Attachment sector SHA256: `ee4b46370e9c1019a093e7158971174a89c33d450155a7acadc42b4732c0fa1c`, 4.886 byte; fixture sao nguyên byte. Snapshot commit ghi trong attachment là `2440c54a82c66f7059d8624fe6a51b05bc7630c5`; SHA sectors vẫn đúng base ghim.
- Binding: APPROACH_R1.md qua MAC_ATTACH; đã đọc CLAUDE.md, KNOWLEDGE.md phần R0a/R0b/CITYX/XB8c1/§8e. Không dùng các attachment box-era đã superseded; không đọc/sinh final_gate.log.
- Thêm driver, fixture/test, tài liệu R1_NE và báo cáo. Không có content/cityx/ring_a/ne được commit. Không runtime, deploy, push, cài đặt, download, API trả phí hoặc child agent. Không có GPU gate riêng cho R1b; browser do selector chọn được chạy headless theo regression scope.

## Kết quả hai lượt và nguyên nhân dừng

| Lượt | Exit | Wall time (time -l) | Maximum resident set size | Partition | Ô deep-valid | Khóa dừng |
|---|---:|---:|---:|---|---:|---|
| 1 | 1 | 33,75 s | 2.277.212.160 byte | Toàn bộ 1.632 khóa | 0/146 | 0,-12 |
| 2 | 1 | 35,43 s | 2.434.187.264 byte | Toàn bộ 1.632 khóa, scratch mới | 0/146 | 0,-12 |

Run 1 bắt đầu 04:11:54 UTC, sau driver; run 2 chỉ bắt đầu sau khi run 1 và đối chứng base đã dừng. Điều kiện thời gian cho lượt hai đạt dư trên 140 phút; không có timeout. Ba worker đã dựng 0,-10 (419 nhà), 0,-11 (445 nhà), 0,-12 (260 nhà); tất cả đều lỗi deep. 143 khóa còn lại không được dispatch sau lỗi. 146 khóa sở hữu có tổng 21.492 record đủ điều kiện theo partition; không đánh đồng con số này với số ô đã đạt.

Lỗi đầu tiên: `0_-12.json.gz TUPLE: building` ×260 và `PLAN: record` ×40. Validator giới hạn 300 lỗi nên 40 không phải tổng plan lỗi. Giải mã kiểm riêng thấy 260/260 building height null, 260/260 plan height null, 260/260 plan floors null. buildCityxGfx trả về bình thường; e.ringFailure không có (ghi null), lỗi được phát hiện ở bước deep validation bắt buộc.

Đối chứng: detached worktree đúng base; gọi trực tiếp processCell({key:'0,-12',rowsDir,contextDir,ringData,workDir,retain:true}), không import driver. Partition được tạo bởi shared code ghim; SHA payload/manifest/cards của đối chứng giống byte với run 1. `base-proof.json`, `base-proof.log`, `partial-payloads.json` lưu bằng chứng. Hash ba ô của run 1 và run 2 cũng giống; đây là đối chứng subset lỗi, không chứng minh deterministic 146 ô.

`--check` exit 1: sector.json không tồn tại, đúng hành vi dừng trước index. Không copy partial output vào content. Payload lỗi lượt một giữ ở `$OUT/ring_a/ne/cells/**` để chẩn đoán, có INCOMPLETE.json; không phải bàn giao cho R1e. Lượt hai chỉ giữ hash sau cleanup.

## Partition và inventories

Partition cả hai lượt: bbox 437119, eligible 326764, rbBand 4734, A 150502, B 186427, core 21602, bandCsvCoreOwned 3876; spill peak 519935166 byte. R0b ownership: A 150502, B 200749, coreOwned 25478, outside 60390. Resource evidence: `darwin-adapter: cgroup=process RSS`; không gọi số này là cgroup memory. `partition-summary.json` ghi đầy đủ.

Inventory preview được chạy riêng bằng sectorInventories + readRing để kiểm logic clip; không được dùng thay inventory sau build thành công: 520 ports (203 radial), 3409 node / 4158 edge, 225 polygon nước (giữ holes/wetland), 47 cầu rendered:false, 149 candidate. Tổng bốn preview file 464823 byte; hash tại `inventory-preview.json`. Không commit preview do A2 chưa đạt.

## Ngân sách theo tier

Chưa có sector p95/max/sum hợp lệ; không suy từ ba ô lỗi. Driver chỉ tổng hợp sau đủ 146 kết quả và luôn ghi `budget:{basis:"hp.gfx.ring-options/1",claim:"none",fits:null,profiles:{…}}`. Cột reference là calls / tris / geometryBytes mỗi ô; không phải cam kết fit.

| Tier | calls p95/max/sum | tris p95/max/sum | geometryBytes p95/max/sum | ring_options perCell | RING_BUDGET source.perCell |
|---|---|---|---|---|---|
| T3 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ | 5 / 8055 / 2988370 | 5 / 8055 / 2988370 |
| T2 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ | 5 / 8055 / 2988370 | 5 / 8055 / 2988370 |
| T2M | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ | 4 / 7938 / 2928732 | 4 / 7938 / 2928732 |
| T1 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ | 4 / 7938 / 2928732 | 4 / 7938 / 2928732 |
| T0 | Chưa đo đủ | Chưa đo đủ | Chưa đo đủ | 1 / 7883 / 2867124 | 1 / 7883 / 2867124 |

Budget check exit 1; detached base exit 1, JSON giống hệt (cmp exit 0): stale fingerprints sources/geometry/upstream/environment/lod và evidence/allocation thiếu. Phân loại `base/env`, không tự nó quyết định NO-GO. Không sửa budget/ledger/options.

HOST: cần upstream XB8c1/XB8b1 giải quyết raw height/floors null ở measureCell/buildCityxGfx rồi chạy lại driver; không có danh sách mix over-cap sector đủ 146 khóa. Driver lấy nguyên các mix có overCap && !waived làm hostItems, không retype policy hay miễn cap. Budget/radius thuộc RB1 → owner → XB8c1G.

## Lệnh và exit

Mọi lệnh dài đi qua `node "$OUT/deadline.mjs" <seconds> <command> …`, detached group có gate PID/cwd trước khi signal; không timeout nào cần signal. Scratch là hai mktemp riêng trong worktree, đã xóa sau khi giữ hash.

| Gate / lệnh | Timeout | Exit / kết quả | Evidence |
|---|---:|---|---|
| bootstrap: git show base REQUIRES/REQUIRES_NOT + SHA + git grep trước edits | 60 s | 0; 20 source checks đạt | requires.json, inputs.txt, census.txt |
| node --max-old-space-size=2048 tools/data/ring_a_ne.mjs --input IN --out OUT/ring_a/ne --scratch S1 | 3000 s | 1 | run1.log |
| Cùng lệnh, --out S2/again --scratch S2/p | 3000 s | 1 | run2.log |
| node tools/data/ring_a_ne.mjs --check OUT/ring_a/ne S2/again | 600 s | 1 | check.json |
| node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ring_a_ne.test.mjs, trước driver | 600 s | 1; đúng R1b missing 146 owned keys, không skip/SyntaxError | base-red.tap |
| Cùng test hiện tại trên detached BASE, driver absent | 600 s | 1; đúng coverage red | base-current-red.tap |
| Test cuối trên branch | 600 s | 1; 3 pass / 5 fail / 0 skip | final.tap |
| node tools/gfx/ring_budget.mjs --check | 600 s | 1, base/env giống BASE | budget_check.json, budget_check.base.json |
| Regression danh sách 15 file A5 | 2400 s | 1; ℹ tests 109; ℹ pass 103; ℹ fail 5; ℹ skipped 1; ℹ todo 0; ℹ duration_ms 10022.495666 | regression.tap |
| node tools/ci_brand_grep.mjs | 300 s | 0 | brand.log |
| test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --json --no-cache | 180 s | 0 | selection.json, selection.log |
| test_select.mjs --base 079a7d6b7b106f66647e370bc1d227f7f7a529a4 --run --no-cache | — | SELECTOR_FULL_SKIPPED theo quy tắc cấm full suite | selection.json |
| unchanged selector.runTests, exact per-file impact set | 2400 s | 1 | selector-run.log, selection.per-file.json |

Regression dùng nguyên danh sách TASK A5: ring_a_ne, gfx_xb8c1_regions, gfx_xb8c1_scale, gfx_xb8c1_budget, nx207r_ring_options, gfx_xb8b1_schema, gfx_xb8b1_contract, gfx_xb1r_cellmix, ring_prep_common, ring_prep_final_data, cityx_data, qa/nx186_ring_env_probe, e10_hermetic_census, nx225_hermetic_census, asset1_brand_grep. Không chạy full suite. 5 lỗi đều là test deliverable mới thiếu index/inventory; các test cũ không lỗi. Skip cũ: attached inputs R0_OV unset; lượt bổ sung có input được ghi ở r0-inputs.tap.

Selector full="tests/fixtures/ring_a_ne/sector_input.json được 46 test dùng (> 40)"; thực thi subset 55/1657, không chạy FULL.

```text
TEST_SELECT_PER_FILE files=55 total=1657
TEST_SELECT_FALLBACK exact affected set; original --base --run would execute prohibited FULL
TEST_SELECT_RUN [root+net (register)] 19 tệp, concurrency=1
TEST_SELECT_RUN [root+net (register)] 1 tệp, concurrency=1
TEST_SELECT_RUN [v2] 17 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 2 tệp, concurrency=mặc định
TEST_SELECT_RUN [other] 16 tệp, concurrency=mặc định
TEST_SELECT_FAILED tests/fix2fu_watchdog.test.mjs
TEST_SELECT_FAILED tests/net/nx79_road_scope_lifetime.test.mjs
TEST_SELECT_FAILED tests/nx38_generator_output.test.mjs
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/qa/nx265_d13_evidence.test.mjs
TEST_SELECT_FAILED tests/ring_a_ne.test.mjs
TEST_SELECT_FAILED tests/v2/i1e_activation.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT pass=733 fail=68 files=55 ms=1325020 skip=10
```

## Regression selector và đối chứng môi trường

SELECTOR_FULL_SKIPPED: tests/fixtures/ring_a_ne/sector_input.json được 46 test dùng (> 40). CLI --base --run nguyên bản sẽ chạy FULL nên không gọi nhánh đó. Dùng nguyên các export reach/modesOf/stemHits của selector để lấy tập ảnh hưởng trước escalation cho từng file; assert số lượng khớp selectedBeforeFull từng file và cả union. Sau đó gọi nguyên runTests cho 55/1657 file. Danh sách và lý do nằm trong selection.per-file.json; không sửa selector hoặc shared code. Hai đường selector Mac/MAC_ATTACH có cùng SHA256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43.

Selector chạy headless hai ca NXJc/NXJcc native origin theo regression scope, dùng gpulock và ANGLE Metal của công cụ hiện có: cả hai PASS; summary.pass=true, 15 real rows, 54 harness state rows trong nxjc/summary.json. Đây không phải chứng nhận GPU hoặc budget của NE.

| Test cũ / ledger | Đối chứng BASE | Phân loại |
|---|---|---|
| FIX2FU watchdog, 3 ca | fix2fu.base.tap: cùng ENOENT scandir /proc, 3 fail | base/env Linux |
| NX86 supervisor, 4 ca | nx86.base.tap: cùng thiếu prctl, 4 fail | base/env Linux |
| NX07 migration target 220/240, 2 ca | nx07.base.tap: cùng requires Linux/proc/prctl | base/env Linux; ca negative bổ sung trong baseline đầu thiếu PGlite, không dùng để phân loại |
| NX75 migration lifetime, 4 ca | nx75.base.tap: 2 pass / 4 fail cùng Linux supervisor / producer readiness | base/env Linux |
| I1e detached-grandchild smoke, 1 ca | i1e-timeout.base.tap: cùng ENOENT /proc và async activity sau test | base/env Linux |
| NX159 cancellation, 2 ca | nx38-cancel.base.tap: cùng signal-ancestry guard và two ready workers | base/env safety harness |
| NX79 lifetime, 1 ca | nx79.base.tap: cùng assertion deliberately live worker; chi tiết guard thay đổi ESRCH/reparent theo timing | host/safety harness, base cũng fail; không gọi chi tiết này là byte-identical |
| Pages plan + login guard, 2 ca | pages-selected.base.tap: cùng 800 / 799 dòng source-context finding; pages-comparison.json | base/env inherited text guard; không sửa các công cụ text |
| NX265 stdin probe | nx265.base.tap: 64 tests, 43 pass / 21 fail EAGAIN; số ca lỗi thay đổi theo timing | host stdin flaky; chỉ các tên trong observedBoth của nx265-comparison.json được đối chứng trực tiếp; không gắn nhãn identical cho các tên còn lại |
| NX106 dynamic tmpdir | preload đã sửa để đọc lại environment; nx106-followup.tap 1 pass / 0 fail | lỗi harness ban đầu đã giải quyết, không phải sửa code repo |
| ring_budget --check | budget_check.base.json = budget_check.json từng byte | base/env ledger |

Raw TEST_SELECT phía trên là kết quả lượt 55 file đầu; followup NX106 không được dùng để sửa số đếm lịch sử. Các fail môi trường/harness giữ nguyên trong log; không suy GO từ số test cũ.

Selector dùng task-local selector-safety.mjs để giữ tmp dưới OUT và xác minh PID descendant + cwd trước signal; đọc authentication homes bị từ chối. Các watchdog Linux cũ có thể throw sau spawn và giữ timer/fixture. Đã dọn các PID riêng đã xác minh, giữ nguyên mọi fail; journal: fixture-cleanup.json, fixture-worker-cleanup.json, fixture-worker-escalation.json, fix2fu.base.cleanup.json, fix2fu.base.escalation.json, i1e-cleanup.json và selector-signals.jsonl. Guard từ chối các PID mất ancestry, không signal theo tên/port/command line hoặc PID chưa xác minh. Không lấy việc dọn fixture làm PASS cho test.

Baseline tái dùng dependency server/node_modules hiện có bằng symlink trong detached worktree, không cài đặt/download. Các ca mới R1b vẫn 3 pass / 5 fail / 0 skip, cả plain node --test và --import register. Lỗi của deliverable là thiếu dữ liệu deep-valid, độc lập các test base/env kể trên.

## Fence / Provides / self-review

A6 được ghi ở fence.json và pages_check.json: only-add WRITE_SET, sha mapdata so base, không js/index.html/sw.js, không giao STREET_PLAN_SOURCE_PATHS, grep ring_a runtime rỗng, Pages selectFiles(added,compileRules(manifest)).files=[]. Tổng content commit 0 byte vì chưa có bộ dữ liệu hợp lệ. Provides driver/doc đạt; Provides sector/seams chưa đạt. Không coi đường dẫn content trống là hoàn thành schema. Xem self_review.md cho PASS/FAIL từng TASK 1–6 và A0–A6; FAIL A2/A3/Provides còn mở nên cấm GO.

Incidental: không có. Mọi sửa đổi nằm trong WRITE_SET; KNOWLEDGE.md read-only.

## Cleanup BASE — hạn chế còn mở

Preflight cleanup phát hiện PID 23741 còn cwd tại BASE tạm, HEAD đúng pin và tracked tree sạch. Đoạn shell không bật fail-fast nên vẫn chạy git worktree remove --force sau preflight exit 1; đây là lỗi điều phối của job. Chỉ worktree BASE riêng trong OUT bị xóa (exit 0), không có thay đổi tracked nào của BASE bị mất; report/evidence và worktree R1b còn nguyên.

Kiểm tra sau đó: PID 23741 vẫn sống, PPID=1, cwd do lsof ghi là đường BASE đã xóa. Không signal PID này vì không xác minh được ancestry hiện tại. base-cleanup-preflight.json, base-cleanup-incident.json và base-cleanup.log lưu bằng chứng. Cleanup idle gate là FAIL còn mở; không báo job sạch process hay GO. Các bước phụ thuộc tiếp theo dùng kiểm tra tuần tự có propagation exit, không tiếp tục sau gate lỗi.

## R1e và khoảng trống

R1e chưa được tiêu thụ dữ liệu NE này. Sau sửa upstream cần hai build độc lập 146 khóa, deep validation, raw/semantic hashes, index/inventory ≤4 MiB, budget aggregates và test xanh trước khi handoff. Các cổng tiếp theo: XB8b2, XD7 approved:true, G0R/G15R, R1h, RING_READY, XH3 + XH3_OK. Chưa có ring ground/road/water/bridge meshes, runtime/loader hoặc gameplay rows trong phạm vi job này.

## R1b (2026-11-13)

Số đo chi phí thành công ở measureCell không chứng minh wire payload đạt schema deep. Dữ liệu Overture thiếu height/floors đi xuyên đường giữ nguyên shared code: geometry có thể dựng từ layout trong khi collision tuple và plan vẫn chứa null. Giữ deep validation thành gate trước index; đối chứng byte trên base giúp phân biệt lỗi upstream với orchestration và ngăn bàn giao index có đủ khóa nhưng payload sai. Lesson chỉ ghi ở báo cáo, không sửa KNOWLEDGE.md.

## Số lượng theo từng khóa

Eligible là số kỳ vọng từ whole-ring partition; built là số record trong payload chẩn đoán, chưa đạt deep.

| Khóa | sourceRing | Eligible | Built | Deep |
|---|---|---:|---:|---|
| 0,-14 | B | 463 | — | Chưa chạy |
| 1,-14 | B | 144 | — | Chưa chạy |
| 2,-14 | B | 34 | — | Chưa chạy |
| 0,-13 | A | 33 | — | Chưa chạy |
| 1,-13 | A | 24 | — | Chưa chạy |
| 2,-13 | A | 32 | — | Chưa chạy |
| 3,-13 | A | 49 | — | Chưa chạy |
| 4,-13 | A | 44 | — | Chưa chạy |
| 5,-13 | B | 63 | — | Chưa chạy |
| 0,-12 | A | 260 | 260 | FAIL |
| 1,-12 | A | 88 | — | Chưa chạy |
| 2,-12 | A | 46 | — | Chưa chạy |
| 3,-12 | A | 29 | — | Chưa chạy |
| 4,-12 | A | 19 | — | Chưa chạy |
| 5,-12 | A | 31 | — | Chưa chạy |
| 6,-12 | A | 30 | — | Chưa chạy |
| 7,-12 | B | 62 | — | Chưa chạy |
| 0,-11 | A | 445 | 445 | FAIL |
| 1,-11 | A | 885 | — | Chưa chạy |
| 2,-11 | A | 268 | — | Chưa chạy |
| 3,-11 | A | 11 | — | Chưa chạy |
| 4,-11 | A | 62 | — | Chưa chạy |
| 5,-11 | A | 52 | — | Chưa chạy |
| 6,-11 | A | 30 | — | Chưa chạy |
| 7,-11 | A | 75 | — | Chưa chạy |
| 8,-11 | B | 70 | — | Chưa chạy |
| 0,-10 | A | 419 | 419 | FAIL |
| 1,-10 | A | 747 | — | Chưa chạy |
| 2,-10 | A | 421 | — | Chưa chạy |
| 3,-10 | A | 28 | — | Chưa chạy |
| 4,-10 | A | 50 | — | Chưa chạy |
| 5,-10 | A | 120 | — | Chưa chạy |
| 6,-10 | A | 1 | — | Chưa chạy |
| 7,-10 | A | 56 | — | Chưa chạy |
| 8,-10 | A | 71 | — | Chưa chạy |
| 9,-10 | B | 45 | — | Chưa chạy |
| 0,-9 | A | 15 | — | Chưa chạy |
| 1,-9 | A | 476 | — | Chưa chạy |
| 2,-9 | A | 553 | — | Chưa chạy |
| 3,-9 | A | 15 | — | Chưa chạy |
| 4,-9 | A | 372 | — | Chưa chạy |
| 5,-9 | A | 133 | — | Chưa chạy |
| 6,-9 | A | 1 | — | Chưa chạy |
| 7,-9 | A | 102 | — | Chưa chạy |
| 8,-9 | A | 3 | — | Chưa chạy |
| 9,-9 | A | 32 | — | Chưa chạy |
| 10,-9 | B | 84 | — | Chưa chạy |
| 0,-8 | A | 154 | — | Chưa chạy |
| 1,-8 | A | 404 | — | Chưa chạy |
| 2,-8 | A | 149 | — | Chưa chạy |
| 3,-8 | A | 32 | — | Chưa chạy |
| 4,-8 | A | 203 | — | Chưa chạy |
| 5,-8 | A | 236 | — | Chưa chạy |
| 6,-8 | A | 74 | — | Chưa chạy |
| 7,-8 | A | 24 | — | Chưa chạy |
| 8,-8 | A | 10 | — | Chưa chạy |
| 9,-8 | A | 45 | — | Chưa chạy |
| 10,-8 | A | 71 | — | Chưa chạy |
| 11,-8 | B | 109 | — | Chưa chạy |
| 0,-7 | A | 33 | — | Chưa chạy |
| 1,-7 | A | 256 | — | Chưa chạy |
| 2,-7 | A | 135 | — | Chưa chạy |
| 3,-7 | A | 5 | — | Chưa chạy |
| 4,-7 | A | 43 | — | Chưa chạy |
| 5,-7 | A | 20 | — | Chưa chạy |
| 6,-7 | A | 5 | — | Chưa chạy |
| 7,-7 | A | 7 | — | Chưa chạy |
| 8,-7 | A | 3 | — | Chưa chạy |
| 9,-7 | A | 16 | — | Chưa chạy |
| 10,-7 | A | 20 | — | Chưa chạy |
| 11,-7 | A | 1 | — | Chưa chạy |
| 0,-6 | A | 58 | — | Chưa chạy |
| 1,-6 | A | 176 | — | Chưa chạy |
| 2,-6 | A | 5 | — | Chưa chạy |
| 3,-6 | A | 6 | — | Chưa chạy |
| 4,-6 | A | 5 | — | Chưa chạy |
| 5,-6 | A | 0 | — | Chưa chạy |
| 6,-6 | A | 6 | — | Chưa chạy |
| 7,-6 | A | 2 | — | Chưa chạy |
| 8,-6 | A | 6 | — | Chưa chạy |
| 9,-6 | A | 18 | — | Chưa chạy |
| 10,-6 | A | 1 | — | Chưa chạy |
| 11,-6 | A | 0 | — | Chưa chạy |
| 12,-6 | B | 7 | — | Chưa chạy |
| 0,-5 | A | 4 | — | Chưa chạy |
| 1,-5 | A | 24 | — | Chưa chạy |
| 2,-5 | A | 6 | — | Chưa chạy |
| 3,-5 | A | 2 | — | Chưa chạy |
| 4,-5 | A | 1 | — | Chưa chạy |
| 5,-5 | A | 135 | — | Chưa chạy |
| 6,-5 | A | 18 | — | Chưa chạy |
| 7,-5 | A | 0 | — | Chưa chạy |
| 8,-5 | A | 16 | — | Chưa chạy |
| 9,-5 | A | 3 | — | Chưa chạy |
| 10,-5 | A | 1 | — | Chưa chạy |
| 11,-5 | A | 2 | — | Chưa chạy |
| 12,-5 | A | 3 | — | Chưa chạy |
| 0,-4 | A | 18 | — | Chưa chạy |
| 1,-4 | A | 17 | — | Chưa chạy |
| 2,-4 | A | 0 | — | Chưa chạy |
| 3,-4 | A | 40 | — | Chưa chạy |
| 4,-4 | A | 752 | — | Chưa chạy |
| 5,-4 | A | 736 | — | Chưa chạy |
| 6,-4 | A | 262 | — | Chưa chạy |
| 7,-4 | A | 88 | — | Chưa chạy |
| 8,-4 | A | 3 | — | Chưa chạy |
| 9,-4 | A | 7 | — | Chưa chạy |
| 10,-4 | A | 24 | — | Chưa chạy |
| 11,-4 | A | 4 | — | Chưa chạy |
| 12,-4 | A | 0 | — | Chưa chạy |
| 1,-3 | A | 0 | — | Chưa chạy |
| 2,-3 | A | 43 | — | Chưa chạy |
| 3,-3 | A | 447 | — | Chưa chạy |
| 4,-3 | A | 411 | — | Chưa chạy |
| 5,-3 | A | 294 | — | Chưa chạy |
| 6,-3 | A | 488 | — | Chưa chạy |
| 7,-3 | A | 439 | — | Chưa chạy |
| 8,-3 | A | 72 | — | Chưa chạy |
| 9,-3 | A | 0 | — | Chưa chạy |
| 10,-3 | A | 2 | — | Chưa chạy |
| 11,-3 | A | 1 | — | Chưa chạy |
| 12,-3 | A | 0 | — | Chưa chạy |
| 13,-3 | B | 2 | — | Chưa chạy |
| 2,-2 | A | 0 | — | Chưa chạy |
| 3,-2 | A | 682 | — | Chưa chạy |
| 4,-2 | A | 784 | — | Chưa chạy |
| 5,-2 | A | 492 | — | Chưa chạy |
| 6,-2 | A | 402 | — | Chưa chạy |
| 7,-2 | A | 467 | — | Chưa chạy |
| 8,-2 | A | 485 | — | Chưa chạy |
| 9,-2 | A | 96 | — | Chưa chạy |
| 10,-2 | A | 0 | — | Chưa chạy |
| 11,-2 | A | 0 | — | Chưa chạy |
| 12,-2 | A | 1 | — | Chưa chạy |
| 13,-2 | B | 3 | — | Chưa chạy |
| 3,-1 | A | 253 | — | Chưa chạy |
| 4,-1 | A | 826 | — | Chưa chạy |
| 5,-1 | A | 716 | — | Chưa chạy |
| 6,-1 | A | 630 | — | Chưa chạy |
| 7,-1 | A | 628 | — | Chưa chạy |
| 8,-1 | A | 596 | — | Chưa chạy |
| 9,-1 | A | 481 | — | Chưa chạy |
| 10,-1 | A | 146 | — | Chưa chạy |
| 11,-1 | A | 0 | — | Chưa chạy |
| 12,-1 | A | 0 | — | Chưa chạy |
| 13,-1 | B | 1 | — | Chưa chạy |

STATUS: NO-GO: XB8c1 sinh height/floors null, 0/146 ô deep-valid; thiếu index/inventory và còn hạn chế cleanup BASE
