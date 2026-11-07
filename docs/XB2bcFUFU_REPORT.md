# XB2bcFUFU — follow-up 07/11/2026

Kết quả: **PARTIAL**. ΔE đạt 1/36 hàng; visible night đạt 4/12 hàng. Calls giảm ở cả5 profile nhưng còn quá trần; tube_old còn vượt16 triangles/toàn nhà. Full-core coverage đạt 6/6 tests. Whole suite có 0 tên failure mới so base; hai bake byte-equal và KTX2 vẫn52/52 qua cả hai verifier. Left-over list ở cuối.

Giữ standalone, `published:false`, không nối game; không sửa `js/gfx/budget.js`. Primer và `docs/XB2bcFU_REPORT.md` đã đọc trước khi sửa. Ba precondition nội dung đạt (`preconditions.json`). Base là snapshot một commit được cung cấp, SHA `c7d334b36f4fdc13e831a467a9d0218674882bf5`, source tại `/work/base`; không chạy git log/ancestry. Không push.

`jobs/XB2bc-FOLLOWUP.md` không có trong repo hoặc attachments, nên không thể xác minh nguyên văn Binding rules/co-author của tệp đó. Áp dụng đề và các quy tắc hộp đã cung cấp; không tự dựng nội dung bị thiếu.

Raw, ảnh, source snapshots, failed attempts và các script hồi phục ở `/work/evidence/xb2bcfufu/`. Các bảng được sinh bởi `tools/qa/gfx/xb2bcfufu_report.mjs`; số chưa làm tròn ở `report-data-final.json`. Chromium/SwiftShader chỉ xác nhận composition/chức năng và đối chiếu submit model, không chứng nhận FPS, timing GPU hoặc màu vật lý.

| Task / commit chính | Kết quả | Kiểm và số |
| --- | --- | --- |
| 1 / 0f6108b, 5de3119, d6ac5aa | PARTIAL | 11/11 tests bước màu; flat16/16; street 1/36 ≤3. Ablation đủ bốn profile. |
| 2 / 3d2826d, 702c09a | PASS | 4/4 tests chi tiết/encoding; awning riêng, rail1row, interior theo màu canonical; crops dưới đây. |
| 3 / ecd740d, f1d95da, 7d13adc | PARTIAL | 33/33 tests mapping/night bước đầu; 14 family edge fixtures; real street metadata16×4×5 giờ. Visible 4/12, test explicit FAIL. |
| 4 / e08f702, a00ad47, 27b1413 | PARTIAL | 3/3 roof-merge tests; full-core coverage 6/6 tests. Whole-building triangle ceiling vẫn trượt. |
| 5 / e57c22a, 72ee8f1 | PARTIAL | 9/9 materials/packing;7/7 cost/LOD0/T0 bước đầu. Merge thật theo material/cell; calls/programs còn quá trần. |
| 6 / 0fcf475 | PASS | Runbook ghi await expandCardCatalog và tool-only regeneration; Provides/compact trong targeted suite. |

## 1. ΔE LOD0 ↔ LOD1

Bake chỉ neutralise UID tường đã encode bởi LOD0, giữ màu awning/sign/closure canonical và chiều cao band; mái giữ texRef/colourRef do roofSource giải. Union mask, camera, density, exposure và ngưỡng mean≤3 không đổi. Baseline được bake/probe mới và tái hiện 36 mean của báo cáo trước; không dùng fallback để nhận pass cho baked path.

| Profile | Điều kiện | Góc | Mean base | Mean cuối | p95 cuối | ≤3 |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | day | 0 | 4.230 | 3.880 | 34.564 | FAIL |
| T3 | day | 30 | 5.104 | 4.821 | 35.205 | FAIL |
| T3 | day | 60 | 5.388 | 5.405 | 38.764 | FAIL |
| T3 | night | 0 | 3.824 | 3.502 | 34.239 | FAIL |
| T3 | night | 30 | 4.608 | 4.330 | 34.498 | FAIL |
| T3 | night | 60 | 4.871 | 4.929 | 34.614 | FAIL |
| T3 | wet | 0 | 4.228 | 3.910 | 34.599 | FAIL |
| T3 | wet | 30 | 5.059 | 4.799 | 34.311 | FAIL |
| T3 | wet | 60 | 5.200 | 5.232 | 35.106 | FAIL |
| T2 | day | 0 | 4.410 | 4.003 | 34.945 | FAIL |
| T2 | day | 30 | 5.434 | 5.307 | 40.010 | FAIL |
| T2 | day | 60 | 5.472 | 5.747 | 39.147 | FAIL |
| T2 | night | 0 | 4.042 | 3.581 | 34.889 | FAIL |
| T2 | night | 30 | 4.866 | 4.806 | 34.764 | FAIL |
| T2 | night | 60 | 4.930 | 5.270 | 34.745 | FAIL |
| T2 | wet | 0 | 4.425 | 4.037 | 34.262 | FAIL |
| T2 | wet | 30 | 5.360 | 5.270 | 36.322 | FAIL |
| T2 | wet | 60 | 5.290 | 5.574 | 36.237 | FAIL |
| T2M | day | 0 | 4.083 | 3.420 | 24.532 | FAIL |
| T2M | day | 30 | 5.471 | 5.189 | 40.269 | FAIL |
| T2M | day | 60 | 6.864 | 6.791 | 42.109 | FAIL |
| T2M | night | 0 | 3.607 | 2.858 | 22.715 | PASS |
| T2M | night | 30 | 5.008 | 4.593 | 34.792 | FAIL |
| T2M | night | 60 | 6.021 | 5.789 | 34.764 | FAIL |
| T2M | wet | 0 | 4.146 | 3.494 | 25.563 | FAIL |
| T2M | wet | 30 | 5.515 | 5.220 | 38.383 | FAIL |
| T2M | wet | 60 | 6.694 | 6.586 | 38.383 | FAIL |
| T1 | day | 0 | 5.249 | 4.621 | 40.269 | FAIL |
| T1 | day | 30 | 6.373 | 5.986 | 40.269 | FAIL |
| T1 | day | 60 | 8.277 | 8.206 | 42.489 | FAIL |
| T1 | night | 0 | 4.720 | 4.017 | 37.703 | FAIL |
| T1 | night | 30 | 5.847 | 5.290 | 38.034 | FAIL |
| T1 | night | 60 | 7.322 | 6.970 | 38.051 | FAIL |
| T1 | wet | 0 | 5.345 | 4.720 | 40.269 | FAIL |
| T1 | wet | 30 | 6.516 | 6.101 | 40.269 | FAIL |
| T1 | wet | 60 | 8.279 | 8.178 | 40.269 | FAIL |

