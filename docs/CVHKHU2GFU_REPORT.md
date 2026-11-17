# CVHKHU2GFU — bản xem trước B3 cho chủ dự án

Kết quả là một phần cải thiện, chưa đủ điều kiện GO. Fascia V1 và biển PHỐ ĐÊM đã được kiểm bằng mắt trên ảnh native, nhưng thiếu JPG chủ dự án cùng bộ cameras/features/route đóng băng của CVHKHU2G. Chưa khảo sát lại được V4 độc lập, chưa chấm A4 mới; V2 và V8 vẫn chưa đạt mục tiêu. Các diagnostic mask còn có hồi quy cục bộ, được ghi đủ bên dưới.

- BASE duy nhất: `e97edfe565547d391d344ab85c865073bfece58e`; không dùng ref noibo cũ trên Mac.
- Nhánh riêng: `mac/CVHKHU2GFU`.
- Commit mã: `c8de9f730ffe646aa4b8044a8f2543aa5b14ed2f` — `CVHKHU2GFU: làm rõ biển cung, bề mặt tháp và nhà chờ`.
- E: `/Users/macstudio/hp-world-work/jobs-out/CVHKHU2GFU`.
- Nguồn lịch sử: `docs/CVHKHU2G_REPORT.md`, các spec/receipt FB và APPROACH_CVHKHU2 được cung cấp qua MAC_ATTACH.
- `HPW_NO_DEPLOY=1`; không push, deploy, release, restart dịch vụ, cài dependency, tải mạng hay dùng child agent. Chỉ preview B3 riêng, không phê duyệt phát hành.

## Phạm vi và thay đổi

Hai builder vẫn là thủ tục trong `js/lm/viettiep.js` và `js/lm/cvhkhu.js`, dùng texture canvas tự vẽ. Không Meshy hoặc texture ảnh thật. Hoạt động/tabs, Board host API v1, fishing/kite, world/index/registry/idle/site và landmark polygons giữ byte BASE. Không thêm callback mỗi frame hoặc đèn.

| Yêu cầu | Đã làm và bằng chứng | Kết luận |
|---|---|---|
| 1. Fascia V1 | Mực #1b2a3a trên panel sáng; quad cao 1,52 m thay 1,02 m, glyph được kéo cao ×1,49 với cùng hàng atlas. Trong frame CVH_V1 T1/T3 đọc được tên đầy đủ và dấu. Exact painter contrast ≥4,5:1; raster cùng ROI native T1 1,733→5,181:1, T3 1,690→5,126:1. | PASS độ rõ |
| 2. Biển V7 đêm | Board 7,5×2,12 m, backing nhạt có emissive, crop U 0,25..0,75 giữ tỷ lệ chữ ngắn và trim sáng trên plinth. Đã xem ảnh 21:00 phone ngang 844×390, device DPR3, renderer T1 DPR1; rotateHint tồn tại nhưng ẩn. | PASS độ rõ ở máy supplemental |
| 3. Hông tháp/podium | Bốn quad dùng chung bucket cvh_signs; canvas có joints, band tầng, ô cửa và nền off-white ấm. V3 và ảnh đêm cho thấy mặt hông không còn trống xám. Không tăng draw envelope. | PASS chi tiết; median/ΔE ảnh gốc NOT RUN |
| 4. Cổng V5 | Trụ thu đầu/vát góc, hai hoa relief năm cánh thật, vòm dày 1,10×1,15 m. Collider theo trụ mới; hành lang vẫn xanh. Máy V5 FB bị cây che và eye trên nước. | Geometry PASS; placement theo ảnh NOT RUN |
| 5. V4 | Không dựng ties giả hoặc refit từ candidate. Eye FB V4 trên mapped water, rút qualification; audit còn phát hiện eye V5 trên nước và rút qualification trong survey_assessment. | FAIL điều kiện: chưa có eye đất mới/≥4 ties độc lập/residual ≤5% |
| 6. V6 | Canopy phục hồi 6,4×1,7 m, panel xanh 5,4×2,05 m, trụ/ghế/collider đồng bộ. Area proxy T1 0,425→0,975, T3 0,444→0,990, không hồi quy diện tích so BASE ghim. | PASS area proxy; aspect/vị trí/màu chưa đạt hoặc chưa qualified |
| 6. V2 | Uprights và relief của tượng hẹp còn 60%, giữ chiều cao/anchor; collider hẹp tương ứng. Neutral mask vẫn nhận cả nền: area T1 2,001→2,013, T3 1,971→1,981, đều >1,20. | FAIL mục tiêu; không nhận thay geometry là đã đạt ảnh |
| 6. V8 | Frontage có màu xanh sáng hơn và seam mỏng, giữ anchor cùng cây; máy FB V8 nhìn sát nhà lân cận. Cặp PNG BASE/SAU V8 có SHA256 giống nhau ở từng tier. | FAIL mục tiêu frontage/cây |
| 7. V1/V3/V5 A4 | V3 area proxy tăng qua 0,90 sau facade; aspect vẫn >0,10. V5 T3 aspect proxy xấu đi 0,125→0,218. Chưa tính ΔE hoặc điểm ordinal mới. | NOT RUN đầy đủ; không chứng nhận không hồi quy A4 |
| 8. B3 | Tạo lại hai JPEG 1800 px rộng, caption HTML tiếng Việt và font hiện có, không SVG text. Caption ghi rõ thiếu ảnh gốc và bộ máy G. | PASS tạo sheet |
| 9. Gates | Regression gói, checker, caps, CENTRALSTRIP và release guards đã chạy; số đo/census/pins ghi bên dưới. | Kết quả kiểm thử riêng bên dưới |

