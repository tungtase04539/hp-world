# RSURF — RSURFBF, 2026-11-14

BASE duy nhất cho mọi diff, đối chứng và selector: 2b652887a1181cf116d774191edc51c94ac9986f. Nhánh mac/RSURFBF; native Apple Silicon/Node, evidence E = /Users/macstudio/hp-world-work/jobs-out/RSURFBF. Làm lại từ BASE sạch, không đọc/dùng relay box/RSURFB. Không push/deploy/release, network fetch, install, child agent hoặc gate browser/GPU riêng. Ring O0 vẫn OFF; không nhận owner approval/runtime fit.

## RSURFR / RSURFRFU được giữ

RSURFR_PORTS: 558/558 ok=558 nullCells=0 kind=surface.mjs#portSurfaceKind

RSURFR giữ class R0 cho port, phục hồi graph roads bị core inventory bỏ, clip primitive từ mọi tile vào cell square, sửa supported-deck cap và tách terrain-water khỏi OSM-water. Kết quả 558/558 được kiểm lại bởi A2 trên nguồn cuối, không dùng số cổng lịch sử thay phép đo mới. portSurfaceKind, tolerance, pack/types và dimensions giữ hợp đồng cũ.

Tile ownership không chứng minh một cell có geometry ở seam; phải lấy primitive từ mọi tile và clip theo cell thật. R0 graph giữ class và các phố bị inventory bỏ vì core coverage. Empty-emission có thể là ray miss tại cap Float32, nên cần xem triangle và lượng tử vị trí trước khi loại cả cell. Terrain-water và OSM-water phải giữ hai cờ riêng; mọi ngoại lệ corridor phải có R0 provenance và số đếm công khai. KNOWLEDGE.md được giữ read-only theo task.

RSURFRFU đã đóng thiếu đầu vào timing full-cell của RSURFR với full p95 18003 ms. RSURFBF cho phép carry chính giá trị này. MAC_ATTACH lần này rỗng: không có CSV/partition để đo full mới; mọi dòng timing bên dưới phân biệt surface đo mới với full được carry.

## RSURFB (2026-11-14)

Nguồn surface trước: b3e9032b954a1adb9d8ea824cb323b182ff6f8bccabb975ee7dfd8be5289ac34; nguồn cuối: fb0802f0b0f5310233599ecadda069b0fe5beb325341b542c7ba315aa0827bdb. Mọi pin RSEAM/R2 và hai surface fixture được kiểm sau thay đổi cuối. expected.json: -1,22=d97f687d4118d63a5e09c3e02d5ab367b02ff8173165e596164bcde3ffb05a1e; 16,4=84ff6496bc103f3020fadc2f0dc7bd9cb60d4706366a7014b2697cdc8ec559dc.

E=(bridge yes, layer>=2) hoặc viaduct; supported <=1 giữ nguyên. Profile whole-R0 cache theo data/height, graph dense + shared node IDs, Dijkstra đến anchor và crossing, clearM=5, maxGrade=.06. E không vào đường thấp, bộ cắt nước của đường thấp, topAt supported hoặc detailContext. Strip marker 98 được phát sau profile supported; road sampler bỏ marker, deck sampler lấy mặt cao nhất. Chỉ dữ liệu suy biến đóng cell với reason degenerate. docs/ring/RSURF.md ghi công thức, sampler và giới hạn hộp xám/cao độ khảo sát/tĩnh không hàng hải.

Finding HIGH đã sửa: source strip nối anchor không-E đi qua surfaceMesh như đường thấp; không mượn vùng phủ E để qua nước. Sau square clip, triangle đường thấp được thử lại tại Float32 cuối vì đỉnh/trung điểm mới có thể chưa được thử trên primitive nguồn. Sáu triangle lỗi ở 3,6/3,7 được tái hiện trong debug-water.log/early-affected.log, rồi audit hai cell bằng 0 trên nguồn cuối; toàn census tiếp tục chạy hết. Footway nối bị inventory bỏ được giữ theo source graph trên OSM-dry, nước OSM thật vẫn clip/bỏ.

