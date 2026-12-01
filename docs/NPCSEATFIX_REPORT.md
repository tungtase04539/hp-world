# NPCSEATFIX — báo cáo kiểm chứng

Bản sửa đặt NPC ngồi ghế đẩu theo hình học xương thật, giữ đúng điểm ghế và chọn Sit/Idle. Đã xác nhận lỗi cũ bằng bài kiểm tra fails-on-base và chụp runtime cả hai tier. Kết luận dựa trên các gate đã đo; các gate chưa đủ dữ liệu được ghi UNMEASURED.

Base ghim: `35c0edd765e5313087daf6f034ef4842c9af71d1`; nhánh riêng `mac/NPCSEATFIX`. Mã tính năng đóng băng lúc `2026-11-13T19:44:06Z`, trước T+90. Evidence tại `/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIX`. Không push, deploy, đổi asset hay cài công cụ.

## Thay đổi và trạng thái TASK 1–7

1. Thay Euler sai bằng `npc4StoolPose`: lấy rest TRS từ template bất biến, kể cả model vừa được mixer seek; giải chân/tay bằng quaternion trên hướng xương thật. Hông ở seatTop + 0,08 m, lùi 0,04 m; chân hướng +Z, đế giữ hướng rest; cache theo model và tham số ghế. Near/mid, có hoặc không mixer đều được kiểm tra.
2. Actor ngồi chọn clip Sit chính xác nếu có, còn lại Idle/Rest; không chọn clip đứng Serve/Carry/Walk.
3. Actor ngồi chỉ kiểm đúng điểm ghế với centre + 8 probe 0,45 m, không dùng resolveCollisions, không snap. Điểm lỗi được bỏ và đếm. AI không dời x/z/yaw, chỉ đổi headYaw; check dùng cùng sitSafety.
4. Vendor dùng hàm thuần `vendorSeatSpot`, cùng vị trí cho stool/sitI, hướng nghiêng về sạp tối đa 0,35 rad, thử hai phía ±0,75 m. Dùng đủ 12 hướng bắt buộc và 12 phân giác, cộng stencil ±0,035 m trong predicate production để tránh góc footprint lọt giữa các tia.
5. Rig có `sit('stool', {seatTop,groundY})`, giải từ SK và sole tip; giữ nguyên boolean mode. Fallback ngồi bỏ animate; ensureRig truyền seatTop.
6. Fixture tái lập từ 6 full + 6 lite mới + 6 lite tại pin base, MeshoptDecoder và local Git blob. Lưu rest TRS/tree, đầu vào scale của setModel, clip samples t=0,05/mid và SHA256; không có host path/GPU string. Hai lần sinh lại giống byte.
7. LINH: (b) storySeat thắng storyAnchor, giữ pose/yaw qua 200 frame và bỏ ngồi khi clear; (c) rig stool với seatTop 0,42 và groundY 0,44 đều đạt. (a) P2 full/lite Sit/Idle, seatTop 0,42/0,50, feetAvoid và kneeMax 0,43 đạt các test; ràng buộc tổng quát mọi model ở seatTop 0,50 còn FAIL về khả thi hình học, xem mục giới hạn.

## Giới hạn bắt buộc cần quyết định

Với P1/P4/P7 tại seatTop 0,50, yêu cầu knee.y ≥ 0,45 xung đột với chân giữ chiều dài và đế phẳng trên nền. Ví dụ P1 full: ankle.y = 0,110266 m, shin = 0,304470 m, nên cận trên vật lý của knee.y chỉ 0,414736 m; hiện đo 0,392661 m. Không thể đạt 0,45 chỉ bằng quay xương. `geometry_constraints.json` ghi 18 trường hợp hai chân ở ba nguồn full/lite/liteBase không khả thi. Chưa nhận quyết định cho phép ngoại lệ gối thấp hoặc thay đổi chiều dài chân; không tự coi câu hỏi chưa trả lời là đồng ý. Yêu cầu 7(a) tổng quát vì thế chưa đạt.

## Kiểm tra Node và fixture