Chữ sản phẩm lấy từ JSON hiện có qua `contentTable` → `contentText` → `drawUiText`. Không đổi JSON để đổi nội dung biển; không viết text content trực tiếp vào canvas. Bộ quét chữ, build tool và manifest không đổi.

## Đầu vào, survey và freeze

MAC_ATTACH PHOTOREF_1411 chỉ có README; không có JPG trong các nhóm mà README mô tả. Ảnh trong owner FB là render cũ, không phải ảnh tham chiếu độc lập. Có cameras/features/route FB, không có bộ freeze G được báo cáo lịch sử sử dụng. Đã hỏi đường dẫn local được phép tới ảnh/bộ freeze, chưa nhận được bổ sung. Không quét home/checkout khác hoặc tải ảnh mạng.

`freeze.json` ghi lúc 2026-11-17T06:36:57Z, trước edit production; `candidateUsed:false`, `newSurvey:false`. Camera chỉ kế thừa FB, không phải một calibration mới. Ba tệp đặt read-only và giữ hash xuyên suốt lượt chụp:

| Tệp E | SHA256 |
|---|---|
| cameras.json | 23ccae0d630d07811521afbd27b6f8b1c55ee9595bf452fdc5e8433e0f1673e1 |
| features.csv | 099ad68321184a81ca50c94d3d0e17a1c314ff40dcf7d8d0af2b7d744c3504e4 |
| route.json | 92967e285ad8e2041c18d573b9ff189d496f5d10967d6467e50a1055d82ef267 |

`camera-land-audit.json`/`survey_assessment.json`: V4 eye [1088,5965;3,65;788,6694] và V5 eye [1037,8112;3,65;787,2933] trên nước. V4 đã rút qualification trước freeze; kết luận V5 được rút trong assessment riêng để không sửa tệp freeze sau modelling. V2/V6/V7/V8 FB cũng đang unqualified. Giá trị qualified FB của các máy khác chỉ là lịch sử; residual nhỏ không chứng minh tie đúng đối tượng.

Máy supplemental đêm được ghi riêng tại `night-view.json`: eye [991;4,8;736], target [962;4,8;758], FOV52; cùng máy cho BASE/SAU, dùng kiểm độ rõ chữ lúc 21:00. Không thay camera A4 đã freeze, không nhận supplemental làm survey.

## Điểm A4 trước/sau

Điểm TRƯỚC sau đây là điểm cuối của CVHKHU2G trong báo cáo nguồn, không phải một lần chấm lại SHA BASE trên máy FB. Cả T1 và T3 có cùng điểm lịch sử. Vì thiếu ảnh và máy G nên không lập cặp số trước/sau giả. Lượt GFU chưa chứng nhận được view nào PASS A4 mới.