### A0–A2: hợp đồng, BASE và failing-first

CLAUDE.md, KNOWLEDGE.md (CITYX/8e), RSURF.md và RSEAM.md đã đọc. requires.json kiểm nội dung git show BASE và merge log ghim cho RSURFRFU, RSEAMRFU, CIFIX72, R2aR, R2bR; mọi requirement PASS. CSV thiếu được ghi rõ và dùng ngoại lệ carry full mà RSURFBF cấp.

Precondition trước sửa: ba tệp A2 có sẵn đạt 39/0/0, exit 0 (pre-tests.tap). Inventory đúng 456 bridge edges: yes/L1=420, yes/L0=7, yes/L2=28, viaduct/L1=1; E=29. Canonical SHA toàn 1316 sector world!=out được đo trên detached BASE bằng ba worker, base_shas.json. Không lấy stale noibo ref làm diff.

Failing-first trên detached BASE: first test giữ nguyên assertion, lỗi chính xác “RSURFB null elevated cells: -1,22;-2,22;16,4”, exit 1; không SyntaxError/MODULE_NOT_FOUND/skip (fails-on-base.tap). Final test cũng được replay trên BASE (final-test-on-base.tap). Fixture hermetic 129905 B R0, đủ mọi row trong halo 60 m và quanh whole E chains của hai key; toàn thư mục dưới 1 MiB. Header tự await register trước mọi repo import động; guard chỉ nhận ERR_MODULE_NOT_FOUND của chính module đích.

A2 đúng bốn tệp, plain node --test --test-concurrency=1: 45 pass / 0 fail / 0 skip, exit 0 (a2-final-plain.tap). Test mới với --import ./tests/net/register.mjs cũng 6/0/0 (elevated-preloaded.tap). Legacy expected.json byte-identical; chỉ test viaduct/layer-2 được sửa trong ring_surface.test.mjs.

### A3: toàn vành và census hoàn tất

RSURFB_CELLS: A=37 nonNull=37/37 unchangedOutsideA=1279/1279 changedOutsideA=0 unsupported=0

| Quadrant | A | Ring A | Ring B | Có surface | Ngoài A giữ SHA |
| --- | ---: | ---: | ---: | ---: | ---: |
| nw | 2 | 2 | 0 | 2/2 | 248/248 |
| ne | 5 | 5 | 0 | 5/5 | 324/324 |
| sw | 6 | 4 | 2 | 6/6 | 323/323 |
| se | 24 | 4 | 20 | 24/24 | 384/384 |

Affected.json có đủ 37 footprint cells: 15 ring A, SW ring B 2 (Đá Đỏ), SE ring B 20. Final-census.log/final-*.json audit lại cả 1316 cell trên nguồn cuối, tất cả non-null, unsupported=[], ordinary-water audit=0. Non-A giữ canonical cell bytes 1279/1279; mười probe pins (gồm -14,10 và các hàng xóm hai key) cũng PASS. Marker census: BASE trong A có 0 vertex gần 98 trong 1e-3; final có 24754. Stacked E/E plan crossings=0; census quan sát 0 top-most overlaps tại crossing. Hợp đồng deck vẫn chỉ trả tầng cao nhất.

RSURFB_CENSUS_COMPLETE {"cells":37,"probes":5413,"boundaries":45,"anchors":37,"crossings":128,"crossingsOutsideA":10,"stacked":0,"maxGrade":0.06000000000003328,"maxDy":0.002538511037443847,"maxAnchorDy":0.0005603973816765695,"clearanceShort":21}

