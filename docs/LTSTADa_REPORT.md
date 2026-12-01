# LTSTADa — khán đài Lạch Tray, phần A

Ngày: 2026-11-13. Nhánh: mac/LTSTADa. Base ghim: 11122f1d4be9bf832e9c150bca0ff5c97d86fc29. Code commit: 69bb890f9d91b65a5db33e9b1c78431b8487ce3b. Báo cáo cuối nằm trong commit tài liệu tiếp theo; commit đó không đổi runtime.

Bằng chứng: /Users/macstudio/hp-world-work/jobs-out/LTSTADa. SHA-256 của runtime được ghim tại source-frozen.json; bridges.js = ef8c5d11538d43b72ec7e90c2f4fcb4adc80220c4c1ad4cc9fd6a47a9aac20e0. Hai bản primer test_select có cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. Không dùng ref noibo cục bộ.

Đã dựng bốn khán đài theo OSM, mái W đỏ có công-xôn, các bậc đi và dữ liệu ghế. 12 test mới đạt ở cả plain Node và preload; named regressions đạt 82/82; registry vật liệu đạt 2/2. Native walk đã đi từ cổng tới sân rồi lên, đi ngang, xuống W/E/NW ở cả T3/T1. Chưa đủ điều kiện GO vì các gate bắt buộc được ghi dưới đây.

## Kích thước và cao độ

Nguồn duy nhất cho footprint: stadium_osm.json, OpenStreetMap contributors / ODbL 1.0, Overpass 2026-11-13. SHA256SUMS của cả năm đầu vào đạt. Pitch 242712123: tâm (727.33,627.805), trục dài khoảng 102 m, atan2(dz,dx) khoảng 41.1°, local +Z về W. Các khung của từng khán đài theo cạnh OSM thật; quay Three theo KNOWLEDGE §3.

**Mọi cao độ là ESTIMATES**: OSM không có height/levels. Track giả định y=2.00 m; tường đầu 1.60 m trên track, tread chuẩn .80 m, rise .40 m; phần lẻ cuối trở thành landing, không sinh bậc cao mới quá hẹp. Các đoạn cong dùng fit vòng tròn rồi cắt theo polygon OSM, nên số hàng phủ cả miền bán kính lớn hơn độ dày trung bình 9 m. Mỗi lát không nhất thiết có đủ mọi hàng ở hai mép polygon.

| Stand | OSM / fit, m | Hàng ghế đầy | Cao trên track / world y | yMax | Aisle stairs | Slot .5 m |
|---|---|---:|---:|---:|---:|---:|
| W | 127.46 × 23.81–24.41 | 26 | 11.60 / 13.60 | 13.65 | 7 | 5928 |
| E | 127.6 × 17.76–18.38 | 19 | 8.80 / 10.80 | 10.85 | 7 | 4294 |
| NW | R ngoài 53.70 / trong 44.69 | 13 | 6.40 / 8.40 | 8.45 | 7 | 2020 |
| SE | R ngoài 56.21 / trong 47.21 | 13 | 6.40 / 8.40 | 8.45 | 7 | 2002 |

Hàng ngang ≥1.20 m tại W/E, thêm lối sau; stair rộng 1.40 m, rise ≤.20 m, khoảng cách ≤25 m. Cả hình học và mặt đi được cắt trong vòng stand; khoảng trống góc giữ mở. Mái W phủ khoảng 71% chiều sâu, chỉ tựa cột sau và có truss ở T3; mặt mái trên khoảng y=16.36 m, cột tới y=16.70 m (ước lượng). E/ends không mái. T3 ghế là các dải hộp nối theo hàng, cắt tại aisle, atlas tự vẽ 4 bucket/2 m khớp pitch .50 m; không tạo mesh từng ghế. T1 giữ khối bậc và texture, các flight hẹp vẽ dốc thấp chi tiết trong khi collision vẫn giữ từng riser .20 m. Lan can alpha card ở T3. Ảnh đầu vào không xác nhận floodlight masts nên không suy diễn thêm cột đèn. Biển tên chỉ dùng cổng cũ; tên chính thức đã có trong pages_manifest.json:2243.

