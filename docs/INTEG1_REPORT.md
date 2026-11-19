# INTEG1 — tích hợp nóng 19/11/2026

Nhánh `mac/INTEG1`, base cố định `32ef7417e4f04e4e05337fb98557b674cb937056`. Không push, deploy, release, truy cập production hay sửa `js/main.js` (vẫn 1.798 dòng). Chỉ ba tệp gesture của FLOWERGAME khác base ở phần runtime; không còn thay đổi tường, camera, collision, CSS hoặc content. Bản đóng gói kiểm chứng chứa mã runtime của `62a54b978d438276aff9bab45780afb596ba0eb4`.

## Phạm vi giao

| Mục | Kết quả |
| --- | --- |
| A1 — tổng tam giác NQFLAGFIX | DONE: sửa pin cũ, có nguồn gốc RIDGE1. |
| A2 — TRONG1 contact/atlas | DONE: giữ nguyên contact, chỉ sửa pin atlas GATESIGN1 và bổ sung kiểm chứng khôi phục hash cũ. |
| A3 — FLAGGAME T3 rest | Không tái hiện: pin hiện có xanh ngay trên base; giữ nguyên. |
| B — WALLGAME | NOT DONE / OUT: camera vẫn tự ẩn avatar; đã rút toàn bộ runtime và oracle của thử nghiệm tường/camera. |
| C — FLOWERGAME | IN: đã merge nhánh hoàn tất; kiểm chứng hồi quy và GPU riêng ở dưới. |
| D — UPDATE1 | OUT: chưa có báo cáo STATUS GO khi đóng băng mã A–C; để đợt sau theo điều kiện của đề bài. |

Lịch sử chứa merge WALLGAME và commit rút lại. Không cherry-pick riêng commit thử nghiệm `e2aa7e7dc`: trạng thái phát hành là cây cuối cùng. `docs/WALLGAME_REPORT.md` là báo cáo lịch sử của nhánh được merge, không chứng nhận rằng tường có trong đợt này. `PROMO_SHARED/INTEG_NOTE.txt` ghi quyết định WALLGAME OUT ở dòng đầu và các mốc kiểm chứng.

## A — phân biệt pin cũ với lỗi thật

**A1.** RIDGE1 `c4d70d683` bỏ chín chi tiết nóc nổi. Delta thực tế là −4 tam giác T0/T1 và −36 T2/T3. NQFLAGFIX đổi `8851/23621` thành `8847/23585`; NQGATE1FUFU đổi `[8797,8851,20133,23621]` thành `[8793,8847,20097,23585]`. Không sửa hình cờ, vật liệu, geometry cổng, UV, chữ, màu hay draw calls. Những assertion này vẫn là giá trị chính xác, không nới ngưỡng.

**A2.** Thông báo `TRONG1_CONTACT` ±0,00568159 m là diagnostic trong ngưỡng cũ 0,01 m; contact pass ở tất cả tier. Test cha đỏ do atlas, không phải tiếp xúc dùi/mặt trống. Replay bằng loader thay đúng ba nguồn `thptnq_detail.js`, `thptnq_r1.js`, `kit.js` từ lịch sử: `b298cb253^` xanh R1 và atlas; `b298cb253` bắt đầu đỏ riêng atlas; trước/sau FLAGGAME và base cố định vẫn xanh R1, đỏ cùng atlas. GATESIGN1 thay đúng ô `name`, giữ kích thước `[0.98,0.12]` và 33 ô còn lại.

| Census | Trước GATESIGN1 | Sau GATESIGN1 |
| --- | --- | --- |
| Toàn bộ 34 ô cũ | `12099b244d33ae77b97064f15951d89b3675e89c91101b1cd7fddc9503e75c83` | `ff94d5b9be9e00ed888f4545adcc30edeffba8c957e7a2a066d5bf6fa1148396` |
| Riêng `name` | `bc026a671135d9d64a20c7af9df9b3c628a234a3f441dd5745cae1ea2c0dfa94` | `cc3133985bf101b13bfb5195ad2f7f85728017723a04a96a3e91c4948c9fbd9f` |

Test cuối ghim cả hash mới, hash ô `name`, rồi thay lại duy nhất hash ô cũ trong bản sao census và bắt buộc thu lại nguyên hash 34 ô cũ. Do đó không cho phép một thay đổi atlas khác lọt qua. Không sửa geometry trống, `kit.js`, hay ngưỡng contact.