Census kiểm 5413 dense samples, 45 biên với nudge .02 m, 37 anchor có đường nối, 128 crossing whole-chain (trong đó 10 ngoài sector A). Max |dlift/ds|=0.06000000000003328 <= .06+1e-6; max boundary dy=0.002538511037443847 m, max anchor dy=0.0005603973816765695 m, đều trong heightM=.0309765625 m. Đá Đỏ x 893200190 giữ road ở dưới, deck trên và deckTop cùng cao trong tolerance; không clearance-short. Hai crossing Lạch Tray/885742739 ở ngoài sector A vẫn được kiểm và nằm trong exact list whole-chain, không bị bỏ vì giới hạn sector.

Clearance-short chính xác 21 cặp way/crossWay (expected.json khóa ID; census đối chiếu cả profile độc lập và diagnostics). need/got là phần lift, không đổi đường bị cắt hoặc anchor để chữa thiếu khoảng chạy dốc:

| wayId | crossWayId | needM | gotM thấp nhất |
| ---: | ---: | ---: | ---: |
| 384313746 | 885742739 | 4.980 | 3.265667 |
| 384313748 | 885742739 | 4.980 | 3.755273 |
| 384313786 | 384313777 | 5.000 | 4.092926 |
| 384313786 | 743223163 | 5.000 | 2.411922 |
| 384313786 | 1184396848 | 5.000 | 3.786755 |
| 384313788 | 384313777 | 5.000 | 4.283369 |
| 384313788 | 743223163 | 5.000 | 2.591459 |
| 384313788 | 1184396848 | 5.000 | 3.970372 |
| 489509757 | 1525176094 | 5.000 | 3.506691 |
| 489509764 | 1525176087 | 5.000 | 4.902310 |
| 489509764 | 1525176094 | 5.000 | 2.809922 |
| 1237288470 | 1002323176 | 5.020 | 3.264466 |
| 1237288474 | 1219434899 | 5.008 | 3.537104 |
| 1237288475 | 1002323174 | 5.020 | 3.168430 |
| 1237288475 | 1057817501 | 5.020 | 4.238519 |
| 1237288475 | 1096870239 | 5.020 | 4.961362 |
| 1237288475 | 1219434899 | 5.008 | 3.581432 |
| 1343030525 | 1343030524 | 5.000 | 3.162621 |
| 1343030527 | 1343030524 | 5.000 | 3.684036 |
| 1343030527 | 1343030528 | 5.000 | 1.414841 |
| 1414908283 | 1343030528 | 5.000 | 0.403234 |

### A4: timing và determinism

RSURF_MS_PER_CELL surface=537 full=18003 max=18003 n=12 workers=1
RSURF_PEAK_RSS 861.50 MiB (native maxRSS KiB/1024, surface process; full carried)
RSURF_PROJECTION nw=104 ne=183 sw=183 se=262 minutes_2runs_4cpu=19.503/34.318/34.318/49.133
RSURF_DET: PASS dda3bbe108d350ac73666dbb98344c4c415cf0cab0591c172adb6b0ef309639b
RSURFB_ELEVATED_MS -1,22=47 16,4=407

Hai process độc lập, mỗi process 1 worker; cùng 12-key + A canonical SHAs, cùng final source SHA. Timing-run1/run2.json giữ thời gian thô, key, eligible building counts, RSS và digest. Rule: sparsest/median/densest nonempty A/B, hai bridge, hai partial-WORLD B, một empty, A adjacent median. Keys: 6,-10; -2,12; -7,-3; 16,-14; 10,-16; 14,-15; -14,10; -1,22; -16,-16; -15,-16; 11,-16; -2,11. Surface p95 đo mới 536.215/401.172 ms, dòng chính làm tròn lên run chậm hơn. full/max=18003 là carry RSURFRFU được cho phép, không nhận là full mới hoặc rows rỗng. Projection = 1.25 * full_p95 * keys * 2 / 4 / 60000.

### A5: sidecar và R2 chỉ thay SHA

RING_SEAM_REPIN: 4/4 onlySha=true det=c6a6eaf99cbcfea1b4d18099592c57042f21f860a8a06366f3154738eeab615c
RING_B_REPIN: nw,ne

