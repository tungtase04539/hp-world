# CVHKHU2G — B3 Hai Cung văn hóa (17/11/2026)

Gói chỉ trình chủ dự án. Khớp ảnh **0/16 PASS**, vì vậy **NO-GO**. V2 lộ tượng đài hơn, V3 rõ tên cung hơn, V7 đã thấy bệ; các cải thiện này chưa đủ chuẩn A4. Release 2 giữ Cung VH như release 1 theo Q4(a); `MERGE_AFTER: REL2_CUT`. Quyết định gộp sớm và lựa chọn Q4(b) thuộc orchestrator sau phê duyệt owner trong final_gate.log; job này không thêm cờ runtime hoặc đổi policy.

BASE ghim: `d5d3464759205afd2d73020cf5d58c1bb8a2a3fa`. Nhánh: `mac/CVHKHU2G`. Commit mã bàn giao: `0b0008355` (gồm `40491f72e`, `3a9a6f972`). Commit `fec262276` đồng bộ duy nhất tổng NHAKEN2G sau +56 tris và giữ các controls. Commit thứ hai phục hồi nguyên byte/xuống dòng ngoài mục CVHKHU2 của KNOWLEDGE; diff cuối chỉ thêm 5 dòng trong mục được phép. Không push/deploy/release.

Bằng chứng riêng: `/Users/macstudio/hp-world-work/jobs-out/CVHKHU2G`. Ảnh/crop chỉ ở evidence riêng; không có ảnh, texture từ ảnh hoặc E/ trong commit. `world.js`, footprint/OSM, registry/caps, signs JSON, material JSON, manifest và ba scanner chữ giữ nguyên bytes BASE (`protected-files.json`).

## Freeze và khảo sát

Đã đọc CLAUDE, KNOWLEDGE liên quan, hai report trên BASE, approach/spec/follow-up và 27 ảnh `_aiclean.jpg` trong bốn nhóm archive được chỉ định. Không dùng refs/owner_photos. Features gồm 54 hàng subfeature F1–F7, có ảnh/bounds/ratio/mét/palette/bất định; chỉ dựng từ ảnh.

Freeze lúc `2026-11-17T04:35:32.441812+00:00`, HEAD tại freeze đúng BASE, trước edit và trước commit sản phẩm đầu tiên. Ba tệp chỉ đọc 0444; SHA256 và mtime_ns được kiểm lại nguyên vẹn. `freeze.json` ghi hash nguồn trước edit, số ảnh 27 và chưa dùng candidate render; freeze-order-proof.json xác nhận tám hash nguồn gốc đúng BASE và freeze trước commit sản phẩm đầu tiên 40491f72e.

| Tệp riêng | SHA256 |
|---|---|
| cameras.json | `344396f7f9e3cb28291dfe6c0822e07e97bebe1c69f4b55960079b774e031112` |
| features.csv | `23b40ea33a91e8cdef3cc9f897bef4920f1d6bbb8f048fc4a914a02273377c7b` |
| route.json | `92967e285ad8e2041c18d573b9ff189d496f5d10967d6467e50a1055d82ef267` |

V1–V3 giữ nguyên cameras của CVHKHU2FB; không thay tie nào. V4–V8 được fit một lần từ ảnh + map/world data; mỗi view có bốn ties. Không sửa cameras/features/route sau freeze.

| View | Residual lớn nhất / đường chéo | Đánh giá độc lập |
|---|---:|---|
| CVH_V1 | 0.849% | đạt kiểm tra số; A4 vẫn chấm riêng |
| CVH_V2 | 0.509% | chưa đủ điều kiện xác nhận |
| CVH_V3 | 4.725% | đạt kiểm tra số; A4 vẫn chấm riêng |
| CVH_V4 | 3.551% | rút qualification sau kiểm tra đối tượng; không refit |
| CVH_V5 | 2.025% | đạt kiểm tra số; A4 vẫn chấm riêng |
| CVH_V6 | 0.764% | chưa đủ điều kiện xác nhận |
| CVH_V7 | 2.416% | chưa đủ điều kiện xác nhận |
| CVH_V8 | 1.746% | chưa đủ điều kiện xác nhận |