Ablation day0/day60 tách riêng. Ground control bỏ cả màu/band đã nằm trong bitmap và live ground overrides; roof control chỉ đổi material UID/tint sang tường. 64/64 building/profile roof checks giữ nguyên positions/normals/UV/AO/kitBld/index, kể cả gable ends và terrace. Raw: `ablations-final/ground/`, `roof-ablation-final/`. Các ảnh ablation thử trước khi giữ nguyên roof buffers được lưu riêng, không dùng cho bảng cuối.

| Profile | Góc | Đủ màu mean / p95 | Bỏ ground mean / p95 | Roof-as-wall mean / p95 |
| --- | --- | --- | --- | --- |
| T3 | 0 | 3.880 / 34.564 | 8.914 / 39.547 | 6.446 / 35.796 |
| T3 | 60 | 5.405 / 38.764 | 6.730 / 39.716 | 8.018 / 38.764 |
| T2 | 0 | 4.003 / 34.945 | 9.221 / 39.572 | 6.508 / 36.069 |
| T2 | 60 | 5.747 / 39.147 | 7.232 / 39.738 | 8.534 / 39.923 |
| T2M | 0 | 3.420 / 24.532 | 9.308 / 39.595 | 5.922 / 35.796 |
| T2M | 60 | 6.791 / 42.109 | 9.311 / 40.462 | 9.451 / 42.109 |
| T1 | 0 | 4.621 / 40.269 | 10.134 / 39.856 | 7.171 / 40.269 |
| T1 | 60 | 8.206 / 42.489 | 11.312 / 40.269 | 10.187 / 42.489 |

Flat card dùng thật hai material paths với sRGB render target: untinted rustic và tinted `XD5/wall_plaster_rough_a`, paint `#a27357`. Đây là control riêng; không thay thế street.

| Profile | Control | day0 mean / p95 | day60 mean / p95 |
| --- | --- | --- | --- |
| T3 | untinted | 0.5801 / 0.8533 | 0.5767 / 0.8688 |
| T3 | tinted | 0.4673 / 0.7898 | 0.4716 / 0.7898 |
| T2 | untinted | 0.5801 / 0.8533 | 0.5767 / 0.8688 |
| T2 | tinted | 0.4673 / 0.7898 | 0.4716 / 0.7898 |
| T2M | untinted | 0.5896 / 0.8860 | 0.5887 / 0.8870 |
| T2M | tinted | 0.4643 / 0.7898 | 0.4658 / 0.7898 |
| T1 | untinted | 0.4892 / 0.8889 | 0.4696 / 0.8889 |
| T1 | tinted | 0.2702 / 0.7898 | 0.2708 / 0.7898 |

| Profile | Mean min–max / đạt | Nguyên nhân còn lại |
| --- | --- | --- |
| T3 | 3.502–5.405 / 0/9 | Mép roof/terrace, inward shell và reveal/trim/shopfront nhô khác hình học card phẳng; tint control đạt. |
| T2 | 3.581–5.747 / 0/9 | Cùng nhóm silhouette/occlusion; projecting sign/awning và representative cell không giữ mọi giao nhau ở góc xiên. |
| T2M | 2.858–6.791 / 1/9 | Camera gần hơn và không có parallax theo contract; roof/awning/balcony/reveal thiếu chiều sâu thật. Tint/sRGB không giải thích phần lỗi lớn. |
| T1 | 4.017–8.206 / 0/9 | Camera near25m, bỏ normal/parallax; heat lớn ở steps, awning, projecting trim và viền cửa. Finite-resolution band/representative crop không tái tạo silhouette. |

Các ablation không cộng tuyến tính thành phần trăm nguyên nhân. Cả bốn profile chưa đạt toàn bộ mean≤3. Đã xem contact/heat cuối, gồm `probe-final/T1_day_0_contact.png`; vùng lỗi không bị loại khỏi phép đo.

Probe cuối được chạy mới trên đúng source sau isolation/T0 fixes (`probe-current-source/`); giữ probe trước ở `probe-final/`. Đối chiếu mean/p95 PASS, toàn night metadata PASS, programs PASS (`probe-source-final-comparison.json`). Đây là equality giữa hai lượt, không đổi verdict acceptance của colour/night.

## 2. Shopfront và balcony