**A3.** `tests/nq/flaggame.test.mjs` xanh 7/7 trên base Mac này, gồm T3. Hash rest T3 là `2f601c0b832540a3ca3f1367d64e9e11f5fa9d5b54dbdb3bb3ef514339b42c25`, đúng pin sẵn có; không thu được `f675c9a8…` trong đề bài. Toàn bộ nguồn `js/lm` của `mac/FLAGGAME` và base cố định giống nhau; thay đổi runtime ngoài đó là drum strike. Không có bằng chứng để quy lỗi cho `flagpole` hoặc ghim một hash mới. Lưu log tái chạy và census độc lập, không khẳng định nguyên nhân của kết quả ở máy khác.

## B — thử camera và quyết định bỏ tường

Đã khôi phục WALLGAME, merge nhánh, thử thêm sáu volume vỏ bên S2/S8/S9 và 27 volume theo lan can S9, chỉ nối cuối dữ liệu camera. Quét thân `updateCamera` production ở 7.296 tư thế: từng bậc với ba vị trí ngang, chiếu nghỉ, đỉnh thang và ô hiên kề; 8 yaw × 4 pitch. Base có 96 tư thế tia nhìn bị che; candidate cuối còn 0. HFF cũ, ray harness tường và collision2/3/6/7/8 xanh trong lượt kiểm candidate.

Tuy nhiên kiểm thêm trạng thái thực `cam.hid` phát hiện **1.347/7.296 tư thế tự ẩn avatar**. Tia nhìn xanh chưa đủ để đáp ứng “người chơi luôn thấy được”. Một lời giải đúng cần phạm vi camera/fade rộng hơn quyền sửa volume hiện có; không sửa `js/main.js` hoặc vô hiệu hóa hide trong proof. Áp dụng fallback của chủ dự án: commit `a0518f745` rút tường, camera volumes, test mở rộng và pin tường. Các nguồn campus/R1/camera/collision cuối giống byte-for-byte với base. Ray harness tường không nằm trong phạm vi cuối vì tường không được giao; kết quả candidate lưu riêng.

## C và D

FLOWERGAME được merge bằng `ddb27fb9b`, bao gồm phần sửa runtime `d2d3c3648e45f6d60e4e83cd4b259d6615e147ab`, test và bằng chứng của nhánh đã hoàn tất. Đọc báo cáo GO và note proof cuối 20:34 +07 trước khi merge. Sửa chỉ ba module `gesture_flowers.js`, `gesture_rig.js`, `gesture_runtime.js`: rút tay theo cung trước thân, nội suy quaternion ngắn, giới hạn xoay tay/cẳng tay và cúi chào sau khi tay ổn định; không thay solver N1 hoặc các gesture khác.

UPDATE1 không có `docs/UPDATE1_REPORT.md` với STATUS GO tại thời điểm đóng băng mã A–C; kiểm lại lúc 22:31 +07 vẫn ở `86768b7d4` và vẫn chưa có báo cáo này (receipt `update1-final-check.json`). Không merge một phần thông báo cập nhật chưa hoàn tất, không chặn việc giao các mục đã xong.

## Test oracles updated

| File:line | Trước → sau | Quyết định / nguồn gốc |
| --- | --- | --- |
| `tests/nq/nqflagfix.test.mjs:56` | `8851/23621` → `8847/23585` | INTEG1 A1 + RIDGE1 `c4d70d683`, −4/−36; assertion cờ giữ nguyên. |
| `tests/nq/nqgate1fufu.test.mjs:107` | `[8797,8851,20133,23621]` → `[8793,8847,20097,23585]` | Cùng quyết định A1 và ngoại lệ test oracle của điều phối; chỉ census chính xác đổi. |
| `tests/trong1_drum.test.mjs:85` | Hash atlas cũ → hash GATESIGN1, thêm hai assertion provenance | INTEG1 A2 yêu cầu bisect; `b298cb253` chỉ đổi ô `name`, khôi phục hash gốc bắt buộc. |

Các oracle của WALLGAME đã khôi phục về base khi bỏ mục B. `tests/nq/flaggame.test.mjs` không khác base. Không nới, xóa hoặc bỏ qua assertion của tính năng được giao.

## Incidental

`tests/e10_hermetic_census.test.mjs`: thêm một dòng registry cho test FLOWERGAME mới theo ngoại lệ census incidental của đề bài; không sửa logic assertion. `KNOWLEDGE.md` giữ nguyên toàn bộ prefix của base và chỉ nối ghi chú merge, nguồn gốc pin chung, bài học camera và quyết định cuối loại WALLGAME.

## Cách chọn và chạy hồi quy