## Census và suppress

Raw census trước sửa: census.txt; phân loại toàn bộ deck consumer và inventory: census-classified.md, lm-enumerators.txt. surfaceY/footSurfaceY/yAt/topAt/covers nhận terraces; nearestAt/nearestInfo/segAt/crossesParapet chỉ dùng segment cầu. Chỉ mục HVT riêng giữ nguyên 58,326 triangles. Các truy vấn road-net/claim cũ trước lúc cài plan không bị mở rộng thành đường trên khán đài. NPC/camera dùng bốn lmMasses proc; bowl không có lmSolid. Chỉ tám cột mái dùng lmSolid.

Census tuyến danh nghĩa có 86 mẫu pedestrian thuộc Phố Chu Văn An, OSM 240587987 / edge 213, chạm footprint E trong 11,808 mẫu gần sân. Vehicle lane và named NPC anchor không đi vào stand. Existing traffic footprint look-ahead sẽ nép vào trong hoặc quay đầu; vì vậy cần giữ bốn stand masses khi gỡ fabric. **Điều kiện census tuyệt đối bằng 0 chưa đạt**, không gọi phép tránh vật cản là sửa tuyến OSM. Không sửa road/NPC/traffic data ngoài WRITE_SET.

RB sống ở BASE và chết ở HEAD, kiểm toàn bộ 44,056 bit dead ở T3/T1: **6782, 6785, 7091, 7093, 30025, 30026**; không revival, không kill khác. Năm RB đầu đúng danh sách. Google 30026 tại khoảng (624,622) cũng nằm trong outline 240400266 và bị claim gỡ; đây là chênh lệch thật với danh sách năm-only của task, đã yêu cầu làm rõ nhưng chưa có chấp thuận. Giữ nguyên outline OSM; test mới ghim census sáu thực tế và in rõ discrepancy. Xem site-census.json, rb-live-T3.json, rb-live-T1.json và diagnostic RB_CENSUS trong final.tap. Không có RB ngoài outline bị gỡ.

Suppress duy nhất: dl_svd_khandai150, dl_svd_khandai240 và sáu collider r=10.0. Tâm tính đúng công thức world.js DL12: LT(t,off)=(478+.7586t+.6518off,624+.6518t−.7586off), k=LT(t0+27,26), t0=150/240; dl=−18/0/18 dọc cos/sin atan2(−.6518,.7586). Giá trị đầy đủ trong stadium-metrics.json.

| DL12 block / dl | x | z | r |
|---|---:|---:|---:|
| 150 / -18 | 615.56636514 | 707.91446032 | 10.0 |
| 150 / 0 | 629.21900000 | 719.64500000 | 10.0 |
| 150 / 18 | 642.87163486 | 731.37553968 | 10.0 |
| 240 / -18 | 683.84036514 | 766.57646032 | 10.0 |
| 240 / 0 | 697.49300000 | 778.30700000 | 10.0 |
| 240 / 18 | 711.14563486 | 790.03753968 | 10.0 |

 Cổng dl_svd_cong, fence và collider hàng xóm được giữ; hook fixture xác nhận 2 object/6 circle khi cả sáu tồn tại. Native census riêng (native-suppress-census.json) thấy BASE đã thiếu circle đầu (615.56636514,707.91446032); năm circle còn lại bị HEAD gỡ, không còn survivor ở cả sáu tọa độ. Native built counter vì thế báo colliders=5, objects=2; không gọi đó là sáu removal mới.

## API cho LTSTADb