Awning được bake thành row riêng lấy đúng colour/bounds LOD0. Rail tối đúng một hàng pixel trong cell. Interior dùng `KIT_RENDER.interiorDark=#808182`: màu thực của LOD0 là xám gần trung tính, dù đề gọi là warm grey. Giữ opaque closure/occluders trước khi paint emit.

| Chi tiết | Rows trong64 records | Rows có pixel paint | Pixel paint |
| --- | --- | --- | --- |
| interior | 46 | 18 | 3242 |
| awning | 36 | 36 | 103426 |
| rail | 81 | 28 | 2877 |

| Crop (before trái / after phải) | RGB đích | Pixel khớp / đổi |
| --- | --- | --- |
| awning.png | 143/166/181 | 4930 / 322 |
| rail.png | 108/109/110 | 304 / 304 |
| interior.png | 128/129/130 | 258 / 0 |

Crops ở `detail-crops-final/` đã kiểm ảnh. Awning mẫu:322 pixel đổi thành143/166/181; rail:304 pixel từ128/129/130 xuống108/109/110. Slit interior mẫu trong supplied base đã là128/129/130,258 pixel giữ đúng đích,0 đổi; không báo giả một chuyển đổi black→grey. Surrounding closure panels trong crop thay đổi theo canonical bake tint. Row counts có records của các surface giao nhau; inventory theo instance45/208/60 là quần thể khác.

## 3. Visible night lit set

LOD0 ID pass cũ discard pane không sáng/không đếm, mặc dù material thật vẫn ghi depth. Sửa QA ghi ID0 và giữ occlusion, giữ nguyên occupancy/hash/mask/tolerance; browser regression visible12958049 / blocked0 PASS. Baseline được chạy với đúng sửa instrumentation qua external page substitution, source base không đổi (`id-pass-correction.json`, `base-idfix-runner.mjs`). Các raw ID cũ được giữ; không so số cũ với số mới mà không nêu thay đổi phép đo.

| Profile | Góc | L0 / L1 | Thiếu IDs | Thừa IDs | max dx / dy cell | Set / toàn gate |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 0 | 27 / 27 | — | — | 0.186 / 0.161 | PASS / PASS |
| T3 | 30 | 22 / 25 | — | 213585,5040119,6517511 | 0.167 / 0.215 | FAIL / FAIL |
| T3 | 60 | 24 / 27 | — | 4445641,4605973,5040119 | 0.500 / 0.273 | FAIL / FAIL |
| T2 | 0 | 27 / 27 | — | — | 0.300 / 0.212 | PASS / PASS |
| T2 | 30 | 23 / 26 | — | 4605973,5040119,6517511 | 0.262 / 0.400 | FAIL / FAIL |
| T2 | 60 | 23 / 25 | — | 4445641,16243371 | 2.526 / 0.250 | FAIL / FAIL |
| T2M | 0 | 24 / 24 | — | — | 0.068 / 0.090 | PASS / PASS |
| T2M | 30 | 23 / 25 | — | 5040119,6517511 | 0.500 / 0.201 | FAIL / FAIL |
| T2M | 60 | 21 / 21 | — | — | 2.361 / 0.129 | PASS / FAIL |
| T1 | 0 | 21 / 21 | 9349441 | 3370013 | 0.049 / 0.082 | FAIL / FAIL |
| T1 | 30 | 23 / 28 | — | 4072163,5040119,6517511,11606329,16243371 | 0.154 / 0.226 | FAIL / FAIL |
| T1 | 60 | 17 / 17 | — | — | 0.265 / 0.077 | PASS / PASS |

Baseline sau sửa ID instrumentation: 0/12 toàn gate; candidate: 4/12 toàn gate, 5/12 chỉ set equality. Gate centroid vẫn là≤1cell; dù chỉ1pixel missing/extra cũng FAIL. Test Chromium bật explicit: 1 pass / 1 fail, 70.57s (`night-test-final.tap`). Default whole suite đánh ENV skip cho browser test; skip không phải bằng chứng visible pass.

| ID / card source | Rect/cell và nguyên nhân |
| --- | --- |
| 5040119,6517511 / rb:54452:-130:2020 | Rear-step edge0: floor2/bay1 và floor1/bay1. Canonical inward foreground walls che trong LOD0; LOD1 thiếu inward occluder. |
| 11606329,16243371 / rb:54452:-130:2020 | Rear-step edge0: floor1/bay0 và floor2/bay0. Foreground occluders gồm rb:7593:78:1758, rb:3629:122:1685 và rb:28723:263:1663. |
| 4445641 / rb:54452:-130:2020 | Rear-step upper edge0 floor3 bay1; roof/inner-shell projection khác ở60°. |
| 4072163 / rb:54452:-130:2020 | Ground shop0 edge0, display32/56; lộ dưới/qua shell và projecting parts ở T1/30°. |
| 3370013 / rb:42563:-74:2048 | Edge0/3 floor3 bay0; roof underside của rb:35968:7:1705 chặn trong LOD0. |
| 9349441 / rb:63027:112:1846 | Edge2 floor0 bay0, sign/edge slit1pixel rộng ở T1/0°, nằm ngoài coverage của card. |
| 4605973 / rb:61133:172:1669 | Edge2 display192, depth≈.01m; một pixel sau trim, phụ thuộc tie1–2mm. |
| 213585 / rb:35968:7:1705 | Edge2 shop1/display và edge3 ground bay1 dùng cùng identity; sign/awning overlap và occlusion làm centroid/set sai theo góc. |