- A0: 18/18 contract trên pinned base đạt (`requires.json`); CLAUDE.md, KNOWLEDGE.md liên quan và DIAGNOSIS §2 R1–R3/§3 đã đọc.
- A1: `census.txt`, chỉ hai sửa incidental đã được cho phép.
- A2: test đầu `NPCSEATFIX P1 Serve seated hips on stool` đỏ trên base với `NPCSEATFIX hipsY=0.808`; lỗi assertion số, không dùng SyntaxError/timeout/skip. Cùng test cuối: plain `node --test` và có `--import ./tests/net/register.mjs` đều 85 pass, 0 fail, 0 skip.
- Các test kiểm 18 bộ xương/clip thật, rest frame bất kỳ, model swap sau mixer seek, scale actor khác nhau, bàn chân/đầu/gối/tay, cache, điểm vendor 0,55 m cạnh footprint + collider chính mình, 200 frame stationary và LINH, rig boolean và groundY, sweep vendor và dữ liệu live.
- Pin full/base lite: `0120be106238e95d8db230ce960061a1defa15ec`; lite mới: `23545943032b3dbdb0c66c1fcd4019b8ca086d08`. Fixture SHA256: `e93975140a3bbd03d25c446ec6142a797de4b6268070aed9e76828bee60cd215`.
- Live P2 `street:3422`, source `P2:0:0:1`: scale đo 1,017762936; setModel replay fixture với cùng actorScale cho 1,017762905, sai số tương đối 3,05e−8 (<1%).

## A4/A5 — runtime thật

ANGLE Metal, Apple M5 Ultra; tier được assert là 3/1. Mỗi browser chạy serial qua openGame/gpulock, dùng lease được host cấp; server riêng port 0, đọc asset local Git ở đúng pin. Không có software timing claim.

| Số đo | T3 base → final | T1 base → final |
|---|---:|---:|
| sitI | 1997 → 1993 | 690 → 672 |
| Vendor sitI | 962 → 956 | 303 → 285 |
| Vendor thô / stool v:5 | 1470 → 1587 | 1470 → 1587 |
| Actor ngồi | 1691 → 1573 (93,02%) | 663 → 618 (93,21%) |
| Ngồi + vendor giữ lại | 95,33% | 93,48% |
| Invalid | 0 → 0 | 0 → 0 |
| OverCap | false → false | false → false |
| Hips-ground actor gần nhất | 0,911106 → 0,360000 m | 0,897722 → 0,360000 m |
| Lowest foot-ground actor gần nhất | 1,205108 → 0,025000 m | 1,148996 → 0,022806 m |
| Hips–stool actor gần nhất | 0,231917 → 0,040000 m | 0,230738 → 0,040000 m |
| Clip actor gần nhất | Idle → Idle | Carry → Idle |
| Seated snap đo từ registry | 604 → 0 | 257 → 0 |
| Authored snapped (cả đứng/ngồi) | 955 → 158 | 324 → 63 |
| Seated bị bỏ đúng điểm | 146 | 53 |
| Min vendor–footprint | 0,002199 → 0,520445 m | 0,015380 → 0,528240 m |
| Max stool–sitI cuối | 0 | 0 |
| Max lệch heading–H cuối | 0,35 rad | 0,35 rad |

7 PNG và JSON tại `shots/`, index và nhận xét từng ảnh tại `shots_review.md`. Tất cả poseFailures rỗng. Ảnh full vendor: hips-ground 0,360000; foot-ground 0,025000; hips–stool 0,040000 m; clip Idle. Khách café: hips 0,36; foot 0,025; clip Sit, kiểm cả hai khách. T1: foot 0,022806 m. Fallback: hips 0,335574; sole 0,002164 m (actor có scale 0,932), clip stool. 0 lỗi JS/runtime; lượt fallback giữ 7 ERR_FAILED tài nguyên do chủ động chặn GLB.

Ảnh 30 m kiểm registry trong 35 m: 1 ghế vendor, 1 có actor mở ca/LOD hiển thị, 0 trống; registry kể cả ghế bị che. Ảnh café thấy hai người ngồi. Café T3 vẫn có thể dùng lite theo policy đóng băng; mảnh mặt/lưới lite cũ được ghi nhận riêng theo ngoại lệ đề bài, không sửa asset.

## A6 — hiệu năng và công cụ cảnh

UNMEASURED: chưa đủ 40 cửa sổ ABBA/tier (5 cặp × 4 lần × 2 view). T3: 32 row; T1: 0 row. T3/T1 đều dừng với code 124 do ngân sách giờ sau selector; chưa có tỷ số hiệu năng đạt cổng. Raw log/CSV giữ tại E.