V4 eye đã chuyển về phía đất trên map nhưng hall/drum lấn sát tiền cảnh, không tái hiện quan hệ hall–tháp của ảnh. Vì vậy cờ qualification số học trong bản freeze không được dùng để chứng nhận; `survey_assessment.json` ghi rõ rút qualification, không sửa hồ sơ gốc. V2 có monument anchor kế thừa chưa chắc; V6 vị trí shelter tuyệt đối, V7 ties/bệ bị khuất và V8 định danh cây vẫn chưa đủ độc lập. V8 mới hướng về mặt tiền Cung VH, không nhìn vào nhà hàng xóm, nhưng chưa đạt khớp cảnh. Step 0 chưa đủ điều kiện GO.

## Mã bàn giao và giới hạn hình ảnh

- Tỉa 25 cây trong parcel CVHKHU2, không thêm cây; giữ nguyên năm cây đại lộ integration bảo vệ, gồm bốn thân quét vôi bắt buộc. Thu cạnh polygon sightline để giữ cây thứ năm, không cần đổi world.js. Roads/sidewalks, cây ngoài parcel và mesh lân cận giữ nguyên.
- Cổng xoay ngang lối tiếp cận phía đông; collider xoay cùng, anchor [972,775] nằm trong bất định 12 m từ khảo sát ảnh. Hành lang cũ rộng 1,5 m được dò capsule .35 m/bước .25 m ở T0–T3. Bệ PHỐ ĐÊM thấp, riêng với cổng và nằm ngoài tháp; không thêm subtitle/brand.
- Shelter 5,6 × 1,5 m, posts/bench/panel hẹp tương ứng và thêm mảng sidewalk chân shelter. Anchor tuyệt đối vẫn chưa đủ xác nhận, không tuyên bố đã photo-match.
- Mở hai cạnh mặt kính của shell Việt–Tiệp, đưa kính/cột cánh trái về phía frontage; giữ footprint và collision. Nâng stucco riêng/teal, gold atlas; lattice canvas giữ nguyên. Restore đúng vật liệu sau hydrate, không sửa codec chung.
- Late LOD đăng ký đúng bit far replacement, tránh cuboid xa phủ kính gần. Không thêm callback, ánh sáng động, shadow hoặc bucket.

## A4 — chấm cùng quy tắc, không nới ngưỡng

Chụp BASE và SAU cùng frozen pose, 1448×1086, device DPR1, T1/T3, seed/weather/daylight 10:00 giống nhau. `native-capture-B3final.json` đóng sạch, `sourceStable:true`, hash nguồn khớp mã bàn giao; GPU ANGLE Metal Apple M5 Ultra. Sheet riêng từng view đã xem cả hai tier. Điểm dưới là đánh giá thị giác layout/scale/colour/silhouette (0–5), không giả làm phép đo hình học khi tie chưa qualified. Mỗi điểm phải ≥3 và ≥BASE; tổng ≥16 và ≥BASE+2.