SHA live được cung cấp (`0852553fd876a3e1c4b436ae2caf814e48f14993`, cả prefix `0852553f`) không tồn tại trong object database local; `git rev-parse --verify …^{commit}` đều exit 128. Không fetch/push, không thay bằng `noibo`, không truy cập live production. Vì vậy chưa thể chứng nhận diff live→HEAD hoặc giới hạn frame time +3% so với live. Baseline GPU ghi rõ là base cố định `32ef7417e`, không gọi đó là live.

Audit xác nhận đủ 173 file được các glob/danh sách bắt buộc gọi tên. Lập danh sách bằng các glob này và test có literal import/pin của tệp đổi; bổ sung nguồn kit/flag/drum của đợt tối từ ancestor local `0e29e30` như phạm vi bảo thủ, không coi ancestor này là live. Chạy từng file nối tiếp, plain `node --test --test-concurrency=1` và `--import ./tests/net/register.mjs`. Danh sách thô 206 file có test tường candidate đã rút; dòng đó được đánh dấu N/A, không coi là test xanh. Những file chạy trước lúc rút tường được kiểm lại trên cây cuối khi cần. Log gốc được giữ.

Selector tự động không chạy full: kế hoạch đầu chọn 755 file; kế hoạch cây cuối chọn 507/2205, `full=no`. Theo lệnh cấm bộ selector rộng của đề, lần `--run` được giới hạn bằng `--files` tới các regression đổi, ngoài ma trận trực tiếp và các glob bắt buộc. Mọi lệnh selector có timeout 5.400 giây, concurrency 1; chờ slot không được coi là lỗi. Dòng TEST_SELECT thực tế và bảng cuối được ghi bên dưới sau khi chạy xong. Không dùng cờ skip để che lỗi mới; mọi đỏ được replay với nguồn base.

## Bằng chứng packaged / GPU

Dựng bằng `HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run` vào vùng E riêng rồi đặt bản cuối ở `E/dist`: **4.641 tệp, 1.374,2 MB**. Chỉ dry-run; log lệnh deploy giả không được thực thi. Before ở `E/dist-base`, nguồn pinned base. Mã JS đã minify của hai package khác nhau đúng ba module gesture, tương ứng diff runtime trong Git; main/campus/R1/kit giống nhau giữa hai package.

Tất cả trình duyệt native headless Chrome dùng ANGLE Metal trên **Apple M5 Ultra**, chạy dưới `node tools/qa/gpulock.mjs run -- …`, HTTP port cấp phát bằng 0, service worker bị chặn, mọi kết nối ngoài localhost bị chặn. Ghi `__hp.tier` đúng 3/1 và `__hp.gpu`; không SwiftShader/D3D11. Mỗi lần chỉ một browser GPU.

- City boot, đi qua cổng bằng KeyW, lên/xuống S9 và S8: **16/16 tuyến hoàn tất**, third person production; 12 ảnh mỗi thang/tier/build. Chỉ đặt điểm khởi đầu bằng QA teleport, sau đó KeyW và pointer-drag production, không sửa vị trí trong tuyến. **0 page errors** ở bốn lượt. Hook chỉ đọc `player.group.visible` khi renderer vẽ world trong lúc có input, không sửa camera hoặc visibility.
- Slow `vao_lop` (12 nhịp) và fast `ba_hoi` (42 nhịp), mở bằng E/menu thật và J/K thật: tám vòng trên before/after × T3/T1, mọi input phát âm; snapshot lưu contact/audio/judgement. Có ảnh cờ từ sân ở cả hai tier.
- Flowers: **4/4 lượt PASS**, PC T3 và phone qaTier=1, nút tặng thật cho cô giáo áo dài, 24 frame mỗi lượt (96 frame tổng), **0 page errors**. Dùng camera đóng khung cố định để đọc cổ tay và đồng bộ Date/performance/rAF theo bước 1/60 s; đây là proof animation, không dùng nó để chứng nhận camera production hay frame time. Đã xem trực tiếp strip: trước còn lòng bàn tay lật lúc 2,4–2,59 s; sau tay về trước đùi và lòng bàn tay ổn định.
- Pilot đầu chưa chọn role nên dialog chặn input. Các JSON/log mang tên `role-dialog-pilot`, `north-gate-attempt`, `main-gate-early-attempt` là lượt QA không hợp lệ, không dùng làm bằng chứng lỗi gameplay. Lượt chính seed role hợp lệ rồi thao tác thật.

