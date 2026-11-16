# NPCIDLE1 — Dáng đứng NPC bình tĩnh

Ngày 16/11/2026. Nhánh riêng `mac/NPCIDLE1`; base duy nhất `ac3306670e2030e52d5383dc571fad8dd8ba0525`. Mã runtime đã commit tại `6da674c1c3d2777ff49079851c44ad137997f54d` (sau `52f02bf79`, `304a5400c`). E = `/Users/macstudio/hp-world-work/jobs-out/NPCIDLE1`.

GO cho A–E và các clip Idle được thay; Rest P4/P7 giữ theo ngoại lệ chủ dự án. Các lỗi hồi quy còn lại đã được tái hiện trên base macOS, liệt kê bên dưới.

## Thay đổi

- A: tại cả đường tải template thường và `prefetchWarmup`, thay riêng clip tên `Idle` bằng 24 track quaternion nam N1, `restNpc · restN1⁻¹ · qN1(t)`. Bỏ translation, giữ độ cao hông, tên/thứ tự clip, `Walk` và `Rest`; mỗi template chỉ chuẩn bị một lần. Rest gù của P7 vẫn là nền của delta.
- Dữ liệu số được trích tất định từ `assets/N1_Nam.glb` ở pin `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`. JSON 187.762 byte, SHA-256 `68610a0d2919d608926fb910ca381ed00cff252b8deecdfb80e52c9f305b9e63`. Đóng 0,3 giây cuối của bản sao dành cho NPC để loại bước nhảy nhỏ nhưng nhanh ở điểm nối vòng của nguồn nam. Clip nam của người chơi giữ nguyên. Công cụ và test tái tạo đúng từng byte.
- B: nhìn người chơi được tính mỗi khung, easing 4/s, thân tối đa 120°/s, vùng chết 20°, thân trong ±40° quanh `baseYaw`, trở về khi người chơi cách trên 8 m. Đầu ramp tối đa 90°/s, clamp ±25°, áp quanh world-up sau mixer; phục hồi pose mixer trước khung sau để không cộng dồn. Bỏ qua NPC ngồi; `headYaw` luôn hữu hạn.
- C: đổi clip hòa trong 0,25 giây bằng `crossFadeFrom`, thay cho `stopAllAction` mỗi lần chuyển.
- D: sway fallback yaw 0,12 → 0,03 rad và pitch 0,02 → 0,01 rad, giữ chu kỳ cũ.
- E: đã thực hiện trong cửa sổ T+120 phút sau khi A–D xanh. Chỉ `Idle` nữ N1/N2 shared được clone và blend smoothstep 0,3 giây cuối về frame đầu; không đổi nam hoặc clip khác. Registry N1 chỉ import quaternion khi thực sự có animation nữ.
- Thêm đúng JSON số vào `tools/pages_manifest.json` để build chứa dependency được import động. Không thay GLB, `assets/**`, `ASSETS_SHA`, hệ NPC khác, server, lm/nq, công cụ quét chữ hoặc quy trình phát hành.

## FK trên skeleton thật: full và lite

`tests/npcidle1.test.mjs` đọc GLB trực tiếp từ object Git ở pin asset, dựng đầy đủ hierarchy/TRS và phát clip qua AnimationMixer. Đo Head→headfront, trục hông và Foot→Toe trong world space ở 60 Hz, qua hai vòng liên tiếp gồm điểm wrap. Mỗi hàng dưới được kiểm riêng trên cả full và lite; số hai bản bằng nhau. Đơn vị góc là độ, tốc độ là độ/giây; đảo hướng chỉ tính biên lớn hơn 3°.