| View/tier | BASE L/S/C/H = tổng | SAU L/S/C/H = tổng | A4 |
|---|---|---|---|
| CVH_V1 T1 | 3/2/2/3 = 10 | 3/2/3/3 = 11 | FAIL |
| CVH_V2 T1 | 1/1/2/1 = 5 | 2/2/2/2 = 8 | FAIL |
| CVH_V3 T1 | 2/2/3/3 = 10 | 3/2/3/3 = 11 | FAIL |
| CVH_V4 T1 | 0/0/1/0 = 1 | 0/0/1/0 = 1 | FAIL |
| CVH_V5 T1 | 1/1/2/1 = 5 | 2/1/2/2 = 7 | FAIL |
| CVH_V6 T1 | 2/2/2/3 = 9 | 2/2/2/3 = 9 | FAIL |
| CVH_V7 T1 | 0/0/1/0 = 1 | 2/2/2/2 = 8 | FAIL |
| CVH_V8 T1 | 1/1/2/1 = 5 | 1/1/2/1 = 5 | FAIL |
| CVH_V1 T3 | 3/2/2/3 = 10 | 3/2/3/3 = 11 | FAIL |
| CVH_V2 T3 | 1/1/2/1 = 5 | 2/2/2/2 = 8 | FAIL |
| CVH_V3 T3 | 2/2/3/3 = 10 | 3/2/3/3 = 11 | FAIL |
| CVH_V4 T3 | 0/0/1/0 = 1 | 0/0/1/0 = 1 | FAIL |
| CVH_V5 T3 | 1/1/2/1 = 5 | 2/1/2/2 = 7 | FAIL |
| CVH_V6 T3 | 2/2/2/3 = 9 | 2/2/2/3 = 9 | FAIL |
| CVH_V7 T3 | 0/0/1/0 = 1 | 2/2/2/2 = 8 | FAIL |
| CVH_V8 T3 | 1/1/2/1 = 5 | 1/1/2/1 = 5 | FAIL |

Lý do theo view:
- CVH_V1: Dải kính trái và cửa sổ trên đã lộ, nhưng tỷ lệ phân khối/sân và độ trắng vẫn khác ảnh.
- CVH_V2: Tượng đài bớt bị che; bố cục cọ, đế, lối tiếp cận và shelter còn sai khác.
- CVH_V3: Tên chính thức và mặt kính rõ hơn; cỏ còn lấn bối cảnh sân lát, khối tháp lớn và lệch phối cảnh.
- CVH_V4: Khung hình bị drum/đai hall chiếm sát tiền cảnh; correspondence sai, không đủ điều kiện chứng nhận camera trên đất.
- CVH_V5: Cổng đã ngang lối vào và nhìn thấy; kích thước, hall phía sau và mặt tháp chưa khớp ảnh.
- CVH_V6: Shelter hẹp/nông hơn nhưng anchor tuyệt đối chưa xác nhận; thiếu cây/vỉa hè và quan hệ nền như ảnh.
- CVH_V7: Bệ thấp đã vào khung; vị trí tuyệt đối và màu/chữ/hình học vẫn chưa được xác nhận từ ties độc lập.
- CVH_V8: Đã ngắm về mặt tiền Cung VH; định danh cây/ties còn bất định, cây/sân/chiều rộng phố chưa khớp ảnh.

Chạy chính `tools/qa/cvhkhu2/photo_metrics.mjs`, cùng ROI/mask, CIEDE2000 (đối chứng Sharma 2.0425), shared exposure, không normalize exposure/refit candidate. Công cụ chỉ kiểm hash features rồi giữ nguyên bytes, không tái tạo receipt sau modelling. Aspect error ≤0.10, area ≥0.90, median ΔE≤15. Mask là proxy, không thể chứng nhận silhouette/tie sai.

