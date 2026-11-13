# V2FIX2 — chia sẻ chương trình G15 T2/T3

**NO-GO cho nghiệm thu đầy đủ.** T3 đạt +10 và +8 ≤ 12; T2 đạt +8 ≤ 12. T0 còn +8 > 4, kill switch T0 khác 11 khóa không xuất hiện trong đối chứng BASE-vs-BASE, và P3/P4 vượt envelope. Có một lượt điều phối trùng đã vượt giới hạn ba browser; dữ liệu đó bị loại và T1 được đo lại.

## Nguồn và phạm vi

- BASE ghim: `bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99`; nhánh `mac/V2FIX2`. Không dùng ref noibo cục bộ.
- ASSETS_SHA: `0120be106238e95d8db230ce960061a1defa15ec`; git cat-file xác nhận commit; git archive assets/assets_lite vào E/assets, không tải mạng.
- E: `/Users/macstudio/hp-world-work/jobs-out/V2FIX2`. Các đường dẫn bằng chứng dưới đây tương đối E.
- macOS arm64; Node `v24.22.2`; Chromium `157.0.8103.51`. Mọi boot đồ họa của job dùng SwiftShader CPU qua openBox, không dùng gpulock. Không có số FPS, GPU timing hay chứng nhận hiệu năng GPU.
- FLIP áp dụng fix.patch và attachment `rel1711_v2default.patch` trong wt_flip: V2_DEFAULT=true cùng expectation của test release. Cây giao nộp giữ V2_DEFAULT=false trên BASE.
- Runtime chỉ sửa `js/v2/world_meshes.js`. Thêm tool, test, hai fixture JSON và báo cáo trong WRITE_SET. Không sửa budget, lib, boot, registry, flag, main, NPC hay các slice/import ghim của NX34b. Incidental: không có.
- SHA-256 runtime: `98dc2b5b66e815e522150db5975eb3ec598ff09b1a72a8ccffdb93a4c03ba1c8`. fix_measured.patch giữ đúng patch đã đưa vào A4; fix.patch cuối bao gồm fixture chứng minh A4 và báo cáo. measured_runtime.json/scope_audit.json chứng minh runtime không đổi sau đo; commit SHA ghi trong commit.json.
- 11/11 contract REQUIRES/REQUIRES_NOT đạt trên git show BASE; requires.json. Census tất cả chín đường dẫn JS của WRITE_SET trong BASE tests/tools: census.txt. Không đọc hay sinh final_gate.log.

## Attribution trước sửa

Mỗi tier có hai boot on và một boot off, sáu view cố định theo thứ tự cam_spawn, pano_001_h270, pano_014_h180, cam_high_lake, cam_street_low, game_6. Mỗi view giữ calls, triangles, programs, toàn bộ programCacheKeys, material/mesh/subsystem qua currentProgram và các chương trình unowned. Diff thuần Node dùng union khóa qua các view; programsOverBase luôn là max(0, max(programs on) − max(programs off)), đúng budget.evaluate, không dùng số khóa chỉ có ở on làm delta.

**installI1Materials sở hữu 0 khóa ở cả bốn tier**: materials_disabled, materials=false, actors=false, ownedRows=[], ownedLeases=0, warmedByI1=false. Không chọn boot.js/installI1Materials làm nguồn gây tăng chương trình.

BASE ghim hiện tại cho T3 +12 ở cả hai lượt, không tái hiện +15/+14 của attachment V2DEFb trên commit cũ. Kế hoạch A2 chọn ba chương trình G15 có nguồn bằng nhau để bỏ: dự phóng +12−3=+9 ≤12 (attribution_plan.json). Số tổng sau sửa còn dao động bởi các chương trình legacy/cached; chứng minh ba chương trình tiết kiệm nằm trong source_equality.json.

| Nguồn T3, union v2-only | BASE on1 | FLIP default1 | FLIP default2 |
| --- | ---: | ---: | ---: |
| js/v2/world_meshes.js | 6 | 4 | 4 |
| js/v2/world_meshes.js (cached/unowned) | 5 | 4 | 4 |
| js/v2/transit_meshes.js + js/v2/vehicle_kit_transit.js | 2 | 2 | 2 |
| js/v2/vehicle_kit_transit.js (cached/unowned) | 2 | 2 | 2 |
| js/npc4.js | 1 | 1 | 1 |
| js/npc4.js (cached/unowned) | 1 | 1 | 1 |
| unowned / hp_humanoid | 1 | 0 | 0 |
| unowned / landuse_ground | 0 | 1 | 0 |
| unowned / unnamed | 0 | 1 | 0 |