Các rect nguồn của missing/extra IDs dưới đây được lấy trực tiếp từ trace, không chọn một đại diện để giấu nhiều display plane có chung identity. Rect là [u,v,w,h] theo face; fullRect giữ nguyên cell trước clipping. Bảng làm tròn6 chữ số, raw giữ đủ precision.

| ID / source key | Building | Profile/góc | Edge / floor / bay | rect → fullRect | Depth / face m |
| --- | --- | --- | --- | --- | --- |
| 213585 / 3:0:1:window_small:window_small:0:0 | rb:35968:7:1705 | T3/30° | 3 / 0 / 1 | [0.699065,0.085714,0.101868,0.076190] → [0.699065,0.085714,0.101868,0.076190] | -0.120001 / 0.000000 |
| 213585 / display:108 | rb:35968:7:1705 | T3/30° | 2 / 0 / 1 | [0.528037,0.360000,0.443925,0.101286] → [0.528037,0.360000,0.443925,0.101286] | 1.086005 / 0.000000 |
| 213585 / display:124 | rb:35968:7:1705 | T3/30° | 2 / 0 / 1 | [0.531153,0.281524,0.093458,0.003810] → [0.531153,0.281524,0.093458,0.003810] | 0.200001 / 0.000000 |
| 213585 / display:148 | rb:35968:7:1705 | T3/30° | 2 / 0 / 1 | [0.875390,0.281524,0.093458,0.003810] → [0.875390,0.281524,0.093458,0.003810] | 0.199997 / 0.000000 |
| 213585 / shop:1:interior:0:0 | rb:35968:7:1705 | T3/30° | 2 / 0 / 1 | [0.515576,0.000000,0.468847,0.294857] → [0.515576,0.000000,0.468847,0.294857] | -0.400002 / 0.000000 |
| 3370013 / 0:3:0:balc_door:balc_door:0:0 | rb:42563:-74:2048 | T1/0° | 0 / 3 / 0 | [0.246834,0.763285,0.506332,0.188406] → [0.246834,0.763285,0.506332,0.188406] | 0.000000 / 0.000000 |
| 3370013 / 3:3:0:balc_door:balc_door:0:0 | rb:42563:-74:2048 | T1/0° | 3 / 3 / 0 | [0.072549,0.763285,0.188235,0.188406] → [0.072549,0.763285,0.188235,0.188406] | 0.000000 / 0.000000 |
| 3370013 / display:20 | rb:42563:-74:2048 | T1/0° | 3 / 3 / 0 | [0.000000,0.763285,0.333333,0.076087] → [0.000000,0.763285,0.333333,0.076087] | 1.099997 / 0.000000 |
| 3370013 / display:8 | rb:42563:-74:2048 | T1/0° | 0 / 3 / 0 | [0.000001,0.763285,0.999999,0.076087] → [0.000001,0.763285,1.000000,0.076087] | 1.100002 / 0.000000 |
| 4072163 / display:32 | rb:54452:-130:2020 | T1/30° | 0 / 0 / 0 | [0.047245,0.245362,0.094488,0.002899] → [0.047245,0.245362,0.094488,0.002899] | 0.200003 / 0.000000 |
| 4072163 / display:56 | rb:54452:-130:2020 | T1/30° | 0 / 0 / 0 | [0.358269,0.245362,0.094488,0.002899] → [0.358269,0.245362,0.094488,0.002899] | 0.200003 / 0.000000 |
| 4072163 / rear-step:base:shop:0:interior:0:0 | rb:54452:-130:2020 | T1/30° | 0 / 0 / 0 | [0.031495,0.000000,0.437009,0.255507] → [0.031495,0.000000,0.437009,0.255507] | -0.450002 / 0.000000 |
| 4445641 / rear-step:upper:0:0:1:shopfront:shopfront:0:0 | rb:54452:-130:2020 | T3/60°, T2/60° | 0 / 3 / 1 | [0.531497,0.765700,0.397278,0.224638] → [0.531497,0.765700,0.397278,0.224638] | -0.200000 / 0.000000 |
| 4605973 / display:192 | rb:61133:172:1669 | T3/60°, T2/30° | 2 / 0 / 0 | [0.484704,0.344762,0.030593,0.015238] → [0.484704,0.344762,0.030593,0.015238] | 0.010000 / 0.000000 |
| 5040119 / display:12 | rb:54452:-130:2020 | T3/30°, T3/60°, T2/30°, T2M/30°, T1/30° | 0 / 2 / 1 | [0.500001,0.531401,0.499999,0.076087] → [0.500001,0.531401,0.500000,0.076087] | 1.100002 / 0.000000 |
| 5040119 / rear-step:base:0:2:1:balc_door:balc_door:0:0 | rb:54452:-130:2020 | T3/30°, T3/60°, T2/30°, T2M/30° | 0 / 2 / 1 | [0.561024,0.531401,0.377952,0.188406] → [0.561024,0.531401,0.377952,0.188406] | -0.149999 / 0.000000 |
| 5040119 / rear-step:base:0:2:1:balc_door:balc_door:0:0 | rb:54452:-130:2020 | T1/30° | 0 / 2 / 1 | [0.561024,0.531401,0.377952,0.188406] → [0.561024,0.531401,0.377952,0.188406] | 0.000000 / 0.000000 |
| 6517511 / display:8 | rb:54452:-130:2020 | T3/30°, T2/30°, T2M/30°, T1/30° | 0 / 1 / 1 | [0.500001,0.297101,0.499999,0.076087] → [0.500001,0.297101,0.500000,0.076087] | 1.100002 / 0.000000 |
| 6517511 / rear-step:base:0:1:1:window_single:window_single:0:0 | rb:54452:-130:2020 | T3/30°, T2/30°, T2M/30° | 0 / 1 / 1 | [0.639763,0.362319,0.220473,0.115942] → [0.639763,0.362319,0.220473,0.115942] | -0.120001 / 0.000000 |
| 6517511 / rear-step:base:0:1:1:window_single:window_single:0:0 | rb:54452:-130:2020 | T1/30° | 0 / 1 / 1 | [0.639764,0.362319,0.220473,0.115942] → [0.639764,0.362319,0.220473,0.115942] | 0.000000 / 0.000000 |
| 9349441 / display:0 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.053934,0.568056,0.892131,0.160135] → [0.053934,0.568056,0.892131,0.160135] | 0.930998 / 0.000000 |
| 9349441 / display:112 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.056772,0.446389,0.170320,0.005556] → [0.056772,0.446389,0.170320,0.005556] | 0.199996 / 0.000000 |
| 9349441 / display:136 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.772905,0.446389,0.170320,0.005556] → [0.772905,0.446389,0.170320,0.005556] | 0.199997 / 0.000000 |
| 9349441 / display:28 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.036902,0.559375,0.926195,0.003472] → [0.036902,0.559375,0.926195,0.003472] | 0.952499 / 0.000000 |
| 9349441 / display:4 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.036902,0.733399,0.926195,0.003472] → [0.036902,0.733399,0.926195,0.003472] | 0.952499 / 0.000000 |
| 9349441 / display:52 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.036192,0.562500,0.007098,0.171246] → [0.036192,0.562500,0.007098,0.171246] | 0.952499 / 0.000000 |
| 9349441 / display:76 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.956709,0.562500,0.007098,0.171246] → [0.956709,0.562500,0.007098,0.171246] | 0.952499 / 0.000000 |
| 9349441 / rear-step:base:shop:0:interior:0:0 | rb:63027:112:1846 | T1/0° | 2 / 0 / 0 | [0.028386,0.000000,0.943227,0.465833] → [0.028386,0.000000,0.943227,0.465833] | -0.400002 / 0.000000 |
| 11606329 / display:0 | rb:54452:-130:2020 | T1/30° | 0 / 1 / 0 | [0.000001,0.297101,0.500000,0.076087] → [0.000001,0.297101,0.500000,0.076087] | 1.100002 / 0.000000 |
| 11606329 / rear-step:base:0:1:0:window_single:window_single:0:0 | rb:54452:-130:2020 | T1/30° | 0 / 1 / 0 | [0.139764,0.362319,0.220473,0.115942] → [0.139764,0.362319,0.220473,0.115942] | 0.000000 / 0.000000 |
| 16243371 / display:4 | rb:54452:-130:2020 | T2/60°, T1/30° | 0 / 2 / 0 | [0.000001,0.531401,0.500000,0.076087] → [0.000001,0.531401,0.500000,0.076087] | 1.100002 / 0.000000 |
| 16243371 / rear-step:base:0:2:0:balc_door:balc_door:0:0 | rb:54452:-130:2020 | T2/60° | 0 / 2 / 0 | [0.061024,0.531401,0.377952,0.188406] → [0.061024,0.531401,0.377952,0.188406] | -0.149999 / 0.000000 |
| 16243371 / rear-step:base:0:2:0:balc_door:balc_door:0:0 | rb:54452:-130:2020 | T1/30° | 0 / 2 / 0 | [0.061024,0.531401,0.377952,0.188406] → [0.061024,0.531401,0.377952,0.188406] | 0.000000 / 0.000000 |

