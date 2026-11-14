# NQOEF — đăng ký, pin và chứng nhận NQO

Chốt chứng nhận: **NO-GO**. Pin/registry đã làm thật và cả 16 blob đúng manifest; phạm vi P0→S không đáp ứng hợp đồng chỉ certified rows. Không tự bỏ gate để làm test xanh. Các kết quả capture bên dưới là số đo thực; thiếu bằng chứng không được coi là PASS.

## BASE, nguồn và A0

- BASE: `3ffc31524afddd9e4c6c9794f22722c3879ac5a1`; branch `mac/NQOEF`. Mọi diff dùng BASE này, không dùng ref noibo cũ.
- Lệnh đầu `git merge --no-ff fix/NQOE` trả `Already up to date`. Tuy vậy tree fix/NQOE và BASE không có hai nqoe tools, test/checklist/report được mô tả là đã có; §5.8 cũng chưa tồn tại. Job dùng lại D1–D5 APIs, tạo các file chứng nhận bị thiếu; không thay mã sản phẩm D1–D5.
- Đã đọc CLAUDE.md, KNOWLEDGE.md, Route M plan/prompts/reference, LOGO_PERMISSION và ba input bắt buộc. A0 input bắt đầu 2026-11-14T15:18:30.985Z; ba file có sẵn, hash manifest và 16 Git blobs kiểm ngay đầu job, trong 10 phút. `a0-inputs.json`: PASS.
- P0/B/C_NPCQBpin3 = `0120be106238e95d8db230ce960061a1defa15ec`; NPCQBpin3=none. S=C_Q2=`9a994e2034d4d00d24049d52f73cdf63b73a698e`, parent=`23545943032b3dbdb0c66c1fcd4019b8ca086d08`.
- Manifest schema `hp.nqocq2-bundle/1`, SHA256 `1cceb21f35625ad4b6e2f1682ae0334ad6a9d44339bba4898488314b4dc3c110`; receipt.manifestSha256 bằng giá trị này, expectedParent/parent/files16 khớp. Tar `c8de1be8ce3cd1aa9148d9d43fe6daa845193d46062644d3caf3a3dfc22b34c5` khớp OWNER_APPROVAL.
- Ancestry theo authority inline và receipt/16 nội dung; không yêu cầu log, merge-base, commit parents hoặc mạng. Parent→S đúng 16 A. **P0→S có 76 rows: 16 NQ A +48 NPC lite M +12 XD3D KTX2 A**. 60 rows ngoài chứng nhận làm `pin.json` FAIL; `storage-diff.txt` ghi đầy đủ. Đây không phải lỗi thiếu input và không phải base/env được bỏ qua.
- `requires.json` ghi các contract tại BASE; `census.txt` và `census_decisions.json` ghi quyết định từng hit A1. Probe T3 thực: `a0-repeat/probe.json`, `probe.png`; Apple M5 Ultra/ANGLE Metal, local override active và tám remote dressed, 0 NQ errors. PNG 1280×720, std59.3, 2537 colours; không dùng ảnh trắng cũ của NQOE.

## TASK 1 — registry/pin

`js/assets.js` chỉ đổi ASSETS_SHA=S và thêm một dòng NQ_FILES gồm đúng8 URL full sau N2_FILES. N2_FILES và OVERSIZE giữ nguyên: OVERSIZE_NEEDED rỗng vì cả16 <25MiB. `node tools/gen_assetsizes.mjs` sinh assetsizes full999/lite342/mobile342; nx300 chỉ đổi literal pin. `node tools/check_assets.mjs` A tại P0 exit0; B tại S exit0, tám cặp full/lite OK (`check_assets_a.log`, `check_assets_b.log`). Không sửa glb_parts assertion.

16 blob đã kiểm SHA256/bytes tại S (cũng được literal hóa trong test); `offline16.json` xác nhận exact8 clips,24 joints, triangle/maps caps và lite meshopt, giới nữ có animation hash khác nam:

| Path | Bytes | SHA256 | Triangles |
| --- | --- | --- | --- |
| assets/n2/nq_cn_female.glb | 12355228 | 7615b510cfe419342c73da2cf4937b12fe2a6a4366260923cf3d3eb2ca1b8846 | 29257 |
| assets/n2/nq_cn_male.glb | 11322372 | cccc45bd32e0005550ab89afb00a2b28bc3abc45a6137c90b33d0ad7cb700f80 | 29900 |
| assets/n2/nq_hs_female.glb | 11180944 | 15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935 | 29897 |
| assets/n2/nq_hs_male.glb | 10003624 | 644515256da8f7cac982a5d7869e4befff1e2c071aa95af27c8d2f904c136f45 | 29898 |
| assets/n2/nq_hsw_female.glb | 10761012 | a8ec75a289baf10c23175c755dcfe3f79d874305f1fb825c40bdc9ff318e076a | 29897 |
| assets/n2/nq_hsw_male.glb | 10607628 | f7f8cf0f804b7cacbd0af44fbc1fd1ff3b97338b5c168341944e72f1fe2dddb8 | 29898 |
| assets/n2/nq_le_female.glb | 9756572 | 1262c9412c501f57b8370109f4baff3401aaf22f6a7d4a2bee38c0a0b1361d58 | 29900 |
| assets/n2/nq_le_male.glb | 10914308 | a3c3ee7b9619cd84054a9f5d06ccaabff3fda402b9cd2b9b78ff0411ca5148de | 29899 |
| assets_lite/n2/nq_cn_female.glb | 5637544 | ebf0e2558670ef82daf20c71fcb0e7dd7f38c1f194da7f2f4190cd08b27a9642 | 14853 |
| assets_lite/n2/nq_cn_male.glb | 4902016 | 1ed6b2458e0282e8499f8347407d659eef80495b566366c309719d69b47826e6 | 14038 |
| assets_lite/n2/nq_hs_female.glb | 5091800 | 8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698 | 13409 |
| assets_lite/n2/nq_hs_male.glb | 4542808 | d81a4e37104bbc6796bc16dc19f994b28b73ceebb85d27c1c8a3eaf8432a2eed | 13802 |
| assets_lite/n2/nq_hsw_female.glb | 4884668 | da97fd6c95c4d3aedec2be7740e134386e0a335a3fb1bd8529f56d7d8960fb0e | 12629 |
| assets_lite/n2/nq_hsw_male.glb | 4896192 | e5def52b631d828bcef32f2dcb360a04275d9cd7458042fd64095a96f41dfd40 | 13874 |
| assets_lite/n2/nq_le_female.glb | 4532904 | db1bce5ee0c9b947b2897623886fc81af40c0ee2f17a850f61022b94aea1414e | 12512 |
| assets_lite/n2/nq_le_male.glb | 4991752 | ea1f324e85378d0e0d65f41cfbaf9b34ac9b79ec9b69e403b0ea0776f6ad8b7c | 13585 |

## Capture TASK 4–8

Chrome native qua openGame/gpulock, ANGLE Metal Apple M5 Ultra; loopback port0, một Chrome GPU mỗi lần. A/B phục vụ cùng S asset tree ngoài Git. T1 Safari UA/touch 430×932 DPR3 CPU×4; T2M390×844 touch qaProfile=T2M; T3 1280×720. Wear phone dùng390×844 DPR3. Request bị giới hạn localhost, không tải mạng. Dữ liệu ghi tier/GPU thật và cả DPR/backbuffer thật, không suy GPU từ cấu hình.

In-process server NQ_LOOK_ENABLED=true,8 Node WS guests, POST look thật, reset validator + relocate fixture, grid4×2/1.2m/Idle/6m; ba view square(-6,49), yard và40m. Perf tắt traffic. Sau modelLoads phẳng3s, settle1.8s, window60 frames, hai fresh boots A/B và ABBA×5 mỗi view. Thời gian mỗi tier >=400s. Stats.bytes quét hợp tác theo batch để không chặn main thread.

| Tier | Kết quả | Giây | Rows | Errors |
| --- | --- | --- | --- | --- |
| T1 | PASS (inherited nếu ghi dưới) | 855.481 | 62 | [] |
| T2M | PASS (inherited nếu ghi dưới) | 699.465 | 62 | [] |
| T3 | FAIL | 667.314 | 62 | [] |