| View/tier | BASE aspect / area / ΔE | SAU aspect / area / ΔE |
|---|---|---|
| CVH_V1 T1 | 0.000 / 1.498 / 17.836 | 0.000 / 1.490 / 14.854 |
| CVH_V1 T3 | 0.000 / 1.486 / 18.620 | 0.000 / 1.471 / 15.315 |
| CVH_V2 T1 | 0.067 / 1.376 / 27.407 | 0.067 / 2.001 / 18.540 |
| CVH_V2 T3 | 0.086 / 1.065 / 30.767 | 0.086 / 1.980 / 18.435 |
| CVH_V3 T1 | 0.356 / 0.412 / 29.065 | 0.356 / 0.722 / 27.582 |
| CVH_V3 T3 | 0.311 / 0.421 / 27.231 | 0.358 / 0.726 / 27.418 |
| CVH_V4 T1 | 0.061 / 1.301 / 40.641 | 0.061 / 1.208 / 40.575 |
| CVH_V4 T3 | 0.064 / 1.263 / 41.024 | 0.064 / 1.188 / 41.230 |
| CVH_V5 T1 | 0.229 / 0.311 / 35.527 | 0.283 / 0.965 / 35.286 |
| CVH_V5 T3 | 0.226 / 0.256 / 36.675 | 0.283 / 0.897 / 35.155 |
| CVH_V6 T1 | 1.385 / 0.996 / 24.901 | 1.706 / 0.499 / 23.928 |
| CVH_V6 T3 | 1.394 / 0.967 / 24.741 | 1.706 / 0.477 / 24.240 |
| CVH_V7 T1 | NA / 0.000 / 45.163 | NA / 0.000 / 46.262 |
| CVH_V7 T3 | NA / 0.000 / 47.177 | NA / 0.000 / 46.375 |
| CVH_V8 T1 | 0.000 / 1.323 / 22.921 | 0.000 / 1.308 / 22.872 |
| CVH_V8 T3 | 0.000 / 1.263 / 25.869 | 0.000 / 1.252 / 25.577 |

Chỉ màu V1 T1 xuống dưới ΔE15; V1 T3 còn sát trên ngưỡng, các view khác chưa đạt. V7 không có đủ mask hồng nên aspect NA, area 0; không chuyển NA thành PASS. Không combo nào đạt đầy đủ ordinal + metric + correspondence.

## Đêm và gói chủ dự án

`native-night-B3final.json`: 20:00 thực sau setTime, PC T3 1280×720 DPR1; điện thoại T1 viewport 844×390, mobile UA Android/Chrome, touch/isMobile, device DPR3. Profile điện thoại được mô phỏng bằng Playwright trong Chrome Metal; screenshot là cảnh trò chơi đang chạy. PNG điện thoại 2532×1170; renderer DPR T1 vẫn là 1 theo policy chất lượng, ghi tách với device DPR. Cả BASE/SAU đều landscape, rotateHint tồn tại, class hidden/display none/rect 0; assert bắt buộc trong capture. Không giấu rotateHint bằng CSS. Thấy dải sáng ấm ở frontage/entrance; cảnh vẫn có che khuất cây, không tuyên bố readability toàn cảnh. Pose đêm là supplemental, không thay A4.

Canvas/HTML dưới gpulock, font Be Vietnam Pro thật, không SVG text: `owner/B3_cung_vh_ngay.jpg` 1728×7790, mỗi V1–V8 gồm ảnh chủ dự án | TRƯỚC | SAU ở T3 rồi hàng T1; `owner/B3_cung_vh_dem.jpg` 1728×1160, PC + phone, TRƯỚC | SAU. `owner/tom_tat.txt` đúng 8 dòng. `owner-sheet.json` ghi GPU và hash hai JPEG. Tất cả chỉ là owner preview.

## Ngân sách, va chạm và worker

| Tier | BASE RAW | SAU RAW | Việt–Tiệp / cap | cvhkhu / cap | Bucket riêng |
|---|---:|---:|---:|---:|---|
| T1 | 140587 | 140643 | 1213 / 3500 | 6155 / 6500 | 5 + 6 |
| T3 | 318059 | 318115 | 1341 / 9000 | 8487 / 18000 | 5 + 6 |

RAW tăng 56 tris; HVT kiểm riêng, NX142/NHAKEN2G gồm queued flame T1/T3 141205/319171; cap tổng giữ 142000/340000, mỗi module ≤6 calls, square một draw. lm_check các tier, A11/NX142 và riêng gói đều đã chạy. Audit cuối có 11/11 gate true ở mỗi tier: cap/vegetation/calls/square/legacy collider/roads/outside trees/neighbours/paths/updaters/texture delta. Không lấy credit bỏ world cũ. Audit gồm cây queued T1/T3 vẫn vượt RAW caps trên cả BASE và SAU (159859→159915 / 358366→358422); đây là thông tin theo quyết định CVHKHU2F mục 9, không nới cap và không giấu số.