| View | Điểm G cuối T1/T3 (/20), trạng thái lịch sử | GFU T1 | GFU T3 |
|---|---|---|---|
| V1 | 11 / 11, FAIL | NOT RUN | NOT RUN |
| V2 | 8 / 8, FAIL | NOT RUN | NOT RUN |
| V3 | 11 / 11, FAIL | NOT RUN | NOT RUN |
| V4 | 1 / 1, FAIL, camera unqualified | NOT RUN | NOT RUN |
| V5 | 7 / 7, FAIL | NOT RUN | NOT RUN |
| V6 | 9 / 9, FAIL | NOT RUN | NOT RUN |
| V7 | 8 / 8, FAIL | NOT RUN | NOT RUN |
| V8 | 5 / 5, FAIL | NOT RUN | NOT RUN |

Scorer `tools/qa/cvhkhu2/photo_metrics.mjs` gốc đã thử chạy nhưng dừng ENOENT ở JPG V1 (`photo-metrics-not-run.log`). Không sửa ROI, masks, exposure hoặc ngưỡng aspect ≤0,10 / area ≥0,90 / ΔE2000 ≤15.

Diagnostic riêng `partial-mask-metrics.json` dùng đúng mask/ROI của scorer gốc và referencePixels/referenceAspect từ FB đính kèm, chỉ trên các PNG native mới. Không có RGB tham chiếu: ΔE/colourPass = null, completeA4=false. Đây không phải điểm A4; bảng giữ cả số xấu đi:

| View | TIER | Area BASE → SAU (≥0,90) | Aspect error BASE → SAU (≤0,10) |
|---|---:|---:|---:|
| CVH_V1 | 1 | 1.490 → 1.480 | 0.000 → 0.000 |
| CVH_V1 | 3 | 1.471 → 1.460 | 0.000 → 0.000 |
| CVH_V2 | 1 | 2.001 → 2.013 | 0.067 → 0.067 |
| CVH_V2 | 3 | 1.971 → 1.981 | 0.086 → 0.086 |
| CVH_V3 | 1 | 0.722 → 0.906 | 0.356 → 0.356 |
| CVH_V3 | 3 | 0.726 → 0.907 | 0.358 → 0.358 |
| CVH_V4 | 1 | 0.989 → 0.989 | 0.400 → 0.336 |
| CVH_V4 | 3 | 0.983 → 0.984 | 0.295 → 0.327 |
| CVH_V5 | 1 | 0.840 → 0.840 | 0.134 → 0.134 |
| CVH_V5 | 3 | 0.834 → 0.834 | 0.125 → 0.218 |
| CVH_V6 | 1 | 0.425 → 0.975 | 1.566 → 0.413 |
| CVH_V6 | 3 | 0.444 → 0.990 | 1.610 → 1.146 |
| CVH_V7 | 1 | 0.006 → 0.006 | 2.878 → 2.878 |
| CVH_V7 | 3 | 0.004 → 0.004 | 2.771 → 2.771 |
| CVH_V8 | 1 | 0.359 → 0.359 | 0.000 → 0.000 |
| CVH_V8 | 3 | 0.079 → 0.079 | 0.023 → 0.023 |

V6 phục hồi diện tích qua 0,90 ở cả hai tier, nhưng aspect còn FAIL. V2 chưa về ≤1,20. V4 T3/V5 T3 aspect proxy xấu đi; không dùng survey chưa qualified để che diagnostic. V8 không thay đổi. Điều kiện “không hồi quy so noibo” toàn bộ photo gate chưa được chứng minh.

## Ảnh và tự duyệt

Ảnh bàn giao mang tag `deliverable`; các ảnh gfu/pre-shelter cũ trong E là lượt làm việc, không dùng chứng nhận. `native-{capture,night,counts,worker}-deliverable.json` đều `closed:true`, `sourceStable:true`, harness errors rỗng. Có 32 ảnh ngày BASE/SAU × 8 view × 2 tier cùng 1448×1086 DPR1; thêm V7 đêm ở máy FB và cặp supplemental PC/phone lúc 21:00. GPU thực: ANGLE Metal, Apple M5 Ultra; luôn ghi `__hp.tier` và `__hp.gpu`, qua gpulock. Không dùng SwiftShader hoặc D3D11 cho claim GPU.