Diag: PASS, NPC4 invalid=0/overCap=false, 0 JS errors; waterbfs: PASS, đủ 5 bến tới được; tour: UNMEASURED, code 124 trước PNG đầu tiên (0 ảnh). Log/code từng lệnh trong acceptance-results.jsonl, diag.log, waterbfs.log, tour.log. Tour chỉ thêm observer đọc npc4.check() cạnh mỗi ảnh qua loader trong E, không đổi camera/settle/game code. PNG và nhận xét ở tour_review.md; water_debug.png đã xem nếu có trong images-reviewed.json.

## A7 — hồi quy và selector

Hồi quy 20 file được yêu cầu: 104 pass, 3 fail kế thừa, 11 skip có sẵn (`regression-final.tap`). Cả 3 fail E10/NX225 cùng trỏ `tests/pages/txp2c_modules.test.mjs: pinned Git input`, lặp đúng trên base (`regression-base-env.tap`). Không sửa assertion ngoài scope để làm xanh.

`SELECTOR_FULL_SKIPPED`: selector mặc định chọn FULL vì SENS1 có 54 test đọc (>40), cộng fixture mới có fanout rộng; full suite bị cấm. Tập phụ thuộc được tính riêng cho từng file đổi trên base ghim, cộng danh sách hồi quy bắt buộc; A2 chạy riêng. Union hiện được selector CLI mở rộng thành 677/1727, full=no, bằng `--files-from selected-existing.txt`. `selection.json` lưu selector mặc định; `selection.per-file.json`/`selection.existing.json` lưu tập chạy. Mọi invocation test_select có deadline 5400 s, không dùng 180/2400 s cũ trong ví dụ.

Lượt nguyên bản đã chờ slot Mac 970444 ms (~16 phút), đúng quy định chờ không phải NO-GO, rồi chạm deadline 5400 s khi mới sang server (exit 124, không có dòng tổng kết). Một số fixture browser/CDP/Linux giữ handle sau assertion; lượt bổ sung giữ nguyên selector/source/assertion, chỉ thêm cờ Node `--test-force-exit` trong loader cục bộ và `--test-timeout 180000`. Tệp selector gốc không bị sửa. NXJc do selector chọn đã chạy headless trên Metal và lặp base/final đều 2 pass sau cấu hình lease đúng; không dừng vì hạn chế Node-only của test mới.

Dòng tổng kết lượt bổ sung (full=false):

```text
TEST_SELECT pass=7615 fail=96 files=677 ms=4281831 skip=60
```

Các lỗi đã đối chiếu base/env: hash boot main.js, AO kitGeometry, tape gfx_xb5bsl, nx79 road fixture, gpulock timing, census E10/NX20/NX225, nx86 Linux supervisor, ring_a stale source hash; nhóm v2 G3a/G3c/G4a–e/I1e/NX21 offGraph, I1e `/proc`, NX75/NX86 supervisor Linux và NX08/NX76 thiếu `/opt/box/game-shot.mjs`. Nhóm pages có 8 lỗi lặp đúng trên base, gồm RG4d số residual chợ 1≠12 và nhà hát 1≠2; nhóm other có M2L2/NQ13 offGraph; server I1a durable reopen và I1e startup timeout cũng lặp đúng (12 pass/2 fail mỗi checkout), cùng ba case NX140 fuzz (0 pass/3 fail ở cả hai checkout). `failure-coverage.json` gắn từng tên lỗi với log base. Plain v2 được giữ như chẩn đoán bổ sung; phép đối chiếu selector dùng đúng register. Base tái sử dụng hai dependency directory hiện có qua symlink trong E, không cài/tải thêm; NX07/NX81/NX162 sau đó 7 pass/3 fail base, loại sai lệch do thiếu PGlite. Log từng cặp giữ tại E.

## A8 — scope và incidental

`scope.json`: Provides 7/7; ngoài WRITE_SET 0; setModel/poseRider/alignSoles và mọi dòng useLite/faceFactor byte-identical base. Không sửa assets/content/props/budget/KNOWLEDGE hay công cụ text. `functions_touched.txt` liệt kê hàm.

Incidental: `tests/npc4_lod_regression.test.mjs:99` chỉ thay hai Euler asserts bằng hips y 0,36 ±0,05, lowest foot ≥ −0,02 và gối +Z; không nới assertion khác. `tests/fixtures/SENS1_preservation.json` chỉ dòng SHA256 js/streetlife.js; streetlife diff chỉ helper vendor và block vendor.

## Vướng gì / tính gì / cần quyết gì