Exact fullRect/rect, edge/floor/bay, source keys, depth và candidate occluders ở `probe-current-source/probe.json` nightCells.trace; ID PNGs đi cùng. CPU traces/geometry ở `night-ray-causes.json`, `night-ray-lod1-causes.json`, `occluder-inputs.json`. Hai sign/metal cases có tie GPU1–2mm không được CPU ray chứng minh hoàn toàn. Không lọc các case này.

Per-family fixtures giữ fullRect của edge cell, canonical emit position và depth; street test so16 core buildings×4 profile×5 giờ với full LOD0 upload. Hash GLSL50000/0 mismatch; uint32 hash10000/0; LOD2 rows6144/0. Thử DoubleSide và inner-panel metadata không tái tạo đủ physical edge/roof coverage, gây thêm leaks/centroid failures; đã loại khỏi candidate, giữ source và raw ở `rejected-inner-final/`, `inner-probe/`, `inner-backface/`.

## 4. Core geometry

Merge các roof faces coplanar loại tessellation thừa nhưng giữ concave boundaries, party clipping và canonical roof form/material. Chưa triển khai được hull+roof-prism giữ các parity đó trên toàn core. Contract whole-house không cho phép đổi ceiling16 thành per-edge; mọi ngoại lệ tiếp tục FAIL.

| Profile | Core tube_old | Vượt16 | Max trước / sau | Đủ core coverage |
| --- | --- | --- | --- | --- |
| T3 | 19983 | 6735 | 285 / 246 | PASS |
| T2 | 19983 | 6735 | 285 / 246 | PASS |
| T2M | 19983 | 6735 | 285 / 246 | PASS |
| T1 | 19983 | 6735 | 285 / 246 | PASS |
| T0 | 19983 | 6075 | 281 / 238 | PASS |