Đếm counter delta quanh renderBufferDirect trên mọi pass, 12 full frames/view (`native-counts-B3final.json`, `counts-summary.json`). So max với max và min với min vì nhịp refresh shadow T3 vốn tạo khoảng dao động ~33–41 calls trong cả BASE/SAU; không lấy BASE min trừ SAU max rồi quy spread cũ thành delta sản phẩm. 16/16 trong BASE+12; own tối đa 7 submissions/frame. Ledger toàn gói 11 bucket. Timing/FPS máy dùng chung không phải chứng nhận PHOTOPERF theo approach.

| View/tier | BASE calls min..max | SAU calls min..max | Delta max | Own max |
|---|---:|---:|---:|---:|
| CVH_V1 T1 | 64..64 | 63..63 | -1 | 6 |
| CVH_V2 T1 | 170..170 | 170..170 | 0 | 3 |
| CVH_V3 T1 | 804..804 | 802..802 | -2 | 2 |
| CVH_V4 T1 | 524..524 | 523..523 | -1 | 2 |
| CVH_V5 T1 | 645..645 | 645..645 | 0 | 2 |
| CVH_V6 T1 | 66..66 | 65..65 | -1 | 7 |
| CVH_V7 T1 | 68..68 | 68..68 | 0 | 4 |
| CVH_V8 T1 | 71..71 | 70..70 | -1 | 7 |
| CVH_V1 T3 | 78..119 | 77..118 | -1 | 6 |
| CVH_V2 T3 | 166..201 | 166..201 | 0 | 3 |
| CVH_V3 T3 | 642..677 | 641..676 | -1 | 2 |
| CVH_V4 T3 | 439..473 | 439..473 | 0 | 2 |
| CVH_V5 T3 | 535..568 | 535..568 | 0 | 2 |
| CVH_V6 T3 | 82..121 | 81..120 | -1 | 7 |
| CVH_V7 T3 | 83..120 | 83..120 | 0 | 4 |
| CVH_V8 T3 | 84..123 | 83..122 | -1 | 7 |

Trong cả 16 view/tier, số vật liệu/program thực sự được submit bằng BASE. Census mesh scene T1/T3 giữ 1427/1334; số texture 233/237, mip bytes 217561557,33/692866858,67 không tăng. Cache tổng compiled programs ở cuối lượt T1 ghi 111→113, T3 239→239; đây là cache tích lũy, khác phép đếm program đang submit của từng view. Không dùng renderer.info.render cuối frame T3 để đại diện draw của toàn thành phố.

Collider/support và hành lang T0–T3 cùng dữ liệu, kiểm Node thường/preload. Worker cold/cache/fallback geometry + metadata PASS, cold/cache texture PASS. Exact fallback texture parity còn FAIL **trên cả BASE và SAU**: 12 map/emissive-map mỗi tier; shared codec không thay đổi. Không gọi đây là byte parity đã sửa. `dedup.json` giữ toàn bộ hash pair; palette/day atlas cố ý đổi nên không giả nhận mọi cặp pixel hash giống BASE.

## Packaging Mac và kiểm thử

QA giữ nguyên ROI/ngưỡng/exposure; chỉ ngăn scorer ghi đè features đã freeze. Audit follow-up trừ đúng số tris của hai module đã có trên BASE khi tính delta, không cộng chúng lần hai hoặc nới cap. Native tool bổ sung profile điện thoại, assert overlay, hash nguồn và đóng context.

CLI thật: `HPW_NO_DEPLOY=1 node tools/build_pages.mjs --out <evidence>/tmp/pages-candidate`, exit 0 trên commit `0b0008355`; version.json đúng commit sản phẩm, signs JSON có trong output và SHA256 bằng nguồn `4ad77aa42050eec2cec67416b91115ef6d5509697a3f3c5e838eba589ffa8494`. Build không phát hành. Ba gate czp2_release_refs/glb_parts/cifix116_cultural_sign_manifest xanh. Bộ bốn packaging: 54/1 pass/fail; duy nhất build_pages.test.mjs:263 pin ảnh art có sẵn: expected 42648, actual 10650 bytes. Trên BASE cùng Mac cũng 54/1, đúng cùng file/assertion. Không sửa art/scanner/manifest ngoài sở hữu CVHKHU2 để che lỗi.

