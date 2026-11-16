# NPCIDLE3F — căn tay Meshy và dựng lại gói chọn M1/M2

Base/diff duy nhất: `00baed9b88d69f541abf23464b90cc874381d3b1`. Nhánh `mac/NPCIDLE3F`.
E = `/Users/macstudio/hp-world-work/jobs-out/NPCIDLE3F`.
Commit sửa code: `59329fe4ef2371e3d07c3cde44e88ececd2eba13`.

## Kết quả và merge đầu vào

Đã sửa sai lệch retarget làm tay P3 mở rộng hơn carrier; M1/M2 vẫn đạt FK và gate xuyên trang phục. Chỉ hai ứng viên được ship, mặc định vẫn `MALE_IDLE_VARIANT = 'C3'` tại `js/npc_idle_variant.js:4`. Không sửa `js/npc4.js`, các `n1_*.js`, `js/character.js`, dữ liệu C1–C3 hay đường nữ.

Lệnh mở đầu `git merge --no-ff fix/NPCIDLE3` trả “Already up to date”: ref này ghim ở `092284a6c6af4398bc184d6badb45cd9c0640985`, trước implementation NPCIDLE3. Tìm thấy implementation đầy đủ tại `mac/NPCIDLE3 = 8e8b5937abef98215e39063bc936af1397bfcd13`, đúng SHA trong `jobs-out/NPCIDLE3/final-handoff.json`; đã merge ref này vào nhánh job bằng commit `2aece144bf702e10d745f0f3de1c7d4eae7b619a`. Hai conflict oracle Pages được giải bằng cách giữ cả include M và include ảnh lớp NQCLASS2 đang có trên base. Không sửa ref của job khác.

## Góc tay trước/sau

Góc 3D từ phương thẳng đứng xuống (world −Y), không đọc Euler local hay chỉ chiếu lên ảnh. Tay trên là Arm→ForeArm; cẳng tay là ForeArm→Hand. Đo nguồn GLB idle_b thật, P3 `npc4_P3_l0_f1.glb` và N2 học sinh ở bốn thời điểm mỗi clip; full/lite có trong regression. M1 lấy 0/0,4/0,8/1,2 s; M2 lấy 0/1,5/3/4,5 s, đều trước vùng đóng đuôi nguồn. P3 giữ cosmetic scale x=0,93.

Angles in degrees from world down (-Y), via Arm → ForeArm. Four raw-source samples before the loop blend; P3 retains its production x=0.93 scale.

| Variant | Rig | Time s | Carrier L / R | Before L / R | After L / R |
|---|---|---:|---:|---:|---:|
| M1 | P3 | 0 | 14.77 / 11.38 | 21.48 / 20.99 | 13.95 / 10.83 |
| M1 | P3 | 0.4 | 12.23 / 11.84 | 20.26 / 21.54 | 11.56 / 11.39 |
| M1 | P3 | 0.8 | 13.14 / 12.58 | 20.35 / 24.02 | 12.61 / 11.80 |
| M1 | P3 | 1.2 | 16.81 / 12.29 | 21.88 / 23.01 | 16.17 / 11.52 |
| M1 | N2 student | 0 | 14.77 / 11.38 | 12.57 / 10.97 | 14.77 / 11.38 |
| M1 | N2 student | 0.4 | 12.23 / 11.84 | 9.86 / 11.27 | 12.23 / 11.92 |
| M1 | N2 student | 0.8 | 13.14 / 12.58 | 10.88 / 12.18 | 13.17 / 12.57 |
| M1 | N2 student | 1.2 | 16.81 / 12.29 | 14.78 / 12.00 | 16.77 / 12.25 |
| M2 | P3 | 0 | 15.28 / 13.21 | 24.82 / 24.21 | 14.28 / 12.35 |
| M2 | P3 | 1.5 | 16.08 / 16.97 | 25.52 / 28.04 | 15.05 / 16.03 |
| M2 | P3 | 3 | 14.82 / 13.19 | 24.24 / 24.41 | 13.84 / 12.35 |
| M2 | P3 | 4.5 | 17.89 / 16.36 | 27.33 / 27.14 | 16.85 / 15.40 |
| M2 | N2 student | 0 | 15.28 / 13.21 | 13.50 / 13.14 | 15.28 / 13.21 |
| M2 | N2 student | 1.5 | 16.08 / 16.97 | 14.44 / 17.25 | 16.07 / 16.93 |
| M2 | N2 student | 3 | 14.82 / 13.19 | 12.98 / 13.16 | 14.82 / 13.21 |
| M2 | N2 student | 4.5 | 17.89 / 16.36 | 16.52 / 16.64 | 17.91 / 16.29 |