| Base | Head trước → sau | Hips sau | Chân trái / phải sau | Head tối đa /s | Đảo hướng sau |
|---|---:|---:|---:|---:|---:|
| P1 | 246,975 → 1,788 | 1,220 | 0,753 / 0,433 | 8,096 | 0 |
| P2 | 243,664 → 1,468 | 1,237 | 0,557 / 0,278 | 6,911 | 0 |
| P3 | 243,664 → 1,454 | 1,234 | 0,976 / 0,329 | 6,818 | 0 |
| P5 | 243,664 → 1,373 | 1,232 | 0,882 / 0,393 | 6,375 | 0 |
| P6 | 243,664 → 1,497 | 1,237 | 0,721 / 0,297 | 7,066 | 0 |
| P7 | 243,664 → 1,156 | 1,219 | 0,747 / 0,567 | 4,398 | 0 |
| P8 | 243,664 → 1,505 | 1,239 | 0,583 / 0,325 | 7,125 | 0 |

Toàn bộ 14 trường hợp có clip `Idle` đạt Head ≤10°, Hips ≤3°, chân ≤2°, Head ≤20°/s và 0 đảo hướng lớn. Test còn kiểm tên clip, track chỉ rotation, hip rest không đổi và tính idempotent.

Ngoại lệ được giữ theo yêu cầu A: P4 chỉ có `Rest`, không có `Idle`. Full/lite P4 giữ nguyên byte clip và số đo: Head 15,623°, Hips 1,500°, chân 3,077°/2,492°, tốc độ đầu 22,865°/s; 6 đảo hướng qua hai vòng. Không nhận P4 `Rest` là đạt bộ ngưỡng `Idle` mới. `Rest` riêng của P7 cũng giữ nguyên. Chi tiết trước/sau mọi trục: `E/fk.json`.

## Đo trong engine và ảnh chủ dự án