Vướng ràng buộc gối cao của 7(a) trên bộ xương chân ngắn. Các gate còn FAIL/UNMEASURED được ghi rõ ở A6/A7. Đã tính và lưu cận hình học, không kéo dài xương/đổi asset. Cần chạy lại perf đủ 5 cặp mỗi tier và tour đủ thời gian; cần quyết định rõ ngoại lệ khi ghế quá cao hoặc cho phép thay đổi chiều dài chân; hiện không tuyên bố owner approval. Billboard xa R4 còn lại theo scope. GPU Mac không đại diện Radeon của chủ dự án.

## NPCSEATFIX (2026-11-15)

Không ghi Euler của rig kit lên xương Meshy: rest quaternion của đùi gần 174°, hệ trục khác nhau. Lấy rest TRS từ template bất biến trước/độc lập mixer seek, giải IK theo hướng xương thật bằng setFromUnitVectors và kiểm hình học world/seat local. Test phải đo hông, bàn chân, hướng/cao gối và khoảng cách ghế; assert một góc Euler sẽ khóa luôn lỗi. Ràng buộc mới cần kiểm khả thi theo chiều dài xương trước khi áp ngưỡng chung.

STATUS: NO-GO: TASK 7(a): P1/P4/P7 ở seatTop 0,50 không đạt cận gối 0,45 với đế phẳng và chiều dài xương thật; A6 perf UNMEASURED (chưa đủ 5 cặp mỗi tier); A6 tour hoặc review ảnh FAIL/UNMEASURED.

## NPCSEATFIXFU — đo lại và bằng chứng (2026-11-14)

Kết quả cuối về phép đo/ảnh của follow-up được ghi dưới đây; phần báo cáo gốc phía trên giữ nguyên byte làm lịch sử. Base ghim: `00036700e5439aed2ef8876b65ddf0bece96363b`; nhánh `mac/NPCSEATFIXFU`. E = `/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIXFU`. Chỉ bổ sung tài liệu và evidence; P2/storySeat/feetAvoid/kneeMax, npc4StoolPose, groundY, isEnabled cùng toàn bộ JS/test/asset giữ nguyên.

### 1. A6 perf — PASS, đủ hai tier

T3 rồi T1 chạy tuần tự riêng, mỗi tier `dl 1800 node tools/qa/gfx/perf_gate.mjs ... --pairs 5 --tier 3|1 --a-root E/a-root --b-root .`. Hai view vendor cluster và café từ cùng tọa độ owner T3 (`E/views.json`); 1280×720, targetFps=60, seed 314159, trời clear/giờ 10. Không có selector hay browser khác của job chạy song song với perf.

A-root sao chép runtime checkout; JS là bản sao riêng, các thư mục public khác hardlink cùng byte. Chỉ `js/npc4.js`, `js/character.js`, `js/streetlife.js` thay bằng ba pre-merge qua MAC_ATTACH. Đối chiếu 1.014 tệp JS chỉ khác đúng ba tệp, hash A khớp từng attachment. Fixture SENS1 không tham gia perf. `E/provenance.json` và `E/a-runtime-comparison.json` giữ chứng cứ.

Mọi dòng lấy trực tiếp `__hp.tier` = **3/1**, `__hp.gpu` = **ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)**. Cả hai lệnh exit 0, mỗi tier 40/40 dòng (5 cặp × ABBA × 2 view), 0 invalid, 0 lỗi. openGame/gpulock dùng lớp tương thích Metal của host; không có software timing claim.

| Tier | Dòng | Paired median frame_p95 B/A | Giảm FPS (%) | Cổng |
|---|---:|---:|---:|---|
| T3 | 40/40 | 0.975171 ≤ 1.05 | -0.015234 ≤ 5 | PASS |
| T1 | 40/40 | 1.025146 ≤ 1.08 | 0.045655 ≤ 8 | PASS |

Mỗi cặp/view lấy median hai B chia median hai A, rồi median 10 tỷ số. FPS đo từ 59 khoảng thời gian của đúng 60 callback `rendered`; giảm âm nghĩa là tăng FPS. p95 dùng nguyên cửa sổ/cột của perf_gate. Nếu gộp hai view theo từng cặp trước rồi median 5 cặp, p95 B/A là **0.977550/1.019520** (T3/T1), vẫn đạt. Theo từng view vendor/café: T3 **0.950749/0.978824**, T1 **1.044444/0.994595**.

