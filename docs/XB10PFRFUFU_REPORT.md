# XB10PFRFUFU — sửa cache unpack của upload chia dải

Đã sửa lỗi sản phẩm: các thay đổi pixel-store của `stepSplit()` đi qua cache Three r186; lần upload kế tiếp khôi phục đúng flipY, premultiply, alignment và colorspace. Regression mới đỏ thật trên BASE, xanh sau sửa. Ảnh Metal xác nhận `land.png` đúng chiều sau sửa trên PC và điện thoại.

BASE/diff ghim: `d9f30e53e266762f5d6b75f72cbc2dea38699c6a`. Commit mã đã đo: `075f3506ec1b2847e428469620378acf9e0350f7`. Nhánh: `mac/XB10PFRFUFU`. SHA-256 `js/assets.js`: `f3c65e0dab64a56b6c93ef644a39f9d1e57646a109658bddc606712169e625fb`. Commit báo cáo theo sau commit mã; receipt cuối ở `OUT/final-git.json`.

OUT: `/Users/macstudio/hp-world-work/jobs-out/XB10PFRFUFU`. Mac arm64, Chromium 157.0.8103.79. Parity dùng SwiftShader; bốn PNG owner dùng ANGLE Metal Apple M5 Ultra thật qua gpulock. Không dùng parity làm kết luận hiệu năng GPU.

## Điều kiện đầu vào, phạm vi và sửa sản phẩm

Đã đọc CLAUDE.md, các mục KNOWLEDGE liên quan, primer và hai spec MAC_ATTACH. Hai điều kiện nội dung ban đầu đều đúng: báo cáo cũ có `XB10PFRFU: FAIL product unpack-cache drift`; sản phẩm còn raw `gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)`.

Sửa sản phẩm chỉ trong `js/assets.js`: sáu lệnh pixel-store chuyển từ `gl.pixelStorei` sang `renderer.state.pixelStorei`, gồm đặt/xóa skip rows. GL và cache cùng chuyển sang trạng thái của dải; Three thấy lần upload thường tiếp theo cần đặt lại đúng trạng thái. Giữ nguyên kích thước dải, ảnh, tọa độ upload, mipmap và đường bind/unbind; không reset toàn renderer.

Checkout ban đầu thiếu runtime. Khôi phục 2.810 tệp, 1.754.363.660 byte từ Git cục bộ đúng `ASSETS_SHA=9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`, chỉ tạo tệp còn thiếu, không thay tệp đã có. `runtime-inputs.json` giữ từng blob/hash; không đưa runtime này vào commit. `base-tree/` do builder thật tạo từ BASE ghim, mirror cùng nguồn full/lite và phụ thuộc; `base-layout.json` giữ provenance.

## Regression failing-first và test trực tiếp

`tests/gfx_unpack_cache.test.mjs` tự nạp register ở câu đầu, lấy nguyên `stepSplit()` và nguyên hàm cache Three vendored vào VM; chỉ giả lập biên GL. Kiểm upload thường xen giữa các dải, hoàn tất/mipmap, lỗi upload và mất context.

| Gate | BASE | Sau sửa | Bằng chứng |
| --- | --- | --- | --- |
| Regression plain | 1 pass / 3 fail | 4 pass / 0 fail | regression-{base,final}-plain.log |
| Regression preload | 1 pass / 3 fail | 4 pass / 0 fail | regression-{base,final}-preload.log |
| Cùng byte test trong archive BASE | 1 pass / 3 fail | — | regression-base-archive.log |
| XB10PF, XB10a, golden tools, E10 và regression | — | 91 pass / 0 fail | affected-final.log |
| Certificate, E10, NX225, script hygiene cuối | — | 97 pass / 0 fail | final-doc-gates.log |
| Ba regression A3 chưa được selector chọn | — | 27 pass / 0 fail | attached-regressions-extra.log |