| Tier/view | A→B MiB | A→B calls | A→B tris | Δ programs | p95 B/A | Inherited |
| --- | --- | --- | --- | --- | --- | --- |
| T1/square | 371.194→418.905 | 236→241 | 1008213→997787 | 0.000 | 1.000 | gpuMem,calls,tris |
| T1/yard | 368.457→416.168 | 267→272 | 1051110→1040684 | 0.000 | 0.999 | gpuMem,calls,tris |
| T1/far | 371.176→418.888 | 228→228 | 889123→889123 | 0.000 | 1.000 | gpuMem,calls |
| T2M/square | 1102.260→1458.097 | 238→243 | 2452182→2451648 | 0.000 | 0.997 | gpuMem,tris |
| T2M/yard | 1112.416→1468.254 | 266→271 | 2467168→2466634 | 0.000 | 1.000 | gpuMem,calls,tris |
| T2M/far | 1101.870→1457.707 | 230→230 | 2213080→2213080 | 0.000 | 1.003 | gpuMem,tris |
| T3/square | 1191.854→1547.691 | 400→405 | 2806745→2806211 | 0.000 | 1.000 | none |
| T3/yard | 1189.634→1545.472 | 495→500 | 2892418→2891884 | 0.000 | 1.000 | none |
| T3/far | 1196.148→1300.848 | 400→405 | 2686843→2676465 | 0.000 | 1.000 | none |

Perf gate dùng median các ABBA block theo view; raw block/outliers vẫn giữ nguyên trong JSON/CSV. T1 baseline vượt MiB/calls và một số tris: chỉ kết luận phần tăng thêm đạt khi gate cho phép inherited; không chứng nhận tuyệt đối <=300MiB. T2M baseline vượt MiB/tris, dùng cùng quy tắc. `perf.csv` hợp nhất và `final/perf/<tier>/{perf.json,perf.csv}`. T1 full NQ request counts: [0,0]. T1: [{"pass":true,"errors":[],"fullNqRequests":0},{"pass":true,"errors":[],"fullNqRequests":0}]; T2M: [{"pass":true,"errors":[],"fullNqRequests":0},{"pass":true,"errors":[],"fullNqRequests":8}]; T3: [{"pass":true,"errors":[],"fullNqRequests":0},{"pass":true,"errors":[],"fullNqRequests":8}].

### ANIM

T3: FAIL; 8 looks; 344 shots; failures=["NQOE capture timebox reached: 2026-11-14T18:03:30.000Z"]. Evidence: retry/anim/T3.