Bảng đầy đủ T0–T3 với nguyên cacheKeys, owner và tên chương trình: attribution_base.json, attribution_flip.json. Cached/unowned được giữ trong tổng renderer; nguồn của chúng chỉ được suy ra từ key/tên debug và được ghi rõ. A2 key table đã đưa vào tests/v2/fixtures/v2fix2/key_table.json, không có đường dẫn host.

## Thay đổi và chứng minh bằng nguồn

shareStreetSurfacePrograms so sánh toàn bộ vertex/fragment của ShaderLib.standard sau onBeforeCompile, defines đã sắp xếp và các cờ chương trình trước khi đổi key. Chỉ nhóm concrete/metal/soft MeshStandardMaterial opaque, không map, được xét. Bất kỳ hook/defines/state không bằng nhau đều giữ key gốc. T2/T3 gọi helper ngay trong factory; T0/T1 giữ đúng identity BASE. Kính và atlas giữ vật liệu/chương trình riêng.

Các bucket chỉ khác dữ liệu aSurface/vertex colour. Chia sẻ chương trình giữ sáu instance material, colour, opacity, map và owner riêng; không đổi geometry, màu, texture, transparency, shadow, fog hay envMap. Ba material chính giảm 3 → 1 identity; biến thể cache gồm hai bucket giảm 2 → 1. Tổng G15 giảm đúng ba chương trình ở mỗi boot T2/T3.

| Boot FLIP | __hp.tier | __hp.gpu | Chương trình sống của producer được dựng trong test | Nhóm GL đã chứng minh bằng nguồn | Chương trình tiết kiệm |
| --- | ---: | --- | ---: | ---: | ---: |
| T3_default1.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 6 | 2 | 3 |
| T3_default2.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 6 | 2 | 3 |
| T2_default.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 6 | 2 | 3 |

source_equality.json giữ các key trước/sau cùng SHA-256 nguồn đã mở rộng của từng nhóm. Hash raw vertex/fragment vẫn được giữ trong boot JSON. Khi so nguồn GL, chỉ dòng debug không được dùng `#define SHADER_NAME` được chuẩn hóa vì nó chứa material.name; mọi phần nguồn còn lại phải bằng nhau. Guard và test Node so shader template/hook/defines nguyên byte.

Fixture A4 xác nhận đúng 6 cacheKeys sống, bằng 6 identity Node của G15 street + G5f bus body/display. Đây là limit regression sau sửa; limit BUDGET T3 vẫn là 12. Các chương trình ambient/cached ngoài producer này vẫn nằm trong gate live.

## programsOverBase và P1–P5

| Tier (__hp.tier) | GPU (__hp.gpu) | BASE on1/on2 − off | FLIP default − off | Limit | P1 |
| --- | --- | --- | --- | ---: | --- |
| 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 106−104=2; 106−104=2 | 101−93=8 | 4 | FAIL |
| 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 104−97=7; 104−97=7 | 105−103=2 | 6 | PASS |
| 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 270−259=11; 270−259=11 | 267−259=8 | 12 | PASS |
| 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 271−259=12; 271−259=12 | 269−259=10; 267−259=8 | 12 | PASS |

| Tier | P1 | P2 | P3 | P4 | P5 programsOverBase row |
| --- | --- | --- | --- | --- | --- |
| T0 | FAIL | FAIL | FAIL | FAIL | FAIL |
| T1 | PASS | PASS | FAIL | FAIL | PASS |
| T2 | PASS | PASS | FAIL | FAIL | PASS |
| T3 | PASS | PASS | FAIL | FAIL | PASS |