Đã xem toàn bộ 16 cặp ngày, phone đêm và hai sheet B3; `self_review.md` ghi PASS/FAIL/NOT RUN từng mục. B3 ngày được đọc bằng tám crop CPU của chính JPEG, không sửa nguồn. `owner-sheets.json` có hash frame/font/sheet:

- `E/owner/B3_cung_vh_ngay.jpg`: 1800×12570, fontLoaded=true.
- `E/owner/B3_cung_vh_dem.jpg`: 1800×1299, fontLoaded=true.
- `E/deliverable-final-T{1,3}-CVH_V1.png`: kiểm fascia ở frame V1, không chỉ crop atlas.
- `E/deliverable-final-night-phone-T1.png`: viewport844×390, device DPR3, renderer DPR1; overlay ngang đã assert ẩn. Board PHỐ ĐÊM và trim đọc/nhìn được.

## Ngân sách và deterministic gates

Không nới cap hoặc lấy credit gỡ world cũ. Census thật tăng đúng 218 tris ở mỗi tier; các test NX142/NHAKEN2G được cập nhật số thật. Checker RAW là gate theo quyết định CVHKHU2F mục 9; audit cây inclusive vẫn báo riêng.

| Ledger | T1 BASE → SAU | T3 BASE → SAU | Trần |
|---|---:|---:|---:|
| Việt–Tiệp | 1213 → 1213 | 1341 → 1341 | 3500 / 9000 |
| cvhkhu | 6155 → 6373 | 8487 → 8705 | 6500 / 18000 |
| Gói hai module | 7368 → 7586 | 9828 → 10046 | 10000 / 27000 |
| Toàn landmark RAW | 140731 → 140949 | 318731 → 318949 | 142000 / 340000 |
| RAW + flame thật | 141293 → 141511 | 319787 → 320005 | 142000 / 340000 |
| Headroom gồm flame | 489 | 19995 | Không đổi cap |
| Audit gồm queued cây | 160003 → 160221 | 359038 → 359256 | Thông tin, không đổi RAW gate |

`budgets.json`/`audit-final.log`: 11/11 gate true mỗi tier: caps, vegetation, calls, square one draw, collider legacy, roads/sidewalks, outside trees, neighbours, actual paths, zero new updater, texture delta. Cây queued T1/T3 19272/40307 tris, không đổi; có một plant upstream không match trên cả BASE/SAU, được giữ công khai trong audit. Không cây thêm/bớt; byte cây ngoài parcel, đường/vỉa hè/neighbours và support/corridor giữ nguyên.

Mỗi module vẫn 5/6 bucket, cả gói 11; square một draw. `counts-summary.json` đo counter delta quanh renderBufferDirect trên mọi pass, 12 full frames/view. 16/16 envelope BASE/SAU bằng nhau (delta max0), own max8 ≤12; vật liệu/program thực sự submit của từng view bằng BASE. Không lấy renderer.info.render cuối frame T3 làm tổng draw thành phố.

| View/tier | BASE calls | SAU calls | Delta max | Own max |
|---|---:|---:|---:|---:|
| CVH_V1 T1 | 63..63 | 63..63 | 0 | 6 |
| CVH_V2 T1 | 170..170 | 170..170 | 0 | 3 |
| CVH_V3 T1 | 806..806 | 806..806 | 0 | 2 |
| CVH_V4 T1 | 214..214 | 214..214 | 0 | 2 |
| CVH_V5 T1 | 618..618 | 618..618 | 0 | 2 |
| CVH_V6 T1 | 61..61 | 61..61 | 0 | 7 |
| CVH_V7 T1 | 134..134 | 134..134 | 0 | 5 |
| CVH_V8 T1 | 395..395 | 395..395 | 0 | 8 |
| CVH_V1 T3 | 77..118 | 77..118 | 0 | 6 |
| CVH_V2 T3 | 166..201 | 166..201 | 0 | 3 |
| CVH_V3 T3 | 645..680 | 645..680 | 0 | 2 |
| CVH_V4 T3 | 197..228 | 197..228 | 0 | 2 |
| CVH_V5 T3 | 520..546 | 520..546 | 0 | 2 |
| CVH_V6 T3 | 76..115 | 76..115 | 0 | 7 |
| CVH_V7 T3 | 157..198 | 157..198 | 0 | 5 |
| CVH_V8 T3 | 330..365 | 330..365 | 0 | 8 |