Raw: `E/perf-t3/perf.csv`, `E/perf-t1/perf.csv`, `windows.jsonl` cạnh mỗi CSV, `E/perf-t3.log`, `E/perf-t1.log`, `E/perf-results.json`, `E/hardware.jsonl`. Evidence loader chỉ thay host tĩnh bằng nguồn Git blob local cùng pin cho A/B, chặn request ngoài loopback và thêm observer FPS/check; không đổi game, view, settle hay logic lấy frame p95. `E/evidence-loader.mjs`, `E/native_server.mjs` giữ cách chạy lại; không cài gói hay fetch mạng.

### 2. Tour — hoàn tất và đã xem 27 PNG

`dl 2400 node E/tour-run.mjs` chạy nguyên `tools/tour.mjs` với server cổng 0 và observer cạnh mỗi screenshot. Exit **0**, thời gian **162.626 s**, **27/27 PNG** chụp thành công, **27/27** check NPC4 có **invalid=0, overCap=false**, log **NO JS ERRORS**. `__hp.tier=3`, GPU Metal Apple M5 Ultra như trên. Không đổi danh sách, camera, số candidates hay settle của tour.

Đã mở từng PNG gốc. `E/tour_review.md` ghi từng ảnh, `E/images-reviewed.json` có SHA256 và ghi chú; `E/screenshot-checks.jsonl`, `E/tour/tour-ui-cleanup.json`, `E/tour-exit.json`, `E/tour.log` giữ số đo và exit. Một số ảnh góc xa/cây che/hàng rào (bridge, bvviettiep, port, thcsnq/thcstp) ít giá trị đánh giá chi tiết NPC; ảnh UBND còn phụ đề ở cạnh dưới. Ghi lại giới hạn ảnh, không sửa camera/UI. Hình học ngồi được định lượng bằng bộ cận owner dưới đây.

### 3. Owner — bốn PNG mới, đã xem từng ảnh