- P2: T2/T3 có set key off bằng BASE. T1 khác sáu key, đúng sáu key thay đổi BASE-vs-BASE khi đo lại nên đạt ngoại lệ đã nêu. T0 khác 11 key; BASE off repeat có variance 0, nên FAIL. Không cho phép nới tập ngoại lệ.
- P3: ảnh và delta calls/triangles được so từng view/tier với cặp BASE độc lập. Các cặp không giống nhau mới có PNG đôi trong pairs/. Source equality không được dùng để miễn pixel/count mismatch. Chưa chứng nhận pixel trên material đã đổi; P3 FAIL.
- P4: tất cả chín boot FLIP hoàn tất, không có page/console error mới; getV2Enabled, features và phone app ids bằng đối chứng tương ứng. Bound calls/triangles BASE on + envelope vẫn FAIL. gates.json giữ từng delta, bound và row subsystem/prefix.
- P5: gọi evaluate(provisionalProfileFromTier(tier), sample), chỉ gate row programsOverBase. T0 row false. Các thiếu CPU/GPU timer/memory giữ missing, không tạo số thay thế.
- T0/T1 identity Node giữ nguyên BASE. T0 delta live tăng từ 2 lên 8 đi cùng off census 104 → 93 và các key legacy/cached khác; chưa chứng minh nguyên nhân. Không quy nó cho helper chỉ chạy T2/T3.

| Tier / boot | GPU | Calls total / limit | Calls main / limit | Tris total / limit |
| --- | --- | --- | --- | --- |
| T0 default | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 540 / 120 | 540 / n/a | 1192428 / 400000 |
| T1 default | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 632 / 180 | 632 / 140 | 1516956 / 1000000 |
| T2 default | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 732 / 500 | 532 / 320 | 4227732 / 4000000 |
| T3 default1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 731 / 650 | 527 / 380 | 4246274 / 6000000 |
| T3 default2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 732 / 650 | 527 / 380 | 4247042 / 6000000 |

Các breach calls/tris tuyệt đối của thế giới legacy được giữ để báo cáo, không dùng làm gate thay cho programsOverBase. Đây là max của sáu view không gian, không phải p95 thời gian.

## Kiểm thử và selector

- A3 BASE red: base-red.tap, exit 1, đúng hai assertion T3/T2 `8 > 6`; 5 pass, 2 fail, 0 skip, không SyntaxError/timeout. Chạy trước mọi sửa runtime.
- Cuối: final.tap và final-plain.tap đều 7/7, exit 0, 0 skip. Test tự nạp ../net/register.mjs ở câu lệnh đầu; repo imports chỉ chạy động sau đó. Có nguồn bằng nhau mọi tier, negative hook/defines/map/transparency/side và snapshot uniform/ownership.
- Hồi quy chỉ định: regression.tap, 131/131, exit 0; i1c_world và NX34b slice/import pins giữ xanh. tools/ci_brand_grep.mjs exit 0, brand.log.
- SELECTOR_FULL_SKIPPED: planning selector yêu cầu FULL vì key_table.json được 46 test dùng (>40). Theo MAC override, dùng chính reach/modes/stem của selector trên từng file thay đổi: hợp 551 file; explicit CLI chọn 576/1704 với full=false, concurrency=1. Không chạy full suite.
- selection.json giữ quyết định FULL gốc; per_file_selection.json và selection_explicit.json giữ phép chọn thay thế. Hai bản selector được chỉ định có cùng SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. Base dùng để tạo danh sách là SHA ghim, không phải noibo.
- Lệnh chạy: `dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base bf2da305631605b4e6e8d0a0a6f0f0b15cde3e99 --run --no-cache --files-from "$OUT/per_file_tests.txt" --concurrency 1`.
- Lượt CLI đầu hết timeout 2400s, exit `124`, sau khi hoàn tất root/v2/Pages và chạy một phần other/server. Không có dòng tổng kết TEST_SELECT cho lượt bị ngắt. Đã dùng chính runTests/planRuns của selector để chạy lại toàn bộ hai nhóm chưa hoàn tất: 296 file, không chọn thêm full suite. selection_resume.json và selector_segments.json ghi coverage 576 file khác nhau; mapdata chạy cả register/plain theo selector.
- Lượt 296 file cũng hết timeout 2400s, exit `124`, sau khi hoàn tất other và một prefix server. Con trỏ đã ghi worker/index mỗi ba giây; lượt cuối chạy lại từ một file trước con trỏ: server index 144, còn 97 file. selection_final_segment.json và selector_cursor.jsonl giữ phép nối và toàn bộ nhóm không bị bỏ.
- Dòng thực của phân đoạn cuối (97 file): `TEST_SELECT pass=1024 fail=0 files=97 ms=902790 skip=4`; raw exit `0`. Không cộng số của lượt bị ngắt thành một dòng TEST_SELECT giả. Mọi kết quả lỗi và timeout của hai lượt trước được giữ.
- Các file được chọn có code browser giữ harness headless hiện có: `tests/club_form.test.mjs`, `tests/gfx_xb10ardy_street.test.mjs`, `tests/lm/nx125_schools.test.mjs`, `tests/lm/nx142_wave3_register.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`, `tests/v2/g9_phone.test.mjs`, `tests/v2/nx276_needs_d2_glyphs.test.mjs`, `tests/v2/nxjdf_talent_consent_layout.test.mjs`. Không dừng vì nhãn Node-only của test mới; các opt-in skip của test cũ giữ nguyên trong raw log.
- Đối chứng base/env: base-doson.tap (cùng hash js/world.js lệch fixture), base-watchdog.tap (ba ENOENT /proc), base-root-env.tap (cùng G5b số thực arm64 và bốn lỗi prctl), base-i1e.tap (cùng ENOENT /proc). Các case NX07/NX75 yêu cầu Linux, NX08/NX76 thiếu /opt/box/game-shot.mjs và NX81 không thấy allocation barrier được tái hiện trong base-v2-env.tap; BASE có thêm failure nên không so tổng số failure.
- Pages: base-pages-head.tap, base-pages-glb.tap và base-pages-denial.tap tái hiện các finding HEAD hiện có; base-pages-nx83.tap tái hiện ba case lifetime/barrier. Các test deploy chỉ chạy stub/đường từ chối hiện có, không deploy thật. Không sửa tool text để làm chúng xanh.
- Server: base-server-i1.tap và current-server-i1.tap cùng ENOENT /work/i1a-restart-XXXXXX và /proc/self/task/<pid>/children. NX140 ban đầu trên BASE thiếu dependency nên kết quả đó không được dùng để tuyên bố giống lỗi. Sau khi liên kết dependency đã cài sẵn từ worktree, base-server-nx140-deps.tap tái hiện minimizedReplay=false và child-rss-ceiling; current-server-nx140.tap giữ replay tương ứng. Ba failure của lượt selector bị timeout không có error body cuối, nên giữ unresolved thay vì suy đoán chữ ký.
- base_env_summary.json giữ từng file/case/chữ ký và đối chứng. Các lỗi base/env không tự gây NO-GO. Các timeout và failure chưa khớp của selector vẫn là gap A5; hồi quy chỉ định và test mới đều xanh.

