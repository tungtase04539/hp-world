# SC07R — gỡ cụm trường legacy khi bật schools2011

BASE và HEAD ban đầu: `7e80cd8d033d67ec48359f5df04327be9e7ea3bc`. Nhánh: `mac/SC07R`. Máy darwin/arm64, Node v24.22.2. Bắt đầu 2026-11-13 10:04 UTC. Bằng chứng E: `/Users/macstudio/hp-world-work/jobs-out/SC07R`. So sánh chỉ dùng base đã ghim; không dùng ref noibo cũ.

Cờ OFF không thực hiện công việc trong block mới. ON gỡ cụm trường dựng tay trước cellsink commit, giữ nguyên chỉ số collider, giữ vòng FC thật và ngừng theo dõi FC đã gỡ chủ. Không đổi dữ liệu trường, vị trí cổng, SCHOOLS_DEFAULT, bộ quét chữ, renderer hoặc file ngoài phạm vi.

Audit BASE OFF/ON/dump đo lúc 10:07–10:08 UTC trước các thay đổi. Feature world.js và test cuối dừng sửa lúc 10:58:15 UTC (T+54.3 phút; feature stop T+90). Cặp OFF→ON cuối đo lúc 11:32:54 / 11:34:01 UTC, hash trùng mã đã đóng băng; 10 ảnh native hoàn tất lúc 11:16–11:26 UTC. Tất cả GPU evidence đã đo trước T+165, không có gate UNMEASURED. feature-timing.json và final-source-identity.json giữ mốc và hash.

## Quy tắc và audit

`legacy_audit.json` lưu 3473 dòng từ BASE ON/dump, gồm các assembly REMOVE toàn cục được lặp lại theo từng view trường; 274 thực thể duy nhất: 114 REMOVE và 160 KEEP. Bảng báo cáo giữ 308 dòng nằm trong/≤15 m gate hoặc fence, cộng toàn bộ assembly nguồn của đúng trường; bỏ các bản lặp toàn cục ở xa khỏi bảng để không gán nhầm chủ. JSON thô và numeric fixture không thay đổi. Mỗi fixture có numeric AABB/segment/circle, seq và một substring nguồn xuất hiện đúng một lần. Normal và dump đều boot qua GPU lease; dump giữ source stack và seq. Collider/FC nguồn được quy về scene.add gần nhất theo seq và kiểm lại block; phương pháp này được ghi riêng trong JSON.

Các vùng gồm schoolClaimPolys(), dải cổng từ max(3, gate.d − roads[0][4]/2) đến −4 m, rộng gate.w/2 + 1.5 m mỗi bên, và năm rectangle số từ audit. Chỉ gỡ rec khi toàn bộ world AABB nằm trong một vùng; kiểm cả giao cạnh và notch của polygon lõm, không lấy tâm mesh merge. Collider/FC/lightbox lấy tâm; twWall lấy hai đầu. Các vòng collider được đỗ ở (1e7,1e7), không splice world.colliders. FC chỉ bỏ khỏi _cells.fcs, không xóa FEATURED_CLEAR.

Công sở phường từ nguồn 11459–11467 chồng lên parcel w680305271: envelope [-106,297,-85,326] được bảo vệ để giữ cả trụ, panel, cờ, collider và FC của chủ không phải trường. Không có ngoại lệ hành lang cổng. Mỗi rectangle REMOVE có ít nhất một cụm trường và không bao trọn thực thể KEEP.

Mỗi cổng core nhận FC r=gate.w/2+1.5 theo bước ≤2 m, ngoài tracking của sink. Probe lần đầu chứng minh cây phố không đọc FC và đèn có đường placement riêng. Vì vậy cùng block đăng ký 40 corridor claim kind landmark cho bộ trồng cây, và đưa các disc vào propReserved để đèn không mọc lại. Không làm biến mất collider sau khi đã dựng vật thể mới.

A6 phát hiện world.freezeStatic tách/prune root của runtime trường, khiến detail tạo sau streaming bị gắn vào root đã rời scene. Một listener childadded dùng một lần trong block mới đánh dấu lmp_school_root là dyn trước freeze/culling. Các root khác giữ nguyên policy; listener tự tháo ngay khi root trường xuất hiện. root-red.tap chứng minh assertion đỏ trước sửa; final fixture và ảnh native chứng minh root/detail còn hoạt động.

| Trường / nguồn | Cụm gỡ toàn bộ | Rectangle [x0,z0,x1,z1] |
|---|---|---|
| w1124706317 / 5157–5173 | tb_cong_truong_ntp, tb_truong_ntp, hai rào, collider/FC | 18.5, -748.5, 58.1, -716.3 |
| w242055607 / 5466–5484 | tb_truong_dth, trụ/khẩu hiệu, vòm, LED, hai rào, collider/FC | 3.5, -322.2, 27.1, -282.8 |
| w241574815 / 5835–5865 | hai twRail, lhp_gate, lhp_bv, lhp_school, collider/FC | -851.1, -256.1, -831, -211.9 |
| w241574835 + w241574834 / 5933–5971 | twWall và biển THCS, tvo_nhavang, B40, tvo_gate, rào trắng, hội trường, công vụ, collider/FC | -821.2, -402.1, -796.6, -339.9 |
| w240409589 / 7215–7228 | dl_truong_lt, khẩu hiệu và rào, collider/FC | 596.6, 745.6, 649.9, 794.2 |

Hàng xóm KEEP gồm khu mái tôn mt_*, trạm y tế Hạ Lý, công sở NTP, biệt thự/nhà Pháp lân cận, tháp Lạch Tray và công sở phường. Collider lấn parcel/strip được phân loại theo quy tắc tâm độc lập với AABB của nhóm lớn. JSON giữ quyết định từng thực thể; nhóm lớn không nằm trọn vùng vẫn ở lại.

## Hành lang native — 40 core

Radius 0.4 m; bước 0.1 m; ba track tâm và ±0.4 m. Mỗi số hit dưới đây đếm mẫu có ít nhất một circle hoặc landmark hit trên ba track. ON có 0 landmark và 0 circle hit ở cả 40 cổng. Các hit OFF giữ nguyên hành vi BASE.

| ID | Điểm bắt đầu (m) | Mẫu | BASE ON col/lm | OFF col/lm | ON col/lm |
|---|---:|---:|---:|---:|---:|
| n2481335127 | 3.575 | 231 | 0/0 | 0/0 | 0/0 |
| n2481335128 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| n2481335129 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| n2481335132 | 3.575 | 231 | 0/0 | 0/0 | 0/0 |
| n2495921972 | 3.294 | 222 | 0/0 | 0/0 | 0/0 |
| n2495948281 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| n2496861311 | 5.908 | 303 | 34/0 | 34/0 | 0/0 |
| n2496861315 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| n2496907434 | 6.075 | 306 | 0/0 | 0/0 | 0/0 |
| n2497005986 | 5.03 | 276 | 0/0 | 0/0 | 0/0 |
| n2497017032 | 3.145 | 219 | 0/0 | 0/0 | 0/0 |
| n4635088993 | 5.715 | 297 | 0/0 | 0/0 | 0/0 |
| n6362887562 | 5.759 | 297 | 28/0 | 28/0 | 0/0 |
| n6950433560 | 5.327 | 285 | 0/0 | 0/0 | 0/0 |
| n6953632305 | 4.982 | 273 | 0/0 | 35/0 | 0/0 |
| n6959335300 | 3.124 | 219 | 0/0 | 30/0 | 0/0 |
| n9685819524 | 5.893 | 300 | 0/0 | 14/0 | 0/0 |
| r14484151 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| w1120513526 | 6.504 | 321 | 0/0 | 0/0 | 0/0 |
| w1124706317 | 7.639 | 354 | 0/0 | 11/0 | 0/0 |
| w240409589 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| w240457742 | 5.761 | 297 | 0/0 | 0/0 | 0/0 |
| w240463782 | 8.408 | 378 | 53/0 | 53/0 | 0/0 |
| w240524814 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| w240654959 | 3 | 213 | 0/0 | 0/0 | 0/0 |
| w240674455 | 7.459 | 348 | 0/0 | 44/0 | 0/0 |
| w240967595 | 9.259 | 402 | 0/0 | 0/0 | 0/0 |
| w241073073 | 5.951 | 303 | 0/0 | 0/0 | 0/0 |
| w241211253 | 5.387 | 285 | 0/0 | 0/0 | 0/0 |
| w241457661 | 3.944 | 243 | 0/0 | 0/0 | 0/0 |
| w241457662 | 3.349 | 225 | 0/0 | 0/0 | 0/0 |
| w241574815 | 13.328 | 525 | 372/0 | 372/0 | 0/0 |
| w241574834 | 6.064 | 306 | 9/0 | 23/0 | 0/0 |
| w241574835 | 5.829 | 300 | 73/0 | 99/0 | 0/0 |
| w242000287 | 9.139 | 399 | 0/0 | 0/0 | 0/0 |
| w242019416 | 8.875 | 390 | 0/0 | 0/0 | 0/0 |
| w242055607 | 5.858 | 300 | 0/0 | 83/0 | 0/0 |
| w242183726 | 7.335 | 345 | 0/0 | 24/0 | 0/0 |
| w242192608 | 3 | 213 | 0/0 | 31/0 | 0/0 |
| w680305271 | 3 | 213 | 0/0 | 0/0 | 0/0 |