| Look | Kết quả | Chi tiết |
| --- | --- | --- |
| hs_male_T3 | false | 48/48 cells; phases=true; Idle:179f slide=—m pop=12.866° sit=—m phone=—; Walk:240f slide=0.429m pop=11.518° sit=—m phone=—; Run:232f slide=0.301m pop=35.037° sit=—m phone=—; Wave:120f slide=—m pop=14.253° sit=—m phone=—; Phone:603f slide=—m pop=11.974° sit=—m phone=0.000; SitDown:282f slide=—m pop=7.414° sit=—m phone=—; Sit:662f slide=—m pop=4.025° sit=0.156m phone=—; Stand:371f slide=—m pop=4.114° sit=—m phone=— |
| hs_female_T3 | false | 48/48 cells; phases=false; Idle:48f slide=—m pop=3.832° sit=—m phone=—; Walk:241f slide=0.752m pop=12.381° sit=—m phone=—; Run:231f slide=0.391m pop=34.057° sit=—m phone=—; Wave:119f slide=—m pop=12.080° sit=—m phone=—; Phone:625f slide=—m pop=5.651° sit=—m phone=0.000; SitDown:339f slide=—m pop=26.391° sit=—m phone=—; Sit:662f slide=—m pop=6.027° sit=0.146m phone=—; Stand:283f slide=—m pop=4.472° sit=—m phone=— |
| hsw_male_T3 | false | 48/48 cells; phases=false; Idle:19f slide=—m pop=4.231° sit=—m phone=—; Walk:243f slide=0.817m pop=10.618° sit=—m phone=—; Run:232f slide=0.361m pop=45.674° sit=—m phone=—; Wave:119f slide=—m pop=17.117° sit=—m phone=—; Phone:626f slide=—m pop=5.621° sit=—m phone=0.000; SitDown:283f slide=—m pop=6.668° sit=—m phone=—; Sit:661f slide=—m pop=4.259° sit=0.148m phone=—; Stand:371f slide=—m pop=4.277° sit=—m phone=— |
| hsw_female_T3 | false | 48/48 cells; phases=false; Idle:119f slide=—m pop=7.077° sit=—m phone=—; Walk:254f slide=0.728m pop=15.853° sit=—m phone=—; Run:247f slide=0.395m pop=44.416° sit=—m phone=—; Wave:119f slide=—m pop=10.217° sit=—m phone=—; Phone:625f slide=—m pop=5.692° sit=—m phone=0.000; SitDown:339f slide=—m pop=17.925° sit=—m phone=—; Sit:661f slide=—m pop=5.339° sit=0.160m phone=—; Stand:282f slide=—m pop=4.427° sit=—m phone=— |
| cn_male_T3 | false | 48/48 cells; phases=false; Idle:91f slide=—m pop=7.670° sit=—m phone=—; Walk:262f slide=0.956m pop=10.816° sit=—m phone=—; Run:249f slide=0.351m pop=40.146° sit=—m phone=—; Wave:120f slide=—m pop=15.548° sit=—m phone=—; Phone:625f slide=—m pop=6.475° sit=—m phone=0.000; SitDown:284f slide=—m pop=6.300° sit=—m phone=—; Sit:662f slide=—m pop=3.918° sit=0.187m phone=—; Stand:371f slide=—m pop=4.465° sit=—m phone=— |
| cn_female_T3 | false | 48/48 cells; phases=false; Idle:204f slide=—m pop=13.116° sit=—m phone=—; Walk:285f slide=0.548m pop=15.506° sit=—m phone=—; Run:274f slide=0.234m pop=32.882° sit=—m phone=—; Wave:120f slide=—m pop=16.944° sit=—m phone=—; Phone:625f slide=—m pop=6.673° sit=—m phone=0.000; SitDown:340f slide=—m pop=12.481° sit=—m phone=—; Sit:662f slide=—m pop=5.512° sit=0.154m phone=—; Stand:282f slide=—m pop=4.128° sit=—m phone=— |
| le_male_T3 | false | 48/48 cells; phases=false; Idle:171f slide=—m pop=7.015° sit=—m phone=—; Walk:319f slide=2.665m pop=11.661° sit=—m phone=—; Run:293f slide=0.371m pop=43.458° sit=—m phone=—; Wave:120f slide=—m pop=22.721° sit=—m phone=—; Phone:625f slide=—m pop=7.832° sit=—m phone=0.000; SitDown:284f slide=—m pop=5.528° sit=—m phone=—; Sit:661f slide=—m pop=4.095° sit=0.135m phone=—; Stand:370f slide=—m pop=4.655° sit=—m phone=— |
| le_female_T3 | — | 0/48 cells; phases=undefined;  |

T1: FAIL; 0 looks; 0 shots; failures=["NQOE capture timebox reached: 2026-11-14T18:03:30.000Z"]. Evidence: retry/anim/T1.



Anim ghi real keyboard W/Shift, stop, gesture/phone UI, ghế lớp NQ và city bench; callback chỉ quan sát rig/mixer. Mỗi trace giữ clip/action24 joints/sole vertices thế giới trên RAF, không điều chỉnh pose. Sheets cần8 clips×3 phase×front/side=48 cells/bộ/tier; phase lạc clip làm FAIL. Offline motion endpoints là bổ sung, không thay real input. Các số đo sai/thiếu hoặc gate đỏ không được nới; tìm nguyên nhân trong native JSON trước khi gán lỗi sản phẩm.

### DRAPE

T3: FAIL; 3 looks; 27 shots; failures=[]. Evidence: final/drape/T3.

| Look | Kết quả | Chi tiết |
| --- | --- | --- |
| cn_male_T3 | false | 9/9 cloth samples; max stretch=56.289; intersections=628 |
| cn_female_T3 | false | 9/9 cloth samples; max stretch=8.860; intersections=4528 |
| le_female_T3 | false | 9/9 cloth samples; max stretch=116.876; intersections=8055 |