- js/shared/stand_zones.js: pure data, không imports; Object.freeze([{id,ring,yMax}]) theo đúng bốn way OSM, world metres / 2 decimals. yMax = tread cao nhất +.05.
- k.terrace(spec) thêm plain JSON vào pend.terraces, chuyển local frame/ring/heights sang world; rows straight dùng d0/d1/y, arc dùng r0/r1/y; stairs có khoảng ngang/góc và row list; solidBelow=true.
- installPlan gọi world.decks.addTerrace. yAt giữ STEP_UP=1.2. pushOutBelow(p,r) chỉ đẩy actor có y thấp hơn đáy mặt đi >1.2 ra cạnh footprint cộng bán kính, có clearance góc; main.resolveAll gọi sau các push khác. Player, freeSpot và vehicle đều mang y.
- Module export default {build,suppress,seats,zones}. Ghế declarative {stand,a,b,y,yaw,pitch:.5}; y là **tread top**, yaw hướng vào pitch. Mặt bucket vẽ cao hơn tread .12 m, back tới .50 m; pose/UI thuộc B.
- world.lmProc.seats.svd_lachtray có cùng dữ liệu T3/T1; không tồn tại khi lmproc=off. Plan mang cả terraces và seats qua worker, browser IndexedDB và local/rejected-worker fallback. ctx/list.center dùng area centroid của TARGETS.site khi key không có trong generated LM/LM_CENTROID.

Slot convention của số liệu trên: a+n*.5 dọc a→b với n≤floor(length/.5). Segment cong là chord ngắn, mọi slot được test nằm trên tread, chênh y≤.02 m, cách mép ≥.35 m và không nằm trong aisle. Đây là dữ liệu cho B, chưa thêm seat UI hay pose.

## Ngân sách

| Tier | Đo tris | Trần +5% | Calls đo / trần | Tổng mọi module / hard total |
|---|---:|---:|---:|---:|
| T3 | 14795 | 15535 | 4 / 5 | 296669 / 300000 |
| T1 | 3473 | 3647 | 3 / 5 | 128614 / 130000 |

Tổng đã bao gồm 20 registration (cả opt-in). Cộng ledger hai flame trees khi bật school: T3 298,781 /300,000; T1 129,738 /130,000. Không tăng LM_TOTAL_BUDGETS hay trần cũ. lm_check không cần margin >15; max footprint distance được ghi trong lmcheck.json. Mỗi world mặc định có 15 module active; năm opt-in cũ giữ nguyên.

## A0–A6 và bằng chứng

| Gate | Kết quả | Lệnh / bằng chứng |
|---|---|---|
| A0 contracts/attach | PASS | requires.json:13/13; attach_check.txt:5/5; CLAUDE + KNOWLEDGE §3/§5b đã đọc |
| A1 census | FAIL strict | census.txt, census-classified.md, site-census.json; Chu Văn An touches E; extra RB30026 |
| A2 base-red | PASS, expected exit 1 | base-red.tap và base-red-final.tap: duy nhất “LTSTADa W stand top row not walkable: -Infinity”; không import/syntax error/skip |
| A2 final | PASS exit 0 | dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/ltstada_stadium.test.mjs; final.tap 12/12; final-plain.tap 18/18 (12 stadium +6 M2L5) |
| A3 | PASS exit 0 | lmcheck.json, lmcheck-all.json; a11/nx142 trong regression-final.tap; tổng giữ hard limits |
| A4 native | PARTIAL / required FAIL remains | live.json, live-final-profiles.json, walk-log.json; BASE/HEAD T3/T1 aerial + pitch-W/E/NW/SE PNG; M5 Ultra ANGLE Metal; actual walk T3/T1 và moto T3 pass |
| A4 worker/cache | PASS | cold/warm browser plan SHA 3a28a2104127d7cf62965ec5826f204cf3e26886b766b573bf0bb51ec925fc76, 15 IDB hits; fallback Node fixture both tiers; visual-final-plan-parity.json shows final UV/roof edits left all terrace/seat data unchanged |
| A4 off | T1 PASS; T3 not bit-exact | off-parity.json: T1 zero pixel diff and identical dead bits / no seats / no terraces. T3 raw 2,914/1,024,000 pixels differ; fixed-clock head control 24, BASE self-control 3,281. Functional data identical, do not certify T3 bit-parity |
| A4 console | FAIL raw, base/env assets | Boot 7 shared 404 errors on BASE/HEAD; subsequent missing audio/GLB retries. No stadium/worker exception. Missing assets not synthesized or downloaded |
| A5 named | PASS | regression-final.tap 82/82; final-verified.tap 102/102 (12 new +82 named +6 M2L5 +2 material census); nx112-postcommit.tap 6/6; xb9-registration.tap 2/2; M2L5 snapshot plain/preload 6/6 |
| A5 source/CLAUDE | mixed | brand exit0, VI/EN JS exit0 with same 9,071 baseline findings, content exit0; waterbfs exit0 5/5. diag/tour raw exit1 vì missing checkout assets, lặp trên BASE dưới Metal (base-diag-final.log, base-tour-final.log, base-native-gates.json); invariant diag đều zero. Các lần chờ GPU timeout cũ vẫn giữ log |
| A5 selector | FAIL / coverage results below | Full suite skipped by explicit user exception. Only selected files run; selected browser tests run headless as selected. Base/env failures separated from new source/registry failures |
| A6 | PASS scope/provides; commit recorded above | provides.json 7/7, scope.json 17 files / 9 incidental data rows, self_review.md; explicit allowlisted staging; runtime source fingerprint frozen |