BASE đỏ bằng assertion `next Three upload must restore flipY=true: false !== true`, không phải lỗi import. `owner/comparison.json` xác nhận cùng byte test/hash trên BASE archive và candidate. Lệnh trực tiếp: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_unpack_cache.test.mjs tests/gfx_xb10pf_*.test.mjs tests/gfx_xb10a_*.test.mjs tests/gfx_golden_tools.test.mjs tests/e10_hermetic_census.test.mjs`.

## Hai cặp ảnh GPU thật trước/sau

Chụp ngày 10:00, trời quang, PC 1280×720 T3; điện thoại viewport 390×844 DPR3 T1, PNG 1170×2532. Renderer giữ giới hạn render scale của tier: backing canvas điện thoại 390×844; DPR của context/screenshot là 3. Không ép chất lượng khác để làm ảnh giống nhau. Đã xem đủ bốn PNG; `owner/shots.json` giữ identity Metal, viewport, tier, URL texture, GL upload flags, readback, lỗi và hash PNG.

| Ảnh | Trạng thái land upload | Readback GPU | Kết quả |
| --- | --- | --- | --- |
| owner/pc-before.png | flipY=false | `c8a43edb90f23f961d1eae3545265e5f4176dd52f90766830ca19d71da5b3814` | wrong-unflipped |
| owner/pc-after.png | flipY=true | `76f0a6d9d13a6ab022687fc1256e142b7bda5a3293ce533d7cb9c6297fa78a59` | design-flipY-true |
| owner/phone-before.png | flipY=true | `ce42dac2f4a9d7b34fabfe2fd030db9c4ae13ee84d203c0c494e134a7b9be36d` | design-flipY-true |
| owner/phone-after.png | flipY=true | `ce42dac2f4a9d7b34fabfe2fd030db9c4ae13ee84d203c0c494e134a7b9be36d` | design-flipY-true |

Bản PC trước sửa giữ GL=false dù texture.flipY=true. Bản sau có hash đúng PNG đã đảo hàng; UV terrain dùng `(u,1-v)` tại `js/horizon_worker.js`, vì vậy chiều sau sửa khớp thiết kế. Hai ảnh điện thoại khớp RGBA tuyệt đối, 0 pixel khác. Cả bốn capture không có page error, HTTP error hoặc GL error. Đây là kiểm look/orientation, không phải gate perf.

## Năm lượt cam_high_center

Năm lượt gồm 30 boot độc lập: T1/T3 × base/control/final × 5. Dùng `xb10_probe` thật, seed 314159, camera gốc index 17, cách settle/screenshot/compare gốc. Loader chỉ chọn view và giữ PNG tham chiếu/final để phân tích; không crop/mask/normalize, đổi ngưỡng hay sửa GL state sản phẩm. `camera-provenance.json` ghi các SHA và thay đổi bằng chứng. Lượt 1 lưu final lỗi trong failures/; từ lượt 2 giữ thêm final ở gốc thư mục.

BF=base/final, CF=control/final, BC=base/control; vector là số pixel khác ở hàng y=0..5. Tổng gồm cả các hàng khác.

| Lượt | Profile | BF | CF | BF hàng 0–5 | CF hàng 0–5 | BC |
| --- | --- | ---: | ---: | --- | --- | ---: |
| 1 | T1 | 1 | 0 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | 1 |
| 1 | T3 | 1987 | 1 | 230 / 224 / 260 / 234 / 132 / 58 | 0 / 0 / 0 / 1 / 0 / 0 | 1986 |
| 2 | T1 | 1 | 1 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 0 |
| 2 | T3 | 1986 | 2 | 230 / 224 / 260 / 233 / 132 / 58 | 0 / 0 / 0 / 2 / 0 / 0 | 1985 |
| 3 | T1 | 1 | 2 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 2 / 0 / 0 | 2 |
| 3 | T3 | 0 | 0 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 / 0 / 0 | 0 |
| 4 | T1 | 0 | 1 | 0 / 0 / 0 / 0 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 1 |
| 4 | T3 | 1987 | 0 | 230 / 224 / 260 / 234 / 132 / 58 | 0 / 0 / 0 / 0 / 0 / 0 | 1987 |
| 5 | T1 | 1 | 1 | 0 / 0 / 0 / 1 / 0 / 0 | 0 / 0 / 0 / 1 / 0 / 0 | 1 |
| 5 | T3 | 1985 | 0 | 230 / 224 / 260 / 232 / 132 / 58 | 0 / 0 / 0 / 0 / 0 / 0 | 1985 |

Từng coordinate/RGBA nằm trong `camera-diffs.json`; summary và PNG ở `camera/run-{1..5}/`. Mọi hàng đã đo đều settled và program-source SHA sets bằng nhau. Base chưa sửa có thể khác lớn do texture upload sai; sai lệch control/final mới là phép tự đối chứng của candidate.

## Parity đầy đủ và chứng chỉ

Sau đủ năm lượt, chạy nguyên CLI không loader: `node tools/qa/gfx/xb10_probe.mjs --mode parity --base OUT/base-tree --final . --profiles T3,T1 --flags gfx2=1 --out OUT/parity`, bound 2700 s. Probe parity giữ flags nội bộ `gfx2=0` theo hợp đồng hiện có. Không exclusion, rebaseline hay normalization.

Kết quả: **48/48 view đã so; exact RGBA=24/48; programShaSetsEqual=True; selfControl=True**. Bằng chứng: `parity/summary.json`, `parity/parity/comparison.json`, `full-parity.log`.

Trong lượt đầy đủ, control/final khớp 48/48 tuyệt đối; T1 base/final khớp 23/24, T3 khớp 1/24. T3 base/final có chênh lệch lớn ở các view nhìn horizon, phù hợp với lỗi chiều texture đã chứng minh riêng bằng readback Metal. Không quy toàn bộ pixel đó cho riêng land.png khi chưa có counterfactual theo từng view. Năm lượt camera vẫn có residual control/final 0–2 pixel hàng y=3, nên một lượt self-control xanh không chứng nhận hết nondeterminism.

Wall time toàn lệnh: 1555.449 s; peak load1=35.85888671875. Mỗi row trong comparison.json giữ captureSeconds; bảng dưới giữ pixel và verdict, không bỏ view nào.

| Profile | View | BF pixel | CF pixel | Program sets | Verdict |
| --- | --- | ---: | ---: | --- | --- |
| T1 | pano_001_h270 | 0 | 0 | True | PASS |
| T1 | pano_001_h090 | 0 | 0 | True | PASS |
| T1 | pano_007_h090 | 0 | 0 | True | PASS |
| T1 | pano_014_h180 | 0 | 0 | True | PASS |
| T1 | pano_021_h270 | 0 | 0 | True | PASS |
| T1 | pano_055_h000 | 0 | 0 | True | PASS |
| T1 | pano_062_h090 | 0 | 0 | True | PASS |
| T1 | pano_085_h180 | 0 | 0 | True | PASS |
| T1 | pano_089_h270 | 0 | 0 | True | PASS |
| T1 | pano_092_h000 | 0 | 0 | True | PASS |
| T1 | pano_102_h090 | 0 | 0 | True | PASS |
| T1 | pano_141_h000 | 0 | 0 | True | PASS |
| T1 | pano_150_h090 | 0 | 0 | True | PASS |
| T1 | pano_190_h180 | 0 | 0 | True | PASS |
| T1 | pano_457_h270 | 0 | 0 | True | PASS |
| T1 | pano_071_h180 | 0 | 0 | True | PASS |
| T1 | cam_spawn | 0 | 0 | True | PASS |
| T1 | cam_high_center | 1 | 0 | True | FAIL |
| T1 | cam_high_lake | 0 | 0 | True | PASS |
| T1 | cam_street_low | 0 | 0 | True | PASS |
| T1 | game_1 | 0 | 0 | True | PASS |
| T1 | game_3 | 0 | 0 | True | PASS |
| T1 | game_6 | 0 | 0 | True | PASS |
| T1 | game_8 | 0 | 0 | True | PASS |
| T3 | pano_001_h270 | 213 | 0 | True | FAIL |
| T3 | pano_001_h090 | 117 | 0 | True | FAIL |
| T3 | pano_007_h090 | 140 | 0 | True | FAIL |
| T3 | pano_014_h180 | 92 | 0 | True | FAIL |
| T3 | pano_021_h270 | 66 | 0 | True | FAIL |
| T3 | pano_055_h000 | 58 | 0 | True | FAIL |
| T3 | pano_062_h090 | 118 | 0 | True | FAIL |
| T3 | pano_085_h180 | 32 | 0 | True | FAIL |
| T3 | pano_089_h270 | 159 | 0 | True | FAIL |
| T3 | pano_092_h000 | 51 | 0 | True | FAIL |
| T3 | pano_102_h090 | 0 | 0 | True | PASS |
| T3 | pano_141_h000 | 132 | 0 | True | FAIL |
| T3 | pano_150_h090 | 567 | 0 | True | FAIL |
| T3 | pano_190_h180 | 6 | 0 | True | FAIL |
| T3 | pano_457_h270 | 147 | 0 | True | FAIL |
| T3 | pano_071_h180 | 82 | 0 | True | FAIL |
| T3 | cam_spawn | 421 | 0 | True | FAIL |
| T3 | cam_high_center | 1985 | 0 | True | FAIL |
| T3 | cam_high_lake | 1575 | 0 | True | FAIL |
| T3 | cam_street_low | 80 | 0 | True | FAIL |
| T3 | game_1 | 185 | 0 | True | FAIL |
| T3 | game_3 | 507 | 0 | True | FAIL |
| T3 | game_6 | 981 | 0 | True | FAIL |
| T3 | game_8 | 2183 | 0 | True | FAIL |

| Profile | Role | Boot giây |
| --- | --- | ---: |
| T1 | base | 50.555 |
| T1 | control | 42.434 |
| T1 | final | 44.305 |
| T3 | base | 96.877 |
| T3 | control | 94.888 |
| T3 | final | 97.84 |

Chưa đạt điều kiện 48/48 exact + program sets + self-control. Cập nhật dòng FAIL với số đo/chẩn đoán mới; giữ nguyên certificate cùng hai machine line thời gian/base-tree của lượt cũ. Chứng chỉ vẫn là dữ liệu lịch sử, không phải số đo của lượt này. Cổng XB10bKM chưa mở.

## Điều tra residual sky/cloud theo thời gian

Sau capture gốc của một lượt diagnostic T3 riêng, giữ clock và lấy thêm năm frame `step(0)`. Chỉ đo sau ảnh gốc; không đưa các ảnh phụ vào parity. `residual/parity/final-T3-held.json` ghi clock, camera, uniform CPU/GPU của HPSky và HPFinal; PNG tương ứng giữ nguyên pixel. Readback land của SwiftShader được so với PNG đã đảo hàng.

| Mẫu held | Pixel khác ảnh gốc | Bbox | GPU uTime |
| --- | ---: | --- | --- |
| 0 | 0 | None | `[{"uTime": 0}]` |
| 1 | 2 | {'x': 109, 'y': 3, 'width': 25, 'height': 1} | `[{"uTime": 0}]` |
| 2 | 0 | None | `[{"uTime": 0}]` |
| 3 | 2 | {'x': 109, 'y': 3, 'width': 25, 'height': 1} | `[{"uTime": 0}]` |
| 4 | 1 | {'x': 135, 'y': 3, 'width': 1, 'height': 1} | `[{"uTime": 0}]` |
| 5 | 1 | {'x': 135, 'y': 3, 'width': 1, 'height': 1} | `[{"uTime": 0}]` |

`js/daynight.js` chỉ tăng `_cloudT` khi không freeze; ảnh QA có timefreeze và Timer/Clock dt=0. FinalPass chỉ dùng `gl_FragCoord` cho dither, không có uniform thời gian. Bằng chứng runtime của lượt held và chẩn đoán chi tiết ở `residual-analysis.json` quyết định mức kết luận; không quy toàn bộ residual cho driver hay một shader khi chưa chứng minh. Owner tiếp theo: **XB10a/GBFXa**.

Đo GPU uTime đóng băng: True; còn đổi pixel trong cùng context khi step(0): True. Readback land SwiftShader khớp ảnh đúng chiều: True (reference `assets`); GL error=0. Các clock/camera/uniform CPU/GPU theo role và mọi coordinate/RGBA ở residual-analysis.json. Giới hạn: phép đo này chỉ kiểm các trạng thái đã ghi, chưa chứng minh shader cụ thể hay driver là nguyên nhân.

Sáu mẫu có render.frame=316,322,328,334,340,346; chênh với ảnh gốc lần lượt 0,2,0,2,1,1 pixel, đều y=3 (x=109,133,135). Performance clock ms=236066.66666666843 và visualPhase=230200 giữ nguyên; RAF timestamp vẫn tăng 33.333 ms mỗi step(0), nên không gọi toàn bộ đồng hồ là đứng yên. Daytime=0.55, camera, mọi uniform CPU đã ghi và GPU HPSky.uTime=0 không đổi; HPFinal không có temporal uniform. Sai khác kênh lớn nhất của held là 52, của năm lượt lặp là 84: chưa thể gán cho dither một đơn vị màu hay driver. Bằng chứng không ủng hộ giả thuyết đơn giản cloud uTime tự trôi; cần owner XB10a/GBFXa kiểm tra các đường phụ thuộc frame/RAF và coverage/state ở các pixel này, trước khi kết luận shader cụ thể.

## Selector và base/env

TEST_SELECT pass=1038 fail=0 files=100 ms=540287 skip=3

TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs (tools/qa/gfx/xb10_watchdog.mjs đọc /proc (macOS không có) ⇒ không giết con 'node -e while(true) {}' detached; 6 bản làm load Mac 115 lúc 22:50 13/11 (§8e #111), fixed by WDMAC) — base/env, laptop CI chạy lại trên Linux

Chạy selector bắt buộc với BASE ghim: `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d9f30e53e266762f5d6b75f72cbc2dea38699c6a --run --concurrency 1`, bound 7200 s (≥90 phút); không chạy full suite. Lượt đầu chờ slot 20 phút rồi hết bound, exit 124, không có footer. Bốn nhóm đã hoàn tất: root 249 tệp, v2 174, Pages 58, other 109. Checkpoint tiến trình thuộc phiên này, concurrency=1 và argv đúng thứ tự chứng minh 148/248 tệp server trước nx170 đã xong; tiếp tục chính nx170 và 99 tệp còn lại bằng `runTests` export nguyên bản của selector, bound 14400 s, cùng cơ chế slot/quarantine/exclusive. Footer ở trên chỉ là 100 tệp continuation, không gán thành footer 838 tệp. Receipt: selector-resume-checkpoint.json, selector-current-owned.txt, selector-prefix-server.log, selector-resume.mjs và selector-resume-run.log. Union bao phủ đủ 838 tệp sau quarantine; phần lượt đầu chạy thêm sau checkpoint là coverage trùng, không cộng hai lần.
Giữ nguyên TEST_SELECT_WAIT và TEST_SELECT_DARWIN_SKIP trong log; việc chờ suất và timeout không được coi là lỗi deliverable. Các test browser do selector chọn chạy headless theo harness hiện có, không bị bỏ vì regression mới là Node-only.

Kế hoạch cuối sau đủ năm tệp thay đổi vẫn chọn 839/2024, full=no; không có test thêm/bớt so với kế hoạch đã chạy. `selector-final-plan.log` và `selector-final-coverage.json` giữ diff tập chọn. Sau một quarantine Darwin, union 590 tệp của bốn nhóm + 148 tệp prefix server + 100 continuation = 838 tệp. Ba test A3 còn ngoài selector chạy riêng: gfx_xb10b_p3_barrier, gfx_gbfxa_late, gfx_perf_gate; NX225 chạy trong gate census cuối.

Failure events đã phân loại: 76 base/env; 1 timeout thoáng qua đã qua replay; 0 mới; 0 chưa phân loại. Tên/signature/replay BASE: `selector-classification.json` và các log `selector-base-*`. Không sửa assertion ngoài phạm vi để che lỗi.

Đối chiếu dùng đúng register của nhóm v2. Giữ nguyên error/code/actual/expected; chỉ loại thời lượng TAP lồng, timestamp owner-exit và tên thư mục temp riêng của NX76, cùng PID của /proc/self/task trong I1e khi cần, còn raw error và hash giữ trong JSONL. Replay plain sai mode và lượt bộ thu bị lỗi primitive parent cause được giữ ở rejected-plain/ và rejected-reporter/, không dùng làm bằng chứng hoàn tất.

I1e lỗi ENOENT /proc trên Darwin để lại hai timer fixture. Chỉ SIGTERM leaf rồi parent sau khi kiểm mới creation identity, ancestry về launcher do phiên này tạo, cwd đúng worktree/OUT trước từng signal; không signal selector. Receipt: selector-i1e-cleanup.json, selector-i1e-worker-cleanup.json và selector-{base,final}-i1e-events-cleanup.json. Các PID đã được kiểm riêng, không chọn theo tên/port/SHA.

NX265 schema two main pass: selector gặp spawnSync ETIMEDOUT ở 20 s; replay đúng tên, plain Node trên BASE archive và final đều exit 0 (~1 s). Test, fs_probe.mjs và d13_report.mjs trùng byte BASE. Ghi riêng transient-resolved, không gán thành base/env tái hiện được; giữ nguyên failure gốc trong log lượt đầu. Receipt: selector-nx265-transient.json và selector-{base,final}-other-nx265-events.*.

| File | Failure events | Phân loại / nguyên nhân | Replay |
| --- | ---: | --- | --- |
| server/test/i1a_economy.test.js | 1 | base/env: mkdtemp /work/i1a-restart- ENOENT trên Mac | selector-base-server-i1a-events.jsonl |
| server/test/i1e_internal.test.js | 1 | base/env: /proc/self/task/<own-pid>/children ENOENT trên Mac | selector-base-server-i1e-events.jsonl |
| server/test/nx140_gateway_seq_fuzz.test.js | 2 | base/env: fault-replay assertion false !== true, tái hiện cùng signature trên BASE | selector-base-server-nx140-events.jsonl |
| tests/a10_lm_night.test.mjs | 1 | base/env: pin geometry/mapping/dispatch tape cũ, cùng assertion trên BASE | selector-base-a10-events.jsonl |
| tests/gfx_xb5bsl_slices.test.mjs | 1 | base/env: pin geometry/mapping/dispatch tape cũ, cùng assertion trên BASE | selector-base-gfx-ltstad-events.jsonl |
| tests/gfx_xb9_mapping.test.mjs | 1 | base/env: pin geometry/mapping/dispatch tape cũ, cùng assertion trên BASE | selector-base-gfx-ltstad-events.jsonl |
| tests/ltstadafu_artifacts.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-gfx-ltstad-events.jsonl |
| tests/nq/nq13_integration.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-other-nq13-events.jsonl |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env: libc không có prctl trên macOS | selector-base-nx86-events.jsonl |
| tests/pages/build_pages.test.mjs | 1 | base/env: ledger art cũ 42.648 byte khác blob HEAD 10.650 byte | selector-base-pages-events.jsonl |
| tests/pages/cifix127_entry_manifest.test.mjs | 1 | base/env: AST oracle cũ tìm 0 callback, assertion yêu cầu 1 | selector-base-pages-events.jsonl |
| tests/qa/nx265_d13_evidence.test.mjs | 1 | timeout thoáng qua trong selector; replay exact-name BASE/final đều PASS; source không đổi | selector-base-other-nx265-events.jsonl |
| tests/v2/g3a_isolation.test.mjs | 2 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g3c_isolation.test.mjs | 2 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g4a_isolation.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g4b_isolation.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g4c_isolation.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g4d_isolation.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/g4e_isolation.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/i1c_qa.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/i1e_activation.test.mjs | 1 | base/env: /proc ENOENT | selector-base-i1e-events.jsonl |
| tests/v2/i1e_proof.test.mjs | 1 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env: supervisor yêu cầu Linux /proc/prctl | selector-base-v2-preload-events.jsonl |
| tests/v2/nx21_port_isolation.test.mjs | 34 | base/env: off-graph/unknown-edge hoặc assertion tích hợp đã đỏ trên BASE | selector-base-v2-preload-events.jsonl |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env: supervisor yêu cầu Linux /proc/prctl | selector-base-v2-preload-events.jsonl |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 | base/env: thiếu /opt/box/game-shot.mjs, hook startup | selector-base-v2-preload-events.jsonl |
| tests/world1_ridge_dragons.test.mjs | 1 | base/env: pin geometry/mapping/dispatch tape cũ, cùng assertion trên BASE | selector-base-world1-events.jsonl |

## Lệnh, scope và tự duyệt

`commands.jsonl` và từng `*.command.json` giữ đầy đủ command, cwd, bound, exit, elapsed và peak load. Các lượt camera/diagnostic có thể exit 1 đúng vì không có đủ 48 view hoặc có pixel khác; không coi exit ấy là PASS. Các summary/PNG giữ verdict thực.

Diff sản phẩm chỉ `js/assets.js`; thêm regression, nối bất biến cache vào KNOWLEDGE trong cùng commit mã; commit báo cáo nối thêm giới hạn residual đã đo. Không sửa js/mapdata.js, shader sky/cloud, asset đã theo dõi, pin asset hay harness repo. Runtime ngoài Git không được stage. `scope-final.json`, `diff-check.log`, `brand-final.json` và `self_review.md` ghi kiểm cuối; các thư mục temp/test worktree riêng được dọn sau đo. Không child agent, install, fetch, push, deploy, release, sudo, đọc auth home hoặc signal tiến trình job khác.

## Incidental

Không có.

## Test oracles updated

Không có.

PRODUCT_UNPACK_CACHE: PASS
PARITY_XB10PFRFUFU: FAIL exact=24/48 programShaSetsEqual=True selfControl=True

STATUS: NO-GO: PARTIAL: parity còn residual cam_high_center; owner XB10a/GBFXa