GPU thật qua `tools/qa/launch.mjs` / `tools/qa/gpulock.mjs` (mac preload dùng chung lease): `__hp.gpu = ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Chuỗi trước/sau ở `__hp.tier = 3`; kiểm trang phục bổ sung ở tier 3 và 1. Chứng cứ GPU NPCIDLE1 không dùng SwiftShader hoặc D3D11. Một số browser regression hiện hữu tự chọn SwiftShader (ví dụ LTSTADEXT raster); đã chạy headless theo selector, chỉ tính là kiểm chức năng của test đó, không dùng cho tuyên bố GPU thật.

Camera, seed 734127, giờ 10 và thời tiết clear cố định. Bản trước chỉ thay ba module runtime bằng blob đúng base; mọi GLB cùng pin, tải qua server loopback cổng ephemeral. Nhân vật thật: P3 `hien_lai`, role `11`, loop `wait`; P2 `guide`, role `31`, loop `point`. Khi đo Idle, người chơi cách 12 m và sample xác nhận clip `Idle` suốt 720 khung.

| NPC | FK Head trước → sau | Engine Head 8 s trước → sau | Đảo hướng engine >3° | Tốc độ Head engine sau |
|---|---:|---:|---:|---:|
| P3 | 243,664 → 1,454 | 246,714 → 1,348 | 8 → 0 | 18,827 |
| P2 | 243,664 → 1,468 | 243,410 → 1,480 | 8 → 0 | 13,846 |

Engine được sample mỗi khung qua Head→headfront. Cách đếm gồm seam thật nên số đảo hướng trước có thể khác khảo sát chỉ xét phần trong clip. Khi người chơi đi vòng 3 m trong 12 giây: bước `a.yaw` lớn nhất 6,5° → 2,0°/khung 60 Hz, độ lệch thân lớn nhất 178° → 40°, head offset sau ≤25°. Test thêm head ≤90°/s, dead zone 19°, trở về base khi ra xa, nhiều baseYaw quanh ±π và không cộng dồn head overlay qua 500 khung có mixer cadence thấp.

Mỗi thư mục sau có đúng 180 JPEG liên tục `00000.jpg`…`00179.jpg`, 1280×720, q85, 15 hình/giây trong 12 giây:

- `E/owner/idle_P3_truoc/`, `E/owner/idle_P3_sau/`
- `E/owner/idle_P2_truoc/`, `E/owner/idle_P2_sau/`
- `E/owner/idle_quay_truoc/`, `E/owner/idle_quay_sau/`
- `E/owner/idle_nu_truoc/`, `E/owner/idle_nu_sau/`

Tổng 1.440 khung, 152855778 byte; SHA-256 từng ảnh ở `E/owner/frames-manifest.json`. Dùng 4 bước mô phỏng 60 Hz cho mỗi JPEG; đây là chứng cứ chuyển động, không phải phép đo FPS thời gian thực. Camera đứng yên ở P2/P3/nữ; `quay` đi vòng bán kính 3 m như yêu cầu. `E/capture-truoc.json`, `capture-sau.json` có raw 60 Hz, tier/GPU, camera/target và `errors=[]`, `missing=[]`. Phân tích: `E/engine-measurements.json`, công cụ `E/analyze-evidence.mjs`. Tóm tắt tiếng Việt 10 dòng: `E/owner/idle_tom_tat.txt`.

Đã xem đủ 12 ảnh tay–thân P1/P3 × full/lite × chính diện/góc chéo/ngang, chờ `meshFade=1`, xác nhận đúng source key full `:0`/lite `:1` và đủ 24 track rotation. Không thấy tay xuyên thân/tạp dề rõ ở các góc này; tay P3 nằm sát ngoài đùi. Bản lite hiện các mảng mép da/tóc/lưới rỗ, nên ảnh full cho đường biên trang phục rõ hơn; không sửa asset trong tác vụ này. Ví dụ `E/owner/arm_P1_full_front_sau.jpg`, `arm_P1_full_side_sau.jpg`, `arm_P3_full_quarter_sau.jpg`, `arm_P3_lite_side_sau.jpg`; toàn bộ ở `E/arm-check.json`. Riêng buổi kiểm trang phục cô lập từng NPC để không bị near-ring cap đổi full thành lite; dời cùng actor P1 tới khoảng trống (648,190) trong QA, không đổi code game hoặc clip. Các chuỗi video vẫn dùng vị trí/population gốc.

## Nối vòng Idle nữ

Đo chênh quaternion world của cả 24 bone giữa t=0 và t=duration, phát LoopOnce để không nhầm việc mixer tự wrap là seam bằng 0:

| Nguồn, cả full/lite | Sai lệch lớn nhất trước | Sau |
|---|---:|---:|
| N1_Nu | 10,942363° | 0,000009° |
| N2 shared N1_body_female | 10,936306° | 0,003281° |

Đạt ≤1° cho mọi bone. Test khóa array/value clip nam không đổi và các clip nữ khác giữ đúng object. `E/female-seams.json` có số từng bone. Trong video nữ, biên quay đầu vẫn khoảng 6,37° như trước; tốc độ đỉnh đo 8 giây giảm 224,39 → 19,13°/s khi hết bước nhảy nối vòng.

## Kiểm thử

- Test mới: 23 ca đạt trên bản sửa. Chạy với `NPCIDLE1_BASE=1` lấy production source ba module từ `git show <BASE>:<file>`; 20 ca đỏ, 3 ca xanh (source hash và hai trường hợp P4 Rest). Lỗi FK đầu tiên trên base: Head 246,974699° >10°. Đây là fails-on-base bằng skeleton/clip thật, không chỉ kiểm thiếu tên hàm. Log `E/fails-on-base.log`.
- Trọng tâm, cả plain và `--import ./tests/net/register.mjs`: 181 ca, 180 đạt, 0 lỗi, 1 skip có sẵn do thiếu `gltfpack 1.3 library.js/WASM`. Các file: `tests/npcidle1.test.mjs`, `tests/linh_seat.test.mjs`, `tests/net/economy_review.test.mjs`, `tests/npc4_seated.test.mjs`, `tests/npc4_lod_regression.test.mjs`, `tests/npc4_npcqfix.test.mjs`, `tests/a2g_npc4_geom.test.mjs`. Log cuối `E/focused-plain.log`, `E/focused-register-final.log`.
- Seated giữ `poseOK`, không cộng offset, yaw 1,2 và `headYaw` hữu hạn. Không tái sinh/sửa fixture real-clip, không đổi test seated/geom hiện hữu.
- Hai oracle Pages được phép sửa đều xanh: `E/manifest-oracles.log`. Test handoff thêm bởi thay KNOWLEDGE đạt: `E/selector-extra-handoff.log`.
- `tools/diag.mjs`: TIER3 Apple Metal, mọi thực thể OK, 0 lỗi JS, không URL thiếu; `E/diag-head.log`, `diag-head-http.json`.
- `tools/waterbfs.mjs`: 5/5 đích tới được; `E/waterbfs.log`, `water_debug.png`.
- `planBuild` ở commit runtime `6da674c1c3d2777ff49079851c44ad137997f54d`: default và `phocang` đều `errors=[]`, đều có JSON Idle; `E/plan-build.json`, `plan-build.log`. Chỉ lập kế hoạch, không dựng/phát hành site.

### Selector bắt buộc

Lệnh: `timeout 5400s node --import E/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ac3306670e2030e52d5383dc571fad8dd8ba0525 --run --test-timeout 180000`.

Wrapper E chỉ thêm `--test-force-exit` vào argv của Node test con vì selector tự tạo argv, không kế thừa cờ trên Node cha. Không sửa selector/test fixture. Dùng sau khi fixture I1e cũ đọc `/proc` làm lượt đầu không thoát; đối chứng base với cờ này tái hiện cùng lỗi `/proc` và thoát sau 14 giây (`E/base-i1e-force-exit.log`). Lượt đầu giữ nguyên log `E/test-select-run.log`, đã dừng riêng sáu tiến trình con sau khi xác minh ancestor của shell launch, thời điểm tạo PID và cwd đều thuộc worktree này; `E/original-selector-stop.json` ghi từng lần kiểm trước tín hiệu. Không phát tín hiệu theo tên/port/SHA hoặc tới job khác. Lượt hoàn tất ở `E/test-select-final-run.log`. Chỉ chạy tập được chọn, không chạy full suite; browser test hiện hữu được chạy headless như selector chọn.

Ba lỗi Linh và một lỗi hợp đồng loader buffer ở lượt đầu đã sửa bằng JSON module, guard kết quả loader và import Three khi cần; cả bốn ca nằm trong 181 ca trọng tâm cuối xanh. Ở đầu lượt retry, census E10 còn thiếu khai báo pin của test mới; đã thêm đúng một dòng registry theo ngoại lệ incidental, không đổi assertion. Kiểm E10 cuối xanh. Sau khi có báo cáo và dòng census này, kế hoạch cuối là 856/1907 (full=no), gồm 842 file của lượt chính (841 chạy + 1 Darwin skip) và 14 file bổ sung; các file bổ sung được chạy riêng, log `E/census-regressions.log` và `E/selector-extra-other.log`. Danh sách và log tương ứng của từng file bổ sung ở `E/selector-coverage.json`; kế hoạch cuối và dòng INFO ở `E/test-select-report-plan.json`, `test-select-report-plan.log`.

`tests/qa/nx265_d13_evidence.test.mjs:319` có một timeout 20 giây khi spawn Node con trong nhóm song song `other`. Chạy lại nguyên file, cùng chế độ plain/force-exit trên bản sửa và base đều đạt 64/64 trong khoảng 3,1 giây (`E/head-nx265-full.log`, `E/base-nx265-full.log`). Ghi nhận timeout thoáng qua đã hết khi retry; không gán nó thành một lỗi assertion được tái hiện trên base.

```text
TEST_SELECT_INFO base=ac3306670e2030e52d5383dc571fad8dd8ba0525 changed=10 selected=842/1907 full=no graph_ms=632 parsed=5429 reparsed=0
TEST_SELECT pass=9394 fail=37 files=841 ms=4119665 skip=79
```

Kết quả thô được giữ nguyên, gồm các lỗi/cancel đã có trên base và hai lỗi đã đóng khi sửa/retry; không nhận raw selector là xanh hoàn toàn.
Reporter gộp 33 fail và 4 cancel vào trường fail; trường skip gồm 78 skip và 1 todo.

| Nhóm lượt chính | Ca | Đạt | Fail | Cancel | Skip | Todo |
|---|---:|---:|---:|---:|---:|---:|
| [root+net (register)] 255 tệp, concurrency=1 | 2262 | 2199 | 11 | 0 | 51 | 1 |
| [v2] 180 tệp, concurrency=1 | 2879 | 2862 | 15 | 0 | 2 | 0 |
| [pages+wave7+mapdata] 56 tệp, concurrency=4(env) | 581 | 578 | 1 | 2 | 0 | 0 |
| [other] 109 tệp, concurrency=4(env) | 1739 | 1715 | 1 | 2 | 21 | 0 |
| [server] 241 tệp, concurrency=1 | 2049 | 2040 | 5 | 0 | 4 | 0 |

Dòng FAILED thô ghi 19 file. Mọi file đã có kết luận và log trong `E/selector-classification.json`; không còn lỗi chưa phân loại. Census E10 được sửa bằng dòng incidental đã duyệt và kiểm lại 3/3 ở cả hai chế độ; NX265 hết timeout khi retry toàn file 64/64 trên cả bản sửa/base. Các lỗi/cancel còn lại tái hiện trên đúng base như bảng bên dưới.

14 file bổ sung theo kế hoạch cuối: nhóm census/root 43 ca, 41 đạt và 2 lỗi consumer/parent NX20 giống hệt base; nhóm NQ03/voice QA 91/91 đạt. Kiểm E10 sau sửa cũng đạt 3/3 plain và 3/3 register. Danh mục 856 file = 841 lượt chính + 14 bổ sung + 1 Darwin skip; không chạy full suite.

### Các lỗi base/env đã đối chứng trên đúng base

Base worktree riêng ở `E/base`, không dùng ref noibo của máy. Không nới assertion để che lỗi:

| File | Kết quả giống base trên Mac | Bằng chứng |
|---|---|---|
| `tests/a10_lm_night.test.mjs` | 1 hash số hình học khác snapshot | `E/base-a10.log` |
| `tests/gfx_xb2c_health_world_t1.test.mjs`, `gfx_xb2c_health_world_t3.test.mjs` | 2 health fail vì pin không có `assets[_lite]/horizon/land.png`; các pha load/cache khác đạt | `E/base-health.log`, `base-health/world/{T1,T3}/health.json` |
| `tests/gfx_xb5bsl_slices.test.mjs` | 1 dispatch-tape hash khác snapshot | `E/base-xb5bsl.log` |
| `tests/npc4_gpulock.test.mjs` | 1 poll 3000 ms bị mac preload đổi 250 ms | `E/base-gpulock.log` |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 fixture `prctl` Linux không có trong libc macOS | `E/base-other.log` |
| `tests/world1_ridge_dragons.test.mjs` | 1 hash số ridge khác snapshot; đối chứng có register giống selector | `E/base-ridge.log` |
| `tests/v2/i1e_activation.test.mjs` | 1 `ENOENT scandir /proc` ở smoke timeout | `E/base-i1e-force-exit.log` |
| `tests/nx20_hermetic_inputs.test.mjs` (bổ sung do census) | flow g5b và parent có cùng deep-equal lỗi ulp: -0,7253087079993067 so với -0,7253087079993069; message assertion của consumer giống hệt base | `E/census-regressions.log`, `E/base-nx20.log` |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 target bị từ chối: NX75 supervisor yêu cầu Linux `/proc` và `prctl`; ca mutation còn lại đạt cả hai bản | `E/base-nx07-final.log` |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 lỗi giống base: không giữ được migration startup trên host không hỗ trợ; 3 lỗi supervisor Linux/darwin | `E/base-nx75-76.log` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` | 8 ca cùng lỗi hook NX08: máy Mac không có owner `/opt/box/game-shot.mjs` | `E/base-nx75-76.log` |
| `tests/pages/build_pages.test.mjs:175` | assertion byte của `assets/art/cde/D_portrait_man_ga.webp`: actual 10650, expected 42648, giống hệt base; planner trước assertion vẫn `errors=[]` | `E/base-pages-head.log` |
| `tests/pages/rgclean3g_slice.test.mjs:193,243` | 2 ca bị cancel vì promise pending/event loop resolved; chạy cả file tái hiện giống base, chạy riêng hai ca đều đạt trên cả hai bản | `E/head-rgclean3g-full.log`, `E/base-rgclean3g-full.log`, các log `*-rgclean3g-plain.log` |
| `tests/nq/nqname_identity.test.mjs:151,176` | 2 ca bị cancel với cùng lỗi promise pending/event loop resolved; chạy lại nguyên file plain trên cả bản sửa/base đều 5 đạt, 2 cancel | `E/head-nqname-full.log`, `E/base-nqname-full.log` |
| `server/test/i1a_economy.test.js:50` | cùng `ENOENT mkdtemp /work/i1a-restart-XXXXXX` vì đường dẫn fixture Linux không có trên Mac | `E/head-server-i1a-i1e.log`, `E/base-server-i1a-i1e.log` |
| `server/test/i1e_internal.test.js:24` | cùng `ENOENT open /proc/self/task/<pid>/children`; các ca boot còn lại trên base đều đạt | `E/head-server-i1a-i1e.log`, `E/base-server-i1a-i1e.log` |
| `server/test/nx140_gateway_seq_fuzz.test.js:9,24,39` | cả 3 lỗi trùng base: hai ca có `minimizedReplay.verified=false`, ca seeded dừng ở `child-rss-ceiling` / `resource-baseline`; không đổi ngưỡng tài nguyên hoặc assertion | `E/head-server-nx140.log`, `E/base-server-nx140.log` |

`TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là skip base/env do selector cung cấp; laptop CI chạy lại Linux. Các browser health test vẫn được chạy headless dưới lease GPU. Không coi thiếu `/proc`, hàm Linux, snapshot số Mac hoặc asset pin thiếu giống base là lỗi NPCIDLE1.

## Test oracles updated

Quyết định được trích từ WRITE_SET NPCIDLE1: khi chọn JSON, “add it to tools/pages_manifest.json only if the build requires it, and then also the byte-compare subtraction regexes in tests/pages/rgclean3b_slice.test.mjs + rgclean3d_slice.test.mjs, same shape as culturalInclude”. Build cần JSON vì template import module này; plan xác nhận có tệp và không có lỗi.

- `tests/pages/rgclean3b_slice.test.mjs:336` thêm đúng regex `idleInclude` khóa path, why và vị trí trước `content/npc4/expand.json`; tại dòng 339 danh sách trừ `[schoolInclude,culturalInclude]` → `[schoolInclude,culturalInclude,idleInclude]`.
- `tests/pages/rgclean3d_slice.test.mjs:222` thêm cùng regex chính xác; tại dòng 227 danh sách trừ `[schoolInclude,culturalInclude]` → `[schoolInclude,culturalInclude,idleInclude]`.

Cả hai vẫn yêu cầu đúng một row được duyệt và so hash mọi byte còn lại với baseline riêng. Không xóa test, không sửa assertion khác. Đây là hai tệp nằm trong ngoại lệ WRITE_SET được nêu đích danh, không dùng miễn trừ tùy ý.

## Incidental

`tests/e10_hermetic_census.test.mjs:30`: thêm một dòng `CENSUS_ALLOW` khai báo pin asset 9073cf7f và base ac3306670 của `tests/npcidle1.test.mjs`; Git read offline có timeout, thiếu pin/hash sai phải fail, không skip. Lý do: test mới được Git track làm registry phát hiện thêm đúng một đầu vào. Tổng incidental 1 dòng, không đổi assertion logic, đúng ngoại lệ CENSUS INCIDENTAL (13/11) chủ dự án cung cấp. E10 cuối đạt 3/3 ở plain lẫn register (`E/e10-final-plain.log`, `e10-final-register.log`).

Các tệp còn lại đều trong WRITE_SET: ba module runtime được phép, `tools/npc/extract_n1_idle.mjs`, `content/npc4/idle_n1.json`, manifest và hai oracle được cho phép, test mới, KNOWLEDGE §8e và báo cáo này. E chứa evidence/tools QA và base worktree riêng. Không push, deploy, restart server sản phẩm, release, repin, thêm GLB, cài package, fetch mạng hay dùng child agent.

STATUS: GO