Bộ bàn giao ở **E/owner/** theo WRITE_SET của follow-up: T3 vendor 45°, góc ngang, café hai khách và T1 vendor. PNG 1280×720, JSON nguyên số đo cạnh từng ảnh; raw công cụ ở `E/owner/raw/`.

| PNG | Actor | Hông–nền (m) | Chân thấp nhất–nền (m) | Gối +Z nhỏ nhất (m) |
|---|---|---:|---:|---:|
| [T3-vendor-45.png](/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIXFU/owner/T3-vendor-45.png) | street:2882 | 0.360000 | 0.025000 | 0.261714 |
| [T3-vendor-side.png](/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIXFU/owner/T3-vendor-side.png) | street:2882 | 0.360000 | 0.025000 | 0.261714 |
| [T3-cafe-pair.png](/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIXFU/owner/T3-cafe-pair.png) | street:3422 | 0.360000 | 0.025001 | 0.247035 |
| [T1-vendor.png](/Users/macstudio/hp-world-work/jobs-out/NPCSEATFIXFU/owner/T1-vendor.png) | street:997 | 0.360000 | 0.022806 | 0.255279 |

Khách café thứ hai `street:3421`: hông **0,360000 m**, chân thấp nhất **0,025000 m**, gối +Z nhỏ nhất **0.257140 m**; cả hai khách được kiểm riêng. Mọi ảnh: hips–stool **0,040000 m**, seated snap **0**, poseFailures **[]**, NPC4 invalid **0**, overCap **false**, lỗi runtime **0**. Không thấy nổi người hoặc gối bẻ ngược trong các ảnh cận. Café dùng P2/P1 lite theo policy, T1 vendor cũng còn lưới rách/mảng ở mặt/tay/chân thấy rõ; đây là giới hạn asset đã biết, không coi PNG là chứng nhận mesh sạch. `E/measurement-summary.json` lưu dữ liệu tổng hợp và đối chiếu SHA ảnh đã xem.

### 4–5. cần quyết gì / thông tin giữ nguyên

TASK 7(a) là quyết định của owner: P1/P4/P7 tại seatTop 0,50 không thể vừa giữ đế phẳng, chiều dài chân thật vừa có knee.y ≥ 0,45. Số đã review: P1 full ankle.y 0,110266 + shin 0,304470 ⇒ knee.y ≤ 0,414736 m; thực đo 0,392661 m, 18 trường hợp không khả thi trong bằng chứng gốc. Cần chọn **ngoại lệ gối thấp**, **hạ seatTop cho các model này**, hoặc **chân dài hơn**. Không tự chọn thay owner. LINHSEAT chỉ dùng **P2 đã đạt**, nên mục quyết định này không chặn LINHSEAT.

Vendor stool thô **1470 → 1587** do thử hai bên; phép đo mới giữ **1587** ở cả T3/T1. Actor ngồi mới **1573/618**, so base đã review **1691/663** là **93,02%/93,21%**. Bỏ đúng điểm không an toàn **146/53** ở T3/T1, seated snap **0**. Đây là thông tin thiết kế, không đổi mật độ/hành vi để làm khác số.

### Kiểm thử follow-up và phạm vi

Selector trên base ghim chọn 37 tệp, full=false; timeout mỗi lệnh selector 5400 s, đã giữ nguyên thời gian chờ slot Mac. Chọn 37, chạy 36 sau TEST_SELECT_DARWIN_SKIP của tests/fix2fu_watchdog.test.mjs (/proc không có trên Mac; laptop CI chạy Linux). Chờ slot 1.075.014 ms (~17,9 phút), phần chạy 487.992 ms. Skip=1 trong tổng kết là ca dữ liệu đính kèm tùy chọn, R0_OV not set; giữ nguyên chế độ các test được chọn.

```text
TEST_SELECT pass=612 fail=4 files=36 ms=487992 skip=1
```

Bốn file tests/npc4_seated.test.mjs, tests/npc4_lod_regression.test.mjs, tests/npc4_rider_regression.test.mjs và tests/sensitive_sites.test.mjs chạy với register: **102 pass, 0 fail, 0 skip** (bao gồm 85 ca seated). Không chạy full suite.

Bốn lỗi selector đều **base/env**, đã chạy lại đúng ba file lỗi với preload/concurrency tương ứng trên nội dung tracked khớp base ghim: NX79 **0 pass/1 fail**, Pages build_pages + rg4e_ui_text **43 pass/3 fail**. NX79 lỗi full original named-test inventory; Pages lỗi kế hoạch dựng HEAD, dry-run với stub_wrangler, và số residual RG4e. Không có phát hành hoặc đăng nhập tài khoản thật. Tên ca, assertion và toàn bộ trường code/actual/expected/operator khớp hash giữa hai lượt (E/failure-coverage.json). Đối chứng chỉ trả tạm file tài liệu duy nhất về byte base, xác nhận git diff base rỗng, rồi khôi phục phần bổ sung trong finally; không đổi HEAD/mã/test/asset. E/base-rerun-meta.json, E/base-env-root.tap và E/base-env-pages.tap giữ chứng cứ. Không có lỗi mới từ deliverable; không nới gate hoặc sửa các lỗi nền.

Hồi quy mới chỉ nằm tại `E/report-regression.test.mjs` theo WRITE_SET, tự nạp register ở câu đầu. Đối chứng đọc `docs/NPCSEATFIX_REPORT.md` từ đúng base ghim: 4 pass/1 fail; assertion đỏ là thiếu phần NPCSEATFIXFU đã đo. Đây là fails-on-base của tài liệu, không tuyên bố một lỗi hành vi mới trên base đã sửa. Cùng bài kiểm tra cuối đạt plain 5/5 và preload 5/5, 0 fail/skip. Bài kiểm tra độc lập tính lại tỷ số từ raw CSV, kiểm đủ ABBA/60 rendered frame, SHA ảnh đã xem, 27 check tour, prefix báo cáo gốc và byte nguồn/fixture.

Log: `E/test-select.log`, `E/regression-current.tap`, `E/report-regression-base.tap`, `E/report-regression-plain.tap`, `E/report-regression-preload.tap`. Tập selector của follow-up chỉ đổi tài liệu; số 677 tệp ở A7 phía trên là lịch sử job gốc.

Incidental: **0**. WRITE_SET trong Git chỉ `docs/NPCSEATFIX_REPORT.md`, thêm một phần sau nội dung gốc. Evidence và hồi quy mới chỉ trong E. Không sửa JS, test, assets, KNOWLEDGE hoặc công cụ text; không push/deploy.

```text
PERF_RESULT T3 rows=40 p95_B_A=0.975171 fps_drop_pct=-0.015234 gate=PASS
PERF_RESULT T1 rows=40 p95_B_A=1.025146 fps_drop_pct=0.045655 gate=PASS
TOUR_RESULT images=27 invalid=0 overCap=false exit=0
OWNER_RESULT images=4 pose_failures=0 runtime_errors=0
```


STATUS: GO