Proof chính: [index](/Users/macstudio/hp-world-work/jobs-out/INTEG_SHARED/index.html), [flowers](/Users/macstudio/hp-world-work/jobs-out/INTEG_SHARED/flower/index.html), `INTEG_SHARED/smoke-after-before.json`, `smoke-summary.json`, `flower/flowergame-capture.json`. Đường dẫn tuyệt đối: `/Users/macstudio/hp-world-work/jobs-out/INTEG_SHARED/`. Các strip luôn giữ cả frame avatar bị ẩn; không chọn ảnh đẹp để gọi proof PASS.

## Kết quả GPU định lượng

| Build | Tier | Tuyến hoàn tất | Frame avatar ẩn / frame có input | Yard mean / median / p95 (ms) | Page errors |
| --- | --- | --- | --- | --- | --- |
| after | 3 | 4/4 | 210/1104 | 16.6647 / 16.40 / 22.30 | 0 |
| after | 1 | 4/4 | 212/1117 | 16.6614 / 16.20 / 23.90 | 0 |
| before | 3 | 4/4 | 210/1111 | 16.6514 / 16.00 / 22.40 | 0 |
| before | 1 | 4/4 | 213/1118 | 16.6728 / 16.20 / 22.90 | 0 |

So với **pinned base**, mean T3 +0,0801%, T1 −0,0683%; median T3 +2,50%, T1 xấp xỉ 0%. Mỗi mẫu có 360 khoảng frame thực đã render. Không dùng những số này để thay thế đối chiếu live chưa có. `proof-manifest.json` ghim SHA-256 của 241 tệp proof và khai rõ commit before/after.

## Kết quả hồi quy cuối

Ma trận trực tiếp: **205 file × 2 mode = 410 lượt**, **398 xanh**, **12 đỏ base/env**. Sáu file đỏ đều tái hiện cùng assertion/hash/import lỗi và cùng pass/fail trên bản base có Git HEAD riêng đúng `32ef7417e`; `base-equivalence.json` có 12/12 đối chiếu trùng nhau. Không thay assertion của các lỗi kế thừa này. Theo MAC TEST RULE, chúng không phải lỗi mới của INTEG1.

`nqgate1` plain timeout 315 s ở lượt đầu khi đợi GPU; retry thật trên cây cuối có 5/5 PASS trong 15,57 s. Không gọi thời gian đợi là lỗi sản phẩm. HFF và NHAKEN2G đã chạy lại hai mode sau khi rút candidate: lần lượt 9/9 và 2/2 PASS. Tất cả collision2/3/6/7/8 xanh hai mode. Test tường của candidate bị loại cùng WALLGAME, được ghi N/A, không tính là xanh.

**Fails-on-base mới:** `tests/nq/flowerfix1_release.test.mjs` có **11/11 PASS** ở plain và preload trên nhánh; dùng `FLOWERGAME_BASE=32ef7417e4f04e4e05337fb98557b674cb937056` thay đúng ba nguồn gesture thì **1 PASS / 10 FAIL** ở cả hai mode. Log nằm trong `evidence/final-gates/`. Đây là kiểm tra skeleton và animation thật của full/lite, male/female, frame release/cancel; không dựa vào renderer giả hoặc chỉ ghim hash triển khai.

| File base/env | Plain; preload (P/F mỗi mode) | Cùng lỗi trên base |
| --- | --- | --- |
| `tests/a10_lm_night.test.mjs` | 5/1; 5/1 | Hash spire `94c858…`/`8b1099…` và roseWindow `a1934b…`/`c07c84…`; counts và các helper khác giữ nguyên. |
| `tests/lm/m2l2_baodai.test.mjs` | 10/1; 10/1 | Fixture overlay không chép các JSON content được module LM import; cùng ERR_MODULE_NOT_FOUND. |
| `tests/nq/nqoe_cert.test.mjs` | 11/1; 11/1 | Pin GLB nữ học sinh: actual `93a262…`, expected `15d0c4…`; cùng asset pin và hash trên base. |
| `tests/park1_world.test.mjs` | 0/2; 0/2 | Pin kit cũ `b3384002…` khác `a19ca5ea…` sau FLAGGAME. Trên Mac này đỏ cả hai mode, không chỉ plain như danh sách ban đầu. |
| `tests/schoolpack/sp_nq_drift.test.mjs` | 5/1; 5/1 | Snapshot schoolpack giữ h=11,4 còn SITE của FLAGGAME là h=17,4; cùng sai biệt kế thừa trên base. |
| `tests/world1_ridge_dragons.test.mjs` | 0/1; 0/1 | Child import kit không resolve package three; cùng lỗi ở cả hai mode. |