| Profile | Nhóm mái | Core count | Vượt16 | Max |
| --- | --- | --- | --- | --- |
| T3 | flat | 9367 | 895 | 128 |
| T3 | gable | 4351 | 4284 | 86 |
| T3 | shed | 3626 | 877 | 93 |
| T3 | hip_tile | 2639 | 679 | 246 |
| T0 | flat | 9367 | 399 | 122 |
| T0 | gable | 4351 | 4284 | 80 |
| T0 | shed | 3626 | 761 | 93 |
| T0 | hip_tile | 2639 | 631 | 238 |

Không chỉ footprint lõm/nhiều cạnh: T3 có4.809/17.220 footprint4 cạnh vượt16;4.284/4.351 nhà mái gable vượt16 và2.065/2.630 nhà có rear-step được cấu hình vượt16. Đây là các nhóm giao nhau, không cộng thành nguyên nhân độc lập. Counts theo footprint/roof/rear-step ở `core-tube-causes.json` dùng đúng19.983 core entries, không lấy mẫu toàn plan. T2/T2M/T1 có cùng count/max cuối như T3; T0 được báo riêng.

| Family | Core count | T3 mean / max | T2 mean / max | T2M mean / max | T1 mean / max | T0 mean / max |
| --- | --- | --- | --- | --- | --- | --- |
| civic | 269 | 236.16 / 7298 | 236.16 / 7298 | 234.34 / 7298 | 35.63 / 180 | 27.06 / 180 |
| collective_old | 218 | 15.46 / 82 | 15.46 / 82 | 15.46 / 82 | 15.46 / 82 | 15.05 / 82 |
| f12_roadside | 55 | 389.27 / 2708 | 389.27 / 2708 | 389.27 / 2708 | 389.27 / 2708 | 389.27 / 2708 |
| fr_shop | 562 | 20.21 / 185 | 20.21 / 185 | 20.21 / 185 | 20.21 / 185 | 17.78 / 165 |
| fr_villa | 206 | 68.44 / 254 | 68.44 / 254 | 68.44 / 254 | 68.44 / 254 | 68.44 / 254 |
| highrise_new | 24 | 29.83 / 122 | 29.83 / 122 | 29.83 / 122 | 29.83 / 122 | 20.58 / 108 |
| market | 6 | 17.50 / 24 | 17.50 / 24 | 17.50 / 24 | 17.50 / 24 | 16.17 / 22 |
| port_warehouse | 308 | 21.73 / 103 | 21.73 / 103 | 21.73 / 103 | 21.73 / 103 | 21.54 / 103 |
| temple | 16 | 17.94 / 80 | 17.94 / 80 | 17.94 / 80 | 17.94 / 80 | 17.94 / 80 |
| tube_90s | 15847 | 18.12 / 234 | 18.12 / 234 | 18.12 / 234 | 18.12 / 234 | 15.68 / 226 |
| tube_new | 1918 | 23.64 / 192 | 23.64 / 192 | 23.64 / 192 | 23.64 / 192 | 20.47 / 218 |
| tube_old | 19983 | 16.49 / 246 | 16.49 / 246 | 16.49 / 246 | 16.49 / 246 | 15.77 / 238 |

Coverage test kiểm mọi expected ID/family, chunk-triangle sum và roof form trên đúng build-radius population của kit_cost, không chỉ fixture; không gán ceiling16 cho family khác. Tập whole-plan audit22.267 tube_old /7.459 over16 lớn hơn tập core cost19.983, không trộn mẫu. Raw failures theo ID ở `core-lod1-<profile>.json`; `trianglePass:false` không bị đổi tên thành coverage PASS.

Audit phát hiện 19 construction sites T0 có0 tris, đều tái hiện trên supplied base (`core-empty-baseline.json`). Site/petrol không dùng generic wall cards, còn LOD0 T0 trả assembly rỗng. LOD1 nay lấy minimum assembly T1 chỉ cho hai subkit đó, rồi encode theo T0; giữ cleared/foundation không có mái giả. Regression so positions/normals/index với T1 cho petrol và cả5 construction stages: 1/1 PASS. T0 cost được đo lại sau sửa; coverage cuối giữ mọi ID và báo số empty theo family, không loại19 trường hợp khỏi mẫu.

## 5. Calls, triangles, programs

`mergeLod1Cells` gom typed buffers thật theo material/cell, remap gfxMat/face/param groups và giữ kitBld. Mỗi face chỉ bind array thực dùng; tối đa4 cặp array mỗi group. QA upload và cost dùng cùng grouping. Các giá trị sau là model submit/cull/geometry; GL/model đối chiếu chức năng đều PASS, không phải đo hiệu năng GPU. Calls trước lấy từ XB2bcFU/the supplied review, không nhận là một full-core baseline cost chạy lại trong lượt này.

| Profile | Calls trước → cuối / limit | Main / shadow | Worst tris / limit | View |
| --- | --- | --- | --- | --- |
| T3 | 593 → 416 / 227.5 | 280 / 136 | 787149 / 2100000 | game_3 (upper bound) |
| T2 | 582 → 406 / 175.0 | 188 / 218 | 704074 / 1400000 | game_6 (upper bound) |
| T2M | 323 → 241 / 91.0 | 198 / 43 | 565193 / 630000 | game_3 (upper bound) |
| T1 | 254 → 184 / 63.0 | 184 / 0 | 511973 / 350000 | game_3 (upper bound) |
| T0 | 200 → 153 / 120.0 | 153 / 0 | 497754 / 400000 | game_6 (upper bound) |