Initial native harness tried a blocked outside-fabric gate approach and hit the Mac gpulock CLI’s default 300-second command cap. Those partial attempts stay in live.json. The subsequent real-collider route succeeds in ~102 seconds per tier. Last visual edits corrected bucket texture repetition to .50 m and closed the roof underside (+2 tris per tier); inverse source hash and exact Node terrace/seat arrays are proven in visual-final-plan-parity.json, Arc/side boundary walls are cut at aisle limits and follow entrance heights; clipped risers use their actual front edges. The raycast regression covers all 28 aisle mouths at torso height (T3 and T1); arc-wall-red.tap/arc-wall-green.tap/aisle-t1.tap retain its witness. arc-wall-plan-parity.json proves unchanged walking/seat arrays. Final native profile capture/cache proof is in live-final-profiles.json. Native captures are technical evidence; visual acceptance belongs to the owner.

### TEST_SELECT

The unchanged primer selected FULL because the new hook fixture is reached by 49 census tests (>40). **SELECTOR_FULL_SKIPPED**: task forbids the full suite, so exported reach/modes/name selection was applied independently to each changed file and unioned with the named regressions. The same primer runTests executes those files with serial shared-host concurrency. Both primer paths have identical bytes. Direct CLI --run was skipped because its FULL decision would violate the task; the unchanged exported runTests is used for the authorized per-file union. Selection JSONs and bounded runner source are retained under E. Final reconcile: selection-reconciled.json, 714/1694, full=false, additional=0.

Initial run (Mac-only leaked-handle fixtures / 2400 s cap):
TEST_SELECT_INFO base=11122f1d4be9bf832e9c150bca0ff5c97d86fc29 changed=14 selected=700/1694 full=no (bounded task override)
TEST_SELECT_RUN [root+net (register)] 203 tệp, concurrency=1
TEST_SELECT_RUN [root+net (register)] 1 tệp, concurrency=1
TEST_SELECT_RUN [v2] 178 tệp, concurrency=1

Supplement for the three material registration rows:
TEST_SELECT_INFO base=11122f1d4be9bf832e9c150bca0ff5c97d86fc29 selected=714/1694 full=no supplementary=14
TEST_SELECT_RUN [root+net (register)] 11 tệp, concurrency=1
TEST_SELECT_RUN [other] 3 tệp, concurrency=1
TEST_SELECT pass=155 fail=0 files=14 ms=42481

Continuation from the interrupted v2 file (no file before it dropped from coverage; it reached its own 2400-second cap during server/i1b_mixed):
TEST_SELECT_INFO base=11122f1d4be9bf832e9c150bca0ff5c97d86fc29 remaining=412 full=no
TEST_SELECT_RUN [v2] 94 tệp, concurrency=1
TEST_SELECT_RUN [pages+wave7+mapdata] 17 tệp, concurrency=1
TEST_SELECT_RUN [other] 60 tệp, concurrency=1
TEST_SELECT_RUN [server] 241 tệp, concurrency=1