- Regression mới 7/7 FAIL trên BASE, cả plain và preload (assertion đúng hành vi cũ, không lỗi import/setup); SAU nằm trong 67/67 PASS của gói + OPSQ ở cả hai chế độ. Logs `new-base-seven-{plain,preload}.log`, `own-delivery-{plain,preload}.log`.
- Oracle bổ sung CENTRALSTRIP/finite imports: 8/0 pass/fail. Budget/release guards cuối: 57/0. A10 được đối chứng riêng trên BASE. Syntax ESM stdin từng file đổi và git diff --check PASS.
- waterbfs exit 0, brand grep exit 0 (26 từ trong blocklist đã được tool nhận diện, không phải biển mới). diag Metal exit 1 vì các 404 có sẵn; native capture BASE/SAU cùng 9 console errors và cùng multiset đường dẫn 404, page/shader errors mới 0. Không báo scene zero-error tuyệt đối.

## Test selector và phân loại đỏ

Lượt chính hoàn tất trước timeout; không cần resume hoặc chạy lại do timeout. Đã gọi đúng primer ngoài worktree, `--base d5d3464759205afd2d73020cf5d58c1bb8a2a3fa --run`, timeout 5400 s. Lượt đầu chọn 757/1991, full=no; Mac skip watchdog đọc /proc, ghi base/env. Lượt bổ sung dùng chính runTests/loadSerial/quarantine/semaphore của primer, chạy 147 tệp bổ sung/recheck theo preview trung gian 888 khi world.js còn đổi; sau khi khôi phục world.js, preview cuối 777 có đủ trong hợp danh sách hai lượt, ngoại trừ Darwin quarantine đã nêu (selector-coverage-report.json; selector-input-reconstruction.json xác nhận snapshot đầu nằm trong reconstruction khớp 757 tệp và cả năm group sizes đã ghi). Không chạy full suite. Đợi suất test không phải lý do NO-GO. Các preview --json sớm đã dùng timeout 30 s và hoàn tất trước hạn; đây là sai lệch thủ tục so với yêu cầu timeout ≥5400 s cho mọi lệnh selector. Preview bàn giao được chạy lại với timeout 5400 s; lượt --run chính và runner bổ sung đều dùng 5400 s, không bị ngắt khi chờ suất.

```text
TEST_SELECT pass=8301 fail=37 files=756 ms=5158059 skip=27
TEST_SELECT pass=1460 fail=15 files=147 ms=830641 skip=17
```

Các đối chứng BASE dùng bản export của đúng SHA ghim trong evidence/base với Git object alternates chỉ đọc; không dùng local noibo cũ. BASE probe NX140 đầu thiếu server/node_modules và dừng sai phase; đã liên kết đúng cùng dependencies với worktree rồi chạy lại thành base-server-nx140-qualified.log (base-dependency-setup.json), không dùng lỗi setup đầu để miễn assertion.