C3 at 1/3/6 s: P3 left/right 7.45°; N2 left/right 8.00°. The original source motions still hold their arms farther out than C3 after the retarget error is removed.

Forearm angles (ForeArm → Hand), ranges across the same four times:

| Variant | Rig | Carrier L / R | Before L / R | After L / R |
|---|---|---:|---:|---:|
| M1 | P3 | 15.61–17.52 / 16.91–20.16 | 31.09–31.96 / 34.47–37.70 | 14.77–16.74 / 16.47–19.62 |
| M1 | N2 student | 15.61–17.52 / 16.91–20.16 | 23.93–26.04 / 26.66–29.58 | 15.60–17.52 / 16.91–20.17 |
| M2 | P3 | 12.82–14.64 / 10.37–11.17 | 27.38–28.40 / 24.92–27.63 | 12.46–14.36 / 9.94–10.74 |
| M2 | N2 student | 12.82–14.64 / 10.37–11.17 | 18.28–20.64 / 10.45–14.98 | 12.84–14.68 / 10.36–11.17 |

Sai số lớn nhất sau sửa giữa carrier và upper-arm/forearm lấy mẫu ở P3/N2 full/lite là **1,040°**; regression đòi ≤2°, chặt hơn trigger 5° của task. P3 trước sửa vượt carrier tới khoảng 12° ở tay trên và tới khoảng 18° ở cẳng tay. N2 tay trên vốn gần nguồn, nhưng cẳng tay vẫn lệch. M1/M2 sau sửa vẫn mở tay hơn C3 vì nguồn vốn như vậy; không ép nguồn về pose C3.

Raw: `E/arm-before.json`, `arm-after.json`, `arm-tables.md`. Oracle raw carrier được chép thành số trong `tests/npcidle3f.test.mjs`, gắn SHA nguồn `1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0`; không dùng output retarget làm oracle.

## Cách sửa và dữ liệu ship

`tools/npc/meshy_idle.mjs` trích thêm world quaternion của Shoulder→Arm→ForeArm và Hand, rest world và trục xương nguồn. Giữ nguyên 25 track local gốc, gồm Hips translation. `retargetMaleIdleClip` swing hướng rest target về rest carrier, giữ roll target, áp motion world nguồn rồi gỡ parent pose để bake local. Tính một lần khi load template; playback vẫn là clip mixer thường, không thêm pose layer/IK cho M.

Công thức: `Q_alignedRest = swing(d_targetRest, d_carrierRest) × Q_targetRest`; `Q_targetPose = Q_carrierPose × inverse(Q_carrierRest) × Q_alignedRest`; `Q_local = inverse(Q_parentTargetPose) × Q_targetPose`. Bake parent trước con, 60 Hz và cả knot gốc. Bỏ cosmetic width khỏi bản clone dùng để tính; runtime áp width như cũ. Regression kiểm rest template không bị biến đổi.

| JSON | Nguồn | Byte | SHA-256 |
|---|---|---:|---|
| idle_male_m1.json | Idle_11 | 27.669 | b786f0add34ba361f5e470fd4bf8b0c4524b715bc49549fbc7e27bca6b45e033 |
| idle_male_m2.json | Idle_12 | 31.759 | b3be4c472d547722a379d61659f0e081933b5a72cf545e7a61e3a3248e231987 |

Cả hai <80.000 B; tái trích bốn GLB MAC_ATTACH khớp byte (`E/extraction-repro.json`). License theo `LICENSE_NOTE.md` đính kèm: Meshy paid output/Service Assets tích hợp game; không phát hành thư viện animation độc lập. Không gọi Meshy/fetch mạng, thêm GLB hay repin asset `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`.