T1: FAIL; 3 looks; 27 shots; failures=[]. Evidence: final/drape/T1.

| Look | Kết quả | Chi tiết |
| --- | --- | --- |
| cn_male_T1 | false | 9/9 cloth samples; max stretch=54.496; intersections=480 |
| cn_female_T1 | false | 9/9 cloth samples; max stretch=10.895; intersections=820 |
| le_female_T1 | false | 9/9 cloth samples; max stretch=24.065; intersections=4469 |

Drape đo cạnh skinned/bind cùng hệ tọa độ và giao triangle leg/cloth cho cn nam/nữ +le nữ, Walk/Run/Sit, crop2×. NQOCQ2 đã ghi DRAPE_FAIL; owner duyệt lần1 không miễn gate1.5. Body-only chưa được ship trong job này; BODY_ONLY_NEEDED không đồng nghĩa đã chứng nhận body-only.

### WEAR

T3: FAIL; 8 looks; 172 shots; failures=[]. Evidence: owner/T3.

| Look | Kết quả | Chi tiết |
| --- | --- | --- |
| hs_male_T3 | false | indoor=true, mount=true, colour=true, navy chest=0; manual review pending |
| hs_female_T3 | false | indoor=true, mount=true, colour=true, navy chest=4770; manual review pending |
| hsw_male_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| hsw_female_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| cn_male_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| cn_female_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| le_male_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| le_female_T3 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |

T1: FAIL; 8 looks; 172 shots; failures=[]. Evidence: owner/T1.

| Look | Kết quả | Chi tiết |
| --- | --- | --- |
| hs_male_T1 | false | indoor=true, mount=true, colour=true, navy chest=0; manual review pending |
| hs_female_T1 | false | indoor=true, mount=true, colour=true, navy chest=1197; manual review pending |
| hsw_male_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| hsw_female_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| cn_male_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| cn_female_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| le_male_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |
| le_female_T1 | false | indoor=true, mount=true, colour=true, navy chest=null; manual review pending |

Lượt owner/final-T1 ban đầu bị rotateHint che toàn cảnh dù nonblank; đã loại khỏi chứng cứ duyệt art và retake qua control rotateDismiss; lượt retake-T1 bị demoFeedbackDialog chặn pointer, lượt retake2-T1 đóng dialog trước rồi chụp lại. Chỉ dùng retake2-T1 làm ảnh T1 có actor; số bộ hoàn tất ghi trong bảng, thiếu bộ vẫn FAIL. Lượt T3 có một số ảnh đầu teleport lệch khung; bộ đã xem chọn yard-10-right và yard-21-front có actor đủ8. Camera đã sửa theo actor mỗi render và settle teleport500ms; các artifact cũ giữ nguyên, không retouch. ANIM ban đầu dừng vì phone launcher bị cleanUI ẩn; retry dùng KeyP thật, giữ raw failed JSON. Stand phase schedule mới lấy remaining action duration để không chụp sau khi đã Idle; phase mismatches trong lượt cũ vẫn là FAIL.

Wear/scope cần đủ8 bộ, local phố>300m/sân/phòng/xe/xuống xe, remote square/yard/mounted/40m; 10:00 và21:00, L/R/front/back, tag/logo2× ở cả hai viewport. Mỗi PNG giữ std/colours và giờ thực trong wear.json. Scope recompute actual albedo qua material.baseColorTexture (image0 của lite là normal map), UV mask + ΔE00 với metadata Q2 hash-verified. Decal declaration không chứng minh chữ/logo đọc được; phần review hình ảnh chưa đủ giữ FAIL/PENDING. Bốn ảnh tốt chỉ copy sang NQOE/owner khi đã có đủ ảnh thật kiểm được; không dùng ảnh preflight trắng.

TASK8: đã chạy; evidence `prepush_final.json`. | Lệnh | Exit | Thời điểm |
| --- | --- | --- |
| diag_a | 0 | 2026-11-14T17:52:15.756Z |
| diag_b | 0 | 2026-11-14T17:52:29.899Z |
| waterbfs_a | 0 | 2026-11-14T17:52:30.273Z |
| waterbfs_b | 0 | 2026-11-14T17:52:30.666Z |
| tour_b | 0 | 2026-11-14T17:55:01.742Z |