| Profile | LOD1 calls / shadow | LOD2 calls | Programs / limit | Sau warm |
| --- | --- | --- | --- | --- |
| T3 | 215 / 112 | 51 | 11 / 12 | 0 |
| T2 | 134 / 200 | 43 | 11 / 12 | 0 |
| T2M | 137 / 35 | 51 | 11 / 8 | 0 |
| T1 | 124 / 0 | 51 | 8 / 6 | 0 |
| T0 | 110 / 0 | 43 | 7 / 4 | 0 |

Depth key nay độc lập colour chunk hash vì depth shader không đọc chunks đó; source/key equality test đạt. Tuy vậy, base XB3 không export một depth/fade factory tương thích: stock MeshDepthMaterial không có kitFade discard. Chưa reuse được stock program; đổi cache-key không được tính là reuse. Cần factory depth/fade chung do owner tích hợp rồi đo lại programs; không bỏ fade để làm đẹp số. T2M/T1/T0 vẫn vượt program limit.

| Profile | LOD1 radius m | Cell m | Max calls | Max tris | Fits |
| --- | --- | --- | --- | --- | --- |
| T3 | 225 | 450 | 348 | 757320 | FAIL |
| T3 | 90 | 450 | 89 | 749821 | PASS |
| T3 | 450 | 300 | 595 | 787149 | — |
| T3 | 450 | 450 | 416 | 787149 | — |
| T2 | 200 | 450 | 383 | 682017 | FAIL |
| T2 | 70 | 450 | 72 | 667940 | PASS |
| T2 | 400 | 300 | 544 | 704074 | — |
| T2 | 400 | 450 | 406 | 704074 | — |
| T2M | 150 | 450 | 214 | 550472 | FAIL |
| T2M | 40 | 450 | 69 | 547711 | PASS |
| T2M | 300 | 300 | 326 | 565193 | — |
| T2M | 300 | 450 | 241 | 565193 | — |
| T1 | 125 | 450 | 158 | 507787 | FAIL |
| T1 | 25 | 450 | 60 | 506383 | FAIL |
| T1 | 250 | 300 | 241 | 511973 | — |
| T1 | 250 | 450 | 184 | 511973 | — |
| T0 | 90 | 450 | 126 | 496194 | FAIL |
| T0 | 0 | 450 | 51 | 495659 | FAIL |
| T0 | 180 | 300 | 183 | 497754 | — |
| T0 | 180 | 450 | 153 | 497754 | — |

Các radius/cell options chỉ là lựa chọn cho owner, chưa áp vào game hoặc budget. T1/T0 có thể còn vượt triangle limit cả khi giảm mạnh LOD1 radius vì lượng LOD2 toàn core; cần simplification LOD2/roof hoặc radius hiển thị do owner quyết định và đo lại. T0 combined gate đã kiểm total-scene ceiling dù SHARES không có T0; đường LOD0 riêng giữ nguyên và có regression.

Cost giữ SHA nguồn lúc khởi động. Sau checkpoint `cost-final-ready.json`, chỉ sửa assembly guard cho T0 roadside; T0 được đo lại, bản trước giữ tên `cost-T0-before-roadside-*`. T3/T2/T2M/T1 giữ số đo gốc: audit exact full-source transformation chứng minh guard luôn trả profile gốc với mọi input ở bốn profile đó. Mọi set/layer metadata, coverage và profile allocations của cả3 catalogue nguồn bằng bản cuối; sampleBake files/source records khác không được cost model đọc. Sửa ok-gate T0 cũng tương đương trên4 profile có SHARES. `cost-source-equivalence-final.json` giữ từng SHA gốc, snapshot và khác biệt được chấp nhận; không nhận là cả5 profile đã build bằng SHA cuối.

Một orchestrator được nối từ lượt trước biến mất giữa T2M mà không ghi summary; cgroup không có OOM event. Log cũ và cách restart serial ở `cost-recovery-note.json`; không gán nguyên nhân chưa xác minh.

## 6. Catalogue, bakes và regression

Runbook nói rõ consumer nhận full catalogue sau `await expandCardCatalog`; regenerate cards_data.js chỉ qua tool. Header và mọi chữ ký công khai yêu cầu giữ đều bằng base. Hai CLI runs từ bakeA byte-equal, module 56351 byte (base 56283),108 sets/4.989 layers. Cả năm profile: fallback327.680 byte/10 arrays và4.989 địa chỉ bằng base; unpublished fallback không phải full resident-memory pass. Planner vẫn exit2 vì resident budget, publication vẫn false.

| Bake | Cards / PNG / KTX2 | X0e / thêm | Flat mismatch | Boundary mismatch |
| --- | --- | --- | --- | --- |
| Base mới | 64 / 128 / 52 | 52 / 52 | xem raw | xem raw |
| A | 64 / 128 / 52 | 52 / 52 | 0 | 5740 |
| B | 64 / 128 / 52 | 52 / 52 | 0 | 5740 |

A/B:128/128 PNG và52/52 KTX2 byte-equal; mỗi raster render lặp PNG, mỗi encoder encode lặp KTX2. X0e verifier/tolerance và density không đổi. 5.740 boundary-code mismatches vẫn được giữ; gate flat-interior mismatch=0 không có nghĩa toàn alpha boundary bằng nhau. Bakes dùng sample token-substitution manifest, chưa phải full-art/full-core bake. Source-manifest khớp manifest rỗng: PASS.

A hồi phục bằng kiểm lại hash128 PNG và chỉ reuse encode đã có proof deterministic; một encoder watchdog180s hết hạn dưới tải, evidence-only retry nâng600s. B dùng fresh Chrome/readbacks và child encoders mới. Snapshot audit xác minh SHA đã ghi và byte-equal toàn thân window.runBake/bakeSample so source cuối (`bake-source-equivalence.json`); không thay các SHA cũ bằng SHA cuối. Top-level generated sources dùng source hiện tại; sampleBake.sources giữ nguồn bake thật.