## FK và clipping sau sửa

Mixer/FK thật 60 Hz, ≥16 s qua wrap, đủ 20 rig/full–lite: P3 l0_f0/l0_f1, P4/P5, N1_Nam, N1_body_male, NQ hs/hsw/cn/le. Giá trị lớn nhất; góc là độ.

| Clip | Head yaw | Hips yaw | Foot yaw L/R | Đảo đầu >5°/4 s | Head speed °/s | Ankle slide cm | Seam ° |
|---|---:|---:|---:|---:|---:|---:|---:|
| M1 | 1,656 | 1,379 | 2,352 / 1,876 | 0 | 23,016 | 0,599 | 0,00001364 |
| M2 | 3,296 | 1,357 | 0,699 / 0,795 | 0 | 5,627 | 0,322 | 0,00000951 |

Đạt giới hạn task: head ≤25°, ≤2 đảo >5°/4 s, speed ≤45°/s, ankle ≤2 cm, seam ≤1°. Trần yaw chân 2° của task cũ không phải gate NPCIDLE3; số 2,352° M1 giữ nguyên. Positional seam M1/M2 ≤0,00001125/0,00000827 cm.

CPU skinning/ray parity giữ ngưỡng xuyên >2 mm, trên trang phục thật: **680 pose samples**, 0 điểm tay xuyên torso/chân quá ngưỡng. Ảnh trước/bên P3 đã xem bổ sung kiểm cẳng tay và trang phục; đây là gate lấy mẫu, không phải chứng minh hình học liên tục. Raw: `E/focused-metrics.json`, `fk-summary.json`.

Kiểm bổ sung đúng outfit `npc4_P3_l1_f1.glb` của ảnh trong game, full/lite × M1/M2: **4/4** FK và clipping đạt, thêm **68 pose samples**, 0 xuyên >2 mm (`E/actual-p3-fk.json`, `actual-p3-fk.log`). Studio dùng outfit phản quang l0_f1; ảnh game dùng outfit l1_f1. Tổng geometry đã kiểm là **748 pose samples**; bảng trên giữ nguyên worst-case của 20 rig trong regression chuẩn.

Idle_9 đo lại trên 20 rig sau alignment: head yaw 6,259°, speed 20,734°/s, ankle 0,992 cm nhưng vẫn **3 đảo >5°/4 s**, giới hạn 2 (`E/idle9-recheck.json`). Chỉ là hướng xem tiếp; không thêm slot. Dải M3–M6 giữ lý do loại từ vòng NPCIDLE3, không tuyên bố đã xét lại mọi nguồn bị loại sau alignment mới.

## Gói owner và vệt ở quần

GPU thật qua `tools/qa/gpulock.mjs`, headless, TIER 3: **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Đúng **4 stills GPU**; lượt sửa lịch quay video không chụp thêm still.

| E/owner | Nội dung |
|---|---|
| idle_chon/00090.jpg | P3, M1/M2, hai ô 640×720, t=6 s |
| idle_chon_nguoi_choi/00090.jpg | Player nam đồng phục học sinh NQ, cùng camera/bố cục |
| idle_chon_side.jpg | M1/M2 P3 góc bên |
| p3_in_game.jpg | P3 named thật trong game, default C3, source P3:1:1:0 |
| idle_chon.mp4; idle_chon_nguoi_choi.mp4 | H.264, 1280×816, 240 frame mỗi video, khoảng 16 s/15 fps, caption tiếng Việt |
| idle_chon.jpg | Composite CPU của still trước/bên; không phải shot GPU mới |
| trouser_comparison.jpg | Crop CPU từ still đã có; trái→phải: game P3 / studio P3 / studio N2 |
| tom_tat.txt | Tiếng Việt, đúng 10 dòng, có góc tay và lý do loại |
| frames-manifest.json | Hash/kích thước/provenance 4 still + 2 ảnh dẫn xuất + 2 video |