| Nhóm hoàn tất trong selector | Tests | Pass | Fail | Skip |
| --- | ---: | ---: | ---: | ---: |
| root+net (register) (100 file) | 876 | 863 | 10 | 3 |
| v2 (172 file) | 2848 | 2826 | 20 | 2 |
| pages+wave7+mapdata (9 file) | 179 | 172 | 6 | 1 |
| other (55 file) | 860 | 852 | 0 | 8 |
| server (97 file) | 1028 | 1024 | 0 | 4 |

Prefix server 144 file còn lại được chứng minh bằng thứ tự worker và con trỏ; không có tổng TAP nhóm vì lượt bị timeout. Các case lỗi server đã thấy được giữ nguyên. Coverage union: 576/576 file, missing=0, extra=0, full=false; đây không phải tuyên bố toàn bộ selector xanh.

Watchdog Linux làm kẹt các worker do timer và fixture con còn sống sau ENOENT. Chỉ PID của chính session có ancestry và cwd đã kiểm tra được dọn; audit trong watchdog_cleanup.json, watchdog_worker_cleanup.json và i1e_cleanup.json. Không dùng kill theo tên, cổng hay SHA, không signal tiến trình job khác. Các failure gốc vẫn giữ nguyên.

## Boot ledger

| Input | __hp.tier | __hp.gpu | boot ms | Errors / console errors | Views |
| --- | ---: | --- | ---: | --- | ---: |
| base/T0_off.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22815 | 0 / 0 | 6 |
| base/T0_off_repeat.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22244 | 0 / 0 | 6 |
| base/T0_on1.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22778 | 0 / 0 | 6 |
| base/T0_on2.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 32899 | 0 / 0 | 6 |
| base/T1_off.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 33428 | 0 / 0 | 6 |
| base/T1_off_repeat.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 22022 | 0 / 0 | 6 |
| base/T1_on1.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 33585 | 0 / 0 | 6 |
| base/T1_on2.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 33460 | 0 / 0 | 6 |
| base/T2_off.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 52712 | 0 / 0 | 6 |
| base/T2_on1.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 53699 | 0 / 0 | 6 |
| base/T2_on2.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 52226 | 0 / 0 | 6 |
| base/T3_off.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 46782 | 0 / 0 | 6 |
| base/T3_on1.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 47012 | 0 / 0 | 6 |
| base/T3_on2.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 47867 | 0 / 0 | 6 |
| flip/T0_default.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 46385 | 0 / 0 | 6 |
| flip/T0_off.json | 0 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 47181 | 0 / 0 | 6 |
| flip/T1_default.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 18511 | 0 / 0 | 6 |
| flip/T1_off.json | 1 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 18961 | 0 / 0 | 6 |
| flip/T2_default.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 46988 | 0 / 0 | 6 |
| flip/T2_off.json | 2 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 47000 | 0 / 0 | 6 |
| flip/T3_default1.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 44204 | 0 / 0 | 6 |
| flip/T3_default2.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 44417 | 0 / 0 | 6 |
| flip/T3_off.json | 3 | ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver) | 43725 | 0 / 0 | 6 |