Native counts inventory giữ census mesh 1431/1338 và texture count236/240 ở T1/T3. Texture+mips native T1 219134421,33→224726826,67 bytes (+5,33 MiB ≤8); T3 699158314,67→721527936,00 (+21,33 MiB ≤32). Node audit texture delta thấp hơn (+2796202/+11184810 bytes) do đường serialization/atlas residency; dùng native lớn hơn cho claim ngân sách. Tổng compiled-program cache T1 112→114, T3 240→240 trong lượt counts; khác với program đang submit mỗi view đã bằng BASE, không gọi cache T1 là “không tăng”.

Worker cold/cache/fallback geometry+metadata PASS; cold/cache texture PASS. Exact fallback texture parity vẫn FAIL trên cả BASE/SAU: 12 drift pairs mỗi tier, tám shared pairs có cùng hash pair BASE/SAU, bốn custom atlas pairs thay theo art. `dedup.json` giữ chi tiết. Không sửa shared codec hoặc tuyên bố parity đã được chữa. Visual review bao gồm mixed global batches mà hash neighbours chỉ bảo vệ wholly external meshes.

Timing/noise dùng chung Mac không được chứng nhận và không dùng làm lý do NO-GO, theo APPROACH (MEASURE=0). PHOTOPERF trên máy yên tĩnh vẫn là lượt riêng sau này.

## Kiểm thử, đóng gói và đối chứng BASE

- Regression mới `tests/cvhkhu2_gfu_legibility.test.mjs` tự register ở statement đầu, mọi product import qua fixture/root resolver. Cùng 10 ca FAIL trên BASE ở plain và preload, đều là assertion hành vi cũ, không phải lỗi import/setup. SAU nằm trong 64/64 PASS gói ở cả hai mode, 0 skip (`final-checks.json`, `final-{own,new-base}-{plain,preload}.log`).
- `tests/lm/nhaken2g_caps.test.mjs` cùng CIFIX108 controls: 4/4 PASS cả plain/preload; giữ negative controls và cap.
- lm_check touched/all T1/T3, tier0/tier2 PASS; budgets/release 66 PASS/1 base/env FAIL A10; CENTRALSTRIP 23/23 PASS, baseline byte-identical; packaging refs/glb/cifix116 21/21 PASS; ba selector additions 24/24 PASS.
- waterbfs và brand grep exit0. Syntax ESM và git diff --check PASS. `protected-files.json` xác nhận world/index/registry/idle/site, landmark polygons, signs/material JSON, scanners/build tool/manifest/CENTRALSTRIP baseline giữ byte BASE.
- `tools/qa/i1_offgraph.mjs` cuối exit0. Pin registry cũ đã sai ngay trên BASE (BASE exit1); chỉ thay SHA đúng của chính byte BASE, không đổi import graph/target/rule. Hai builder thay đổi không có pin nguồn riêng; index/idle pins không đổi và hợp lệ. `registry-pin-repair.json`, `pin-check-final.json`.
- Build thật: `HPW_NO_DEPLOY=1 timeout 900 node tools/build_pages.mjs --out <owned-tmp>/pages-final-c8de9f730`, exit0. `version.json.sha` đúng `c8de9f730ffe646aa4b8044a8f2543aa5b14ed2f`; signs JSON trong output có SHA256 `4ad77aa42050eec2cec67416b91115ef6d5509697a3f3c5e838eba589ffa8494`, byte-identical. Receipt: `packaging-receipt.json`, `build-version.json`, `build-pages-final.log`. Không phát hành output; output build trong temp riêng đã dọn sau kiểm tra, receipt giữ trong E.
- diag native: BASE/SAU cùng exit1, bảy dòng console 404 giống nhau; traffic/gameplay invariants đều không lỗi (`diag-comparison.json`). Native capture/counts có 11 console errors mỗi root/tier, night7, không page/shader error mới. Paths giữ nguyên trong `native-error-comparison.json`; riêng capture T3 đổi random footstep audio -02/-03, cả hai file đều thiếu trên cả BASE/SAU, không nhận multiset path tuyệt đối là giống khi nó khác.