| Kiểm | Tests / pass / fail / skip / todo | Thời gian s |
| --- | --- | --- |
| Base targeted đầu | 68 / 68 / 0 / 0 / 0 | 40.17 |
| Targeted cuối | 99 / 93 / 0 / 6 / 0 | 79.78 |
| Full-core explicit | 6 / 6 / 0 / 0 / 0 | 15.35 |
| Whole base | 2683 / 2561 / 16 / 105 / 1 | 1281.42 |
| Whole candidate đầu | 2713 / 2584 / 17 / 111 / 1 | 963.34 |
| Whole candidate | 2714 / 2586 / 16 / 111 / 1 | 677.18 |
| Visible explicit | 2 / 1 / 1 / 0 / 0 | 70.57 |

Whole-suite new failure names: 0. Default ENV skips của full-core/browser được chạy explicit ở trên; không đổi thành pass trong số whole suite. Lượt baseline archive không có Git gây lỗi nhân tạo, giữ `suite-base.tap` nhưng không dùng để so cuối. `/work/base` có external-only Git metadata trỏ đúng supplied snapshot/index để tests dùng Git có cùng điều kiện; không đổi source base và không hỏi ancestry.

Whole candidate đầu có một failure mới: XB3 isolation vì static import helper màu ở card_details.js. Đã dùng cùng URL-import convention như XB2a, không sửa guard/allowlist. Isolation/details/encoding replay 5/5 PASS; catalogue sinh lại bằng tool, audit exact import transformation giữ toàn bộ thân bake helper. Log đầu giữ nguyên ở `suite-candidate-initial.tap`; whole candidate cuối chạy lại sau sửa.

| Failure name base/candidate |
| --- |
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract — base FAIL / candidate FAIL |
| all shipped VI/EN keys and text are complete and intact — base FAIL / candidate FAIL |
| E10 every pinned Git, host or box input declares its environment contract — base FAIL / candidate FAIL |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base — base FAIL / candidate FAIL |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích — base FAIL / candidate FAIL |
| E3c1 REQUIRES verified against saved immutable BASE — base FAIL / candidate FAIL |
| E3c1 Provides plus shapesContain — base FAIL / candidate FAIL |
| E3c1 sink step placement/exclusions/padding/report; shops reason list unchanged — base FAIL / candidate FAIL |
| E3c1 gate gap coverage remains passing — base FAIL / candidate FAIL |
| E3c1 unconditional creation / real queue / direct flush-delete / collider loop identical — base FAIL / candidate FAIL |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures — base FAIL / candidate FAIL |
| X0a all static shader targets exist — base FAIL / candidate FAIL |
| XB2a static isolation: no game consumer, pure workers, brands and allowlist — base FAIL / candidate FAIL |
| every J11 CSS rule excludes the desktop HUD — base FAIL / candidate FAIL |
| two generator runs produce byte-identical checked-in outputs — base FAIL / candidate FAIL |
| frame annotations reject allocation syntax; blank river and lazy byte budget — base FAIL / candidate FAIL |

Commands:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2b_*.test.mjs
XB2B_CORE_COST_DIR=/work/evidence/xb2bcfufu node --import ./tests/net/register.mjs --test tests/gfx_xb2b_core_coverage.test.mjs
XB2B_STREET_NIGHT_OUT=/work/evidence/xb2bcfufu/night-test-final XB2B_STREET_CATALOG=/work/evidence/xb2bcfufu/bake-a/catalog.json node --import ./tests/net/register.mjs --test tests/gfx_xb2b_street_night.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
node tools/qa/gfx/xb2bcfufu_report.mjs --evidence /work/evidence/xb2bcfufu --out docs/XB2bcFUFU_REPORT.md
```

Water output:

```text
Cửa sông Cấm: TỚI ĐƯỢC ✓
Bến Nghiêng Đồ Sơn: TỚI ĐƯỢC ✓
Hòn Dấu: TỚI ĐƯỢC ✓
Bến Cát Bà: TỚI ĐƯỢC ✓
Vịnh Lan Hạ: TỚI ĐƯỢC ✓
đã ghi water_debug.png 1373 x 790
```

Path/budget/header/signature/game-import audit PASS (`path-audit-final.json`):0 game importers, budget byte-equal, không binary/assets mới, không forbidden-path/symlink changes. Browser errors: pageErrors=0, shaderErrors=0, glErrors=0, requestFailures=0, httpErrors=0, consoleErrors=0.

Left-over list:

- 35/36 street colour rows vẫn mean>3; cần giải geometry/silhouette/representative projection trên mọi profile.
- Visible night còn missing/extra hoặc centroid failures như bảng; canonical inward walls, roof undersides và projecting/sub-pixel trim chưa được LOD1 biểu diễn đủ.
- Core tube_old vẫn vượt whole-building16 triangles:6.735/19.983 ởT3/T2/T2M/T1 và6.075/19.983 ởT0; hull+roof-prism giữ party/roof parity chưa hoàn tất.
- Calls/tris còn vượt ở các profile trong bảng; radius options chỉ là handoff. T2M/T1/T0 programs còn quá base; stock XB3 depth reuse chưa đạt.
- Full-art/full-core bake, resident-memory publish gate và real-GPU review chưa được chứng nhận; published:false tiếp tục giữ.

STATUS: PARTIAL