“base/env” ở đây là phân loại theo quy tắc so sánh base của đề; bao gồm pin/fixture kế thừa. Không suy đoán rằng tất cả đều do hệ điều hành.

### Selector thực chạy

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32ef7417e4f04e4e05337fb98557b674cb937056 --run --files tests/nq/flowerfix1_release.test.mjs,tests/trong1_drum.test.mjs,tests/nq/nqflagfix.test.mjs,tests/nq/nqgate1fufu.test.mjs --concurrency 1 --test-timeout 1500000
TEST_SELECT_INFO base=files changed=4 selected=81/2205 full=no graph_ms=743 parsed=6028 reparsed=0
TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux
TEST_SELECT_FAILED tests/nqo/nqoc_build.test.mjs
TEST_SELECT_FAILED tests/nx86_mackit_negative_fixture.test.mjs
TEST_SELECT_FAILED tests/pages/build_pages.test.mjs
TEST_SELECT_FAILED tests/pages/cifix112_registered_school_oracles.test.mjs
TEST_SELECT_FAILED tests/pages/rgclean3b_slice.test.mjs
TEST_SELECT_FAILED tests/qa/nx265_d13_evidence.test.mjs
TEST_SELECT_FAILED tests/v2/nx07_migration_scope.test.mjs
TEST_SELECT_FAILED tests/v2/nx75_migration_fixture_lifetime.test.mjs
TEST_SELECT pass=1030 fail=17 files=80 ms=1399755 skip=18
```

`base=files` trong INFO phản ánh `--files` giới hạn phạm vi theo lệnh cấm selector rộng; command vẫn ghi base cố định. Selector chạy mode theo nhóm của primer: root/net/v2 preload, pages/other/server plain. Ma trận trực tiếp ở dưới kiểm cả hai mode riêng. Không chạy full suite. Darwin skip watchdog là skip an toàn do primer, được giữ nguyên và để Linux CI chạy lại.

Replay selector dùng `--test-name-pattern` chạy lại chính các case đỏ trong file, trên nhánh và base, mỗi nơi cả plain lẫn preload. Các case khác giữ kết quả từ lần selector đầy đủ; không chạy lại toàn bộ các file build nặng nếu không cần. Phạm vi, pattern và mode được lưu trong `selector-replay.json`.

| Selector failure | Replay base | Kết luận |
| --- | --- | --- |
| `tests/nqo/nqoc_build.test.mjs` | branch plain 0/1; branch preload 0/1; base plain 0/1; base preload 0/1 | base/env, cùng lỗi. Harness runtime_motion trích production sole/fade nhưng thiếu binding remoteSoleMatrices; cùng ReferenceError trên base. |
| `tests/nx86_mackit_negative_fixture.test.mjs` | branch plain 0/4; branch preload 0/4; base plain 0/4; base preload 0/4 | base/env, cùng lỗi. Fixture supervisor gọi ctypes.prctl, symbol không có trên macOS. |
| `tests/pages/build_pages.test.mjs` | branch plain 0/1; branch preload 0/1; base plain 0/1; base preload 0/1 | base/env, cùng lỗi. Pin provenance assets/art/cde/D_portrait_man_ga.webp: byte length thực 10650, pin cũ 42648 (line 263). |
| `tests/pages/cifix112_registered_school_oracles.test.mjs` | branch plain 0/2; branch preload 0/2; base plain 0/2; base preload 0/2 | base/env, cùng lỗi. Oracle gọi RGCLEAN3dFU: manifest guard exactly one reviewed sign include có actual 0 / expected 1; không phải OOM. |
| `tests/pages/rgclean3b_slice.test.mjs` | branch plain 0/1; branch preload 0/1; base plain 0/1; base preload 0/1 | base/env, cùng lỗi. Manifest guard exactly one reviewed sign include có actual 0 / expected 1. |
| `tests/qa/nx265_d13_evidence.test.mjs` | branch plain 15/0; branch preload 15/0; base plain 15/0; base preload 15/0 | PASS khi retry; lỗi timeout ban đầu không tái hiện. Lượt selector gặp spawnSync ETIMEDOUT 20 s ở subtest tier mismatch; đối chiếu lại cả parent case trong hai mode. |
| `tests/v2/nx07_migration_scope.test.mjs` | branch plain 0/2; branch preload 0/2; base plain 0/2; base preload 0/2 | base/env, cùng lỗi. Fixture supervisor Linux/prctl không khởi động được trên macOS. |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | branch plain 0/4; branch preload 0/4; base plain 0/4; base preload 0/4 | base/env, cùng lỗi. Fixture supervisor Linux/prctl không khởi động; startup không đạt mốc held và cleanup fixture thất bại cùng nguyên nhân. |

Bảy file còn đỏ tái hiện trên base; D13 xanh 15/15 khi replay cả parent và 14 subtest trong đủ bốn lượt nhánh/base × plain/preload. Lỗi timeout 20 s ban đầu được giữ trong log selector, không sửa ngưỡng timeout của test.

### Bảng từng file trong ma trận trực tiếp

P/F lấy summary cấp ngoài của Node, không lấy summary con được in trong assertion. `matrix-summary-audit.json` ghi việc sửa thống kê PARK1 thành 0/2 (hai tier cùng lỗi pin); log gốc không đổi. `base/env` đã replay cả hai mode, log nguyên giữ trong `evidence/matrix/` và `evidence/final-gates/`. JSON `test-matrix.final.json` chỉ rõ log nào thay lượt đầu; `test-matrix.raw.json` giữ lịch sử đầy đủ.

| File | Plain P/F | Preload P/F | Kết luận |
| --- | --- | --- | --- |
| `server/test/fb_nqid_campus.test.js` | 6/0 | 6/0 | PASS |
| `server/test/nq_classphoto.test.js` | 11/0 | 11/0 | PASS |
| `server/test/nq_flowers.test.js` | 14/0 | 14/0 | PASS |
| `server/test/nqqa2_campus_spawn.test.js` | 3/0 | 3/0 | PASS |
| `tests/a10_lm_night.test.mjs` | 5/1 | 5/1 | base/env |
| `tests/centralstripf_regression.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/e10_hermetic_census.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/e8_nhnn_rail.test.mjs` | 20/0 | 20/0 | PASS |
| `tests/gatesign1_name_board.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/gfx_xb9_convert.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/hf1811_repin_provenance.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/hff_nq_camera.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/hoanbien_geometry.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/hvt1_gate_clearance.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/lm/cifix105_oracles.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/lm/cifix107_registry_oracle.test.mjs` | 20/0 | 20/0 | PASS |
| `tests/lm/cifix108_nhaken2g_ledger.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/lm/cifix109_thcsnq_compat.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/lm/cifix75_centroid_contract.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/lm/cifix92_ltstadext_ci.test.mjs` | 14/0 | 14/0 | PASS |
| `tests/lm/cifix93_profile_budget.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/lm/hotfix_f1_minified_fonts.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/lm/m2l1_hondau.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/lm/m2l2_baodai.test.mjs` | 10/1 | 10/1 | base/env |
| `tests/lm/m2l3_tuonglong.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/lm/m2l4_ds_chua_hang_doson.test.mjs` | 10/0 | 10/0 | PASS |
| `tests/lm/m2l5_ben_nghieng.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/lm/nhaken2g_caps.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/lm/nhaken2h_batching.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/lm/nx122_ubnd.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/lm/nx123_rap78.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/lm/nx125_schools.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/lm/nx126_bvviettiep.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/lm/nx142_wave3_register.test.mjs` | 24/0 | 24/0 | PASS |
| `tests/lm/nx209_bvvt_roof.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/lm/nx253_face_census.test.mjs` | 17/0 | 17/0 | PASS |
| `tests/lm/thcsnq2_integration.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/lm/thcsnq2_photos.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/lmsign1_anchors.test.mjs` | 15/0 | 15/0 | PASS |
| `tests/lmsign1_placement.test.mjs` | 14/0 | 14/0 | PASS |
| `tests/ltstadafu_artifacts.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/nq/boardwrite1_gesture.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/cifix115_lite_oracle.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/cifix118_lite_source.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/cifix123_vase_text.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/cifix124_vase_text.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/cifix128_vase_gate.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/cifix129_classphoto_lifecycle.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/cifix66_fonts.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/cifix68_sync_boot.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/cifix89_ride_ci.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/drum2_motion.test.mjs` | 10/0 | 10/0 | PASS |
| `tests/nq/drumfix1_strike.test.mjs` | 24/0 | 24/0 | PASS |
| `tests/nq/fb_nqid_campus.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/fb_nqid_policy.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/fbsalute_yard.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/flaggame.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/flower1_bouquets.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/flower1_runtime.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/flowerfix1_release.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/gesture1_grip.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/gesture1_handover.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/gesture1_modules.test.mjs` | 36/0 | 36/0 | PASS |
| `tests/nq/gesture1_repin.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/gesture1_runtime.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/nq/grip1_morph.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/grip1_repin.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/hfh_door_entry.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nq/intnight_coach_css.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/intnight_coach_layout.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nq00_contract.test.mjs` | 18/0 | 18/0 | PASS |
| `tests/nq/nq01_controller.test.mjs` | 22/0 | 22/0 | PASS |
| `tests/nq/nq01_layout.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nq01_panel.test.mjs` | 16/0 | 16/0 | PASS |
| `tests/nq/nq02_blackboard.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nq/nq02_readability.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nq02_rooms.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/nq03_exhibit.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nq03_followup.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nq/nq03_room.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nq04_hall.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/nq/nq05_content.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/nq/nq06_ceremony.test.mjs` | 18/0 | 18/0 | PASS |
| `tests/nq/nq07_board.test.mjs` | 39/0 | 39/0 | PASS |
| `tests/nq/nq08_teachers.test.mjs` | 17/0 | 17/0 | PASS |
| `tests/nq/nq09_badge_api.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nq09_visit.test.mjs` | 25/0 | 25/0 | PASS |
| `tests/nq/nq10_sfx.test.mjs` | 19/0 | 19/0 | PASS |
| `tests/nq/nq11_yard.test.mjs` | 20/0 | 20/0 | PASS |
| `tests/nq/nq12_world.test.mjs` | 13/0 | 13/0 | PASS |
| `tests/nq/nq13_integration.test.mjs` | 20/0 | 20/0 | PASS |
| `tests/nq/nq14_tour.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/nq/nq14rfu.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nq15_sync.test.mjs` | 29/0 | 29/0 | PASS |
| `tests/nq/nq18_role.test.mjs` | 20/0 | 20/0 | PASS |
| `tests/nq/nq19_fix.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/nq/nq19_uniform.test.mjs` | 13/0 | 13/0 | PASS |
| `tests/nq/nq20_wall.test.mjs` | 28/0 | 28/0 | PASS |
| `tests/nq/nqa12_clock.test.mjs` | 10/0 | 10/0 | PASS |
| `tests/nq/nqa12_passport.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/nqa34_keepsake.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nq/nqa34_world.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nq/nqa5_yard_acts.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nqboard3_flows.test.mjs` | 16/0 | 16/0 | PASS |
| `tests/nq/nqclass1.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/nqclass1f.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqclass2.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqdanhnhan1.test.mjs` | 15/0 | 15/0 | PASS |
| `tests/nq/nqfix1f_classphoto.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/nqfix1f_drum.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqfix1ffu_preview_layout.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqfix2_classphoto_leave.test.mjs` | 14/0 | 14/0 | PASS |
| `tests/nq/nqfix3_copy_off.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqfix3_escape.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nqfix3_feedback.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/nqfix3_glue.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqfix3_layout.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqflagfix.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqgate1.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nq/nqgate1fufu.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/nq/nqidqa1_identity.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/nqmisc2_behaviour.test.mjs` | 25/0 | 25/0 | PASS |
| `tests/nq/nqmisc2_layout.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqmisc2_night.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqname_identity.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqname_nametag.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/nqnamenet.test.mjs` | 17/0 | 17/0 | PASS |
| `tests/nq/nqnamenet_polish.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nq/nqnamenet_visual.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nq/nqod2_outfit.test.mjs` | 23/0 | 23/0 | PASS |
| `tests/nq/nqod2fuf_outfit.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/nqod2fuffu_stole.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqod3_actor.test.mjs` | 35/0 | 35/0 | PASS |
| `tests/nq/nqod4_look.test.mjs` | 26/0 | 26/0 | PASS |
| `tests/nq/nqod5_extras.test.mjs` | 14/0 | 14/0 | PASS |
| `tests/nq/nqod5_ride.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/nqoe3f_lite.test.mjs` | 15/0 | 15/0 | PASS |
| `tests/nq/nqoe_cert.test.mjs` | 11/1 | 11/1 | base/env |
| `tests/nq/nqphoto2_start_limit.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nqpolish1_feedback.test.mjs` | 62/0 | 62/0 | PASS |
| `tests/nq/nqpolish1_pose.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqpolish1_shuttle.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/nq/nqpolish2_classphoto.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/nqpolish2_layout.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nqpolish2_rooms.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nq/nqpolish2_timeline.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqqa1_solo.test.mjs` | 16/0 | 16/0 | PASS |
| `tests/nq/nqqa2_board_wall.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nq/nqqa2_classphoto.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqsync1_yard.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nq/nqsyncoff.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/nq/nqtt1_timeline.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/nq/nqtt2_vase.test.mjs` | 18/0 | 18/0 | PASS |
| `tests/nq/nqtt2g_chalk.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqtt3_classphoto.test.mjs` | 18/0 | 18/0 | PASS |
| `tests/nq/nqtt3f_classphoto.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nq/nquifix_ui.test.mjs` | 34/0 | 34/0 | PASS |
| `tests/nq/nqv3m_board_reconnect.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/nq/nqv3m_drum_caption.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/nqv3m_name_hold.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nq/nqv5fix_blackboard_font.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nq/nqv5fix_yardact_css.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nq/teacher1_aodai.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/nq/trong1_play.test.mjs` | 15/0 | 15/0 | PASS |
| `tests/nqcam2_exit.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nqcam3_camera.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nqcam3_views.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nqcampus4_layout.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nqcampus4af_review.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus4b_depth.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus4c_detail.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus4m_integration.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus_access.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nqcampus_clock_opposite.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus_followup.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus_fufu.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcampus_geometry.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqcollide1_audit.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nqcollide2_proof.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nqcollide3_certificate.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nqcollide3_runtime.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nqcollide4_merge.test.mjs` | 3/0 | 3/0 | PASS |
| `tests/nqcollide6_stairs.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/nqcollide7_natural_stairs.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/nqcollide7_package.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/nqcollide8_edge_slide.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/nqcollide8_paired_proof.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/nqtail1_caption.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nqtribute1_mounts.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/nqwall1_stairwell_closed.test.mjs` | N/A | N/A | WALLGAME OUT; chỉ candidate có test này |
| `tests/nx142_lm_budget.test.mjs` | 2/0 | 2/0 | PASS |
| `tests/pages/cifix99_rgclean3g_oracle.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/pages/rg4b_renames.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/pages/rgclean3a_slice.test.mjs` | 12/0 | 12/0 | PASS |
| `tests/pages/rgclean3f_slice.test.mjs` | 8/0 | 8/0 | PASS |
| `tests/pages/rgclean3g_slice.test.mjs` | 6/0 | 6/0 | PASS |
| `tests/pages/rgclean3h_slice.test.mjs` | 7/0 | 7/0 | PASS |
| `tests/pages/rgclean3i_slice.test.mjs` | 9/0 | 9/0 | PASS |
| `tests/pages/rgclean3j_slice.test.mjs` | 10/0 | 10/0 | PASS |
| `tests/pages/rgclean3n_slice.test.mjs` | 11/0 | 11/0 | PASS |
| `tests/park1_world.test.mjs` | 0/2 | 0/2 | base/env |
| `tests/rel1_worker_imports.test.mjs` | 5/0 | 5/0 | PASS |
| `tests/schoolpack/sp_nq_drift.test.mjs` | 5/1 | 5/1 | base/env |
| `tests/trong1_drum.test.mjs` | 4/0 | 4/0 | PASS |
| `tests/trong1f_finish.test.mjs` | 1/0 | 1/0 | PASS |
| `tests/world1_ridge_dragons.test.mjs` | 0/1 | 0/1 | base/env |

## Tệp giao và giới hạn phát hành

- Báo cáo `docs/INTEG1_REPORT.md`, `E/INTEG1_REPORT.md` và `/Users/macstudio/hp-world-work/jobs-out/INTEG1/INTEG1_REPORT.md` giống byte-for-byte.
- Evidence: `/Users/macstudio/hp-world-work/jobs-out/INTEG1/evidence/`; đường dẫn `E/...` trong JSON gốc tương ứng `evidence/...` của bản giao. Gồm bisect/history, census, pin provenance, source scope, syntax, matrix, base replays, selector, package logs và harness.
- Proof ảnh/JSON/hash: `/Users/macstudio/hp-world-work/jobs-out/INTEG_SHARED/index.html`, `flower/index.html`, `proof-manifest.json`. Không commit E hoặc ảnh proof.
- ESM stdin syntax check: 10/10 tệp JS/MJS đổi đều PASS. `js/main.js` đúng 1.798 dòng và byte-identical với base; campus/R1/kit cũng byte-identical. KNOWLEDGE chỉ append, prefix base giữ nguyên.

A và C đã hoàn tất trong phạm vi giao; B không được giao, D hoãn theo cutoff. **Không chứng nhận đợt phát hành**: proof production camera vẫn có frame ẩn avatar trên cầu thang, và commit live được cung cấp không có local để kiểm diff/perf live. Các đỏ base/env không phải lý do duy nhất của NO-GO. Không push/deploy/release.

STATUS: NO-GO: stair visibility proof chưa đạt; thiếu commit live local để chứng nhận diff và frame time +3%