diagDelta={"pass":true,"errors":[],"added":[]}, waterbfsEqual=true. Lượt TASK8 đầu sau các stage attempts đã hoàn tất trước T+120: diag A/B exit0, không class/JS error mới, waterbfs A/B giống sau bỏ timings, tour A/B exit0. Đã xem toàn bộ27 ảnh mỗi phía qua `tour/review-{a,b}-0..2.png`, tất cả nonblank; khác traffic/UI nhất thời không là lỗi mới do pin. Lượt TASK8 cuối sau recovery đã hoàn tất,27 ảnh B cuối đã xem trong tour/review-final-b-0..2.png; tất cả nonblank. A cuối không chạy vì đã quá T+120, dùng lượt A đầu. Không dùng suite đầy đủ.

Timeline: `gpu_stages.json` ghi lượt đầu failed harness/host load; `gpu_recovery.json` ghi lượt native cuối theo PERF→ANIM→DRAPE→WEAR rồi TASK8. Lượt cũ không được lấy làm PASS thay stage mới. `timebox_checkpoint.json` ghi snapshot T+150; stage còn thiếu tại mốc đó là required FAIL theo A3. Capture stop-at18:03:30Z để đóng fixture và dành thời gian TASK8/report trước stop T+175; input chưa đủ không phải lý do dừng. Không coi thời gian chờ test slot là NO-GO.

## Tests A2/A4

- RED thật trên BASE: copy riêng test/helper vào detached BASE worktree, giữ product pin=P0, chạy `node --test --test-reporter=tap --test-name-pattern='NQOE pin/registration' tests/nq/nqoe_cert.test.mjs`: `base_red_final.tap`,1 fail,0 skip/todo, fail vì live pin chưa advance P0; không phải lỗi import và không skip. Test khác trên BASE không bị đổi để tạo RED.
- Final plain: # tests 12; # pass 11; # fail 1; # cancelled 0; # skipped 0; # todo 0. Preload: # tests 12; # pass 11; # fail 1; # cancelled 0; # skipped 0; # todo 0. Cả hai chạy được không phụ thuộc --import; test tự-load register ở statement đầu, repo imports dynamic. **A2 FAIL** duy nhất do60 uncertified rows,11 test còn lại PASS; không gọi đây là base/env.
- Regression command bỏ file không tồn tại `tests/npcqbpin_publish.test.mjs` theo Finding4. `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/nq/*.test.mjs tests/pages/nx300_static_pin.test.mjs tests/pages/glb_parts.test.mjs tests/net/firstload.test.mjs tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs tests/tools/script_hygiene.test.mjs` timeout900: # tests 786; # pass 774; # fail 2; # cancelled 0; # skipped 10; # todo 0. Hai fail: NQOE scope trên; glb_parts:156 với44 diagnostics.
- glb_parts BASE/final equality: `glb_parts_base_equality.json` identical=true,44 diagnostics nguyên văn cả hai. Đây là inherited; không sửa assertion/làm tắt text checker. NQ14 pin-sensitive oracle đã cập nhật tối thiểu theo thẩm quyền bên dưới.10 skip trong regression là các existing env-gated tests; NQOE có0 skip/todo.
- A10 geometry hash failure so với BASE: `a10_base_equality.json` identical=true; không sửa features ngoài scope. I1e BASE cũng ENOENT scandir /proc và giữ handle: `base_selected_failures.tap`. Browser world-cache T1/T3 đã chạy headless trên BASE, `base_world_cache.tap`; equality chi tiết `selected_base_equality.json` nếu có. Chỉ những diagnostics đã đối chiếu bằng nhau mới phân loại base/env; phần khác giữ unresolved. continuation_base_equality.json đối chiếu hai build_pages failures với đúng44 diagnostics và status1/2 giống BASE;14 lỗi NX07/NX75/NX76 có cùng failing names và nguyên nhân /proc hoặc thiếu /opt/box/game-shot.mjs, timing/fixture paths được loại khi so cause, không tự nhận là full raw-log equality.
- `node tools/ci_brand_grep.mjs`: xem `brand_final.log` (fallback `brand.log`); không thay text pipeline. Census/script hygiene đã chạy trong regression, không đổi census fixture ngoài WRITE_SET.