BASE dùng git archive của đúng SHA ghim trong temp riêng, cùng node_modules/server/node_modules có sẵn, Git object alternates chỉ đọc, HEAD ghim và index đầy đủ. Không dùng lỗi setup thiếu dependency để miễn test.

## Test selector

Lệnh bắt buộc đã chạy đúng primer ngoài checkout, timeout5400 s:

```text
timeout 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base e97edfe565547d391d344ab85c865073bfece58e --run
```

Lượt bắt buộc dùng BASE ghim chọn 765/2016 file, `full=no`; sau mọi edit kể cả báo cáo, preview chọn 768 file, vẫn `full=false`. Ba file bổ sung (`e9_xq_labels`, `gfx_gbrhffu_handoff`, `solo_public`) đã chạy riêng 24/24 PASS. Không chạy full suite.

Lượt đầu chạm timeout5400 s, exit124, ngắt tại `server/test/nx151_shop_world.test.js`. Bốn nhóm đầu đã hoàn tất; server concurrency1 đã hoàn tất143 file trước tệp bị ngắt. Log không có dòng TEST_SELECT tổng cuối cho lượt đầu, nên không dựng một tổng pass/fail giả từ output dở dang. `selector-timeout.json` và `server-selector-progress.json` giữ receipt.

Đã tiếp tục đúng105 file server còn lại, gồm tệp bị ngắt, bằng `runTests`/`loadSerial`/semaphore của chính primer trong helper evidence; timeout7200 s:

```text
timeout 7200 node /Users/macstudio/hp-world-work/jobs-out/CVHKHU2GFU/resume-selector.mjs
```

Chặng này lấy slot5/6 sau2 ms. Không chạy lại143 file server đã hoàn tất hoặc bốn nhóm trước. `selector-resume-files.json` ghi hai tập rời nhau,143+105=248 file server.

Dòng sau là kết quả **chặng tiếp tục105 file**, không phải tổng lượt đầu:

```text
TEST_SELECT pass=1083 fail=0 files=105 ms=623775 skip=3
```

| Nhóm/lượt | File | PASS | FAIL | Skip / todo |
|---|---:|---:|---:|---:|
| Main root+net (register) | 219 | 1911 | 9 | 5 / 1 |
| Main v2 | 173 | 2709 | 15 | 2 / 0 |
| Main pages+wave7+mapdata | 39 | 441 | 1 | 0 / 0 |
| Main other | 85 | 1184 | 0 | 15 / 0 |
| Main server trước file bị ngắt | 143 | Không tổng hợp từ log dở dang | 5 quan sát | Không tổng hợp |
| Server tiếp tục | 105 | 1083 | 0 | 3 / 0 |

Đã phủ **767 file thực chạy** =516 file ở bốn nhóm đầu +143 server prefix +105 server tiếp tục +3 additions. Cộng một Darwin skip có receipt =768 file được chọn cuối; không thiếu file. `test-select-summary.json` và `selector-coverage.json` ghi phép so tập. Các skip/todo ở bảng là trạng thái có sẵn; regression mới và gói riêng64/64 không có skip.

Selector đầu chờ suất1.200.005 ms rồi chạy fail-open theo primer; không coi thời gian chờ/timeout điều phối là lý do NO-GO. Dòng `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` được giữ nguyên: fixture đọc `/proc` và có thể để con detached trên Mac, thuộc base/env, CI Linux chạy lại. Những browser regression có sẵn đã chạy headless theo selector; XB2 health dùng SwiftShader nội bộ chỉ là compatibility test, không dùng làm chứng cứ GPU/art/perf native.

Lượt đầu quan sát30 ca đỏ ở14 file:29 ca đã đối chứng assertion/lỗi nền trên BASE; ca seeded-valid NX140 có qualification riêng dưới bảng. Theo quy tắc Mac, các lỗi đã tái hiện trên BASE ghi base/env; mapping/art là lỗi có sẵn, không khẳng định Darwin gây ra chúng. Không đổi assertion/scanner ngoài phạm vi để làm xanh.