23 boot hợp lệ: 12 BASE, 9 FLIP, 2 BASE-off repeats. Tất cả có sáu view và kiểm overlay=false trước ảnh. requires.json, base/*, flip/* giữ asset fallback/missing, URL, boot phase, calls/tris, cacheKeys, attribution, compiler hashes và v2 state.

## Follow-up trong nguồn chỉ đọc

Nguyên cacheKeys, SHA-256 và count trong followups.json. Đây là inventory/investigation, không phải kết luận các nguồn này có bug shader hay quyền sửa chúng.

| file:line | cacheKeys / chương trình | Count T0 P2 |
| --- | --- | ---: |
| js/lm/quanhoa.js:94 | qh_flat; hai khóa legacy/cached | 2 |
| js/lm/quanhoa.js:95 | qh_wood; hai khóa legacy/cached | 2 |
| js/lm/quanhoa.js:37 | qh_flowers; hai khóa legacy/cached | 2 |
| js/lm/kit.js:209 | lm_cutout; hai khóa legacy/cached | 2 |
| js/lm/kit.js:200 | lm_glass | 1 |
| js/lm/nhahat.js:262 | lm_nhahat_portrait | 1 |
| js/vehicles.js:135; js/traffic.js:194 | kit_veh (hp_kit_v3, none/true/false/veh) | 1 |

T3 còn các khóa npc4_dither_v1 (js/npc4.js:484–490) và hp_humanoid (js/character.js:20–21); giữ nguyên, đầy đủ trong attribution JSON. Điều tra parity/readiness/clock của capture trước khi sửa nguồn khác: tools/qa/gfx/diet_lib.mjs, js/v2/integration/world.js:21 và các row bus/NPC/streaming trong gates.json. Không quy attribution hình ảnh cho một file khi chưa có bằng chứng.

## Gaps, kiểm tra phạm vi và quy tắc host

Các lần công cụ QA đầu đóng origin/story quá sớm hoặc còn story3-panel được loại, giữ trong base_qa_workflow_attempts. Tool cuối dùng chính các control Start/Confirm/Close và kiểm không còn overlay. Không dùng ảnh panel che cảnh làm bằng chứng parity.

resource_audit.json ghi FAIL giới hạn browser: một bộ điều phối trùng đã tạo sáu browser của job cùng lúc. Đã xác minh PID/cwd trước khi dừng ba lượt trùng, loại cả hai bộ T1 và đo lại T1 bằng một bộ ba sau khi coordinator trước thoát. Không nhận lịch sử đó là tuân thủ ≤3 browser.

A6 và commit: scope_audit.json, self_review.md, commit.json ghi các kiểm tra cuối. Chỉ sáu tệp WRITE_SET được giao; auxiliary worktrees được dọn sau đối chứng. Không push, deploy, release, cài đặt, tải asset hay dùng API trả phí; không đọc auth homes/credentials, không child agents. Không có owner/visual approval.

## V2FIX2 (2026-11-14)

Đếm riêng identity của producer, chương trình sống và chương trình cached/unowned. Nhánh material disabled không thể được gán quyền sở hữu một chương trình chỉ vì nó nằm trên đường boot. Gộp key phải chứng minh hook/defines/nguồn giống nhau và giữ uniform/owner riêng. Số compile giảm không thay thế chứng nhận ảnh, kill switch và envelope. Chỉ dùng một coordinator, đợi process exit trước batch kế tiếp.

STATUS: NO-GO: T0 P1/P2/P5 và P3/P4 chưa đạt; giới hạn browser từng bị vượt trong lượt đã loại