Selector bắt buộc chạy nguyên lệnh `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 3ffc31524afddd9e4c6c9794f22722c3879ac5a1 --run --no-cache`, deadline5400s. `selector_run.json` exit=124, started=2026-11-14T16:16:53.494Z, finished=2026-11-14T17:46:54.033Z. TEST_SELECT_WAIT chờ slot tới20phút đã được tôn trọng. Root/native browser group chạy headless; các browser CPU/SwiftShader tiếp theo chỉ kiểm chức năng, không dùng làm claim GPU. Nếu I1e giữ handle tới deadline, CLI gốc không in summary; không bịa dòng summary.

Continuation chỉ chạy449 selected files chưa tới lượt bằng chính exported runTests/loadSerial/Darwin quarantine/fixed-port slot, timeout120000/file và outer5400s; giữ cùng BASE/selection, không full suite. `selector_continuation.json` exit=RUNNING, files=449. Các dòng thực ghi được:

```text
test_select.log: TEST_SELECT_INFO base=3ffc31524afddd9e4c6c9794f22722c3879ac5a1 changed=9 selected=731/1812 full=no graph_ms=1587 parsed=5221 reparsed=5221
test_select.log: TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
```

## Findings — file:line / repro / pkg

- **NQOCQ2R / orchestrator storage scope**: js/assets.js:46 pin S kéo theo60 rows ngoài certified16; repro đọc pin.json hoặc chạy NQOE P0..S test. Parent→S đúng16 không giải quyết P0→S.
- **NQOD4R**: js/net/remote_avatars.js:316 setCostumeOverride với8 full templates T3. Repro perf T3 square/yard ABBA×5: A1191.854/1189.634→B1547.691/1545.472MiB, budget1536; p95 ratio1.000. Không inherited ở T3 vì A dưới trần. T1/T2M đạt phần delta theo inherited, không miễn gate T3.
- **NQOCQ2R (motion/cloth), NQOD3R (seat follow-up)**: published assets/n2/nq_hs_male.glb clip Walk seam5.575°, Run14.773° (limit3°); native retry ANIM giữ per-frame24 joints và slide/seat gap để phân tích. Phone offline hips range0.1446m, cần xác nhận cách hiểu drift/loop trước khi sửa. Drape cn m/f và le female native full/lite đều vượt1.5 và có leg/cloth intersections, crop le_female Walk thấy rách/vạt xuyên. Repro nqoe_cert --mode drape --root E/roots/b --tier3/1; không sửa product/GLB trong job này.
- **NQOEF harness / certification incomplete**: tools/qa/nq/nqoe_cert.mjs:145/225/279, boot/shot/trace: phone control bị ẩn, rotateHint che ảnh T1, camera chậm sau teleport, Stand snapshot trễ. Đã sửa code và retake trong timebox; phần chưa tái chứng nhận đủ8×8×2 giữ FAIL. Không quy lỗi harness thành defect của outfit.
- **NQOCQ2R visual follow-up**: owner/final-T3/hs_female_T3-tag-2x.png: chữ/diacritics không đủ rõ để tự certify đúng THPT NGÔ QUYỀN; patch rất lớn, cần Claude/owner đối chiếu concept. hs male crop nhìn thấy pocket edge và texture navy chest count0; winter stripes/logo đã xem, chưa claim toàn scope PASS.

## Test oracles updated

Thẩm quyền: MAC HOST RULE “TEST ORACLES OUTSIDE WRITE_SET” (orchestrator14/11) + NQOEF Finding1/TASK1 bắt buộc live pin=S. `tests/nq/nq14_tour.test.mjs:23`: trước entry.assetsSha==live assetsSha, sau entry.assetsSha==P0 literal để giữ đúng provenance48 goldens đã chụp. `:26–29`: trước manifestCheck(manifest), sau manifestCheck(current metadata copies with live pin), negative wrong-pin/bootError assertions giữ nguyên. `:116`: trước validate goldens manifest trực tiếp chống live pin, sau normalize bản sao metadata cho shape validator; file gốc/48 PNG bytes/hashes và tất cả assertion unrelated giữ nguyên. Tổng5 added/4 removed; không sửa golden fixture. `oracle_nq14.tap` và regression cuối PASS.