| Tệp | Ca đỏ main / BASE target | Nguyên nhân đã đối chứng, evidence |
|---|---:|---|
| tests/a10_lm_night.test.mjs | 1 / 1 | Hash primitive spire/roseWindow trên arm64; `base-a10.log`. |
| tests/gfx_xb2c_health_world_t1.test.mjs | 1 / 1 | Thiếu horizon land.png; `base-world-cache-summary.json`, `world-cache-comparison.json`. |
| tests/gfx_xb2c_health_world_t3.test.mjs | 1 / 1 | Cùng missing horizon land.png; cùng receipt BASE. |
| tests/gfx_xb9_mapping.test.mjs | 1 / 1 | Bucket gear_kiosk:gear_gate_body đã unlisted trên BASE; `base-xb9-mapping.log`, `final-xb9-mapping.log`. |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 / 4 | Darwin thiếu symbol prctl; `base-nx86.log`. |
| tests/world1_ridge_dragons.test.mjs | 1 / 1 | Hash Chùa Dư Hàng 170ccab5… khác pin c9644952… trên cả BASE/SAU; `base-ridge.log`. |
| tests/v2/i1e_activation.test.mjs | 1 / 1 | ENOENT /proc; đối chứng BASE có qualification cwd riêng nêu bên dưới. |
| tests/v2/nx07_migration_scope.test.mjs | 2 / 2 | NX75 supervisor yêu cầu Linux /proc/prctl; `base-nx07.log`, `base-nx07-summary.json`. |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 / 4 | Cùng lỗi Linux supervisor/lifetime, hai ca khác PASS; `base-nx75.log`, `v2-base-comparison.json`. |
| tests/v2/nx76_phone_fixture_ownership.test.mjs | 8 / 8 | Shared hook thiếu /opt/box/game-shot.mjs trên Mac; `base-nx76.log`, `v2-base-comparison.json`. |
| tests/pages/build_pages.test.mjs | 1 / 1 | Art D_portrait_man_ga.webp 10650 !=42648 ở line263; `base-build-pages-target.log`, `pages-art-pin-comparison.json`. |
| server/test/i1a_economy.test.js | 1 / 1 | ENOENT /work/i1a-restart-XXXXXX; `base-server-i1.log`, `server-i1-base-comparison.json`. |
| server/test/i1e_internal.test.js | 1 / 1 | ENOENT /proc/self/task/<pid>/children; cùng receipt BASE, lỗi trước khi tạo child timeout. |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 / 3 | Hai control: false !=true ở line18/33 giống BASE. Seeded-valid: main FAIL chưa có detail assertion; BASE target fail child-rss-ceiling, candidate chạy riêng PASS. Không nhận nguyên nhân main là đã xác minh. `nx140-base-comparison.json`, `base-nx140-valid.log`, `final-nx140-valid.log`. |

Riêng NX140 seeded-valid: main FAIL theo tên nhưng chưa in detail assertion trước timeout. BASE target FAIL `child-rss-ceiling`/`resource-baseline`, không có handler/logger/uncaught faults; candidate chạy riêng PASS1/1. Vì thiếu detail main, nguyên nhân lần main giữ INCONCLUSIVE; không nhận nó là cùng nguyên nhân RSS đã được xác minh, cũng không xóa lần FAIL vì lần sau PASS. Hai control khác khớp chính xác false!=true ở line18/33 cả BASE/SAU. Xem `nx140-base-comparison.json` và các log đích; không nới RSS cap hoặc skip test.

Riêng I1e cũ đọc `/proc` gây uncaught rồi giữ hai fixture con. Đã xác minh ancestry từ timeout riêng và cwd trong worktree ngay trước từng SIGTERM, dọn từ lá lên; chỉ các PID fixture của job này bị signal (`fixture-cleanup-proof.json`). Đối chứng BASE dùng adapter evidence chỉ đổi cwd spawn fixture từ bản archive sang worktree riêng để đáp ứng quy tắc host; byte test/implementation giữ nguyên, không vá `/proc` hay assertion. Cùng test đỏ ENOENT `/proc`; receipt tại `base-i1e-comparison-setup.json`, `base-i1e-cleanup-proof.json`, `base-i1e-activation.log`. Đây là đối chứng có qualification cwd.