world.schools.stats().built=40. Native GPU: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`; tier 3; settle 20000 ms. OFF scene/collider/FC = 1202/23131/590, bằng BASE cả số lượng lẫn toàn bộ snapshot trước commit. Live audit: 0 lỗi giữ/gỡ. Sáu ngoại lệ lịch sử của sc07fu offWorldObstructions được superseded bởi bằng chứng SC07R; file test lịch sử không sửa.

Bổ sung đo native BASE/candidate lúc 12:13 UTC ngay sau cellsink.commit, trước freeze: đối chiếu tham chiếu theo seq của cả 274 fixture. 160 KEEP giữ nguyên trạng thái attachment/collider/FC/twWall so với BASE; 114 REMOVE đúng hợp đồng (geometry/wall vắng, collider ở 1e7, FC vẫn còn). commit-audit-comparison.json = PASS, 0 mismatch; hai lượt đều tier 3 / Apple Metal và mã candidate có cùng hash với feature đã đóng băng. Các KEEP vốn bị policy của BASE gỡ vẫn giữ đúng trạng thái BASE; không coi chúng là geometry mới bị SC07R gỡ.

## Ảnh cận cảnh A6

| ID | Tier | clearView | Gate / sign hit owner | Coach | File |
|---|---:|---|---|---|---|
| w241574815 | 3 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574815_t3.png |
| w241574835 | 3 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574835_t3.png |
| w241574834 | 3 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574834_t3.png |
| w242055607 | 3 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w242055607_t3.png |
| w1124706317 | 3 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w1124706317_t3.png |
| w241574815 | 1 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574815_t1.png |
| w241574835 | 1 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574835_t1.png |
| w241574834 | 1 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w241574834_t1.png |
| w242055607 | 1 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w242055607_t1.png |
| w1124706317 | 1 | true | lmp_school_detail_solid / lmp_school_signs | hidden | near_w1124706317_t1.png |

Phép ray loại vật liệu không ghi depth (vòm trời), giữ các vật che thật, và tính lại bounding sphere của instance từ matrix hiện tại. Camera ở phía phố, 10:00, decor ON, thử offset 0/±3/±6/±9 m. Gate ray hướng vào trụ cổng để không coi khoảng mở đi bộ là thiếu hình học. Mọi PNG được xem thủ công, tên đối chiếu content/schools/names.json vi. Visual verdict: PASS. Không dùng cờ phần mềm và không sửa công cụ QA trong repo.

Mép trái ảnh tiểu học TVO còn một phần nhãn generic trên nhà bên cạnh: ray pixel xác định real_shop_signs_streamed instance 109, tại khoảng (-815.74, 5.44, -388.55), do js/shopsign_atlas.js:218 tạo sau streaming. left-sign-owner.json giữ owner/điểm chạm. Đây là mặt biển của hàng xóm giữ lại; không phải tvo_gate hay cụm legacy vừa gỡ, không che cổng/biển đích và không tạo ngoại lệ va chạm.

## A0–A9 và regression

| Gate | Kết quả | Bằng chứng E |
|---|---|---|
| A0 | 17/17 source requirements; SC08 merge 9824bcd5f là ancestor của pinned BASE, ghi NOIBO_MERGED từ kiểm chứng lịch sử; dispatch log gốc không được cấp | requires.json, merge-admission.log |
| A1 | 386 hits, một quyết định cho mỗi hit; không cần sửa consumer ngoài WRITE_SET | census.txt, census-decisions.json |
| A2 | BASE OFF/ON/dump native; numeric audit và probe 40 hành lang | legacy_audit.json, probe_base_on.json |
| A3 | PASS: final 21 pass, 0 fail/skip/todo, hai lần giống tên/kết quả và plain Node; BASE đỏ bằng assertion LHP 120 / THCS TVO 14 hit; strip/root controls đỏ trước sửa | base-final-red.tap, final-1.tap, final-2.tap, final-plain.tap, strip-red.tap, root-red.tap |
| A4 | 100 added / 0 removed; strip marker phục hồi đúng BASE; SC07 đúng ba dòng, SHA literal nguyên byte | world_diff.json, sc07_diff.txt, sc07_diff.json |
| A5 | PASS: 40/40 ON zero hits, 0 audit mismatches; OFF snapshot/count bằng BASE; worldSha256 khớp mã cuối | probe_on.json, probe_off.json, live-audit-check.json, off-parity.json, feature-freeze.json |
| A6 | PASS | near_shots.json, visual-review.json, near_*.png |
| A7 | PASS | g5-results.json, g5-comparison.json, diag_*.log, waterbfs.log |
| A8 | PASS; mandatory regression exit 0: 240 pass, 0 fail/cancel/skip/todo; CLI i18n/content/brand exit 0; full=false | regress.tap, selection-final.json, test-select-final-root.log, selection-results.json |
| A9 | PASS: đúng bốn file WRITE_SET; Provides đủ; commit chỉ nhánh hiện tại | scope.json, provides.json, commit.json |

Exits: A0=0; A1=0; A2=0; A3 BASE-red=1, final/preload 0/0, plain=0; A4=0; A5 OFF/ON=0; A6 T1/T3=0; A7 diag=1 trên cả candidate và BASE ở bốn config, waterbfs=0; A8 mandatory/CLI=0, original selector=124 và continuation được ghi nguyên dòng TEST_SELECT phía dưới; A9 scope/provides=0. Kết quả commit lưu E/commit.json.


Selector chọn 625/1688 file, full=false. Script MAC_ATTACH và common primer có cùng SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. Lần sơ bộ được dừng sau khi code reservation thay đổi; final chạy lại trên source đã đóng băng. Browser test được chọn vẫn chạy headless theo selector. Không chạy full suite.

```text
TEST_SELECT pass=1250 fail=3 files=120 ms=1716824 skip=3
```

## Gaps, R rows và Incidental

Selector coverage: 625/625 unique selected files, full=false. Original CLI exit 124 at 2700 s. Serial witness server/test/nx101_revocation.test.js (index 122) had verified ancestry and cwd. Conservative completed prefix 505 files; supplied runTests resumes 120 files, repeating the boundary/previous file. No partial-prefix assertion totals are fabricated.

| Selected failed file | Classification / identical BASE cause | Pinned-BASE log |
|---|---|---|
| server/test/i1a_economy.test.js | base/env: /work/i1a-restart-XXXXXX is absent on Mac | base-server-economy.tap |
| server/test/i1e_internal.test.js | base/env: same missing /proc/self/task/<pid>/children pre-startup check | base-server-i1.tap |
| server/test/nx140_gateway_seq_fuzz.test.js | base/env: same synchronous/asynchronous error-observation assertions and child-rss-ceiling resource baseline | base-server-census-nx140.tap |
| tests/cityx_traffic_data.test.mjs | base/env: same arm64 Float32 last-bit mismatch (26.710436557693374 vs 26.71043655769337) | base-root-cpu.tap |
| tests/e3b_buildings.test.mjs | base/env: missing audit/herokit_keep_v1.json | base-root-cpu.tap |
| tests/fix2fu_watchdog.test.mjs | base/env: Linux /proc missing; failed named assertion retained, lingering test worker bounded after failure | base-fix2fu.tap |
| tests/gfx_xb2c_health_world_t1.test.mjs | base/env: same missing horizon/land.png HTTP/console error; health-comparison.json compares both profiles | base-health.tap |
| tests/gfx_xb2c_health_world_t3.test.mjs | base/env: same missing horizon/land.png HTTP/console error; health-comparison.json compares both profiles | base-health.tap |
| tests/gfx_xb5bsl_slices.test.mjs | base/env: same dispatch-tape SHA mismatch, identical bytes and actual/expected hashes | base-root-cpu.tap |
| tests/nx78_cityx_fixture_isolation.test.mjs | base/env: /usr/bin/prlimit is absent on Darwin | base-root-cpu.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | base/env: Linux supervisor /proc/prctl contract unavailable on Darwin | base-root-cpu.tap |
| tests/pages/build_pages.test.mjs | base/env: same pre-existing publication/source-context refusals and deploy-stub exit 1 vs expected 2 | base-build-failed-only.tap |
| tests/pages/glb_parts.test.mjs | base/env: same pre-existing publication/source-context refusal list for the HEAD build plan | base-pages-followup.tap |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env: same original consumer input/helper fixture lifetime failures and interrupted ownership assertion | base-pages-followup.tap |
| tests/v2/i1e_activation.test.mjs | base/env: Linux /proc missing; failed named assertion retained, lingering test worker bounded after failure | base-i1e-cause.tap |
| tests/v2/nx07_migration_scope.test.mjs | base/env: Linux supervisor /proc/prctl contract unavailable on Darwin | base-v2-cpu-dom.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env: Linux supervisor /proc/prctl contract unavailable on Darwin | base-v2-cpu-dom.tap |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env: same /opt/box/game-shot.mjs NX08 owner startup failure (only generated path/time differ) | base-v2-cpu-dom.tap |
| tests/world1_ridge_dragons.test.mjs | base/env: same Chua Du Hang builder hash mismatch (actual 170ccab5..., expected c9644952...) | base-root-cpu.tap |

All raw failure names are covered by the comparison; generated temporary directory names, timestamps, PIDs and checkout prefixes are normalized only for comparison. Actual Float32 and source-hash assertion values are identical on BASE. Existing browser health tools run their shipped software harness as selected; all SC07R GPU claims instead use the separate native Metal measurements. Native NXJC and G17 standalone controls pass on both trees in the final run. No selected failure is waived without pinned-BASE evidence.

R rows: không có. Sáu ID lịch sử đều đo 0 hit ON: n6953632305, n6959335300, w241574815, w241574835, w242055607, w242192608. Không có ngoại lệ cổng cho năm trường đích hoặc sáu ID lịch sử; không đổi gate override nên SC08R không cần regenerate views do dữ liệu. Native admission lỗi và các lần browser bị đóng được giữ trong raw logs; không tính lần không đo được thành PASS. Thiếu assets localhost được kiểm tra riêng với BASE; không tải/cài asset để che lỗi môi trường.

Python http.server mặc định backlog 5 gây ERR_CONNECTION_RESET khi tải đồng thời các ESM trên host chung. Chỉ server riêng của job nhận request_queue_size=512 qua E/python/sitecustomize.py; không đổi repo, Python hệ thống hoặc server khác. Những lần boot/ảnh cũ thất bại được giữ ở measured-before-root và raw logs, bị superseded bởi probe/10 ảnh cuối trên GPU Metal, không dùng làm bằng chứng PASS.

Một worker của test Linux-only FIX2FU trên detached BASE trở thành orphan PID 81333 sau deadline đời đầu. PID này do phiên tạo nhưng không còn ancestry tới shell; giữ nguyên theo quy tắc host, không signal sau khi orphan. Deadline helper đã được sửa trong E để freeze parents rồi chỉ kết thúc descendants có ancestry/cwd xác minh. Mọi signal thực tế ghi trong owned-cleanup.jsonl/deadline-signals.jsonl. Không signal process của job khác, không giải phóng cổng, xóa temp ngoài phiên hay sửa lock chung.

Incidental: chưa có. Chỉ bốn file WRITE_SET được sửa; bằng chứng và script probe ở E không commit. Không push, deploy, release, restart server dùng chung, cài dependency hay gọi paid API.

## Audit chi tiết

AABB hiển thị làm tròn 0.001 m; JSON và fixture giữ số đo đầy đủ. R = REMOVE, K = KEEP. fc/collider dựa trên tâm; vì vậy AABB trong dòng point có kích thước XZ bằng 0.

| Trường | Tên / loại | seq | AABB [x0,y0,z0,x1,y1,z1] | collider / FC / segment | src | inPoly | dGate | inCorridor | R/K | Lý do |
|---|---|---:|---|---|---:|---|---:|---|---|---|
| n2496861311 | lloi_huyluxury / house | 609 | 886.771, 2, 128.271, 900.629, 12.2, 142.129 | — | 4940 | false | 18.655 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_0 / house | 2705 | 467.655, 2, -88.854, 482.499, 9.4, -74.154 | — | 10480 | false | 15.43 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_1 / house | 2708 | 476.955, 2, -96.426, 491.799, 9.4, -81.726 | — | 10480 | false | 5.661 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_2 / house | 2711 | 486.255, 2, -103.998, 501.099, 9.4, -89.298 | — | 10480 | true | 0 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_1 / col | 2709 | 484.377, 0, -89.076, 484.377, 0, -89.076 | 484.377, -89.076, 5.5 | 10480 | false | 13.557 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_2 / col | 2712 | 493.677, 0, -96.648, 493.677, 0, -96.648 | 493.677, -96.648, 5.5 | 10480 | true | 5.52 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n2496861315 | cn_food_1 / fc | 2710 | 484.377, 0, -89.076, 484.377, 0, -89.076 | 484.377, -89.076, 11.5 | 10480 | false | 13.557 | false | K | non-school neighbour or wider assembly not wholly contained |
| n2496861315 | cn_food_2 / fc | 2713 | 493.677, 0, -96.648, 493.677, 0, -96.648 | 493.677, -96.648, 11.5 | 10480 | true | 5.52 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n2496861315 | v4_congso431 / fc | 4287 | 474, 0, -95, 474, 0, -95 | 474, -95, 11 | 12110 | false | 23.58 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_nhaxanh_ab3 / house | 3544 | 282.434, 2, 347.148, 296.558, 16.105, 361.302 | — | 11390 | false | 18.265 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3560 | 242.789, 2, 384.617, 253.838, 12.365, 395.766 | — | 11395 | false | 18.636 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3563 | 247.265, 2, 380.327, 258.315, 9.065, 391.475 | — | 11395 | false | 12.454 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3566 | 251.742, 2, 376.037, 262.791, 15.665, 387.185 | — | 11395 | false | 6.308 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3569 | 256.218, 2, 371.746, 267.268, 9.065, 382.895 | — | 11395 | false | 0.808 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3572 | 260.694, 2, 367.456, 271.744, 15.665, 378.604 | — | 11395 | false | 0 | true | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3575 | 265.171, 2, 363.165, 276.22, 12.365, 374.314 | — | 11395 | false | 0 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3597 | 270.689, 2, 357.917, 281.738, 9.065, 369.066 | — | 11395 | false | 4.389 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / house | 3600 | 275.165, 2, 353.627, 286.215, 15.665, 364.775 | — | 11395 | false | 10.552 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / col | 3567 | 257.266, 0, 381.611, 257.266, 0, 381.611 | 257.266, 381.611, 4.5 | 11395 | false | 14.078 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / col | 3570 | 261.743, 0, 377.32, 261.743, 0, 377.32 | 261.743, 377.32, 4.5 | 11395 | false | 7.904 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / col | 3573 | 266.219, 0, 373.03, 266.219, 0, 373.03 | 266.219, 373.03, 4.5 | 11395 | false | 1.908 | true | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n6362887562 | ln_row / col | 3576 | 270.696, 0, 368.74, 270.696, 0, 368.74 | 270.696, 368.74, 4.5 | 11395 | false | 4.659 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / col | 3598 | 276.214, 0, 363.492, 276.214, 0, 363.492 | 276.214, 363.492, 4.5 | 11395 | false | 12.208 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / col | 3601 | 280.69, 0, 359.201, 280.69, 0, 359.201 | 280.69, 359.201, 4.5 | 11395 | false | 18.396 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / fc | 3568 | 257.266, 0, 381.611, 257.266, 0, 381.611 | 257.266, 381.611, 2.5 | 11395 | false | 14.078 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / fc | 3571 | 261.743, 0, 377.32, 261.743, 0, 377.32 | 261.743, 377.32, 2.5 | 11395 | false | 7.904 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / fc | 3574 | 266.219, 0, 373.03, 266.219, 0, 373.03 | 266.219, 373.03, 2.5 | 11395 | false | 1.908 | true | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n6362887562 | ln_row / fc | 3577 | 270.696, 0, 368.74, 270.696, 0, 368.74 | 270.696, 368.74, 2.5 | 11395 | false | 4.659 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / fc | 3599 | 276.214, 0, 363.492, 276.214, 0, 363.492 | 276.214, 363.492, 2.5 | 11395 | false | 12.208 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6362887562 | ln_row / fc | 3602 | 280.69, 0, 359.201, 280.69, 0, 359.201 | 280.69, 359.201, 2.5 | 11395 | false | 18.396 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_aocuoi / house | 3411 | 257.228, 2, 416.93, 269.877, 12.665, 429.676 | — | 11351 | false | 16.911 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / house | 3504 | 254.654, 2, 445.991, 265.569, 15.665, 457.227 | — | 11354 | false | 16.736 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / house | 3513 | 270.159, 2, 428.197, 281.074, 12.365, 439.433 | — | 11354 | false | 2.383 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / house | 3516 | 265.484, 2, 424.124, 276.399, 12.365, 435.359 | — | 11354 | false | 8.31 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / col | 3514 | 275.617, 0, 433.815, 275.617, 0, 433.815 | 275.617, 433.815, 4.5 | 11354 | false | 10.004 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / col | 3517 | 270.942, 0, 429.741, 270.942, 0, 429.741 | 270.942, 429.741, 4.5 | 11354 | false | 16.132 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / fc | 3515 | 275.617, 0, 433.815, 275.617, 0, 433.815 | 275.617, 433.815, 2.5 | 11354 | false | 10.004 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6950433560 | ln_row / fc | 3518 | 270.942, 0, 429.741, 270.942, 0, 429.741 | 270.942, 429.741, 2.5 | 11354 | false | 16.132 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_hospital / civic | 632 | -102.227, 2, -652.348, -73.773, 19.045, -629.652 | — | 5122 | false | 12.352 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_bietthu_trang_hvt / heritage | 641 | -79.433, 2, -639.433, -56.567, 11.6, -616.567 | — | 5142 | false | 3.681 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | (unnamed) / prop | 644 | -60.56, 2, -638, -60.44, 3.6, -617.94 | — | 5143 | false | 5.186 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_hospital / col | 633 | -88, 0, -641, -88, 0, -641 | -88, -641, 13 | 5122 | false | 26.663 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_bietthu_trang_hvt / col | 642 | -68, 0, -628, -68, 0, -628 | -68, -628, 7.5 | 5142 | false | 16.484 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_hospital / fc | 634 | -88, 0, -641, -88, 0, -641 | -88, -641, 20 | 5122 | false | 26.663 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6953632305 | tb_bietthu_trang_hvt / fc | 643 | -68, 0, -628, -68, 0, -628 | -68, -628, 12 | 5142 | false | 16.484 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_hauvu / house | 3920 | -8.335, 2, 276.773, 2.363, 12.365, 287.151 | — | 11475 | false | 5.951 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_phuongminh / house | 3923 | 6.148, 2, 288.44, 16.224, 12.365, 298.036 | — | 11477 | false | 7.74 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / house | 3962 | -3.04, 2, 270.9, 7.036, 15.665, 280.496 | — | 11479 | false | 12.606 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / house | 3968 | -2.574, 2, 299.402, 7.502, 12.365, 308.998 | — | 11479 | true | 6.3 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / house | 3971 | 0.853, 2, 295.096, 10.929, 12.365, 304.692 | — | 11479 | false | 3.155 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / house | 3974 | 11.132, 2, 282.176, 21.208, 12.365, 291.772 | — | 11479 | false | 12.794 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / house | 3977 | 14.559, 2, 277.87, 24.635, 12.365, 287.466 | — | 11479 | false | 17.106 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_hauvu / col | 3921 | -2.986, 0, 281.962, -2.986, 0, 281.962 | -2.986, 281.962, 5 | 11475 | false | 11.227 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_phuongminh / col | 3924 | 11.186, 0, 293.238, 11.186, 0, 293.238 | 11.186, 293.238, 5 | 11477 | false | 12.779 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / col | 3969 | 2.464, 0, 304.2, 2.464, 0, 304.2 | 2.464, 304.2, 4 | 11479 | true | 11.816 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n6959335300 | ln_row / col | 3972 | 5.891, 0, 299.894, 5.891, 0, 299.894 | 5.891, 299.894, 4 | 11479 | false | 10.105 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / col | 3975 | 16.17, 0, 286.974, 16.17, 0, 286.974 | 16.17, 286.974, 4 | 11479 | false | 18.789 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_hauvu / fc | 3922 | -2.986, 0, 281.962, -2.986, 0, 281.962 | -2.986, 281.962, 8 | 11475 | false | 11.227 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_phuongminh / fc | 3925 | 11.186, 0, 293.238, 11.186, 0, 293.238 | 11.186, 293.238, 8 | 11477 | false | 12.779 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / fc | 3970 | 2.464, 0, 304.2, 2.464, 0, 304.2 | 2.464, 304.2, 2.5 | 11479 | true | 11.816 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| n6959335300 | ln_row / fc | 3973 | 5.891, 0, 299.894, 5.891, 0, 299.894 | 5.891, 299.894, 2.5 | 11479 | false | 10.105 | false | K | non-school neighbour or wider assembly not wholly contained |
| n6959335300 | ln_row / fc | 3976 | 16.17, 0, 286.974, 16.17, 0, 286.974 | 16.17, 286.974, 2.5 | 11479 | false | 18.789 | false | K | non-school neighbour or wider assembly not wholly contained |
| n9685819524 | cn_giaynam / house | 2667 | 744.675, 2, 274.927, 756.725, 12.37, 291.473 | — | 10364 | false | 15.13 | false | K | non-school neighbour or wider assembly not wholly contained |
| n9685819524 | w4_ubnd_leloi / civic | 5200 | 730.362, 2, 220.097, 762.438, 16.2, 252.503 | — | 14379 | false | 18.567 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | dth_mural / prop | 487 | 71.276, 2, -710.094, 74.724, 4.355, -681.906 | — | 4432 | false | 26.146 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_truongcong_hvt / civic | 623 | -31.55, 2, -672.4, -17.1, 15.745, -619.6 | — | 5092 | false | 81.361 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_10 / civic | 653 | -4.993, 2, -692.014, 24.993, 11.15, -669.986 | — | 5180 | false | 41.449 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_44 / civic | 657 | 29.007, 2, -705.014, 58.993, 11.15, -682.986 | — | 5180 | false | 26.79 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | (unnamed) / prop | 661 | -2.077, 2, -696.533, 28.012, 3.4, -685.423 | — | 5183 | false | 46.238 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_thanhdoan / civic | 662 | 44.6, 2, -622.4, 59.4, 13.345, -593.6 | — | 5202 | false | 34.662 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_kemhong_dth / house | 666 | 47.6, 2, -632.4, 60.4, 12.745, -615.6 | — | 5207 | false | 24.624 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | (unnamed) / prop | 686 | 73.965, 2, -640.002, 76.564, 3.8, -599.936 | — | 5248 | false | 19.329 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | dth_mural / col | 488 | 72.046, 0, -687.051, 72.046, 0, -687.051 | 72.046, -687.051, 4.8 | 4432 | false | 31.315 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | dth_mural / col | 489 | 73, 0, -696, 73, 0, -696 | 73, -696, 4.8 | 4432 | false | 40.241 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_10 / col | 655 | 2, 0, -684, 2, 0, -684 | 2, -684, 8 | 5180 | false | 67.976 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_10 / col | 656 | 18, 0, -678, 18, 0, -678 | 18, -678, 8 | 5180 | true | 50.921 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w1120513526 | tb_congso_ntp_44 / col | 659 | 36, 0, -697, 36, 0, -697 | 36, -697, 8 | 5180 | false | 49.206 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_44 / col | 660 | 52, 0, -691, 52, 0, -691 | 52, -691, 8 | 5180 | true | 36.408 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w1120513526 | tb_thanhdoan / col | 664 | 44, 0, -608, 44, 0, -608 | 44, -608, 8 | 5202 | false | 52.764 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_kemhong_dth / col | 667 | 54, 0, -624, 54, 0, -624 | 54, -624, 9 | 5207 | false | 34.29 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | dth_mural / fc | 491 | 73, 0, -696, 73, 0, -696 | 73, -696, 16 | 4432 | false | 40.241 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_10 / fc | 654 | 10, 0, -681, 10, 0, -681 | 10, -681, 22 | 5180 | false | 59.446 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_congso_ntp_44 / fc | 658 | 44, 0, -694, 44, 0, -694 | 44, -694, 22 | 5180 | false | 42.431 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1120513526 | tb_kemhong_dth / fc | 668 | 54, 0, -624, 54, 0, -624 | 54, -624, 14 | 5207 | false | 34.29 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1124706317 | thatkhe_phap_14 / heritage | 466 | 1.5, 2, -771.2, 26.5, 13.1, -757.2 | — | 4363 | false | 41.097 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1124706317 | dth_bietthu_goc / heritage | 484 | 55.838, 2, -754.162, 80.162, 12.4, -729.838 | — | 4412 | true | 3.617 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1124706317 | tb_cong_truong_ntp / prop | 645 | 39.348, 2, -724.013, 46.652, 6.15, -719.987 | — | 5166 | true | 7.863 | false | R | whole legacy school assembly of source block |
| w1124706317 | tb_truong_ntp / civic | 647 | 18.6, 2, -748.4, 53.4, 9.945, -735.6 | — | 5168 | true | 8.925 | false | R | whole legacy school assembly of source block |
| w1124706317 | (unnamed) / prop | 651 | 27.923, 2, -721.033, 40.012, 3.6, -716.423 | — | 5171 | false | 15.13 | false | R | whole legacy school assembly of source block |
| w1124706317 | (unnamed) / prop | 652 | 45.923, 2, -727.533, 58.012, 3.6, -722.923 | — | 5172 | true | 0 | true | R | whole legacy school assembly of source block |
| w1124706317 | tb_congso_ntp_44 / civic | 657 | 29.007, 2, -705.014, 58.993, 11.15, -682.986 | — | 5180 | false | 21.684 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1124706317 | thatkhe_phap_14 / col | 467 | 22, 0, -764.2, 22, 0, -764.2 | 22, -764.2, 7 | 4363 | true | 49.326 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w1124706317 | dth_bietthu_goc / col | 485 | 68, 0, -742, 68, 0, -742 | 68, -742, 7 | 4412 | true | 20.712 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w1124706317 | tb_truong_ntp / col | 649 | 26, 0, -742, 26, 0, -742 | 26, -742, 9 | 5168 | true | 31.945 | false | R | whole legacy school assembly of source block |
| w1124706317 | tb_truong_ntp / col | 650 | 46, 0, -742, 46, 0, -742 | 46, -742, 9 | 5168 | true | 17.287 | false | R | whole legacy school assembly of source block |
| w1124706317 | thatkhe_phap_14 / fc | 469 | 14, 0, -764.2, 14, 0, -764.2 | 14, -764.2, 20 | 4363 | false | 54.861 | false | K | non-school neighbour or wider assembly not wholly contained |
| w1124706317 | dth_bietthu_goc / fc | 486 | 68, 0, -742, 68, 0, -742 | 68, -742, 10 | 4412 | true | 20.712 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w1124706317 | tb_cong_truong_ntp / fc | 646 | 43, 0, -722, 43, 0, -722 | 43, -722, 9 | 5166 | true | 12 | false | R | whole legacy school assembly of source block |
| w1124706317 | tb_truong_ntp / fc | 648 | 36, 0, -742, 36, 0, -742 | 36, -742, 24 | 5168 | true | 23.657 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_svd_cong / prop | 1475 | 611.014, 2, 726.271, 641.952, 16.75, 753.151 | — | 7180 | false | 41.477 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | dl_svd_khandai150 / civic | 1476 | 604.962, 2, 697.767, 653.476, 9.956, 741.523 | — | 7192 | false | 50.516 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | (unnamed) / prop | 1484 | 581.487, 2, 702.884, 618.063, 3.7, 734.335 | — | 7198 | false | 56.358 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | (unnamed) / prop | 1485 | 633.072, 2, 747.206, 699.177, 3.7, 804.024 | — | 7198 | false | 39.692 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | dl_truong_lt / civic | 1490 | 596.686, 2, 748.422, 646.875, 12.8, 794.126 | — | 7223 | true | 3.306 | false | R | whole legacy school assembly of source block |
| w240409589 | (unnamed) / prop | 1496 | 607.992, 2, 745.701, 649.823, 3.4, 781.661 | — | 7227 | false | 17.178 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_thap_lachtray / tower | 1497 | 548.308, 2, 748.682, 591.692, 82.6, 791.318 | — | 7238 | true | 1.688 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | cn_shpplaza / tower | 2673 | 534.517, 2, 697.428, 564.083, 43.4, 737.772 | — | 10379 | false | 60.489 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | s2b_lachtray061_tay / house | 5932 | 635.718, 2, 775.907, 661.739, 15.2, 800.655 | — | 16163 | false | 42.338 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240409589 | dl_truong_lt / col | 1491 | 608.128, 0, 759.543, 608.128, 0, 759.543 | 608.128, 759.543, 8 | 7223 | true | 34.465 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_truong_lt / col | 1492 | 621.781, 0, 771.274, 621.781, 0, 771.274 | 621.781, 771.274, 8 | 7223 | true | 34.405 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_truong_lt / col | 1493 | 635.433, 0, 783.004, 635.433, 0, 783.004 | 635.433, 783.004, 8 | 7223 | false | 42.75 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_thap_lachtray / col | 1499 | 563, 0, 770, 563, 0, 770 | 563, 770, 10 | 7238 | true | 36.758 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240409589 | dl_thap_lachtray / col | 1500 | 577, 0, 770, 577, 0, 770 | 577, 770, 10 | 7238 | true | 26.391 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240409589 | s2b_chuahang246_b / col | 5930 | 641.526, 0, 782.086, 641.526, 0, 782.086 | 641.526, 782.086, 2.5 | 16150 | false | 48.909 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240409589 | dl_truong_lt / fc | 1494 | 621.781, 0, 771.274, 621.781, 0, 771.274 | 621.781, 771.274, 20 | 7223 | true | 34.405 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_truong_lt / fc | 1495 | 610, 0, 760, 610, 0, 760 | 610, 760, 14 | 7223 | true | 34.904 | false | R | whole legacy school assembly of source block |
| w240409589 | dl_thap_lachtray / fc | 1498 | 570, 0, 770, 570, 0, 770 | 570, 770, 22 | 7238 | true | 31.222 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240409589 | s2b_chuahang246_b / fc | 5931 | 641.526, 0, 782.086, 641.526, 0, 782.086 | 641.526, 782.086, 12 | 16150 | false | 48.909 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240674455 | w1_vietinbank045 / civic | 5481 | 753.935, 2, -501.732, 768.488, 12.4, -484.749 | — | 15050 | false | 21.583 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_tunglam045 / house | 5484 | 754.752, 2, -517.108, 766.52, 6.05, -501.633 | — | 15057 | false | 6.207 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_botbienap045 / prop | 5487 | 756.81, 2, -502.533, 758.51, 4.6, -501.033 | — | 15061 | false | 22.229 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | (unnamed) / prop | 5488 | 756.66, 4.6, -502.683, 758.66, 5.2, -500.883 | — | 15062 | false | 22.036 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_billiard044 / house | 5493 | 761.235, 2, -557.215, 774.766, 9.1, -539.37 | — | 15071 | false | 16.055 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_gate044 / prop | 5496 | 761.429, 2, -543.739, 763.168, 7.7, -534.219 | — | 15082 | false | 11.373 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_kho044 / house | 5497 | 765.123, 2, -546.52, 778.437, 6.7, -522.854 | — | 15084 | false | 0 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_thuthuy044 / house | 5502 | 757.619, 2, -531.921, 767.51, 5.95, -523.517 | — | 15086 | false | 0.202 | true | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_tunglam045 / col | 5485 | 761.371, 0, -509.37, 761.371, 0, -509.37 | 761.371, -509.37, 4.4 | 15057 | false | 14.824 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | (unnamed) / col | 5489 | 757.66, 0, -501.783, 757.66, 0, -501.783 | 757.66, -501.783, 1.1 | 15062 | false | 23.238 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | (unnamed) / col | 5490 | 757.413, 0, -516.946, 757.413, 0, -516.946 | 757.413, -516.946, 0.5 | 15062 | false | 11.014 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_kho044 / col | 5498 | 771.78, 0, -534.687, 771.78, 0, -534.687 | 771.78, -534.687, 5.4 | 15084 | false | 12.581 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_kho044 / col | 5499 | 772.688, 0, -541.671, 772.688, 0, -541.671 | 772.688, -541.671, 5 | 15084 | false | 19.403 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_kho044 / col | 5500 | 770.871, 0, -527.704, 770.871, 0, -527.704 | 770.871, -527.704, 5 | 15084 | true | 6.266 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240674455 | w1_thuthuy044 / col | 5503 | 763.308, 0, -527.719, 763.308, 0, -527.719 | 763.308, -527.719, 3.9 | 15086 | false | 5.381 | true | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w240674455 | w1_tunglam045 / fc | 5486 | 761.371, 0, -509.37, 761.371, 0, -509.37 | 761.371, -509.37, 13 | 15057 | false | 14.824 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_dongbac_kho044 / fc | 5501 | 771.78, 0, -534.687, 771.78, 0, -534.687 | 771.78, -534.687, 17 | 15084 | false | 12.581 | false | K | non-school neighbour or wider assembly not wholly contained |
| w240674455 | w1_thuthuy044 / fc | 5504 | 763.308, 0, -527.719, 763.308, 0, -527.719 | 763.308, -527.719, 9.5 | 15086 | false | 5.381 | true | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w241574815 | (unnamed) / prop | 899 | -832.335, 2, -227.6, -832.265, 3.9, -211.965 | — | 5837 | false | 14.452 | false | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / prop | 902 | -832.335, 2, -256, -832.265, 3.9, -240.365 | — | 5838 | false | 10.929 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_gate / prop | 905 | -833.45, 2, -240.2, -831.15, 6.75, -227.8 | — | 5851 | false | 9.428 | true | R | whole legacy school assembly of source block |
| w241574815 | lhp_bv / civic | 908 | -840.8, 2, -227.3, -836.2, 5.4, -221.7 | — | 5856 | false | 10.395 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / civic | 911 | -851, 2, -247.5, -840, 12.8, -214.5 | — | 5860 | true | 0 | false | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / prop | 920 | -832.65, 2, -290.5, -832.35, 2.9, -259 | — | 5875 | false | 23.822 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / prop | 925 | -832.485, 2, -279.5, -832.415, 4, -258.965 | — | 5876 | false | 23.862 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / prop | 929 | -832.485, 2, -290.5, -832.415, 4, -285.465 | — | 5877 | false | 49.093 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_gate / prop | 931 | -832.56, 2, -285.3, -832.44, 4.1, -279.7 | — | 5880 | false | 43.458 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiA / house | 934 | -845.666, 2, -273.75, -838.334, 6.726, -260.25 | — | 5884 | false | 22.765 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiB / house | 937 | -844.666, 2, -287.75, -837.334, 6.726, -276.25 | — | 5888 | false | 38.765 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / prop | 940 | -836.2, 6.125, -272.5, -836.2, 7.075, -261.5 | — | 5891 | false | 24.926 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / prop | 941 | -834.2, 1.217, -277.038, -834.2, 6.983, -268.962 | — | 5894 | false | 32.652 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_tudien / prop | 942 | -834.85, 2, -262.35, -833.95, 3.4, -261.65 | — | 5895 | false | 25.464 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 900 | -832.3, 0, -212, -832.3, 0, -212 | -832.3, -212, 0.5 | 5837 | false | 27.593 | false | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / col | 901 | -832.3, 0, -220, -832.3, 0, -220 | -832.3, -220, 0.5 | 5837 | false | 20.436 | false | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / col | 903 | -832.3, 0, -240.4, -832.3, 0, -240.4 | -832.3, -240.4, 0.5 | 5838 | false | 10.972 | true | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / col | 904 | -832.3, 0, -248.4, -832.3, 0, -248.4 | -832.3, -248.4, 0.5 | 5838 | false | 15.2 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_gate / col | 906 | -832.3, 0, -234, -832.3, 0, -234 | -832.3, -234, 4.34 | 5851 | false | 11.137 | true | R | whole legacy school assembly of source block |
| w241574815 | lhp_bv / col | 909 | -838.5, 0, -224.5, -838.5, 0, -224.5 | -838.5, -224.5, 2.108 | 5856 | false | 13.703 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / col | 912 | -845.5, 0, -220, -845.5, 0, -220 | -845.5, -220, 6 | 5860 | true | 17.681 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / col | 913 | -845.5, 0, -242, -845.5, 0, -242 | -845.5, -242, 6 | 5860 | true | 5.221 | true | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / col | 918 | -834.6, 0, -221, -834.6, 0, -221 | -834.6, -221, 0.55 | 5860 | false | 18.447 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / col | 919 | -834.8, 0, -248, -834.8, 0, -248 | -834.8, -248, 0.55 | 5860 | false | 13.26 | false | R | whole legacy school assembly of source block |
| w241574815 | (unnamed) / col | 921 | -832.5, 0, -259, -832.5, 0, -259 | -832.5, -259, 0.6 | 5875 | false | 23.887 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 922 | -832.5, 0, -267, -832.5, 0, -267 | -832.5, -267, 0.6 | 5875 | false | 31.286 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 923 | -832.5, 0, -275, -832.5, 0, -275 | -832.5, -275, 0.6 | 5875 | false | 38.924 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 924 | -832.5, 0, -283, -832.5, 0, -283 | -832.5, -283, 0.6 | 5875 | false | 46.683 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 926 | -832.45, 0, -259, -832.45, 0, -259 | -832.45, -259, 0.5 | 5876 | false | 23.909 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 927 | -832.45, 0, -267, -832.45, 0, -267 | -832.45, -267, 0.5 | 5876 | false | 31.303 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 928 | -832.45, 0, -275, -832.45, 0, -275 | -832.45, -275, 0.5 | 5876 | false | 38.937 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | (unnamed) / col | 930 | -832.45, 0, -285.5, -832.45, 0, -285.5 | -832.45, -285.5, 0.5 | 5877 | false | 49.134 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_gate / col | 932 | -832.5, 0, -282.5, -832.5, 0, -282.5 | -832.5, -282.5, 1.86 | 5880 | false | 46.196 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiA / col | 935 | -842, 0, -267, -842, 0, -267 | -842, -267, 4.96 | 5884 | false | 29.528 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiB / col | 938 | -841, 0, -282, -841, 0, -282 | -841, -282, 4.34 | 5888 | false | 44.555 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_tudien / col | 943 | -834.4, 0, -262, -834.4, 0, -262 | -834.4, -262, 0.62 | 5895 | false | 25.94 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_tudien / col | 945 | -834.5, 0, -276, -834.5, 0, -276 | -834.5, -276, 0.55 | 5895 | false | 39.416 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | lhp_gate / fc | 907 | -832.3, 0, -234, -832.3, 0, -234 | -832.3, -234, 15 | 5851 | false | 11.137 | true | R | whole legacy school assembly of source block |
| w241574815 | lhp_bv / fc | 910 | -838.5, 0, -224.5, -838.5, 0, -224.5 | -838.5, -224.5, 11.4 | 5856 | false | 13.703 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / fc | 914 | -845.5, 0, -231, -845.5, 0, -231 | -845.5, -231, 26 | 5860 | true | 6.995 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / fc | 915 | -834, 0, -234, -834, 0, -234 | -834, -234, 11 | 5860 | false | 9.538 | true | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / fc | 916 | -838, 0, -218, -838, 0, -218 | -838, -218, 12 | 5860 | false | 20.086 | false | R | whole legacy school assembly of source block |
| w241574815 | lhp_school / fc | 917 | -838, 0, -250, -838, 0, -250 | -838, -250, 12 | 5860 | false | 13.432 | false | R | whole legacy school assembly of source block |
| w241574815 | mt_gate / fc | 933 | -832.5, 0, -282.5, -832.5, 0, -282.5 | -832.5, -282.5, 11 | 5880 | false | 46.196 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiA / fc | 936 | -842, 0, -267, -842, 0, -267 | -842, -267, 16 | 5884 | false | 29.528 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_khoiB / fc | 939 | -841, 0, -282, -841, 0, -282 | -841, -282, 15 | 5888 | false | 44.555 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_tudien / fc | 944 | -834.4, 0, -262, -834.4, 0, -262 | -834.4, -262, 9 | 5895 | false | 25.94 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | mt_tudien / fc | 946 | -841.5, 0, -274, -841.5, 0, -274 | -841.5, -274, 15 | 5895 | false | 36.541 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574815 | twWall / wall | 0 | -832.5, 0, -290.5, -832.5, 0, -259 | -832.5, -259, -832.5, -290.5 | 5875 | false | 23.887 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574834 | (unnamed) / prop | 950 | -819.85, 2, -369, -819.55, 4.3, -340 | — | 5935 | false | 12.97 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / prop | 957 | -819.9, 3.35, -366.3, -819.9, 4.85, -361.7 | — | 5937 | false | 15.676 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_nhavang / house | 958 | -818.8, 2, -381.8, -810.2, 8.9, -370.2 | — | 5942 | true | 0 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / prop | 961 | -819.735, 2, -381.6, -819.665, 3.7, -369.965 | — | 5943 | false | 3.347 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_gate / prop | 964 | -821.062, 2, -394.4, -818.338, 7.396, -380.3 | — | 5956 | false | 2.02 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / prop | 967 | -819.735, 2, -402, -819.665, 3.5, -391.965 | — | 5957 | false | 10.929 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_hoitruong / civic | 970 | -815.25, 2, -395.666, -796.75, 8.427, -386.334 | — | 5962 | false | 4.891 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / civic | 973 | -810.3, 2, -365.3, -797.7, 9.2, -356.7 | — | 5967 | false | 17.339 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 951 | -819.7, 0, -340, -819.7, 0, -340 | -819.7, -340, 0.6 | 5935 | false | 41.698 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 952 | -819.7, 0, -348, -819.7, 0, -348 | -819.7, -348, 0.6 | 5935 | false | 33.731 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 953 | -819.7, 0, -356, -819.7, 0, -356 | -819.7, -356, 0.6 | 5935 | false | 25.784 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 954 | -819.7, 0, -364, -819.7, 0, -364 | -819.7, -364, 0.6 | 5935 | false | 17.884 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_nhavang / col | 959 | -814.5, 0, -376, -814.5, 0, -376 | -814.5, -376, 4.34 | 5942 | true | 5.851 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 962 | -819.7, 0, -370, -819.7, 0, -370 | -819.7, -370, 0.5 | 5943 | false | 12.046 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 963 | -819.7, 0, -378, -819.7, 0, -378 | -819.7, -378, 0.5 | 5943 | false | 4.911 | true | R | whole legacy school assembly of source block |
| w241574834 | tvo_gate / col | 965 | -819.7, 0, -387, -819.7, 0, -387 | -819.7, -387, 3.72 | 5956 | false | 6.405 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 968 | -819.7, 0, -392, -819.7, 0, -392 | -819.7, -392, 0.5 | 5957 | false | 10.973 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / col | 969 | -819.7, 0, -400, -819.7, 0, -400 | -819.7, -400, 0.5 | 5957 | false | 18.747 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_hoitruong / col | 971 | -812, 0, -391, -812, 0, -391 | -812, -391, 5 | 5962 | false | 10.38 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_hoitruong / col | 972 | -800, 0, -391, -800, 0, -391 | -800, -391, 5 | 5962 | false | 18.851 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / col | 974 | -804, 0, -361, -804, 0, -361 | -804, -361, 4.96 | 5967 | false | 23.968 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / col | 980 | -812, 0, -346, -812, 0, -346 | -812, -346, 0.55 | 5967 | false | 35.822 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / col | 981 | -808, 0, -381, -808, 0, -381 | -808, -381, 0.55 | 5967 | true | 8.337 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / fc | 955 | -819.7, 0, -346, -819.7, 0, -346 | -819.7, -346, 9 | 5935 | false | 35.721 | false | R | whole legacy school assembly of source block |
| w241574834 | (unnamed) / fc | 956 | -819.7, 0, -360, -819.7, 0, -360 | -819.7, -360, 9 | 5935 | false | 21.825 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_nhavang / fc | 960 | -814.5, 0, -376, -814.5, 0, -376 | -814.5, -376, 15 | 5942 | true | 5.851 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_gate / fc | 966 | -819.7, 0, -387, -819.7, 0, -387 | -819.7, -387, 14 | 5956 | false | 6.405 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / fc | 975 | -804, 0, -361, -804, 0, -361 | -804, -361, 16 | 5967 | false | 23.968 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / fc | 976 | -810, 0, -352, -810, 0, -352 | -810, -352, 14 | 5967 | false | 30.229 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / fc | 977 | -808, 0, -371, -808, 0, -371 | -808, -371, 13 | 5967 | false | 13.443 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / fc | 978 | -806, 0, -391, -806, 0, -391 | -806, -391, 14 | 5967 | false | 13.984 | false | R | whole legacy school assembly of source block |
| w241574834 | tvo_congvu / fc | 979 | -812, 0, -399, -812, 0, -399 | -812, -399, 10 | 5967 | false | 17.966 | false | R | whole legacy school assembly of source block |
| w241574834 | twWall / wall | 1 | -819.7, 0, -369, -819.7, 0, -340 | -819.7, -340, -819.7, -369 | 5935 | false | 13.008 | false | R | whole legacy school assembly of source block |
| w241574835 | tramyte_haly / civic | 947 | -820.15, 2, -338.3, -809.4, 9.9, -315.7 | — | 5922 | true | 18.415 | false | K | non-school neighbour or wider assembly not wholly contained |
| w241574835 | (unnamed) / prop | 950 | -819.85, 2, -369, -819.55, 4.3, -340 | — | 5935 | false | 2.929 | true | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / prop | 957 | -819.9, 3.35, -366.3, -819.9, 4.85, -361.7 | — | 5937 | false | 5.967 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_nhavang / house | 958 | -818.8, 2, -381.8, -810.2, 8.9, -370.2 | — | 5942 | false | 13.485 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / prop | 961 | -819.735, 2, -381.6, -819.665, 3.7, -369.965 | — | 5943 | false | 13.595 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_gate / prop | 964 | -821.062, 2, -394.4, -818.338, 7.396, -380.3 | — | 5956 | false | 23.647 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / prop | 967 | -819.735, 2, -402, -819.665, 3.5, -391.965 | — | 5957 | false | 35.381 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_hoitruong / civic | 970 | -815.25, 2, -395.666, -796.75, 8.427, -386.334 | — | 5962 | false | 29.651 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / civic | 973 | -810.3, 2, -365.3, -797.7, 9.2, -356.7 | — | 5967 | true | 6.321 | false | R | whole legacy school assembly of source block |
| w241574835 | tramyte_haly / col | 948 | -814.7, 0, -327, -814.7, 0, -327 | -814.7, -327, 7.44 | 5922 | true | 29.777 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w241574835 | (unnamed) / col | 951 | -819.7, 0, -340, -819.7, 0, -340 | -819.7, -340, 0.6 | 5935 | false | 16.996 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 952 | -819.7, 0, -348, -819.7, 0, -348 | -819.7, -348, 0.6 | 5935 | false | 9.243 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 953 | -819.7, 0, -356, -819.7, 0, -356 | -819.7, -356, 0.6 | 5935 | false | 3.161 | true | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 954 | -819.7, 0, -364, -819.7, 0, -364 | -819.7, -364, 0.6 | 5935 | false | 7.909 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_nhavang / col | 959 | -814.5, 0, -376, -814.5, 0, -376 | -814.5, -376, 4.34 | 5942 | false | 19.401 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 962 | -819.7, 0, -370, -819.7, 0, -370 | -819.7, -370, 0.5 | 5943 | false | 13.637 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 963 | -819.7, 0, -378, -819.7, 0, -378 | -819.7, -378, 0.5 | 5943 | false | 21.507 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_gate / col | 965 | -819.7, 0, -387, -819.7, 0, -387 | -819.7, -387, 3.72 | 5956 | false | 30.441 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 968 | -819.7, 0, -392, -819.7, 0, -392 | -819.7, -392, 0.5 | 5957 | false | 35.419 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / col | 969 | -819.7, 0, -400, -819.7, 0, -400 | -819.7, -400, 0.5 | 5957 | false | 43.394 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_hoitruong / col | 971 | -812, 0, -391, -812, 0, -391 | -812, -391, 5 | 5962 | false | 34.595 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_hoitruong / col | 972 | -800, 0, -391, -800, 0, -391 | -800, -391, 5 | 5962 | false | 38.101 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / col | 974 | -804, 0, -361, -804, 0, -361 | -804, -361, 4.96 | 5967 | true | 13.329 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / col | 980 | -812, 0, -346, -812, 0, -346 | -812, -346, 0.55 | 5967 | true | 11.669 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / col | 981 | -808, 0, -381, -808, 0, -381 | -808, -381, 0.55 | 5967 | false | 25.77 | false | R | whole legacy school assembly of source block |
| w241574835 | tramyte_haly / fc | 949 | -814.7, 0, -327, -814.7, 0, -327 | -814.7, -327, 20 | 5922 | true | 29.777 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w241574835 | (unnamed) / fc | 955 | -819.7, 0, -346, -819.7, 0, -346 | -819.7, -346, 9 | 5935 | false | 11.149 | false | R | whole legacy school assembly of source block |
| w241574835 | (unnamed) / fc | 956 | -819.7, 0, -360, -819.7, 0, -360 | -819.7, -360, 9 | 5935 | false | 4.502 | true | R | whole legacy school assembly of source block |
| w241574835 | tvo_nhavang / fc | 960 | -814.5, 0, -376, -814.5, 0, -376 | -814.5, -376, 15 | 5942 | false | 19.401 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_gate / fc | 966 | -819.7, 0, -387, -819.7, 0, -387 | -819.7, -387, 14 | 5956 | false | 30.441 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / fc | 975 | -804, 0, -361, -804, 0, -361 | -804, -361, 16 | 5967 | true | 13.329 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / fc | 976 | -810, 0, -352, -810, 0, -352 | -810, -352, 14 | 5967 | true | 8.128 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / fc | 977 | -808, 0, -371, -808, 0, -371 | -808, -371, 13 | 5967 | true | 16.685 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / fc | 978 | -806, 0, -391, -806, 0, -391 | -806, -391, 14 | 5967 | false | 35.892 | false | R | whole legacy school assembly of source block |
| w241574835 | tvo_congvu / fc | 979 | -812, 0, -399, -812, 0, -399 | -812, -399, 10 | 5967 | false | 42.537 | false | R | whole legacy school assembly of source block |
| w241574835 | twWall / wall | 1 | -819.7, 0, -369, -819.7, 0, -340 | -819.7, -340, -819.7, -369 | 5935 | false | 3.079 | true | R | whole legacy school assembly of source block |
| w242055607 | tb_truong_dth / civic | 795 | 3.6, 2, -320.4, 16.4, 15.745, -289.6 | — | 5468 | true | 11.841 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 799 | 26.1, 2, -304.2, 26.9, 5.1, -303.4 | — | 5473 | false | 17.231 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 800 | 26.95, 2.5, -304.15, 26.95, 4.9, -303.45 | — | 5475 | false | 17.277 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 801 | 26.1, 2, -298.6, 26.9, 5.1, -297.8 | — | 5473 | false | 22.819 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 802 | 26.95, 2.5, -298.55, 26.95, 4.9, -297.85 | — | 5475 | false | 22.866 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 803 | 26.3, 5.1, -304.1, 26.7, 8.2, -297.9 | — | 5478 | false | 17.347 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 804 | 26.9, 4.15, -302.3, 26.9, 4.65, -299.7 | — | 5480 | false | 19.126 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 805 | 26.44, 2, -298.06, 26.56, 3.6, -282.94 | — | 5481 | false | 23.38 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / prop | 806 | 26.44, 2, -322.06, 26.56, 3.6, -303.94 | — | 5482 | true | 1.64 | false | R | whole legacy school assembly of source block |
| w242055607 | tb_nhaphap_tqk / heritage | 812 | -35.7, 2, -305.4, -19.1, 10.945, -272.6 | — | 5510 | true | 49.927 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242055607 | (unnamed) / prop | 816 | -33.56, 2, -302, -33.44, 3.3, -275.94 | — | 5512 | false | 64.615 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242055607 | tb_matphap_hvt / heritage | 823 | -37.4, 2, -349.4, -23.6, 10.745, -290.6 | — | 5548 | true | 51.8 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242055607 | tb_truong_dth / col | 797 | 10, 0, -295, 10, 0, -295 | 10, -295, 9 | 5468 | true | 32.051 | false | R | whole legacy school assembly of source block |
| w242055607 | tb_truong_dth / col | 798 | 10, 0, -315, 10, 0, -315 | 10, -315, 9 | 5468 | true | 19.287 | false | R | whole legacy school assembly of source block |
| w242055607 | tb_nhaphap_tqk / col | 814 | -26, 0, -278, -26, 0, -278 | -26, -278, 8 | 5510 | false | 69.424 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242055607 | tb_nhaphap_tqk / col | 815 | -26, 0, -300, -26, 0, -300 | -26, -300, 8 | 5510 | true | 58.265 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242055607 | tb_matphap_hvt / col | 825 | -30.5, 0, -340, -30.5, 0, -340 | -30.5, -340, 9 | 5548 | false | 61.582 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242055607 | tb_matphap_hvt / col | 826 | -30.5, 0, -320, -30.5, 0, -320 | -30.5, -320, 9 | 5548 | true | 58.716 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242055607 | tb_matphap_hvt / col | 827 | -30.5, 0, -300, -30.5, 0, -300 | -30.5, -300, 9 | 5548 | true | 62.473 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242055607 | tb_truong_dth / fc | 796 | 10, 0, -305, 10, 0, -305 | 10, -305, 22 | 5468 | true | 24.487 | false | R | whole legacy school assembly of source block |
| w242055607 | (unnamed) / fc | 807 | 20, 0, -305, 20, 0, -305 | 20, -305, 14 | 5482 | true | 18.32 | false | R | whole legacy school assembly of source block |
| w242055607 | tb_nhaphap_tqk / fc | 813 | -26, 0, -289, -26, 0, -289 | -26, -289, 20 | 5510 | true | 63.137 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242055607 | tb_matphap_hvt / fc | 824 | -30.5, 0, -320, -30.5, 0, -320 | -30.5, -320, 34 | 5548 | true | 58.716 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | w5_pbc_HÀNG X / house | 5461 | -186.675, 2, 28.327, -177.925, 12.4, 39.073 | — | 14915 | false | 23.85 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242183726 | w5_pbc_CÀ PHÊ / house | 5464 | -193.575, 2, 29.527, -184.825, 12.4, 40.273 | — | 14915 | false | 18.58 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242183726 | w5_pbc_SALON  / house | 5467 | -200.475, 2, 30.827, -191.725, 12.4, 41.573 | — | 14915 | false | 14.909 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242183726 | sa_pbc131 / house | 5774 | -202.109, 2, 7.319, -184.376, 12.3, 19.459 | — | 15812 | true | 6.104 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242183726 | sa_kydong_434 / col | 5768 | -198.157, 0, 14.309, -198.157, 0, 14.309 | -198.157, 14.309, 3 | 15812 | true | 10.741 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | sa_kydong_434 / col | 5770 | -192.751, 0, 13.297, -192.751, 0, 13.297 | -192.751, 13.297, 2.5 | 15812 | true | 16.186 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | sa_kydong_434 / col | 5772 | -187.836, 0, 12.377, -187.836, 0, 12.377 | -187.836, 12.377, 2.5 | 15812 | true | 21.161 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | sa_kydong_434 / fc | 5769 | -198.157, 0, 14.309, -198.157, 0, 14.309 | -198.157, 14.309, 10.5 | 15812 | true | 10.741 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | sa_kydong_434 / fc | 5771 | -192.751, 0, 13.297, -192.751, 0, 13.297 | -192.751, 13.297, 10.5 | 15812 | true | 16.186 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242183726 | sa_kydong_434 / fc | 5773 | -187.836, 0, 12.377, -187.836, 0, 12.377 | -187.836, 12.377, 10.5 | 15812 | true | 21.161 | false | R | wholly contained entity / collider centre inside reserved parcel or approach |
| w242192608 | tambac_phothuyen / prop | 362 | -544.842, 0.491, -869.4, -443.498, 4.553, -722.746 | — | 3762 | false | 8.181 | false | K | non-school neighbour or wider assembly not wholly contained |
| w242192608 | bs_tambac_rail322c / open | 1613 | -428.842, 2, -716.103, -331.509, 3.12, -565.476 | — | 7824 | false | 26.52 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_phuong_hq / house | 3905 | -104.928, 2, 309.819, -85.21, 11.684, 325.665 | — | 11462 | true | 21.536 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3908 | -105.516, 2, 297.121, -105.446, 3.7, 304.651 | — | 11464 | false | 20.682 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3909 | -95.016, 2, 297.121, -94.946, 3.7, 304.651 | — | 11464 | false | 31.164 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3910 | -98.769, 2, 304.535, -98.169, 4.4, 305.135 | — | 11465 | true | 27.394 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3911 | -94.793, 2, 304.107, -94.193, 4.4, 304.707 | — | 11465 | true | 31.384 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3912 | -93.138, 2.2, 303.347, -92.866, 3.2, 305.146 | — | 11466 | true | 33.022 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3913 | -91.15, 2.2, 303.133, -90.878, 3.2, 304.932 | — | 11466 | true | 35.015 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3914 | -89.162, 2.2, 302.919, -88.89, 3.2, 304.718 | — | 11466 | false | 37.01 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3915 | -87.174, 2.2, 302.705, -86.902, 3.2, 304.504 | — | 11466 | false | 39.005 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | (unnamed) / prop | 3916 | -101.581, 4.55, 303.922, -101.381, 5.45, 305.32 | — | 11467 | true | 24.578 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | ln_thanhtrang / house | 3917 | -101.655, 2, 286.231, -94.282, 12.365, 296.589 | — | 11472 | false | 26.283 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_row / house | 3980 | -87.738, 2, 284.84, -81.36, 15.665, 293.88 | — | 11480 | false | 40.313 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_row / house | 3983 | -82.271, 2, 284.251, -75.893, 9.065, 293.291 | — | 11480 | false | 45.714 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_phuong_hq / col | 3906 | -95.069, 0, 317.742, -95.069, 0, 317.742 | -95.069, 317.742, 9 | 11462 | true | 33.175 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | ln_thanhtrang / col | 3918 | -97.968, 0, 290.804, -97.968, 0, 290.804 | -97.968, 290.804, 5 | 11472 | false | 32.075 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_row / col | 3981 | -84.549, 0, 289.36, -84.549, 0, 289.36 | -84.549, 289.36, 4 | 11480 | false | 44.849 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_phuong_hq / fc | 3907 | -95.069, 0, 317.742, -95.069, 0, 317.742 | -95.069, 317.742, 15 | 11462 | true | 33.175 | false | K | non-school ward assembly: protect audited envelope |
| w680305271 | ln_thanhtrang / fc | 3919 | -97.968, 0, 290.804, -97.968, 0, 290.804 | -97.968, 290.804, 8 | 11472 | false | 32.075 | false | K | non-school neighbour or wider assembly not wholly contained |
| w680305271 | ln_row / fc | 3982 | -84.549, 0, 289.36, -84.549, 0, 289.36 | -84.549, 289.36, 2.5 | 11480 | false | 44.849 | false | K | non-school neighbour or wider assembly not wholly contained |

## SC07R (2026-11-15)

Legacy school ownership spans rails, piers, signs, guard houses, blocks, circle colliders and FC records. A merged fence at position zero must be matched by its complete world AABB. Untracking FC preserves its clearing effect across sink commit. FC alone does not reserve a street entrance against every placement system: use the existing landmark claim for trees and reserved discs for lamps, then verify the complete road-edge-to-gate corridor in the live world. A runtime that adds detail after startup must keep its scene root dynamic through static flattening and instance culling. A background ray does not certify a readable entrance; inspect native images and real depth-writing owners. KNOWLEDGE.md giữ nguyên theo WRITE_SET.

STATUS: GO