## Incidental

Không có sửa census/registry fixture incidental ngoài WRITE_SET. Ngoại lệ duy nhất là test oracle NQ14 có thẩm quyền nêu trên. Evidence, shared asset tree, screenshot/log và base test overlay đều ngoài Git.

## Vướng gì / tính gì / cần quyết gì

- Vướng: authority yêu cầu S nhưng content diff P0→S còn60 rows chưa certified; không thể đạt A2 bằng cách chỉ đổi JS. Cần publisher/orchestrator chứng nhận rõ48 NPC lite +12 KTX2 hoặc cấp S khác đúng scope, không tự đổi B/P0 hay dùng pin2/route-F.
- Tính: giữ code registry/capture có thể review và tái chạy offline với16 blob đã có; findings cho asset/motion/remote được ghi file:line/repro/pkg, không sửa sản phẩm ngoài WRITE_SET. Không coi expected defects được owner duyệt là gate tự động PASS.
- Cần quyết: map-wide chỉ bật trên server ON với NQ_LOOK_ENABLED=true trong NQO-F do owner; câu hỏi D4 về under-18 và consent/cách share look vẫn cần owner. Job không deploy/toggle server production.
- iPhone: checklist tiếng Việt có thật LAN riêng192.168.1.125 và URL port động phiên riêng ở cuối; T1 runnable, physical Safari10phút/2thiết bị/owner visual chưa xác nhận. Phiên solo không chứng minh đồng bộ.

Rollback: đặt ASSETS_SHA và nx300 literal về P0, bỏ NQ_FILES, chạy lại gen_assetsizes. Không revert dữ liệu storage được chia sẻ, không push/deploy. NO-GO này không cho phép phát hành.

## NQOE (2026-11-15)

Kiểm content delta toàn P0→S sớm, không suy certified scope từ parent→S hay lời “adds exactly16”. Native fixture phải reset validator, chờ đúng model readiness, đo texture theo material binding và giữ pixel/clip thật. Stats/readback lớn cần batch. Mac /proc failures chỉ inherited khi đã chạy BASE và so bằng nhau; không bù bằng bỏ tests/gates. Chứng cứ đầy đủ quan trọng hơn một dòng PASS.

NQO_PERF_T1: PASS
NQO_PERF_T2M: PASS
NQO_PERF_T3: FAIL
NQO_ANIM: FAIL
NQO_MAPWIDE: FAIL
DRAPE: BODY_ONLY_NEEDED T3:BODY_ONLY_NEEDED cn_male_T3,cn_female_T3,le_female_T3; T1:BODY_ONLY_NEEDED cn_male_T1,cn_female_T1,le_female_T1
VISUAL_REVIEW: CLAUDE_PENDING
IPHONE_CHECK: OWNER_PENDING

## A5 và kết quả còn thiếu

A5: True. Đúng10 file thay đổi gồm ngoại lệ oracle NQ14 được cho phép; KNOWLEDGE +14/−0, assets.js +2/−1, nx300 +1/−1, N2_FILES/OVERSIZE/glb_parts/server/content/css không đổi, không evidence trong Git. Worktree BASE đã gỡ. owner/INDEX.json xác nhận T3 và T1 retake2 mỗi tier172 PNG, đủ8 bộ/10h/21h/tag/logo2×, tất cả nonblank; đã xem64 ảnh chọn qua hai bộ contact sheets,4 ảnh T3 đã copy sang NQOE/owner. ANIM retry có7 sheet T3 hoàn tất, bộ thứ8 bị timebox, T1 retry chưa chạy; không đủ16 sheet/8×8×2. Selector continuation chưa hoàn tất tại thời điểm chốt, log tiếp tục có deadline5400s; không khẳng định toàn bộ selected suite PASS. Dòng TEST_SELECT_INFO cuối có changed10 selected731/1812 full=no trong selection_final.log.

STATUS: NO-GO: storage scope +60 rows; T3 memory vượt trần; ANIM chưa đủ/FAIL; DRAPE BODY_ONLY_NEEDED