Canvas 1280×816: hai cell 640×720 và strip 96 px cho M3–M6; không còn ô trống. Chiều cao hình đo bằng đỉnh mesh đã skin: P3 M1/M2 **521/531 px (72,4/73,8%)**; player **510/521 px (70,9/72,3%)**. Caption phụ `#607784` → `#3f5563` trên `#d8e2e7`, contrast sRGB **5,93:1**. Caption tự soạn, không lấy content JSON/player input; không sửa text checker.

Vệt nhỏ trắng/đỏ có cả ngoài studio. Màu sáng/da/cam đã có tại UV của vertex chân (>90% weight leg) trong albedo ghim: 14 vertex ở studio P3 l0_f1, 13 ở P3 l1_f1 dùng trong game, 16 ở N2 học sinh. Ví dụ N2 vertex 3129 RGB [227,225,226]; P3 l0 vertex 6237 RGB [232,115,45]. Đây là lỗi atlas/UV có sẵn; tăng kích thước xem làm dễ thấy hơn. GLTF vẫn dùng map sRGB, normal/ORM linear, mip tuyến tính và actor fill như game. Chỉ clone material mỗi cell để không sửa cache chung; không xoá normal/ORM, đổi texture hay che vệt bằng màu mới. `E/texture-speckle.json`, crop và `capture.json` giữ số đo/identity material.

`E/video-audit.json` đọc container MP4 phân mảnh độc lập: avc1, 1280×816, 240 frame; duration 15,9669/15,9681 s, average 15,031/15,030 fps. `capture.json` là raw still capture; `capture-videos.json` thay video sau khi sửa scheduler 15 Hz. Captures chạy từ working tree trước commit; runtime/studio/JSON không đổi giữa capture và commit. `E/render-source-hashes.json` và manifest owner đối chiếu byte với commit sửa code, không gán raw capture HEAD thành commit chứa sửa chưa commit lúc chụp.

## Kiểm thử và negative control

- Focused plain và `--import ./tests/net/register.mjs`: **359 tests; 358 pass, 0 fail/cancel, 1 skip cũ** (gltfpack library.js/WASM thiếu). Gồm npcidle1/2/3/3f, linh_seat, net/economy_review, npc4_seated, npc4_lod_regression, npc4_npcqfix, a2g_npc4_geom. Logs `E/focused-plain.log`, `focused-register.log`.
- `tests/npcidle3.test.mjs`: **87/87**, FK + clipping mọi rig. npcidle2 đạt cả hai focused run.
- Regression `tests/npcidle3f.test.mjs`: **8/8**, không skip, plain/preload; register là statement đầu, repo modules import động sau đó.
- `NPCIDLE3F_BASE=1` cả hai mode: **0 pass / 8 fail, 0 skip/cancel**, assertion góc tay thật. Control nạp đúng hàm rest-delta Git base `00baed9b`, cấp rotation-only track gốc của nguồn M mới (schema base hỗ trợ), không áp pose C3. Base chưa có M; đây là kiểm công thức với cùng motion, không giả rằng base đã phát M. Logs `E/arm-fails-on-base.log`, `arm-fails-on-base-register.log`.
- `node --check`: 10 JS/MJS đổi so với base và module nhúng studio; capture runner kiểm lại sau thêm source hash. JSON parse/size/closed-key có gate npcidle3. `git -c core.whitespace=cr-at-eol diff --check` đạt; hai regex oracle mới theo CRLF của file có sẵn.
- Census CIFIX73/84/94 + E10 **12/12** (`E/census-final.log`); hai oracle Pages **22/22**, cùng E10 thành 25/25 (`E/census-and-oracles.log`).
- `tools/diag.mjs`: native Metal TIER 3, mọi thực thể OK, 0 JS error, mọi counter vi phạm traffic bằng 0 (`E/diag.log`, `diag-http.json`).
- `tools/waterbfs.mjs`: **5/5** đích tới được, PNG cuối `E/water_debug.png` (`E/waterbfs.log`).
- `planBuild` default/phocang ở `59329fe4e`: **errors=[]**, đủ hai JSON M và variant module (`E/plan-build.json`). Chỉ plan, không build/deploy.

## Selector bắt buộc và đối chứng base

Chỉ chạy regression được chọn, không full suite:

```text
timeout 7200s node --import /Users/macstudio/hp-world-work/jobs-out/NPCIDLE3F/selector-force-exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 00baed9b88d69f541abf23464b90cc874381d3b1 --run --test-timeout 180000
```

Wrapper E chỉ thêm `--test-force-exit` cho Node test con để kết thúc fixture giữ event loop trên Mac; không sửa selector/lựa chọn/assertion. Dry plan ban đầu với oracle nhỏ dưới tests/fixtures bị coi là helper chung (>40 consumers): **SELECTOR_FULL_SKIPPED**, full suite bị cấm. Đã nhúng oracle vào test mới và bỏ file fixture vừa tạo; plan code cuối `full=no`, 595 selected, tập selected không đổi sau commit (`E/selector-code-delta.json`). Dry-plan FULL được ghi lại ở `E/selector-full-skipped.txt`.

Dòng kết quả thật, exit code 1:

```text
TEST_SELECT_INFO base=00baed9b88d69f541abf23464b90cc874381d3b1 changed=16 selected=595/1916 full=no graph_ms=527 parsed=5451 reparsed=0
TEST_SELECT pass=5957 fail=24 files=594 ms=3213397 skip=56
```

Selector đếm 24 = 20 fail và 4 cancellation, trên 12 tệp. Mọi case đang đỏ có cùng lỗi/assertion và giá trị đối chứng ở checkout sạch, detached đúng base ghim (`E/base`); không sửa assertion của các lỗi này. `E/selector-classification.json` ghi từng file:line, case, lỗi chuẩn hóa PID/tên thư mục tạm và log base tương ứng; **unmatched=[]**.

| File/case của selector | Số đỏ | Đối chứng base/env |
|---|---:|---|
| tests/nqcampus4c_detail.test.mjs:14, T1/T3 | 2 fail | Cùng NQCAMPUS4C_NEGATIVES/clearance và assertion; `base-root.log` |
| tests/nx20_hermetic_inputs.test.mjs:142, G5b và parent | 2 fail | Cùng sai khác ulp −0,7253087079993067 / −0,7253087079993069; `base-root.log` |
| tests/nx86_mackit_negative_fixture.test.mjs:8, :34 | 4 fail | Linux libc/prctl không có trên Darwin; `base-root.log` |
| tests/v2/i1e_activation.test.mjs:153 | 1 fail | Cùng ENOENT `/proc`; `base-v2.log` |
| tests/v2/nx07_migration_scope.test.mjs:12, :17 | 2 fail | Supervisor đòi Linux `/proc`/prctl; `base-v2.log` |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs:32, :88, :107, :207 | 4 fail | Cùng startup-held assertion và từ chối supervisor Darwin; `base-v2.log` |
| tests/pages/build_pages.test.mjs:175 | 1 fail | Cùng WebP `D_portrait_man_ga.webp`, actual 10650 / expected 42648; `base-pages-nq.log` |
| tests/pages/rgclean3g_slice.test.mjs:193, :243 | 2 cancel | Cùng pending promise khi event loop hết; `base-pages-nq.log` |
| tests/nq/nqname_identity.test.mjs:151, :176 | 2 cancel | Cùng pending promise khi event loop hết; `base-pages-nq.log` |
| server/test/i1a_economy.test.js:50 | 1 fail | Cùng ENOENT `/work/i1a-restart-XXXXXX`; `base-server.log` |
| server/test/i1e_internal.test.js:24 | 1 fail | Cùng ENOENT `/proc/self/task/<pid>/children`; `base-server.log` |
| server/test/nx140_gateway_seq_fuzz.test.js:24, :39 | 2 fail | Cùng async-handler false/true và resource-baseline `child-rss-ceiling`; `base-server.log`, `head-server-replay.log` |

Replay server 17 tests: HEAD **13 pass / 4 fail**, base **12 pass / 5 fail**. Case synchronous-handler ở line 9 chỉ đỏ trong lượt base; selector cuối và HEAD replay đều đạt case này. Hai case async-handler/RSS đang đỏ có lỗi khớp base.

Một `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` do `/proc`/detached-child fixture Linux được selector bỏ trước khi chạy: **base/env**, laptop CI chạy lại Linux. Vì vậy 595 tệp được chọn, 594 tệp chạy. Các skip/TODO còn lại giữ nguyên từ test có sẵn; focused NPC idle chỉ có một skip gltfpack cũ như nêu trên.