Tool BASE không patch đã từ chối source mới bằng “regenerate sidecars” (seam-drift.log). Không sidecar cell hoặc NW/NE owned key nào giao A. Bốn sidecar giữ base và payload, thay đúng source pin 4 + 153 non-null cell pins = 157 lần. Hai run độc lập --workers 2 tại seam/final1, seam/final2; --check exit 0, cả bốn file mỗi run trùng byte sidecar đã repin.

| Sidecar | Số pin thay | SHA-256 cuối |
| --- | ---: | --- |
| nw.json | 40 | b8040689ad9fa483bb228968490b6b99777c40facaf31b49b0a05e35ccaa342a |
| ne.json | 41 | 260c4f339b6279f5e88628f3b2673246fc8bc2421a2e6cea9ce308c7c6863d65 |
| sw.json | 36 | 9fa735f0bd45faec1c97235a3117a4e23b05140b8e5957bffbe48c6049a64bfa |
| se.json | 40 | 4ee37a17a5373058389ef7c3bbe4ef14f401c81412a6696d6beb35c63fa11a88 |

NW/NE sector/seams repin old surface SHA, old sidecar SHA và các SHA phụ thuộc tới fixpoint (hai lượt), diff chỉ hex 64 ký tự. NW/NE payload unchanged; rows.proposed.json và assertions của hai test giữ nguyên. Repin tests 18/0/0 (ring-b-repin.tap và A2+repin run). Các job NW/NE xây trên surface cũ phải repin tương tự; SW/SE regenerate trong R2cR2/R2dR2. Không giả nhận payload NW/NE đã được tái sinh.

### A6: fences và Pages file-plan parity

Fences.json/fence.diff: forbidden diff exit 0, js/mapdata.js SHA d46ee4661d6eda89176df0f5f1d8015a1a04d9375938c6fe9b23c0d9d61d9fe0 giữ nguyên, không js/server importer. Mọi UI source/config byte-identical: Activities “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1, split fishing/kite và Ring O0 OFF giữ nguyên. Không sửa tool data, text scanner, build_pages hoặc legacy fixture.

BASE: node tools/build_pages.mjs --commit HEAD --out E/pages-base --json, budget 3600 s (>=40 min), đã hoàn tất exit 1 với 50 source-context findings có sẵn; không timeout. Result: cùng lệnh với E/pages-result, budget 3600 s, hoàn tất exit 1; 4387 planned files, added=[], removed=[], findingsSame=true, filePlanParity=true. PlanBuild thật với ngày cố định lưu toàn file plan và errors trong pages-plan-{base,result}.json, so ở pages-parity.json. Refusal 50 findings được liệt kê riêng là base/env; không sửa UI/text gate ngoài WRITE_SET để làm build xanh. Đây là proof file-plan parity, không nhận release build thành công.

### A7: regression được chọn, không full suite

Danh sách regression spec với --import: 215 pass / 0 fail / 1 skip, exit 0 (regression-final.tap). Đối chứng BASE giữ các test cũ xanh, chỉ first regression mới đỏ đúng ba key (regression-base.tap); skip NX78 vì /usr/bin/prlimit vắng trên macOS giống BASE. Brand grep exit 0, 0 content hits (brand.log).

SELECTOR_FULL_SKIPPED: expected.json được 57 test đọc (>40), nhưng spec cấm full suite. Giữ quyết định FULL trong selection.json; dùng chính reach/modes/stem của selector cho từng path đổi, cộng danh sách A7, rồi --files-from selected-tests.txt để --run full=no. Yêu cầu gốc có --base $BASE --run; lệnh chạy có cùng --base và --files-from (tool ghi base=files khi scoped). 129 seed files mở rộng thành 154 selected files, không chạy 1763-file suite. Timeout selector 5400 s; chờ slot 507485 ms là điều kiện Mac, không NO-GO. selection-scoped.json và selection-run.json giữ inventory và lý do.