| Ca đỏ | Phân loại và bằng chứng |
|---|---|
| a10_lm_night | base/env arm64: cùng hash spire/roseWindow khác oracle, base-known-reds.log |
| gfx_xb2c_health_world T1/T3 | base/env: thiếu assets[_lite]/horizon/land.png; cùng lỗi trên BASE (base-world-cache.log), chạy headless như selector chọn |
| nx86_mackit_negative_fixture (4 ca) | base/env: prctl không tồn tại trên Darwin, base-late-reds.log |
| world1_ridge_dragons | base/env: cùng assertion buffer Chùa Dư Hàng, base-late-reds.log |
| i1e_activation | base/env Linux /proc/prctl, cùng ca FAIL và open-handle hang trên BASE (base-i1e-activation.log, timeout 180 s). Chỉ dọn hai hậu duệ fixture do lượt selector này tạo sau khi kiểm chuỗi cha và cwd; fixture-cleanup-proof.json ghi PID/ancestry/signal. Không kill theo tên/port hoặc đụng job khác. |
| NX07 migration scope (2 ca) | base/env: supervisor yêu cầu Linux /proc/prctl; cùng ca và stack trên BASE, base-v2-late.log |
| NX75 fixture lifetime (4 ca) | base/env: startup-held không xuất hiện và supervisor từ chối Darwin; cùng bốn ca trên BASE, base-v2-late.log |
| NX76 phone fixture ownership (8 ca) | base/env: owner script /opt/box/game-shot.mjs không có trên Mac, cùng tám ca lỗi startup ở BASE, base-v2-late.log |
| A14 lần đầu | artifact cục bộ: symlink E làm scanner đọc directory; đã gỡ đúng symlink riêng, không xóa evidence; recheck 9/9 PASS |
| CENTRALSTRIP (2), finite-import | oracle pin hành vi/nguồn cũ; cập nhật tối thiểu dưới đây, recheck PASS |
| OPSQ freshness lần đầu | bỏ edit world.js; bytes world trở về BASE, 13 ca OPSQ cùng bộ gói PASS, không sửa fixture/assertion OPSQ |
| ENTRY1OR manifest | base/env: pin include cũ không nhận các row shuttle/match4v4 đã có trên BASE; cùng assertion include ở base-entry1-manifest.log. Manifest giữ bytes BASE. |
| E3b hero keep | checkout/env: sparse checkout /*,!/audit/ thiếu audit/herokit_keep_v1.json. BASE đầy đủ PASS; BASE cùng sparse exclusion FAIL đúng ENOENT (base-e3b-full.log, base-e3b-sparse.log, sparse-checkout-control.json). Không sửa test hoặc thêm fixture vào commit. Audit của BASE được phục hồi nguyên hash ngay sau đối chứng. |
| XB5bSLFU dispatch tape | base/env arm64: cùng SHA256 actual c665cb47… khác oracle 8344fb6b… (base-xb5bsl.log); không đổi planner/dispatch oracle. |
| NHAKEN2G/CIFIX108 (4 ca) | pin tổng cũ thiếu đúng +56 tris của CVHKHU2G; cập nhật một assertion tổng, recheck 4/4 plain và preload, giữ 26 mutation controls của CIFIX108 (nhaken-ledger-final-{plain,preload}.log). |
| NQTT1/NQTT3 (4 ca) | base/env: cùng assertion timer 1≠0, dock ẩn, idle≠countdown, NPC staging trống trên BASE; đối chứng base-nqtt.log 26 PASS/4 FAIL. Không sửa tính năng hoặc oracle NQ. |
| server I1a durable reopen | base/env: cùng ENOENT /work/i1a-restart-* trên BASE, base-server-fixtures.log |
| server I1e rejected options/startup timeout | base/env: cùng ENOENT /proc/self/task/<pid>/children trên BASE, base-server-fixtures.log |
| server NX140 (2 ca) | base/env: async minimizedReplay.verified false≠true tại assertion 33 và resource-baseline child-rss-ceiling tại assertion 44 trùng BASE có đủ dependencies; nx140-base-comparison.json. Lượt chính 1 PASS/2 FAIL, BASE qualified 0/3; ca synchronous của lượt chính PASS, không tính là lỗi SAU. |
| packaging art | base/env, cùng 10650/42648 bytes ở BASE và SAU |


Danh sách cuối và mọi đỏ phát sinh được đối chiếu với logs BASE. Đối chứng riêng NX07/NX75/NX76 có 2 PASS/15 FAIL: 14 ca đỏ trong selector trùng BASE; một ca mutation NX07 chỉ đỏ khi chạy riêng trên BASE, không phải regression của sản phẩm. `SELECTOR_FULL_SKIPPED`: không áp dụng cho các lượt đã có full=no.

## Test oracles updated

Quyền áp dụng: task CVHKHU2G bước 1 bắt buộc quan hệ cổng/shelter và cây trong parcel; bước 5 giữ exclusive LOD/caps. Quy tắc owner 14/11 cho phép sửa tối thiểu oracle cũ ghim đúng hành vi phải đổi; không xóa test hoặc nới assertion khác.

| File:line | Trước → Sau | Căn cứ |
|---|---|---|
| tests/cvhkhu2_geometry.test.mjs:90 | gateway size.x≥16 → max(size.x,size.z)≥16 | Cổng xoay 90° theo quan hệ ảnh, vẫn đủ bề ngang |
| tests/cvhkhu2_geometry.test.mjs:96 | shelter width≥6/depth≤2.1 → width 4.8..5.8/depth≤1.6 | Features photo-only: estimate 5.6×1.5 m |
| tests/nx142_lm_budget.test.mjs:26 | T1 palace/youth 1217/6095 → 1213/6155; T3 1345/8427 → 1341/8487 | Census thật, các caps giữ nguyên |
| tests/lm/nhaken2g_caps.test.mjs:25 | tổng gồm flame T3/T1 319115/141149 → 319171/141205 (+56) | Bước 1/5 CVHKHU2G; real RAW+flame tăng đúng 56, cap và tất cả controls giữ nguyên |
| tools/qa/centralstrip/baseline.json:7 | 7302 → 7277 | 25 cây bỏ chỉ trong parcel, ngoài parcel giữ nguyên |
| tools/qa/centralstrip/baseline.json:8 | bd92d7e1… → 0d86da0a… | Hash toàn record/thứ tự T1 sau đúng thay đổi trên |
| tools/qa/centralstrip/baseline.json:58 | 7302 → 7277 | Cùng ledger ở T3 |
| tools/qa/centralstrip/baseline.json:59 | 0458dc7f… → f478d0df… | Hash T3, không sửa cap/traffic/palms/logic |
| tools/qa/i1_offgraph.mjs:35 | idle_build pin 9a141ad6… → 442629c8… | Sửa bit late far-hide; mọi computed import/target/guard giữ nguyên và kiểm thật |

## Ngoài WRITE_SET (cần thiết)

- `js/lm/idle_build.js:272`: false → !!f.far, cần thiết để near/far loại trừ và không phủ dải kính đã dựng. Regression mới bắt lỗi trên BASE.
- `tools/qa/i1_offgraph.mjs:35`: chỉ pin SHA256 nguồn idle_build, không đổi scanner/guard/target.
- `tests/lm/nhaken2g_caps.test.mjs:25`: chỉ hai tổng thật sau +56 tris của CVHKHU2G; không sửa cap/ledger/negative controls.
- `tools/qa/centralstrip/baseline.json:7`: chỉ hai count và hai hash census cây do bước 1, không đổi assertion logic hoặc feature của CENTRALSTRIP.

Incidental: không có chỉnh sửa census chỉ vì thêm tệp. World.js đã khôi phục hoàn toàn. KNOWLEDGE chỉ thêm trong mục CVHKHU2 được phép. E/ không stage/commit.

## Còn thiếu để GO

Cần khảo sát độc lập đủ chắc cho V2/V4/V6–V8; không thể chứng nhận bằng residual nhỏ khi đối tượng tương ứng sai. Cần hoàn thiện phối cảnh, sân lát, tỷ lệ và palette để cả 16 combo vượt A4, vẫn giữ nguyên thresholds và reference chỉ từ ảnh. Gói B3 hiện tại là partial improvement cho reviewer sau cut; không phải phê duyệt phát hành.

STATUS: NO-GO: khớp ảnh 0/16 PASS; V4 và các anchors độc lập còn chưa đủ điều kiện xác nhận.