Năm nhóm đã hoàn thành: root/net 146, v2 65, Pages 56, other 87, server 240 tệp. Plan sau thêm report chọn cùng 595 tệp, `full=no`, added/removed đều rỗng (`E/selector-report-delta.json`, `selector-coverage.json`). Không chạy full suite. GO dựa trên deliverable/gate mới đều đạt và không có selector failure mới so với base; CI Linux vẫn phải chạy lại các lỗi base/env.

Các test browser có sẵn do selector chọn đã chạy headless và đạt: `tests/e9_xq_labels.test.mjs` (real-font atlas), `tests/gfx_gfx2fixa_draw.test.mjs`, `tests/v2/g9_phone.test.mjs` (fixture shell và smoke Chromium thật). Raw trích ở `E/selected-browser.log`. GFX2FIXa ghi backend SwiftShader ở T3/T2/T1 cho kiểm chức năng; không dùng làm bằng chứng native GPU. Gate mới của NPCIDLE3F vẫn chỉ Node/FK offline.

## Test oracles updated

Các thay đổi mang vào từ implementation NPCIDLE3 theo lệnh merge, so với base ghim; fix arm round không nới gate:

- `tests/npcidle2.test.mjs:128`: trước `['C1','C2','C3']`, sau `['C1','C2','C3','M1','M2']`. Quyết định: NPCIDLE3 task 3 “Ship ONLY the shortlist … add them to MALE_IDLE_VARIANT … keep C1–C3”; default C3 vẫn được assert.
- `tests/pages/rgclean3b_slice.test.mjs:337` và `tests/pages/rgclean3b_slice.test.mjs:342`: trước không có regex `maleIdleInclude`; sau thêm regex đúng một row `content/npc4/idle_male_m{1,2}.json`, đúng vị trí trước idle_n1. Array subtraction thêm riêng `maleIdleInclude`; giữ `classroomPhotosInclude` có trên base.
- `tests/pages/rgclean3d_slice.test.mjs:223` và `tests/pages/rgclean3d_slice.test.mjs:230`: cùng before/after, giữ include khác và hash mọi byte còn lại. Quyết định: WRITE_SET NPCIDLE3 cho phép một row manifest và hai subtraction regex này **ONLY if the new content files need an include**; cả hai plan xác nhận include cần và đủ JSON.

Không xoá test hay đổi assertion tính năng khác. Hai oracle vẫn đòi đúng một row duyệt, giữ bảo vệ manifest và classroom photo base.

## Incidental

`tests/e10_hermetic_census.test.mjs:33` (mang từ NPCIDLE3) và `tests/e10_hermetic_census.test.mjs:34` (mới): mỗi test mới thêm đúng một registry row khai báo bounded offline Git/asset inputs; thiếu pin vẫn fail, không skip. Tổng 2 dòng incidental so với pinned base, không đổi assertion logic, theo ngoại lệ CENSUS INCIDENTAL chủ dự án. Census cuối 12/12 và E10 đều xanh.

## Phạm vi và vận hành

Fix commit chỉ đổi variant module, hai JSON M, tool/studio trong tools/npc, regression mới và một registry row; report là deliverable được yêu cầu. KNOWLEDGE/manifest/report cũ/oracle đến từ merge NPCIDLE3. Banned runtime files và dữ liệu C1–C3 byte-identical base; female parity trong focused gate vẫn đạt.

Một sửa thao tác: waterbfs đầu dùng mặc định `/Users/macstudio/hp-world-work/tmp/water_debug.png`; đã chạy lại với `HPW_DEBUG_DIR=E`. Chỉ PNG dưới E là evidence; không xoá hay dùng file chung. Không gửi tín hiệu thủ công tới process nào; timeout bọc lệnh của job, browser/server QA do job tạo đóng trong finally. Local HTTP đều cổng 0/ephemeral. Không push, deploy, release, restart server sản phẩm, cài package, fetch mạng, đọc auth home/credentials hay dùng child agent.

STATUS: GO