TEST_SELECT pass=1658 fail=17 files=154 ms=1966701 skip=15

Inherited failures: 15 selected failures in 6 files match pinned BASE by name and full error after checkout-root normalization only; NX20 G5b ARM floating-point (nested failure + parent), NX86 missing prctl, I1e missing /proc, NX07/NX75 Linux supervisor prerequisites, Pages existing source-context refusals. The two NX112 clean-worktree guard failures pass after committing the SHA repins (nx112-clean.jsonl). No unresolved new selected failures.

| File | Tên failure | Mã | BASE/result cùng error |
| --- | --- | --- | --- |
| tests/nx20_hermetic_inputs.test.mjs | g5b | ERR_ASSERTION | same |
| tests/nx20_hermetic_inputs.test.mjs | NX20 defaults consume originals and reject missing/corrupt/version/override inputs in both strict modes | ERR_TEST_FAILURE | same |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 actual original consumer passes inside a three-slot outer environment | ERR_TEST_FAILURE | same |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on failure | ERR_TEST_FAILURE | same |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on abort | ERR_TEST_FAILURE | same |
| tests/nx86_mackit_negative_fixture.test.mjs | NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | ERR_TEST_FAILURE | same |
| tests/v2/i1e_activation.test.mjs | I1e smoke timeout cleans a real detached grandchild before returning | ENOENT | same |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: migration 220 target accepts current catch-up | ERR_TEST_FAILURE | same |
| tests/v2/nx07_migration_scope.test.mjs | NX07 migration scope: G9r migration 240 target accepts current catch-up | ERR_TEST_FAILURE | same |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual NX07 target cancellation drains startup before the next target | ERR_ASSERTION | same |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | ERR_TEST_FAILURE | same |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | ERR_TEST_FAILURE | same |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | ERR_TEST_FAILURE | same |
| tests/pages/build_pages.test.mjs | kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | ERR_ASSERTION | same |
| tests/pages/build_pages.test.mjs | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | ERR_ASSERTION | same |

Chi tiết error và paired events trong inherited-comparison.json và {nx20,nx86,i1e,nx07,nx75}-{base,current}.jsonl. I1e thiếu /proc còn giữ timer sau assertion; chỉ sáu child/grandchild của ba lần chạy (selector/current/BASE) được SIGTERM theo PID cụ thể sau kiểm ps ancestry tới root command của job và lsof cwd thuộc worktree/E. owned-process-inspection.json/owned-fixture-cleanup.jsonl giữ trước mỗi signal; failure gốc được giữ, không sửa assertion/skip/tool. TEST_SELECT_DARWIN_SKIP (nếu có) chỉ là base/env, laptop CI re-run Linux. Selected browser source audit ở selected-browser-census.json: gfx_xb10ardy dùng fixture chromium giả; NX125/NX142 chỉ gọi Chrome headless trong opt-in --gpu/--box-functional, không có trong argv mặc định selector. Không chặn browser test do selector chọn; không có GPU/performance claim.

### A8, bài học và tự duyệt

Changed/untracked chỉ WRITE_SET; pin-only fences, legacy test scope và Provides kiểm trong fences.json/self_review.md. Incidental: none. Không thay KNOWLEDGE.md vì task giữ read-only; bài học được ghi trong RSURF.md: sau square/Float32 clip phải thử lại nước của strip nối, và phải cho census chạy hết qua grade/boundary/anchor/exact-short assertions trước repin nguồn cuối.

Finding MEDIUM: A2 không fail; A6 và A7 chỉ nhận PASS khi có completion và paired evidence ở trên. Finding LOW: báo cáo sinh từ nguồn cuối, một BASE ghim, mọi số đếm lấy từ log của lần này. docs/RSURF_REPORT.md, E/RSURFBF_REPORT.md và E/RSURFB_REPORT.md cùng nội dung. Self-review đọc lại TASK và A0–A8, required FAIL cấm GO.

STATUS: GO