Chặng tiếp tục không có ca đỏ mới. Lỗi BASE/qualification NX140 được giữ công khai; không dùng chờ slot hoặc timeout điều phối làm lý do NO-GO. Kết luận bàn giao vẫn dựa trên ảnh gốc/survey/A4 còn thiếu và các mục V2/V8 chưa đạt.

## Test oracles updated

Căn cứ owner 14/11 cho phép sửa tối thiểu assertion cũ ghim đúng hành vi task bắt buộc đổi; GFU mục 6 yêu cầu phục hồi shelter, mục 9 yêu cầu census/caps/pins xanh và trung thực. Không xóa test, không nới cap hoặc thay assertion ngoài tính năng được giao.

| File:line | Trước → Sau | Quyết định được viện dẫn |
|---|---|---|
| tests/cvhkhu2_geometry.test.mjs:96 | roof width4,8..5,8/depth≤1,6 → width6,3..6,6/depth≤1,8; height≥2,7 giữ nguyên | GFU mục6: phục hồi độ phủ V6 sau hồi quy G; geometry thực6,4×1,7 |
| tests/cvhkhu2_g_photo_features.test.mjs:35 | width4,8..5,8 →6,3..6,6 | Cùng GFU mục6; đổi mô tả để không còn khẳng định “old6,4 too wide” trái nhiệm vụ |
| tests/cvhkhu2_g_photo_features.test.mjs:36 | depth≤1,6 →≤1,8 | GFU mục6; canopy thật1,7 m, vẫn shallow; pavement/path assertions giữ nguyên |
| tests/nx142_lm_budget.test.mjs:26 | cvhkhu T1/T3 6155/8487 →6373/8705; palace1213/1341 giữ nguyên | GFU mục9 và yêu cầu cập nhật thật nếu geometry đổi: +218 tris mỗi tier |
| tests/lm/nhaken2g_caps.test.mjs:25 | tổng gồm flame T3/T1 319787/141293 →320005/141511 | GFU mục9: tổng đo lại +218, caps340000/142000 và negative controls không đổi |
| tools/qa/i1_offgraph.mjs:34 | registry pin c435d620… →dde07e6e… | GFU mục9: pin phải xanh; actual registry đã là hash sau trên chính BASE, registry byte-identical. Chỉ SHA, không graph logic |

Hai pin đầy đủ: cũ `c435d62025b3d468891d4c4d24ab7da392aed42d7f37c9c7264c1f45bb608b61`; đúng `dde07e6eb53a543540e6d55c49f6507b9426d90d49d208aa8b96b7013ac0582c`.

Incidental: không có census/registry/snapshot edit chỉ vì thêm file. KNOWLEDGE chỉ thêm bốn dòng trong mục CVHKHU2; không sửa các phần khác. E không commit. Đã dọn export BASE, output build, temp riêng và đúng reporter trống của selector PID90508; không quét/dọn tmp chung (`cleanup.json`). Ảnh/log/receipt giữ trong E. Tổng diff gồm hai builder, regression mới, bốn test oracle đã liệt kê, native/sheets QA, một source pin, KNOWLEDGE và báo cáo này.

## Phần còn thiếu

Cần đúng ảnh owner gốc và bộ freeze G, khảo sát V4 trên đất với ít nhất bốn ties độc lập từ ảnh+map, residual≤5%, freeze trước modelling tiếp theo; cần xác nhận lại V5/V6–V8 thay vì nhận residual nhỏ là đủ. Cần xử lý V2/V8 và massing/palette V1/V3/V5 rồi chấm lại đủ16 combo bằng scorer/ngưỡng cũ. Các cải thiện chữ/chi tiết cùng việc giữ ngân sách không thay thế những gate này.

STATUS: NO-GO: thiếu ảnh gốc và survey V4 đủ điều kiện; A4 mới chưa chấm, V2/V8 chưa đạt và chưa chứng minh không hồi quy photo gate so BASE.
