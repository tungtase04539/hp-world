# M2L2 — Biệt thự Bảo Đại, module thủ tục chưa đăng ký

Ngày: 2026-11-13. Nhánh riêng: `mac/M2L2`. Base ghim và HEAD trước sửa: `d05b30ab25d4f1cdb481c4381459d480289bbbba`. Mọi phép đối chiếu dùng SHA này, không dùng ref noibo cục bộ.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/M2L2` (E). Bản báo cáo tại E và bản trong repo được đồng bộ khi chốt. SHA-256 module: `02f79fdfe1c8e2cedb914ff668067a919528155c01b9fd0bdc8473d7512888a3`. SHA của các tệp bàn giao và commit được ghi trong `source_hashes.json` / `commit.txt` tại E.

## Kết quả bàn giao

Thêm `js/lm/ds_baodai.js`, regression tự nạp Node register, probe bốn TIER, probe import với counting stubs, cell adapter và checker overlay dùng một lần. Không đăng ký module, không thêm import từ bất kỳ tệp `js/**` nào khác. `lmTarget` / `lmBudget` tự mô tả hợp đồng cho M2.

Module chỉ nhập kit, dữ liệu mô tả được đóng băng sâu. Import không tạo canvas, material, geometry hay global. Hình học dùng sáu band kit: `stucco`, `tileFR`, `louvre`, `glass`, `stone`, `flat`; màu đỉnh theo D9/XD1. Không có ảnh, asset tải về, cây, đèn THREE hay callback riêng mỗi frame.

## Kích thước, nguồn và độ chắc chắn

| Hạng mục | Giá trị | Nguồn / độ chắc chắn |
|---|---|---|
| Vị trí | [11589, 18790] | D9 `ds_lm_baodai`, `osm_geometry` |
| Polygon | 9 điểm, kể cả điểm đóng; chép nguyên `footprintPolygon` | OSM way/693082808, `osm_geometry` |
| OBB tham khảo | 28,8 × 17,6 m | D9, `osm_geometry`, số làm tròn |
| OBB tính từ polygon | 28,5283 × 18,0765 m; tâm [11588.0844, 18789.9853] | Tính bằng `frameOBB`; polygon giữ quyền quyết định hình học |
| Mặt tiền | [0.9852118, -0.1713412] | Local +Z hướng đông, không dùng hint `facing.toSea` |
| Tầng hầm / tầng trên | 1,5 m / [4,2, 3,8] m | D9 §7.2, thiết kế |
| Mái hông / đua mái | 30° / 0,8 m; hai ống khói | D9 §7.2, thiết kế |
| Loggia | 5 vòm × 2 tầng | D9 §7.2, thiết kế; kiểm lỗ mở bằng ray vào hình học thật |
| Sân / lan can / cầu thang | 34 × 26 m / 0,95 m / rộng 6 m | D9 §7.2, thiết kế |
| Gian giữa | rộng 11 m = 5 × 2,2 m; nhô 1,2 m trước cánh | `design-M2L2`, ước lượng, chưa đo thực địa |
| Loggia sâu / thông thủy vòm | 2,4 m / 1,6 m | `design-M2L2`, ước lượng |
| Cửa cánh | rộng 1,1 m, cao [2,3, 2,0] m, nhịp 3 m; chớp xanh | `design-M2L2`, ước lượng |
| Tâm sân | tâm OBB + 3 m theo đông thế giới | `design-M2L2`, ước lượng |
| Đường cong | rộng 4 m, chỉ T2/T3 | `design-M2L2`, ước lượng; bám đất từng đỉnh |
| Màu | tường #E0C890, phào #E4DED0, chớp #3E6B4A | D9 §7.2 |
| Ngói | #A0583A | XD1 `roof.clay_tile.albedo_srgb.typ` |
| Legacy | vòng [11562, 18780, 17]; Group trong bán kính 0,05 m | EXTRAS/world.js, `legacy` |

`DIMS.polygon` giữ nguyên thứ tự và điểm đóng của D9. Tâm OBB lệch 0,916 m so với `pos`; polygon và khối collision không bị phóng thành hình chữ nhật. Các góc vát OSM được giữ bằng clipping khi dựng các cánh. Probe đo khoảng cách tâm kính của hai cửa mỗi cánh đông, ở cả hai tầng: 3 m; kiểm cả kích thước kính 1,1 × 2,3/2,0 m trên buffers thật.

## Ngân sách và LOD

| TIER | Tam giác module | Trần | Calls | Loggia | Chi tiết |
|---:|---:|---:|---:|---|---|
| 0 | 5.602 | 16.000 | 6/6 | 5 × 2 | lan can đặc; bỏ modillion, baluster, drive, globe |
| 1 | 5.602 | 16.000 | 6/6 | 5 × 2 | như T0 |
| 2 | 19.084 | 45.000 | 6/6 | 5 × 2 | baluster, modillion, drive, 4 globe; ít đoạn tròn hơn T3 |
| 3 | 19.268 | 45.000 | 6/6 | 5 × 2 | chi tiết đầy đủ trong phạm vi gói |

Hai lần dựng ở mỗi TIER có cùng SHA-256 của toàn bộ buffers. Không NaN/Infinity, normal hỏng hay đỉnh vượt polygon + 15 m. Hai solid: polygon nhà cao đến nóc mái và vòng sân cao 1,5 m. Không có plant pending. 42% cửa kính dùng nửa atlas sáng theo hash của kit. Sáu vỏ uplight và east wash ấm dùng kit night attribute; bốn globe chỉ ở T2/T3. Không tạo THREE lights.

## Bám địa hình

`yG = max(k.ground)` trên toàn bộ đỉnh polygon và tâm OBB. Gọi lại `k.frame` với y0 này, không dùng `baseAt` vốn kẹp về LAND_H + 0,6. Sàn tầng trệt và sân đều ở `yG + 1,5`; eave ở `yG + 9,5`. Chân váy xuống thấp hơn min đất lấy mẫu dọc mép sân 0,5 m. Cầu thang điều chỉnh số bậc và chiều dài theo đất tại chân.

| Địa hình | Min đất polygon + tâm | yG / max | Mặt sân | Đáy váy | Min đất mép sân |
|---|---:|---:|---:|---:|---:|
| Terrain thật | 33,84877 | 33,86346 | 35,36346 | 33,34595 | 33,84595 |
| Plateau LAND_H + 12 m | 14 | 14 | 15,5 | 13,5 | 14 |
| Dốc x 1:8 | 12,625 | 15,25 | 16,75 | 11,79548 | 12,29548 |
| Dốc z 1:8 | 12,125 | 15,875 | 17,375 | 11,12616 | 11,62616 |

Lưới kiểm 2 m trong sân không có đất vượt mặt sân − 0,05 m. Chân bậc thật và chân khai báo cách đất ≤ 0,3 m trong cả bốn trường hợp; chân trên terrain thật [11606.24692, 33.92278, 18786.82662]. Eave/nóc thật: 43,36346 / 48,69716 m. Bằng chứng đầy đủ: `tier_0.json` đến `tier_3.json`.

## Hợp đồng nối M2

1. M2 nạp module khi cờ riêng cho Đồ Sơn đã bật, gọi `makeCtx('baodai', mod.lmTarget, deps, scene)`; không cần LM/LM_POLY/LM_CENTROID mới. Build không dựa vào `k.centroid`.
2. Gọi `mod.build(k)` và flush các `pend.builders` để giữ mask east wash. Chỉ bỏ legacy sau khi build thành công: collider [11562, 18780, 17] và Group đúng vị trí legacy. Module này chỉ khai báo, không tự xóa scene/collider cũ.
3. M2 có thể nâng đồi bằng `groundHeightNoDeck`; build lấy datum mới rồi dựng lại toàn bộ sân, váy và bậc. Không hard-code cao độ 2,6 m hoặc 36 m.
4. Không thêm gói này vào LM_MODULES, LM_OPT_IN, LM_BUDGETS, LM_REPLACES hay TARGETS trong lần bàn giao này. Tổng core city giữ nguyên: 19 module, T3 281.874 / T1 125.141 tam giác; HVT được báo riêng. So checker base/candidate giống toàn bộ số, chỉ bỏ đường dẫn root và buildMs khi so.

## Gate và bằng chứng

- A0: CLAUDE.md, KNOWLEDGE.md phần hệ tọa độ/terrain/LMPROC/A10, D9 §1/§6/§7 và XD1 roof token đã đọc. `requires.json`: 14/14 điều kiện đúng trên base.
- A1: `census.txt` không có hit `ds_baodai|lmTarget|lmBudget` trong js/tools/tests trên base. Không cần sửa nguồn ngoài WRITE_SET.
- A2: `base-red.tap`: 0 đạt / 11 hỏng / 0 skip; test đầu lỗi đúng `M2L2 sea facade east component NaN`. `base-red-final.tap` tái hiện trên detached base. `final.tap` và `final_preload.tap`: 11 đạt / 0 hỏng / 0 skip.
- A3: `lmcheck/lm_check.json` xanh T3/T1 trong overlay dùng một lần, xóa trong finally. Overlay không đổi checker: thêm JSON vào đúng một anchor TARGETS và LM_BUDGETS. Base không có root package.json nên chỉ overlay có manifest ESM tối thiểu; copy nguyên `content/talent/group/catalog.js` để eager opera import không lỗi. `lm_check_parity.json`: core city giống base.
- A4: đủ 7 PNG, Apple M5 Ultra / ANGLE Metal, TIER adapter đúng, 0 console errors, 7 render calls (6 của villa + 1 ground preview), luma stddev 11,53–39,37. Đã xem từng PNG; ghi `visual_notes.md`. Đây là kiểm của tác tử, không phải owner approval.
- A5: `flagoff.txt`: registry/index/world/main/terrain/mapdata có Git blob hash trùng base; diff chỉ thêm các tệp được phép.
- A6: bộ regression chỉ định 81 đạt / 1 hỏng / 0 skip; A10 snapshot hỏng giống hệt trên detached base, xem `a10_base_env.json` và `base_a10.tap`, phân loại base/env. i18n và brand CI exit 0; module mới không có finding.
- Selector: `SELECTOR_FULL_SKIPPED` vì helper mới được 42–43 test quét, vượt ngưỡng 40. Giữ nguyên attachment và repo selector. `selector_targeted.mjs` ở E dùng API exported để lấy đúng dependency/name selection cho từng tệp, chỉ bỏ bước nâng thành FULL; đối chiếu số lượng với selectedBeforeFull. Chạy tuần tự với headless theo các test được chọn; không chạy full suite.
- A6 selector: 378/378 tệp được chọn đã chạy; không chạy full suite 1.661 tệp. Lượt đầu đạt giới hạn 2.400 s sau khi xong 143 tệp ngoài server. Lượt server tiếp theo xong 226 tệp, dừng đúng trước `test/v2_features.test.js`; 9 tệp còn lại đạt 41/0. Sau sửa nhịp cửa, chạy lại toàn bộ 135 tệp ngoài server không có lỗi base/env (1.678 đạt, 0 hỏng, 12 skip có sẵn) và 8 tệp base/env riêng. Các cửa sổ thời gian bị cắt đã được tiếp tục, không bỏ tệp.
- A6 đối chứng: `base_env_final.json` đối chiếu đủ 26 assertion hỏng: 25 trong selector và 1 A10 trong regression chỉ định. Diagnostic đầy đủ trùng sau chuẩn hóa đường dẫn; NX83 so đúng assertion state/issue list, NX140 so đúng failure/case/faults/child state, bỏ PID/thời gian/đường dẫn evidence. Base dùng liên kết đến dependency tree có sẵn, không cài gói.
- A7: `write_set.json`, `provides.json`, `flagoff.txt`, `source_hashes.json`: chỉ 8 tệp mới trong WRITE_SET, đủ 5 Provides, các nguồn read-only trùng base. `self_review.md`: TASK 1–4 và A0–A7 PASS; các lỗi thừa kế có đối chứng riêng.

Dòng tổng hợp selector (không cộng lặp các lượt bị cắt; chi tiết nguồn số trong `selection_coverage.json`):

```text
TEST_SELECT pass=3681 fail=25 files=378 skip=16 full=false aggregate=true base_env=25 owned_fail=0
```

| Base/env | Số assertion | Lý do / đối chứng |
|---|---:|---|
| FIX2FU watchdog | 3 | `/proc` không có trên Mac |
| NX86 supervisor | 4 | thiếu Linux `prctl` |
| I1e activation | 1 | `/proc` không có |
| NX07 migration scope | 2 | supervisor yêu cầu Linux |
| NX75 lifetime | 4 | cùng lỗi supervisor/startup barrier trên base |
| Pages build / GLB parts | 3 | cùng content-plan refusal trên HEAD base |
| NX83 fixture lifetime | 3 | cùng event barrier/input lifetime issues |
| I1a economy | 1 | đường dẫn `/work` không có |
| I1e internal | 1 | `/proc/self/task/.../children` không có |
| NX140 fuzz | 3 | cùng canary assertions và `child-rss-ceiling` trên arm64 |
| A10 (regression riêng) | 1 | cùng snapshot helper hashes trên base |

Linux-only watchdog để lại fixture mở đã được dọn đúng PID thuộc cây tiến trình phiên này, kiểm ancestry/cwd trước mỗi signal; log `selector_ownership*.json`, `selector_owned_cleanup*.json` và `*.ownership.json`. Không signal tiến trình job khác. Full source của selector không thay đổi; chỉ dùng API exported trong scripts evidence tại E. Base worktree được bỏ sau khi hoàn tất đối chứng.

## Incidental

Chưa có chỉnh sửa incidental. Không sửa KNOWLEDGE.md hay các nguồn registry/checker/read-only.

## Khoảng trống đã giao cho M2

Vegetation/garden chưa dựng. Collision sân chỉ là solid theo hợp đồng, chưa cung cấp mặt sân đi được hay nối routing. Chưa đối chiếu ảnh thực địa/SV; các chi tiết `design-M2L2` là ước lượng có nhãn. Không có push, deploy, release, restart server, cài đặt, tải ảnh hay API trả phí.

## M2L2 (2026-11-13)

Với landmark ngoài LM_POLY, truyền `lmTarget.site` vào makeCtx; `k.centroid` có thể undefined. `frameOBB({long:true,face:[1,0]})` giữ trục dài OSM nhưng ép mặt tiền đông đúng D9, thay vì dùng coastline hint. Landmark trên đồi phải lấy max ground rồi frame lại; `baseAt` dành cho core city sẽ chôn khối. Checker chưa biết tên mới phải chạy trong overlay có anchor duy nhất và budget riêng, không đăng ký sớm để chữa gate. Test dưới tests/lm phải tự nạp register đầu tệp và import module repo động để chạy được cả plain Node lẫn preload. Counting stubs và ray vào hình học giúp kiểm import inert và vòm mở thật, độc lập với metadata trả về.

STATUS: GO