Final server continuation:
TEST_SELECT_INFO base=11122f1d4be9bf832e9c150bca0ff5c97d86fc29 remaining=159 full=no resume=server/test/i1b_mixed.test.js
TEST_SELECT_RUN [server] 159 tệp, concurrency=1
TEST_SELECT_FAILED server/test/i1e_internal.test.js
TEST_SELECT_FAILED server/test/nx112_u18_cohort.test.js
TEST_SELECT_FAILED server/test/nx140_gateway_seq_fuzz.test.js
TEST_SELECT pass=1634 fail=5 files=159 ms=2158253 skip=4

Current union comes from selection-reconciled.json (same 714 files as selection-bounded-final.json); later report/snapshot-only additions are checked by selection-current.json and focused runs. Original run attempted root 203 + serial1 + first84 v2 files including i1e; first continuation attempted its v2/pages/other groups plus 82 completed server files; final continuation starts at server/test/i1b_mixed.test.js and covers the remaining 159 server files; supplement covers 14 additional unique files. Full suite never run.

### New failures versus base/env

CITYX committed traffic sidecar validates source bytes, including bridges.js. Required terrace APIs change that SHA; tests/cityx_traffic_data and its NX78/NX86 consumers therefore encounter new provenance failures. content/cityx/traffic.json.gz is outside WRITE_SET. A reviewable regeneration is saved at E/cityx-traffic-regenerated.json.gz; a fresh detached-BASE regeneration has identical core/graph/junctions/controls/signals/crossings/seams/cellEdges/audit, with only provenance differing (cityx-base-head-regenerated.json). No repository sidecar, validator, source checker or build_pages was changed.

I1e/G3a/G3c/NX21 source-isolation proofs also reject byte-pinned dynamic-import positions after the necessary index/worker edits. Detached BASE passes those graph proofs (base-v2-selected.tap); HEAD reports NX21_UNKNOWN_EDGE at index.js:8514 and idle_build.js positions. Their audit/tolerance files are outside WRITE_SET. This is a new integration failure, not base/env.

R1b/R1c NE/SW payload descriptors also pin changed source inventories; their current snapshot failures are retained for the package owners, not silently rebaked outside scope. A11’s new nearest/inventory fixture and XB9’s new module registry failures were fixed and rechecked. M2L5’s literal registry/index/active snapshots are updated as incidental data; Bến Nghiêng remains inert.

Observed identically on detached BASE: old A10 geometry/Chùa hash and ridge snapshot, CITYX Float32 last-bit oracle difference, NX78 descriptor/process fixtures and NX86 native fixture lifecycle, street dispatch tapes, browser world cache timeout/missing assets, /proc-only watchdog, and NX07/NX75/NX76 Linux process supervisors. BASE selected v2 has 71 tests, 56 pass /15 fail; G3a/G3c/I1e/NX21 graph proofs pass there, so their HEAD graph failures remain new. Compare base-env-root.tap, base-extra-root.tap, base-street-tapes.tap, base-world-cache.tap, base-i1e.tap, base-v2-selected.tap và base-pages-selected.tap. Sáu failing cases pages (HEAD và BASE) khớp cùng file/line: build_pages:175/449, glb_parts:156, NX83:12/39/73; BASE 42 pass/6 fail trong 48 test. These environment/inherited failures alone are not the NO-GO reason. Remaining selector failures and exact exit lines remain in selector logs; no unobserved failure is labelled base/env.

Final server chunk: TEST_SELECT pass=1634 fail=5 files=159 ms=2158253 skip=4. Four skips belong to existing tests; new stadium tests have zero skips. I1e internal hits the Linux-only /proc children path, reproduced on pinned BASE (base-i1e-internal.tap, same test/line24, ENOENT /proc/self/task/PID/children). The two NX140 failures match the detached-BASE run with existing server dependencies linked read-only: asynchronous minimizer verified=false at line33, and child-rss-ceiling/resource-baseline. BASE also has an additional synchronous-minimizer failure that HEAD did not have; it is not counted as a new HEAD failure. First NX140 BASE attempt lacked dependencies and is not the comparison oracle. NX112's two pre-commit failures explicitly require tracked server/src, js/shared and content bytes to equal HEAD; the changed material registry triggers that guard. After code commit 69bb890f9d91b65a5db33e9b1c78431b8487ce3b, the focused NX112 rerun passed 6/6 with zero skips (nx112-postcommit.tap, exit0). The raw selector footer is retained unchanged.

## Incidental (user-authorized census exception)

Nine physical **data rows**, no assertion logic changed:

1. tests/a11_lm_budget.test.mjs: three fixture rows — inventory name, missing generated-center fixture, nearest expected at Ga. Registry growth makes the stadium the second-nearest real landmark there.
2. content/gfx/lm_materials.json: three registration rows — module age placeholder matching existing schema, authored bucket atlas exclusion, cutout rail atlas exclusion. They retain the self-painted materials without adding conversion decisions.
3. tests/lm/m2l5_ben_nghieng.test.mjs: three literal snapshot rows — registry/index source fingerprints and active-array snapshot, reflecting this registered stadium. Assertions and inert Bến Nghiêng behavior unchanged. Git numstat counts replacements as both deletion and addition; the source data rows touched are 9/10.

Everything else changed is inside WRITE_SET. No world.js, generated mapdata, shared/move, UI/dot1, server, KNOWLEDGE, QA tooling, source_text_context, pre_c2c_content or build_pages changes. The lesson follows here because KNOWLEDGE is task read-only.

Tool-output note: the first prescribed waterbfs invocation wrote its standard /tmp/water_debug.png; the final rerun used HPW_DEBUG_DIR=E/water. The shared default path was left untouched afterward.

## LTSTADa (2026-11-13)

Derive geometry, collision treads and seat rows from one surveyed zone source. Handle polygon/chord residuals at curved entrances and cover the skewed rear aisle, otherwise a seemingly correct tier can leave a ground-level wedge. Raycast every aisle mouth against the emitted mesh: correct surfaceY alone does not guarantee that a clipped riser or boundary wall leaves the entrance open. Emit only real clipped front edges. Keep terrace height queries separate from bridge spawn/segment ownership. Persist the whole declarative plan through worker/cache/fallback and test those paths before publishing geometry.

A new default landmark also changes registry inventories, nearest scheduling and byte-pinned downstream artifacts. Census the actual claim and sidewalk corridor early: the provided five-building expectation did not match the six-building OSM-site result. Treat source-pinned package rebuilds as owner handoffs when they are outside WRITE_SET, and retain the failing evidence.

Seat interaction/pose/server clamp is LTSTADb. Crowd and match events remain later work. No push, deploy, restart of an existing service, install/download, paid API, child agent, credential/auth-home access or owner/visual approval is part of this delivery. Own loopback servers used ephemeral ports. Own loopback servers and all temporary detached BASE checkouts are cleaned after their gates (server-cleanup.json, server-final-cleanup.json, base-remove.log, base-final-remove.log, base-server-remove.log, base-last-remove.log). Runtime features frozen at 2026-11-13T13:26:54.175Z. Any manual fixture cleanup is limited to verified owned PID ancestry and in-job cwd, with proof in owned-watchdog-cleanup.json.

## LTSTADaFU acceptance addendum — 2026-11-13

The owner accepts the stadium implementation and the following two deviations:

- RB 30026 (Google) is also removed by the surveyed site claim. The six-building census above is the accepted result; no outline or claim logic changes.
- T3 `?lmproc=off` pixel differences are render noise: BASE self-control differs by 3,281 pixels, exceeding the 2,914-pixel BASE/HEAD difference. Dead bits are identical and both runs have no terraces or seats. T1 remains pixel-identical.

The original measurements and raw failures above remain historical evidence. Source-pinned artifacts and the requested art polish are handled separately in `docs/LTSTADaFU_REPORT.md`. No stadium collision, terrace or seat API change is required for LTSTADb A0.

STATUS: GO
