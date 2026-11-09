# XB2aART — báo cáo thực hiện và nghiệm thu

Đã triển khai hình học các mục 1–6, nhưng chưa đóng nghiệm thu: chi phí LOD1/LOD2, năm phép ΔE cao tầng T3 và các pin consumer còn trượt. Trạng thái là NO-GO. Các cổng chưa đạt không được chuyển thành PASS bằng việc đổi budget, pin nguồn hay bỏ test. Bằng chứng thô, cả lượt lỗi và lượt hoàn tất, nằm trong `/work/evidence/xb2aart/`. Số trong các bảng được tạo bởi `write-report.py`, `summarize.py` và `compact-cost.py` từ các đầu ra có tên dưới đây.

## Đầu vào và baseline

Base là snapshot một commit `8d4852462237a2f1cb6425352e99d99b1f51878b`, local tag `noibo`; không dùng lịch sử hay ref noibo trên host. Worktree `/work/base` chỉ để đọc/chạy phép đo. Bắt đầu `2026-11-08T22:22:28.062010+00:00`. Primer được đọc trước; task thắng các đoạn primer xung đột. Tự thực hiện, không mạng/cài gói/sub-agent/push. Chỉ dùng tài nguyên có sẵn trong hộp.

`preflight.json`: 30/30 REQUIRES đạt; 79/79 attachment khớp SHA-256 và bytes của MANIFEST. Không sửa attachment, content, variant/signature, collision/world data hoặc budget.

- `docs/XB2bcFU_REPORT.md`: `STATUS: PARTIAL`; `STATUS: PARTIAL`

- `docs/XB2c_REPORT.md`: `STATUS: NO-GO: XB2cH strict OFF T3 lệch1pixel; night T1 signsRight=0,799673<0,8; selector17lỗi nền`

Các lý do NO-GO XB2c hiện hành là ảnh OFF, tỷ lệ signsRight và lỗi selector nền; không phủ nhận runtime/cache/worker Provides đã gộp. Do đó precondition dispatch được thỏa. Các mục Open/placement của ba báo cáo XB2a*, toàn bộ XB2_KITS, XB2b/XB2bcFU và XD2-f123 §3, f456 §3, f789 §2/§4 đã được đọc theo tên mục.

## Mục 0 — bộ đo, red tests và chạy nền

`tools/qa/gfx/xb2aart_silhouette.mjs` chạy Node, nạp builder ở `--root`, xoay về street frame, raster front/side/top 0,10 m với rounding cố định. D đo phần union có coverage khác hoặc depth lệch >0,10 m; IoU chỉ đo coverage. `--neighbours` dùng front+top 0,5 m cùng tuple paint/material. Fixture pin chỉ nằm trong tools/tests, không vào plan/runtime. Các base số dùng đúng script này với `/work/base`.

Base suite, caps, cost và ΔE được khởi động nền ở đầu lượt và chờ trong một wrapper; log OOM/retry giữ nguyên. Cost cả thế giới cần tách process theo profile để vừa RAM: bổ sung tùy chọn `kit_cost.mjs --all --profile <p>`; bỏ flag vẫn giữ các view/radius/cap/schema và exit cũ. Không dùng thời gian/FPS SwiftShader làm kết luận hiệu năng.

| Lượt test mới | tests | pass | fail | skip | todo | ms |
| --- | --- | --- | --- | --- | --- | --- |
| base (red) | 30 | 2 | 28 | 0 | 0 | 37003.4 |
| candidate | 31 | 31 | 0 | 0 | 0 | 112488.0 |

Các dòng đỏ hiện hành trên base (toàn stack trace ở `base/red-tests-release.txt`):

```text
✖ XB2aART new masses clip acute/concave ground geometry to the real RB envelope (111.09868ms)
✖ XB2aART five crown silhouettes differ in the crown band on three labelled fixtures (3282.210832ms)
✖ XB2aART nhat/dinh/cong have distinct compound plans on three labelled fixtures (733.897621ms)
✖ XB2aART short hall trim stays inside its bay at every profile (765.013201ms)
✖ XB2aART civic pavilions, stair towers and red crowns attach to their occupied bar (1.502568ms)
✖ XB2aART new pure modules keep worker-safe dependencies and no ambient randomness (0.617264ms)
✖ XB2aART geometry closure hashes every static dependency and authored kit/front file (260.4816ms)
✖ XB2aART committed plan and catalogue close the geometry SHA chain (463.855648ms)
✖ XB2aART stale plan sources select both token maps before loading published files (299.753829ms)
✖ XB2aART planner and CLI refuse a bake with stale recorded plan sources (75.768279ms)
✖ XB2aART runtime passes plan sources and cache signatures include the plan SHA (5.743197ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/avant_corps (1111.318528ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/L (720.722149ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/T (618.569714ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/tower_corner (761.857061ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/added_floor (423.157903ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/tin_awning (411.24962ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/ac_cluster (311.045539ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/closed_balcony (384.350805ms)
✖ XB2aART authored feature changes geometry: civic/plan/U (2878.081236ms)
✖ XB2aART authored feature changes geometry: civic/cornerPavilions/true (2050.91481ms)
✖ XB2aART authored feature changes geometry: civic/pavilion.top/segmental (1043.786065ms)
✖ XB2aART authored feature changes geometry: highrise_new/crown/frame (515.068368ms)
✖ XB2aART authored feature changes geometry: highrise_new/crown/sloped_glass (534.770983ms)
✖ XB2aART authored feature changes geometry: temple/plan/cong (391.253397ms)
✖ XB2aART authored feature changes geometry: temple/bell/true (295.447759ms)
✖ XB2aART authored feature changes geometry: temple/stupas/3 (307.962483ms)
✖ XB2aART all tiers and far LODs preserve massing, height and canonical opening sets (349.969648ms)
✖ failing tests:
✖ XB2aART new masses clip acute/concave ground geometry to the real RB envelope (111.09868ms)
✖ XB2aART five crown silhouettes differ in the crown band on three labelled fixtures (3282.210832ms)
✖ XB2aART nhat/dinh/cong have distinct compound plans on three labelled fixtures (733.897621ms)
✖ XB2aART short hall trim stays inside its bay at every profile (765.013201ms)
✖ XB2aART civic pavilions, stair towers and red crowns attach to their occupied bar (1.502568ms)
✖ XB2aART new pure modules keep worker-safe dependencies and no ambient randomness (0.617264ms)
✖ XB2aART geometry closure hashes every static dependency and authored kit/front file (260.4816ms)
✖ XB2aART committed plan and catalogue close the geometry SHA chain (463.855648ms)
✖ XB2aART stale plan sources select both token maps before loading published files (299.753829ms)
✖ XB2aART planner and CLI refuse a bake with stale recorded plan sources (75.768279ms)
✖ XB2aART runtime passes plan sources and cache signatures include the plan SHA (5.743197ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/avant_corps (1111.318528ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/L (720.722149ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/T (618.569714ms)
✖ XB2aART authored feature changes geometry: fr_villa/plan/tower_corner (761.857061ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/added_floor (423.157903ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/tin_awning (411.24962ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/ac_cluster (311.045539ms)
✖ XB2aART authored feature changes geometry: fr_shop/retrofit/closed_balcony (384.350805ms)
✖ XB2aART authored feature changes geometry: civic/plan/U (2878.081236ms)
✖ XB2aART authored feature changes geometry: civic/cornerPavilions/true (2050.91481ms)
✖ XB2aART authored feature changes geometry: civic/pavilion.top/segmental (1043.786065ms)
✖ XB2aART authored feature changes geometry: highrise_new/crown/frame (515.068368ms)
✖ XB2aART authored feature changes geometry: highrise_new/crown/sloped_glass (534.770983ms)
✖ XB2aART authored feature changes geometry: temple/plan/cong (391.253397ms)
✖ XB2aART authored feature changes geometry: temple/bell/true (295.447759ms)
✖ XB2aART authored feature changes geometry: temple/stupas/3 (307.962483ms)
✖ XB2aART all tiers and far LODs preserve massing, height and canonical opening sets (349.969648ms)
```

## Mục 1 — chuỗi freshness và quyết định card

`kit_plan.mjs::kitGeometry` tính closure từ static import/re-export của `lod0.js` và `cards.js`, đi xuyên dependency bằng đường dẫn tương đối, loại các tệp đã trong `xb1Files`, cộng toàn bộ authored kit và shopfront JSON. Băm danh sách `path:sha256` sắp xếp; lưu ở `plan.sources.kitGeometry`. Header generated giữ format cũ. Catalogue nhận nguyên `sources.kitFiles` và SHA bytes plan trong `sources.plan`. Không dùng danh sách module viết tay để tính closure.

`loadCardCatalog` nhận thêm `planSources` trong options hiện có. Deep dictionary mismatch trả đường fallback cả hai token map, `reason:'stale'`, trước mọi load texture. Dictionary reorder không làm stale. Runtime chỉ đổi một dòng tại call loader để truyền `s.table.sources`; cache/worker không sửa. `--plan --from-bake` từ chối bake sai nguồn hoặc SHA plan trước khi ghi output. Test sửa từng tệp closure trong temp tree và thêm static dependency mới; committed chain và stale path đều được kiểm.

Closure tĩnh không đi theo dynamic owner imports. Một vòng `residency → cards → plan → kitGeometry → residency` được phát hiện và bỏ bằng việc nạp policy địa chỉ pool của LOD0 ở cùng asynchronous owner boundary với token/trim. Không đổi dữ liệu policy hay hình học; bộ building_hashes trước/sau giữ nguyên SHA. Điều này cho phép owner XB3 sinh lại residency sau catalogue mà không tạo vòng hash. Không bỏ một geometry module tĩnh nào khỏi kiểm tra.

| Bằng chứng | Giá trị |
| --- | --- |
| kitGeometry | 21e60b2669f9c223bb225e3e4df79e574b6cefce724a28e55fb7b6c7b313e196 |
| Số tệp closure + authored | 45 |
| Plan base SHA | a7ed51270058d1d3427bd6824cc8829aac0266dfe23889f648309e483106c243 |
| Plan final SHA | af407e7f0195c8b4be6d8683d19ceac7ab78e60cf94a8829c4a1b8eac0f0954b |
| Catalogue sources.plan | af407e7f0195c8b4be6d8683d19ceac7ab78e60cf94a8829c4a1b8eac0f0954b |
| Cache signature đổi khi chỉ thay plan SHA | True |
| Published | False |
| coverage.nearest | 0 |

Đối chiếu độc lập bằng parser esbuild có sẵn: 19 file static-import trước khi cộng toàn bộ authored data, missing=[], extraCode=[]. Không ghi bundle vào repo; raw `final/closure-parser-crosscheck.json`.

Danh sách tệp thực được hash (`final/freshness-proof.json`):

```text
content/gfx/kits/civic.json
content/gfx/kits/collective_old.json
content/gfx/kits/f10_suburban.json
content/gfx/kits/f11_estate.json
content/gfx/kits/f12_roadside.json
content/gfx/kits/fr_shop.json
content/gfx/kits/fr_villa.json
content/gfx/kits/highrise_new.json
content/gfx/kits/index.json
content/gfx/kits/market.json
content/gfx/kits/port_warehouse.json
content/gfx/kits/temple.json
content/gfx/kits/tube_90s.json
content/gfx/kits/tube_new.json
content/gfx/kits/tube_old.json
content/gfx/kits/variant/civic.json
content/gfx/kits/variant/collective_old.json
content/gfx/kits/variant/f10_suburban.json
content/gfx/kits/variant/f11_estate.json
content/gfx/kits/variant/f12_roadside.json
content/gfx/kits/variant/fr_shop.json
content/gfx/kits/variant/fr_villa.json
content/gfx/kits/variant/highrise_new.json
content/gfx/kits/variant/market.json
content/gfx/kits/variant/paints.json
content/gfx/kits/variant/port_warehouse.json
content/gfx/kits/variant/temple.json
content/gfx/kits/variant/tube_90s.json
content/gfx/kits/variant/tube_new.json
content/gfx/kits/variant/tube_old.json
content/gfx/shopfront/index.json
content/gfx/shopfront/shopfront_plugins.json
content/gfx/shopfront/shopfront_slot.json
js/gfx/kits/assemble.js
js/gfx/kits/cards.js
js/gfx/kits/dialects.js
js/gfx/kits/expr.js
js/gfx/kits/highrise.js
js/gfx/kits/lod0.js
js/gfx/kits/massing.js
js/gfx/kits/night.js
js/gfx/kits/render_consts.js
js/gfx/kits/shopfront.js
js/gfx/kits/skeleton.js
js/gfx/kits/temple.js
```

Quyết định đã thực hiện: sinh lại catalogue bằng `--plan` trong commit chỉ gồm output generator; bake các sample layer SwiftShader vào evidence, không commit raster/KTX2 và không dùng `--published`. Full-art KTX2/publish vẫn là HOST runbook. Catalogue planner exit 2 vì minimum density vượt resident limit kế thừa; vẫn ghi catalogue unpublished và không hạ density hay tăng memory cap.

## Mục 2–6 — triển khai cuối

| Mục | Base đã có | Bổ sung |
| --- | --- | --- |
| 2 / Pháp | mái chung, trim, boundary khi có parcel; retrofit chưa được dựng thành hình khối | avant_corps lùi hai flank; L/T với mái riêng; tháp góc thêm tầng + mái pyramid; added_floor tính trong floors và lùi street 1 m; tin_awning, AC cluster, closed_balcony; bay góc vát trong footprint |
| 3 / civic | central pavilion có headroom estimate, top segmental chỉ là triangle token | bỏ pre-clipping skip; pavilions góc, arc top theo profile; bar/L/U/T/H/two_bars/two_blocks_link/courtyard; survey không lồi giữ outline và tách mái; stair tower/claustra, crown đỏ; attachment bám bar thật |
| 4 / cao tầng | đế/tháp lùi đã có từ XB2a; không dựng lại cơ chế chọn podium | năm crown subtype; góc solid/glazed/chamfer; screen, tanks, BMU T3/T2, antennas; obstacle lights theo upper envelope; mảng xanh chỉ anchor |
| 5 / đình chùa | một shell, mái cong, gate/module rời | compound theo trục: yard/pond, hall/rear/link, gate, bell, ancestors, stupas, podium/side bars/statue; mái chồng diêm, skew; tree/bonsai là anchors |
| 6 / xa | LOD family envelopes/card pools có sẵn | LOD1 nạp từng component trong edge frame riêng rồi hợp chung pool; giữ các mái và silhouette; LOD2 hợp envelope và crown height; exact card keys; plan/catalogue/hash fixtures sinh qua tool |

Massing được carve/clip trong RB, không sửa footprint dữ liệu hay collider. Cap dùng ngân sách full-footprint ban đầu; prune ornament/railings/clutter trước massing và giữ nesting. Khi survey quá hẹp, không lồi hoặc giao bị rời/thoái hóa, fallback có record theo giá trị thay vì bẻ footprint. Mỗi part có mái kín riêng; convex parts dùng canonical roof/skeleton. Không dùng chữ đọc được, emblem hay một mẫu mặt bằng/pho tượng có thật. Medical mark giữ white plus trên teal; panels/cartouches để trống; statue trắng trừu tượng không mặt.

T1 vnRoof giữ grid authored 7×3 và tách thêm strip giữa để đi qua ridge. Trim plane cũng được clip vào bay mới. Một thử nghiệm flatten French T1 làm mất nhiều side coverage ở RB939 có party walls; đã bỏ thử nghiệm, giữ độ sâu ô cửa authored. Hình học cuối đã được nhìn trên kit sheet và các view L villa, civic U, nhiều tòa temple; lỗi civic pavilion rời bar phát hiện khi xem ảnh đã sửa và có contract test.

| Kiểm kích thước | Base/Trước sửa | Final | Bằng chứng |
| --- | --- | --- | --- |
| Roof screen / diện tích roof polygon | 0.72813 | 0.32100…0.59850 | design-dimensions-before.json → design-dimensions.json |
| Canted corner / số host ngắn dưới 2,5 m | N/A | 11/20 | final/design-dimensions.json |
| Canted corner / chiều dài nhỏ nhất (m) | N/A | 0.56765 | short-edge clamp giữ trong footprint |

Sửa screen dùng 24 bước bisection theo polygon thật: công thức bbox cũ có bốn mái core vượt 60%. Test regression trượt với implementation ngay trước sửa (`base/red-screen-old-implementation.txt`), xanh với code cuối. Đây là test thứ 31, bổ sung sau ma trận đỏ 30 test ban đầu. Canted bay có 11/20 host quá ngắn cho 2,5 m; coi là fallback theo giá trị, không tuyên bố mọi bay đạt chiều dài authored.

## Feature presence và phân biệt silhouette

Mỗi dòng dưới có ba fixture theo lowest eligible core indices; khi core thiếu số lượng, nhãn synthetic ghi rõ. Điều kiện hình học được cố định trước đo: villa ≥7×5 m; civic plan ≥15×12 m, corner pavilion ≥9 bays; temple đủ độ sâu các zone yêu cầu cho cả on/off. Các core ngắn hơn vẫn nằm trong audit fallback. Pin source params chỉ dùng ở fixture. D tối thiểu 0,01 cho massing; façade retrofit 0,003.

| Family | Giá trị | Fixtures | min D | IoU on/off |
| --- | --- | --- | --- | --- |
| fr_villa | plan=block | RB:26, RB:456, RB:1147 | 0.64984 | 0.55243…0.61540 |
| fr_villa | plan=avant_corps | RB:501, RB:633, RB:1118 | 0.31707 | 0.97126…0.98272 |
| fr_villa | plan=L | RB:1212, RB:1518, RB:2103 | 0.80797 | 0.48922…0.58812 |
| fr_villa | plan=T | RB:977, RB:1172, RB:1843 | 0.71385 | 0.51811…0.67545 |
| fr_villa | plan=tower_corner | RB:781, RB:1180, RB:2752 | 0.07379 | 0.85684…0.96395 |
| fr_shop | retrofit=added_floor | RB:204, RB:208, RB:477 | 0.35796 | 0.79141…0.92982 |
| fr_shop | retrofit=tin_awning | RB:617, RB:628, RB:939 | 0.00594 | 1…1 |
| fr_shop | retrofit=ac_cluster | RB:203, RB:234, RB:766 | 0.00427 | 1…1 |
| fr_shop | retrofit=closed_balcony | RB:124, RB:209, RB:792 | 0.00308 | 0.89675…0.99692 |
| fr_shop | cornerLot=True | RB:229, RB:938, RB:1170 | 0.04283 | 0.93539…0.98979 |
| civic | pavilion=True | RB:405, RB:467, RB:468 | 0.07985 | 0.96081…0.98084 |
| civic | cornerPavilions=True | RB:3972, RB:8832, synthetic:civic:2 | 0.09010 | 0.98768…0.99667 |
| civic | pavilion.top=pediment | RB:405, RB:468, RB:599 | 0.03745 | 1…1 |
| civic | pavilion.top=attic_balustrade | RB:467, RB:1418, RB:4586 | 0.04900 | 1…1 |
| civic | pavilion.top=segmental | RB:502, RB:663, RB:826 | 0.02669 | 1…1 |
| civic | plan=bar | RB:335, RB:18325, RB:19241 | 0.37105 | 0.57952…0.99826 |
| civic | plan=L | synthetic:civic:0, synthetic:civic:1, synthetic:civic:2 | 0.64909 | 0.35580…0.39000 |
| civic | plan=U | RB:12125, RB:12689, synthetic:civic:2 | 0.53614 | 0.49460…0.77920 |
| civic | plan=two_bars | RB:2476, synthetic:civic:1, synthetic:civic:2 | 0.57701 | 0.43106…0.77324 |
| civic | plan=T | synthetic:civic:0, synthetic:civic:1, synthetic:civic:2 | 0.49322 | 0.44430…0.52449 |
| civic | plan=H | synthetic:civic:0, synthetic:civic:1, synthetic:civic:2 | 0.42851 | 0.60951…0.61942 |
| civic | plan=two_blocks_link | synthetic:civic:0, synthetic:civic:1, synthetic:civic:2 | 0.49666 | 0.54020…0.57324 |
| civic | plan=courtyard | RB:405, RB:599, RB:2979 | 0.31678 | 0.72285…1 |
| civic | stairTower=True | RB:335, RB:584, RB:654 | 0.11740 | 0.97020…0.98999 |
| civic | stairTower=True | RB:210, RB:455, RB:582 | 0.08193 | 0.99286…0.99425 |
| civic | roof=crownHipRed | synthetic:civic:0, synthetic:civic:1, synthetic:civic:2 | 0.16977 | 0.70899…0.87967 |
| highrise_new | crown=flat_parapet | RB:14601, RB:16497, RB:16510 | 0.03844 | 0.97595…0.99020 |
| highrise_new | crown=frame | RB:2507, RB:4797, RB:5464 | 0.07829 | 0.83152…0.92765 |
| highrise_new | crown=fins | RB:7384, RB:36193, synthetic:highrise_new:2 | 0.01865 | 0.86370…0.98557 |
| highrise_new | crown=sloped_glass | synthetic:highrise_new:0, synthetic:highrise_new:1, synthetic:highrise_new:2 | 0.01904 | 0.98550…0.98655 |
| highrise_new | crown=rooftop_bar | RB:2880, RB:14602, RB:15257 | 0.16846 | 0.76437…0.85989 |
| highrise_new | corner=solid | RB:2507, RB:5464, RB:7384 | 0.07745 | 0.83467…0.97149 |
| highrise_new | corner=glazed | RB:4797, RB:11758, RB:14601 | 0.21556 | 0.96535…0.99422 |
| highrise_new | corner=chamfer | RB:2880, RB:11342, RB:14602 | 0.19552 | 0.95482…0.99872 |
| temple | plan=nhat | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.03336 | 0.89394…0.96664 |
| temple | plan=dinh | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.03336 | 0.89394…0.96664 |
| temple | plan=cong | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.10261 | 0.72024…0.89739 |
| temple | style=mieu | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.99851 | 0.03636…0.17739 |
| temple | style=dinh | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.99753 | 0.10005…0.24109 |
| temple | style=chua | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.99687 | 0.11365…0.35220 |
| temple | style=modern | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.99436 | 0.12579…0.29808 |
| temple | bell=True | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02544 | 0.81909…0.97456 |
| temple | stupas=0 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.03074 | 0.85536…0.96926 |
| temple | stupas=1 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.03074 | 0.85536…0.96926 |
| temple | stupas=2 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.05964 | 0.74728…0.94036 |
| temple | stupas=3 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.05964 | 0.74728…0.94036 |
| temple | roof=single | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.05538 | 0.87390…0.95077 |
| temple | roof=double | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.05538 | 0.87390…0.95077 |
| temple | roof=triple | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.01518 | 0.93025…0.99910 |
| temple | gate=none | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 1 | 0.43202…1 |
| temple | gate=nghimon2 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 1 | 0.43202…1 |
| temple | gate=nghimon4 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 1 | 0.30261…1 |
| temple | gate=tamquan | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 1 | 0.17183…1 |
| temple | pond=True | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.38221 | 1…1 |
| temple | statue=True | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.01173 | 1…1 |
| temple | axisSkew=8 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.43029 | 0.57962…0.73344 |

Kiểm bổ sung stupas dùng draw flare/ridgeK có sẵn, pin roofParams.flare riêng để giữ các mái hall; không thêm seed hoặc sửa variant.

| Derived form | Fixtures | min D |
| --- | --- | --- |
| stupa tiers 3 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02913 |
| stupa tiers 5 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.01742 |
| stupa tiers 7 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02913 |
| stupa plan 4 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02764 |
| stupa plan 6 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02697 |
| stupa plan 8 | synthetic:temple:0, synthetic:temple:1, synthetic:temple:2 | 0.02764 |

| Pairwise gate | Số so sánh | max IoU | Trần |
| --- | --- | --- | --- |
| highrise_new | 30 | 0.88487 | 0.95 |
| temple | 9 | 0.88380 | 0.9 |

Raw pairwise: `final/pairwise-final.json`, ba seed fixture mỗi phép so sánh. Không có sloped_glass trong core hiện tại (`final/crown-angle-hosts.json`); nhánh này dùng synthetic fixtures. Front/side/top presence và mọi profile được giữ trong JSON silhouette, kể cả part/triangle deltas, height và bbox.

## X12 — silhouette qua tier và LOD

Bảng gồm min IoU front/side/top và median theo từng view. LOD0 so T3 ≥0,95; LOD1 so LOD0 cùng profile front/side ≥0,92, top ≥0,90; LOD2 top ≥0,85 và |height delta|≤1 m. Median từng family/view LOD1 không thấp hơn base−0,01. T0 LOD1 so T3 LOD1 ≥0,95. Protected massing keys phải đủ ở T3/T2/T2M/T1.

| Family | Profile | LOD | min IoU | median | base median | median gate |
| --- | --- | --- | --- | --- | --- | --- |
| fr_villa | T3 | lod0 | front:1 / side:1 / top:1 | front:1 / side:1 / top:1 | — | PASS |
| fr_villa | T3 | lod1 | front:0.99926 / side:0.99326 / top:0.96986 | front:1 / side:1 / top:1 | front:0.99565 / side:0.98510 / top:0.97123 | PASS |
| fr_villa | T3 | lod2 | top:0.96986 | top:1 | — | PASS |
| fr_villa | T2 | lod0 | front:1 / side:0.99826 / top:0.99990 | front:1 / side:1 / top:1 | — | PASS |
| fr_villa | T2M | lod0 | front:1 / side:0.99776 / top:0.99971 | front:1 / side:1 / top:1 | — | PASS |
| fr_villa | T2M | lod1 | front:0.99926 / side:0.99326 / top:0.96985 | front:1 / side:1 / top:1 | front:0.99565 / side:0.98869 / top:0.97123 | PASS |
| fr_villa | T2M | lod2 | top:0.96985 | top:1 | — | PASS |
| fr_villa | T1 | lod0 | front:0.99926 / side:0.99326 / top:0.96976 | front:1 / side:1 / top:1 | — | PASS |
| fr_villa | T1 | lod1 | front:1 / side:1 / top:1 | front:1 / side:1 / top:1 | front:0.99952 / side:0.98907 / top:0.99978 | PASS |
| fr_villa | T1 | lod2 | top:1 | top:1 | — | PASS |
| fr_villa | T0 | lod1 | front:1 / side:0.99764 / top:0.99971 | front:1 / side:1 / top:1 | — | PASS |
| fr_shop | T3 | lod0 | front:1 / side:1 / top:1 | front:1 / side:1 / top:1 | — | PASS |
| fr_shop | T3 | lod1 | front:0.99995 / side:0.94805 / top:0.98809 | front:1 / side:0.99994 / top:1 | front:0.99121 / side:0.98800 / top:1 | PASS |
| fr_shop | T3 | lod2 | top:0.97428 | top:0.99859 | — | PASS |
| fr_shop | T2 | lod0 | front:1 / side:1 / top:1 | front:1 / side:1 / top:1 | — | PASS |
| fr_shop | T2M | lod0 | front:0.99466 / side:0.99908 / top:0.99408 | front:1 / side:1 / top:1 | — | PASS |
| fr_shop | T2M | lod1 | front:0.99995 / side:0.94805 / top:0.98809 | front:1 / side:0.99994 / top:1 | front:0.99121 / side:0.98807 / top:1 | PASS |
| fr_shop | T2M | lod2 | top:0.97428 | top:0.99859 | — | PASS |
| fr_shop | T1 | lod0 | front:0.99466 / side:0.99471 / top:0.99408 | front:1 / side:1 / top:1 | — | PASS |
| fr_shop | T1 | lod1 | front:0.99466 / side:0.94805 / top:0.98809 | front:1 / side:0.99995 / top:1 | front:0.99270 / side:0.98856 / top:1 | PASS |
| fr_shop | T1 | lod2 | top:0.97428 | top:0.99868 | — | PASS |
| fr_shop | T0 | lod1 | front:0.99466 / side:0.99757 / top:0.99099 | front:1 / side:1 / top:1 | — | PASS |
| civic | T3 | lod0 | front:1 / side:1 / top:1 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| civic | T3 | lod1 | front:0.97859 / side:0.98196 / top:0.97745 | front:0.99574 / side:0.99583 / top:1.00000 | front:0.91815 / side:0.90239 / top:0.98983 | PASS |
| civic | T3 | lod2 | top:0.92619 | top:0.99503 | — | PASS |
| civic | T2 | lod0 | front:0.99868 / side:0.99983 / top:0.99973 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| civic | T2M | lod0 | front:0.97850 / side:0.98303 / top:0.97626 | front:0.99956 / side:0.99802 / top:0.99919 | — | PASS |
| civic | T2M | lod1 | front:0.98591 / side:0.98196 / top:0.97695 | front:0.99834 / side:0.99789 / top:0.99836 | front:0.91815 / side:0.91349 / top:0.99241 | PASS |
| civic | T2M | lod2 | top:0.92619 | top:1.00000 | — | PASS |
| civic | T1 | lod0 | front:0.97578 / side:0.98074 / top:0.97590 | front:0.99740 / side:0.99528 / top:0.99836 | — | PASS |
| civic | T1 | lod1 | front:0.98862 / side:0.98074 / top:0.97660 | front:0.99993 / side:0.99925 / top:0.99668 | front:0.93722 / side:0.92298 / top:1.00000 | PASS |
| civic | T1 | lod2 | top:0.92619 | top:1.00000 | — | PASS |
| civic | T0 | lod1 | front:0.99466 / side:0.98330 / top:0.96272 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| highrise_new | T3 | lod0 | front:1 / side:1 / top:1 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| highrise_new | T3 | lod1 | front:0.99790 / side:0.99420 / top:0.99125 | front:1.00000 / side:0.99999 / top:1.00000 | front:0.99356 / side:0.99278 / top:0.96753 | PASS |
| highrise_new | T3 | lod2 | top:0.99125 | top:1.00000 | — | PASS |
| highrise_new | T2 | lod0 | front:0.99872 / side:0.99744 / top:1 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| highrise_new | T2M | lod0 | front:0.99530 / side:0.99621 / top:0.99573 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| highrise_new | T2M | lod1 | front:0.99790 / side:0.99605 / top:0.99143 | front:1.00000 / side:0.99999 / top:1.00000 | front:0.99356 / side:0.99278 / top:0.96753 | PASS |
| highrise_new | T2M | lod2 | top:0.99143 | top:1.00000 | — | PASS |
| highrise_new | T1 | lod0 | front:0.99530 / side:0.99621 / top:0.99573 | front:1.00000 / side:0.99964 / top:1.00000 | — | PASS |
| highrise_new | T1 | lod1 | front:0.99790 / side:0.99743 / top:0.99143 | front:1.00000 / side:0.99999 / top:1.00000 | front:1.00000 / side:0.99934 / top:1.00000 | PASS |
| highrise_new | T1 | lod2 | top:0.99143 | top:1.00000 | — | PASS |
| highrise_new | T0 | lod1 | front:0.99616 / side:0.99759 / top:0.99998 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| temple | T3 | lod0 | front:1 / side:1 / top:1 | front:1.00000 / side:1.00000 / top:1.00000 | — | PASS |
| temple | T3 | lod1 | front:0.99138 / side:0.96368 / top:1 | front:1.00000 / side:0.98082 / top:1.00000 | front:0.91871 / side:0.65554 / top:0.98943 | PASS |
| temple | T3 | lod2 | top:0.99934 | top:1.00000 | — | PASS |
| temple | T2 | lod0 | front:1 / side:0.99479 / top:1 | front:1.00000 / side:0.99963 / top:1.00000 | — | PASS |
| temple | T2M | lod0 | front:0.99270 / side:0.97085 / top:1 | front:0.99832 / side:0.98731 / top:1.00000 | — | PASS |
| temple | T2M | lod1 | front:0.99148 / side:0.96892 / top:1 | front:1.00000 / side:0.98192 / top:1.00000 | front:0.92092 / side:0.65557 / top:0.98947 | PASS |
| temple | T2M | lod2 | top:0.99934 | top:1.00000 | — | PASS |
| temple | T1 | lod0 | front:0.98912 / side:0.96164 / top:1 | front:0.99762 / side:0.97996 / top:1.00000 | — | PASS |
| temple | T1 | lod1 | front:1 / side:1 / top:1 | front:1.00000 / side:1.00000 / top:1.00000 | front:0.99712 / side:0.99666 / top:0.99935 | PASS |
| temple | T1 | lod2 | top:0.99934 | top:1.00000 | — | PASS |
| temple | T0 | lod1 | front:0.98912 / side:0.99069 / top:1 | front:1.00000 / side:0.99885 / top:1.00000 | — | PASS |

Ma trận chính có 168 dòng fixture; số vi phạm threshold/median do `summarize.py` tìm: 0; thiếu protected part keys: 0; max |LOD2 height delta|: 0.48000 m. Bộ bổ sung stupa có audit riêng trong `final/stupa-gates.json` nếu hoàn tất. Các bức ảnh chỉ để review, không thay thế raster gate. Placement fixtures mới chạy qua `xb2aart_visual.mjs` gọi cùng `runPlacementScenes`; script placement legacy không bị sửa.

## X13 — láng giềng, share và fallback

| Family | Nhà | Pairs base | Identical base | Pairs final | Identical final |
| --- | --- | --- | --- | --- | --- |
| fr_villa | 223 | 36 | 0 | 36 | 0 |
| fr_shop | 562 | 1122 | 0 | 1122 | 0 |
| civic | 281 | 221 | 0 | 221 | 0 |
| temple | 16 | 4 | 0 | 4 | 0 |
| highrise_new | 24 | 4 | 0 | 4 | 0 |

Neighbour pairs gồm tiếp giáp plan edge và cùng family/front-centroid cách ≤60 m trên cùng road ID. Identical yêu cầu cả silhouette hash front+top và paint/material tuple trùng. Không sửa variant draw để tránh hàng xóm; số cuối là kết quả đo.

Audit toàn 1106 nhà của năm family: 0 class có ground excursion mới >0,05 m so base (đo đỉnh y<2,5 m). Raw `final/audit-release.json`.

| Family | Param/value | Eligible | Count | Share | Weight | ±allowance | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fr_villa | plan=block | 207 | 55 | 0.26570 | 0.25000 | 0.09029 | PASS |
| fr_villa | plan=avant_corps | 207 | 47 | 0.22705 | 0.25000 | 0.09029 | PASS |
| fr_villa | plan=L | 207 | 43 | 0.20773 | 0.20000 | 0.08341 | PASS |
| fr_villa | plan=T | 207 | 36 | 0.17391 | 0.15000 | 0.07445 | PASS |
| fr_villa | plan=tower_corner | 207 | 26 | 0.12560 | 0.15000 | 0.07445 | PASS |
| fr_shop | retrofit=added_floor | 540 | 100 | 0.18519 | 0.18000 | 0.05000 | PASS |
| fr_shop | retrofit=tin_awning | 562 | 100 | 0.17794 | 0.17000 | 0.05000 | PASS |
| fr_shop | retrofit=ac_cluster | 562 | 83 | 0.14769 | 0.15000 | 0.05000 | PASS |
| fr_shop | retrofit=closed_balcony | 562 | 59 | 0.10498 | 0.10000 | 0.05000 | PASS |
| civic | pavilion=True | 102 | 69 | 0.67647 | 0.70000 | 0.13612 | PASS |
| civic | cornerPavilions=True | 6 | 2 | 0.33333 | 0.30000 | 0.56125 | PASS |
| civic | pavilion.top=pediment | 69 | 37 | 0.53623 | 0.50000 | 0.18058 | PASS |
| civic | pavilion.top=attic_balustrade | 69 | 21 | 0.30435 | 0.30000 | 0.16550 | PASS |
| civic | pavilion.top=segmental | 69 | 11 | 0.15942 | 0.20000 | 0.14446 | PASS |
| civic | plan=bar | 8 | 5 | 0.62500 | 0.45000 | 0.52767 | PASS |
| civic | plan=L | 8 | 0 | 0 | 0.30000 | 0.48606 | PASS |
| civic | plan=U | 8 | 2 | 0.25000 | 0.20000 | 0.42426 | PASS |
| civic | plan=two_bars | 8 | 1 | 0.12500 | 0.05000 | 0.23117 | PASS |
| civic | plan=T | 0 | 0 | N/A | N/A | N/A | PASS |
| civic | plan=H | 0 | 0 | N/A | N/A | N/A | PASS |
| civic | plan=two_blocks_link | 0 | 0 | N/A | N/A | N/A | PASS |
| civic | plan=courtyard | 49 | 11 | 0.22449 | 0.20000 | 0.17143 | PASS |
| civic | stairTower=True | 73 | 47 | 0.64384 | 0.70000 | 0.16090 | PASS |
| civic | stairTower=True | 50 | 37 | 0.74000 | 0.70000 | 0.19442 | PASS |
| civic | roof=crownHipRed | 0 | 0 | N/A | N/A | N/A | PASS |
| highrise_new | crown=flat_parapet | 24 | 8 | 0.33333 | 0.30000 | 0.28062 | PASS |
| highrise_new | crown=frame | 24 | 10 | 0.41667 | 0.25000 | 0.26517 | PASS |
| highrise_new | crown=fins | 24 | 2 | 0.08333 | 0.20000 | 0.24495 | PASS |
| highrise_new | crown=sloped_glass | 24 | 0 | 0 | 0.10000 | 0.18371 | PASS |
| highrise_new | crown=rooftop_bar | 24 | 4 | 0.16667 | 0.15000 | 0.21866 | PASS |
| highrise_new | corner=solid | 24 | 10 | 0.41667 | 0.40000 | 0.30000 | PASS |
| highrise_new | corner=glazed | 24 | 6 | 0.25000 | 0.35000 | 0.29208 | PASS |
| highrise_new | corner=chamfer | 24 | 8 | 0.33333 | 0.25000 | 0.26517 | PASS |
| temple | plan=nhat | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | plan=dinh | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | plan=cong | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | style=mieu | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | style=dinh | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | style=chua | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | style=modern | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | bell=True | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | stupas=0 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | stupas=1 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | stupas=2 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | stupas=3 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | roof=single | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | roof=double | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | roof=triple | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | gate=none | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | gate=nghimon2 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | gate=nghimon4 | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | gate=tamquan | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | pond=True | 0 | 0 | N/A | N/A | N/A | PASS |
| temple | statue=True | 0 | 0 | N/A | N/A | N/A | PASS |

Expected là trung bình authored conditional weights trên tập eligible; allowance=max(5 pp, 3σ binomial). Loại context pin RB cho đúng param, áp dụng style/programme và minima như fixtures. N/A là nhánh không có authored probability trực tiếp; không tự khôi phục numeric-p nguồn.

| Family | Fallback theo giá trị/lý do | Số nhà |
| --- | --- | --- |
| civic | L: footprint below civic wing minimum | 54 |
| civic | U: footprint below civic wing minimum | 6 |
| civic | courtyard: footprint below civic wing minimum | 49 |
| civic | two_bars: footprint below civic wing minimum | 1 |
| fr_villa | L: footprint cannot host convex wings | 2 |
| fr_villa | T: footprint cannot host convex wings | 2 |
| fr_villa | avant_corps: footprint cannot host convex wings | 4 |
| fr_villa | tower_corner: footprint cannot host convex wings | 3 |
| temple | dinh: insufficient depth; single hall | 9 |
| temple | front hall: insufficient depth; main hall retained | 14 |
| temple | main hall: surveyed depth below authored minimum | 12 |

Civic fr: draw central pavilion 69/102; composition thực còn central pavilion 69. Các composition hình học rời/thoái hóa nằm trong bảng fallback, không bị skip bằng headroom cap.

Supplemental stupa X12: 18 dòng, 0 lỗi; median so cùng fixture base:

| Profile | View | Median base | Median final | Gate |
| --- | --- | --- | --- | --- |
| T3 | front | 0.92535 | 1.00000 | PASS |
| T3 | side | 0.66485 | 0.98170 | PASS |
| T3 | top | 0.98943 | 1.00000 | PASS |
| T2M | front | 0.92726 | 1.00000 | PASS |
| T2M | side | 0.66488 | 0.98262 | PASS |
| T2M | top | 0.98947 | 1.00000 | PASS |
| T1 | front | 0.99719 | 1.00000 | PASS |
| T1 | side | 0.99671 | 1.00000 | PASS |
| T1 | top | 0.99935 | 1.00000 | PASS |

## Từng quần thể temple

| RB index | Style / plan drawn | Zone/part còn lại | Dropped theo packing | Fallback | Anchors |
| --- | --- | --- | --- | --- | --- |
| 597 | chua / dinh | main_hall | stupa garden, ancestors hall, bell pavilion, yard, gate | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 2159 | chua / nhat | main_hall | stupa garden, ancestors hall, yard, gate | front hall: insufficient depth; main hall retained | — |
| 5407 | chua / nhat | main_hall | stupa garden, ancestors hall, yard, gate | front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 5408 | chua / nhat | main_hall | stupa garden, ancestors hall, bell pavilion, yard, gate | front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 12720 | chua / nhat | main_hall | stupa garden, ancestors hall, yard, gate | front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 14434 | chua / dinh | main_hall | ancestors hall, yard, gate | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 16318 | chua / dinh | main_hall | stupa garden, ancestors hall, yard, gate | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 16367 | chua / dinh | main_hall | stupa garden, ancestors hall, yard | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 19340 | chua / nhat | main_hall | ancestors hall, bell pavilion, yard, gate | front hall: insufficient depth; main hall retained | — |
| 19842 | chua / dinh | main_hall | stupa garden, ancestors hall, yard, gate | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 19899 | chua / nhat | front_hall, main_hall | stupa garden, ancestors hall, yard, gate | — | — |
| 20665 | chua / dinh | main_hall | stupa garden, ancestors hall, yard | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 22623 | chua / nhat | main_hall | stupa garden, ancestors hall, bell pavilion, yard, gate | front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 25992 | chua / dinh | main_hall | stupa garden, ancestors hall, bell pavilion, yard | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |
| 26268 | chua / dinh | front_hall, main_hall | stupa garden, ancestors hall, yard, gate | dinh: insufficient depth; single hall | — |
| 34705 | chua / dinh | main_hall | stupa garden, ancestors hall, yard, gate | dinh: insufficient depth; single hall; front hall: insufficient depth; main hall retained; main hall: surveyed depth below authored minimum | — |

Thứ tự bỏ khi thiếu depth: stupa garden → ancestors hall → bell pavilion → yard → gate; sau đó single-hall fallback có ghi lý do nếu rear/front hall vẫn không vừa. Mieu chỉ xuất tree anchor; chua xuất bonsai anchors, không dựng cây. Nghi môn/tam quan/modern gate, statue và stupa là hình học tự dựng chung, không sao chép di tích thật.

## Budget theo từng profile và ngoại lệ

| Profile | Over-cap base | Over-cap final | Tỷ lệ final | Nesting lỗi | ≤0,5% và ≤base+22 |
| --- | --- | --- | --- | --- | --- |
| T1 | 82 | 74 | 0.16797% | 0 | PASS |
| T2M | 107 | 78 | 0.17705% | 0 | PASS |
| T2 | 23 | 9 | 0.02043% | 0 | PASS |
| T3 | 20 | 9 | 0.02043% | 0 | PASS |

T0 không dựng LOD0. Không thay cap source hay kit share. Over-cap vẫn là ngoại lệ chưa đạt theo từng nhà; tỷ lệ toàn tập đạt không biến từng ngoại lệ thành đạt. Danh sách đầy đủ actual/shell/module/cap của mọi nhà trong `base/core-caps.json`, `final/core-caps-after-screen.json`; diff mới/bỏ nằm ở `final/core-cap-delta.json`.

| Profile T1 | Loại | Index / family / capTris : cap |
| --- | --- | --- |
| T1 | new | 14081/civic/3796:2548.500, 17413/civic/790:679.875, 14094/civic/502:487.375, 39551/civic/2588:2389.625, 9603/civic/3574:2618.358, 31879/civic/4048:2321.375, 29597/civic/2122:1553.126, 2476/civic/9518:5705.241, 14765/civic/457:362.249, 19899/temple/431:406.998, 31936/civic/438:424.374, 14538/civic/346:323.751, 18647/civic/7608:4447.627, 13307/civic/2136:1295.003 |
| T1 | removed | 6664/civic/4056:4026.103, 14093/civic/1497:1317.752, 21772/civic/3024:3021.376, 16408/fr_shop/62:58.000, 25384/civic/1812:1592.501, 6488/civic/620:612.725, 12125/civic/2856:2158.623, 8832/civic/5957:5216.882, 6530/civic/10695:7000.000, 3972/civic/4416:3241.092, 20110/civic/1584:1085.249, 9616/civic/3338:3056.208, 18327/civic/1728:1203.375, 13472/civic/3056:1309.003, 31662/civic/2184:1691.374, 13489/civic/2296:1830.497, 19147/civic/952:917.000, 13278/fr_shop/62:58.000, 4586/civic/1556:1509.672, 26604/civic/1400:710.625, 26605/civic/803:783.253, 26606/civic/1245:753.499 |

| Profile T2M | Loại | Index / family / capTris : cap |
| --- | --- | --- |
| T2M | new | 8834/civic/10940:10150.136, 23493/fr_shop/44:42.000, 18375/fr_shop/66:54.000, 13898/fr_shop/46:42.000, 20117/fr_shop/84:72.000, 4438/fr_shop/118:110.000, 1128/fr_shop/36:26.000, 20586/fr_shop/124:110.000, 878/civic/709:573.232, 14578/fr_shop/46:42.000, 11701/fr_shop/80:68.000 |
| T2M | removed | 14081/civic/4850:4697.001, 12291/fr_shop/30:28.000, 6664/civic/8106:8052.205, 21772/civic/6575:6042.752, 16408/fr_shop/62:58.000, 26136/civic/730:678.998, 2594/civic/6500:3241.094, 25383/civic/1035:629.998, 1334/civic/3012:1295.000, 15723/fr_shop/32:30.000, 27499/civic/10256:5720.753, 31598/civic/1742:1254.752, 8832/civic/12397:10433.764, 6530/civic/22324:14000.000, 3972/civic/9186:6482.185, 6790/civic/19276:10895.974, 31879/civic/4922:4642.749, 9616/civic/6236:6112.416, 31889/civic/1944:1431.505, 405/civic/3967:3366.652, 18325/civic/14114:5202.751, 663/civic/38608:13545.401, 18327/civic/3435:2206.750, 13472/civic/6544:2618.006, 6307/civic/15420:12116.605, 31662/civic/4264:3382.747, 18353/fr_shop/30:28.000, 35255/civic/7466:6522.248, 19147/civic/2306:1833.999, 14541/civic/1387:1181.250, 467/civic/3248:1085.228, 468/civic/840:752.701, 13278/fr_shop/70:66.000, 4586/civic/3351:3019.344, 26604/civic/2898:1321.250, 26605/civic/1558:1466.506, 26606/civic/2519:1406.998, 33260/civic/3840:1366.745, 3830/civic/3889:2283.618, 13309/civic/4674:2901.502 |

| Profile T2 | Loại | Index / family / capTris : cap |
| --- | --- | --- |
| T2 | new | — |
| T2 | removed | 21766/civic/4776:2434.505, 2060/civic/1868:1845.538, 467/civic/3248:2360.586, 18325/civic/14395:13378.502, 599/civic/14572:12925.419, 663/civic/38889:34831.030, 20127/civic/5741:2616.491, 26604/civic/3017:2967.499, 33260/civic/3840:3084.487, 7093/civic/15740:7475.009, 1334/civic/3118:2900.000, 312/civic/11164:7787.079, 1914/civic/31443:22442.041, 6782/civic/10496:7362.681 |

| Profile T3 | Loại | Index / family / capTris : cap |
| --- | --- | --- |
| T3 | new | — |
| T3 | removed | 21766/civic/4776:2434.505, 2060/civic/1868:1845.538, 467/civic/3248:2710.586, 18325/civic/14395:13378.502, 663/civic/38889:34831.030, 20127/civic/5741:2966.491, 33260/civic/3914:3434.487, 7093/civic/17404:7475.009, 312/civic/12316:7787.079, 1914/civic/31443:22442.041, 6782/civic/10496:7362.681 |

Bốn civic exceptions do XB2aFUFU clipping tạo trước đây:

| Profile | RB index | Base capTris | Final capTris / trạng thái | Cap |
| --- | --- | --- | --- | --- |
| T1 | 4586 | 1556 | đã dưới cap | 1509.6721513683015 |
| T1 | 21772 | 3024 | đã dưới cap | 3021.3758328112763 |
| T1 | 26605 | 803 | đã dưới cap | 783.2528913662775 |
| T2M | 4586 | 3351 | đã dưới cap | 3019.344302736603 |

Cổng `--all` là worst-view submitted counts (có shadow), không phải FPS trên CPU. Bảng dưới giữ riêng LOD0/1/2 và combined bytes. Các view, share, radii giữ nguyên; T0 dùng total-scene limit theo tool có sẵn.

| Tree | Profile | LOD | worst calls | worst tris | max bytes/view | calls cap | tris cap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base | T3 | lod0 | 50 | 384152 | 17803179 | 227.49999999999997 | 2100000 |
| base | T3 | lod1 | 327 | 86142 | — | base | base×1,05 |
| base | T3 | lod2 | 51 | 445337 | — | base | base×1,05 |
| base | T3 | combined | 416 | 787153 | 200841880 | 227.49999999999997 | 2100000 |
| base | T2 | lod0 | 39 | 239090 | 10993866 | 175 | 1400000 |
| base | T2 | lod1 | 334 | 78616 | — | base | base×1,05 |
| base | T2 | lod2 | 51 | 456140 | — | base | base×1,05 |
| base | T2 | combined | 406 | 704078 | 196529810 | 175 | 1400000 |
| base | T2M | lod0 | 21 | 52730 | 4345413 | 91 | 630000 |
| base | T2M | lod1 | 172 | 40401 | — | base | base×1,05 |
| base | T2M | lod2 | 51 | 472544 | — | base | base×1,05 |
| base | T2M | combined | 241 | 565197 | 191927368 | 91 | 630000 |
| base | T1 | lod0 | 9 | 11064 | 1795287 | 62.99999999999999 | 350000 |
| base | T1 | lod1 | 128 | 24532 | — | base | base×1,05 |
| base | T1 | lod2 | 51 | 479942 | — | base | base×1,05 |
| base | T1 | combined | 184 | 511977 | 188691775 | 62.99999999999999 | 350000 |
| base | T0 | lod0 | 0 | 0 | 0 | 120 | 400000 |
| base | T0 | lod1 | 110 | 12918 | — | base | base×1,05 |
| base | T0 | lod2 | 51 | 487934 | — | base | base×1,05 |
| base | T0 | combined | 153 | 497758 | 187299606 | 120 | 400000 |
| final | T3 | lod0 | 50 | 383994 | 17689113 | 227.49999999999997 | 2100000 |
| final | T3 | lod1 | 335 | 173165 | — | base | base×1,05 |
| final | T3 | lod2 | 51 | 481418 | — | base | base×1,05 |
| final | T3 | combined | 427 | 873742 | 221159276 | 227.49999999999997 | 2100000 |
| final | T2 | lod0 | 39 | 239090 | 10881468 | 175 | 1400000 |
| final | T2 | lod1 | 338 | 168708 | — | base | base×1,05 |
| final | T2 | lod2 | 51 | 491746 | — | base | base×1,05 |
| final | T2 | combined | 413 | 784010 | 215255807 | 175 | 1400000 |
| final | T2M | lod0 | 21 | 52316 | 4320399 | 91 | 630000 |
| final | T2M | lod1 | 176 | 92427 | — | base | base×1,05 |
| final | T2M | lod2 | 51 | 506976 | — | base | base×1,05 |
| final | T2M | combined | 245 | 621866 | 207321174 | 91 | 630000 |
| final | T1 | lod0 | 10 | 11064 | 1795287 | 62.99999999999999 | 350000 |
| final | T1 | lod1 | 129 | 62707 | — | base | base×1,05 |
| final | T1 | lod2 | 51 | 514577 | — | base | base×1,05 |
| final | T1 | combined | 189 | 559705 | 202774676 | 62.99999999999999 | 350000 |
| final | T0 | lod0 | 0 | 0 | 0 | 120 | 400000 |
| final | T0 | lod1 | 113 | 40231 | — | base | base×1,05 |
| final | T0 | lod2 | 51 | 523390 | — | base | base×1,05 |
| final | T0 | combined | 156 | 538427 | 200538583 | 120 | 400000 |

| Profile | LOD1 calls ≤base | LOD2 calls ≤base | LOD1 tris ≤1,05× | LOD2 tris ≤1,05× | Bytes ≤1,10× | Tăng chunks/nhà |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | False | True | False | False | False | 590 |
| T2 | False | True | False | False | True | 441 |
| T2M | False | True | False | False | True | 594 |
| T1 | False | True | False | False | True | 638 |
| T0 | False | True | False | False | True | 536 |

Raw cost từng profile được gzip ở `base/cost-profiles/` và `final/cost-cli/`; T3 cuối dùng `final/cost-refreshed/T3.json.gz` sau sửa screen, có SHA raw gốc + danh sách 24 highrise rebuild mọi LOD và full standard-view accounting, không đổi data của các building khác; `final/cost-comparison.json` có danh sách mọi building/LOD tăng chunk. Không kết luận `--all` PASS khi tool trả 2. Các lượt OOM không có đủ output được đánh dấu trong log và không dùng làm số.

| Catalogue | Base | Final |
| --- | --- | --- |
| bytes | 49327 | 49423 |
| sets | 108 | 106 |
| layers | 4989 | 4994 |

| Profile | Card bytes desktop base | Final | Limit | Fits final |
| --- | --- | --- | --- | --- |
| T3 | 1010441568 | 1008896160 | 25165824 | False |
| T2 | 1010441568 | 1008896160 | 25165824 | False |
| T2M | 253273952 | 252884640 | 8388608 | False |
| T1 | 63982048 | 63881760 | 4194304 | False |
| T0 | 63982048 | 63881760 | 4194304 | False |

Đây là catalogue plan, không phải texture đã nạp: published=false vẫn dùng token fallback. Catalogue vật liệu `content/gfx/materials.json` giữ nguyên 447353 bytes, SHA-256 `b1a78e9262d414a8544ed7b509c124260f167eea2d9ef344dce33d42a615bae3` bằng base; không thêm row/texture/program. Card catalogue được sinh lại nên bytes JS có thay đổi; không đánh đồng hai catalogue. Raw trong `final/catalogue-comparison.json`.

## Programs, night và ΔE

| Profile / fixed all-family probe | Base warm programs | Final warm | New after warm | Gate |
| --- | --- | --- | --- | --- |
| T3 | 8 | 8 | 0 | PASS |
| T2 | 8 | 8 | 0 | PASS |
| T2M | 8 | 8 | 0 | PASS |
| T1 | 5 | 5 | 0 | PASS |
| T0 | 4 | 4 | 0 | PASS |

Program profile matrix dùng cùng toàn bộ family fixtures trên base/final và `runProbe` nguyên bản, smoke camera; không chỉnh scene state/material. Raw `final/program-profiles.json`, `final/program-comparison.json`.

| Profile | Base warm programs | Final warm | Final after | New after warm |
| --- | --- | --- | --- | --- |
| T3 | 8 | 8 | 8 | 0 |
| T1 | 5 | 5 | 5 | 0 |

| Parity | Case comparisons | State mismatch | Colour mismatch | Curtain mismatch | RGB mismatch |
| --- | --- | --- | --- | --- | --- |
| nightParity | 240000 | 0 | 0 | 0 | 0 |
| familyNightParity | 240000 | 0 | 0 | 0 | 0 |

Node hour-band suites kiểm windowLit ±1,5 pp. Contract test `wing, added-storey and crown retain canonical lit-window identities at LOD1` so cả actual LOD0 upload lẫn LOD1 cell identities, floor/bay, night/glow ở T3/T2M/T1. Temple hall/lantern giữ night bands chung; obstacle lights ở upper crown corners ≥45 m. Kết quả test/parity thô trong `final/night-node.txt`, `final/new-tests-screen.txt` và `final/visual-release/visual.json`.

| Family | Profile | Condition | Camera° | Mean base | Mean final | max(3,base+0,5) | Gate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fr_shop | T3 | day | 0 | 4.87056 | 3.60360 | 5.37056 | PASS |
| fr_shop | T3 | day | 30 | 5.77043 | 3.15400 | 6.27043 | PASS |
| fr_shop | T3 | day | 60 | 6.11764 | 2.71392 | 6.61764 | PASS |
| fr_shop | T3 | night | 0 | 4.11473 | 3.38149 | 4.61473 | PASS |
| fr_shop | T3 | night | 30 | 4.85526 | 2.86921 | 5.35526 | PASS |
| fr_shop | T3 | night | 60 | 4.96962 | 2.28313 | 5.46962 | PASS |
| fr_shop | T3 | wet | 0 | 4.89758 | 3.85710 | 5.39758 | PASS |
| fr_shop | T3 | wet | 30 | 5.61543 | 3.27391 | 6.11543 | PASS |
| fr_shop | T3 | wet | 60 | 5.83361 | 2.70111 | 6.33361 | PASS |
| fr_shop | T1 | day | 0 | 5.65974 | 4.01079 | 6.15974 | PASS |
| fr_shop | T1 | day | 30 | 6.21219 | 3.30508 | 6.71219 | PASS |
| fr_shop | T1 | day | 60 | 6.71248 | 2.78637 | 7.21248 | PASS |
| fr_shop | T1 | night | 0 | 4.93625 | 3.88596 | 5.43625 | PASS |
| fr_shop | T1 | night | 30 | 5.22422 | 3.03359 | 5.72422 | PASS |
| fr_shop | T1 | night | 60 | 5.59844 | 2.36095 | 6.09844 | PASS |
| fr_shop | T1 | wet | 0 | 5.69923 | 4.32858 | 6.19923 | PASS |
| fr_shop | T1 | wet | 30 | 6.09555 | 3.44724 | 6.59555 | PASS |
| fr_shop | T1 | wet | 60 | 6.46836 | 2.79398 | 6.96836 | PASS |
| fr_villa | T3 | day | 0 | 3.49293 | 3.74167 | 3.99293 | PASS |
| fr_villa | T3 | day | 30 | 3.60204 | 3.85691 | 4.10204 | PASS |
| fr_villa | T3 | day | 60 | 2.80094 | 2.74037 | 3.30094 | PASS |
| fr_villa | T3 | night | 0 | 3.04686 | 3.35286 | 3.54686 | PASS |
| fr_villa | T3 | night | 30 | 3.14077 | 3.33323 | 3.64077 | PASS |
| fr_villa | T3 | night | 60 | 2.50403 | 2.38698 | 3.00403 | PASS |
| fr_villa | T3 | wet | 0 | 3.34265 | 3.53703 | 3.84265 | PASS |
| fr_villa | T3 | wet | 30 | 3.56967 | 3.68060 | 4.06967 | PASS |
| fr_villa | T3 | wet | 60 | 2.71993 | 2.62644 | 3.21993 | PASS |
| fr_villa | T1 | day | 0 | 2.25940 | 2.89153 | 3 | PASS |
| fr_villa | T1 | day | 30 | 2.17501 | 2.75283 | 3 | PASS |
| fr_villa | T1 | day | 60 | 2.25987 | 2.51341 | 3 | PASS |
| fr_villa | T1 | night | 0 | 2.14317 | 2.71988 | 3 | PASS |
| fr_villa | T1 | night | 30 | 1.99234 | 2.51890 | 3 | PASS |
| fr_villa | T1 | night | 60 | 1.92552 | 2.17756 | 3 | PASS |
| fr_villa | T1 | wet | 0 | 2.15187 | 2.73673 | 3 | PASS |
| fr_villa | T1 | wet | 30 | 2.09123 | 2.61950 | 3 | PASS |
| fr_villa | T1 | wet | 60 | 2.17751 | 2.39983 | 3 | PASS |
| civic | T3 | day | 0 | 25.12988 | 22.05299 | 25.62988 | PASS |
| civic | T3 | day | 30 | 25.34648 | 22.77933 | 25.84648 | PASS |
| civic | T3 | day | 60 | 28.22760 | 23.34226 | 28.72760 | PASS |
| civic | T3 | night | 0 | 20.41283 | 18.07628 | 20.91283 | PASS |
| civic | T3 | night | 30 | 20.12007 | 18.17797 | 20.62007 | PASS |
| civic | T3 | night | 60 | 22.05636 | 18.45897 | 22.55636 | PASS |
| civic | T3 | wet | 0 | 23.07210 | 20.30960 | 23.57210 | PASS |
| civic | T3 | wet | 30 | 23.20386 | 20.85101 | 23.70386 | PASS |
| civic | T3 | wet | 60 | 25.72612 | 21.33872 | 26.22612 | PASS |
| civic | T1 | day | 0 | 23.24139 | 19.79016 | 23.74139 | PASS |
| civic | T1 | day | 30 | 26.38373 | 22.73019 | 26.88373 | PASS |
| civic | T1 | day | 60 | 28.13926 | 24.00408 | 28.63926 | PASS |
| civic | T1 | night | 0 | 18.96396 | 16.29764 | 19.46396 | PASS |
| civic | T1 | night | 30 | 20.86063 | 18.12392 | 21.36063 | PASS |
| civic | T1 | night | 60 | 22.11199 | 19.00980 | 22.61199 | PASS |
| civic | T1 | wet | 0 | 21.37526 | 18.25023 | 21.87526 | PASS |
| civic | T1 | wet | 30 | 24.07597 | 20.76032 | 24.57597 | PASS |
| civic | T1 | wet | 60 | 25.66295 | 21.89858 | 26.16295 | PASS |
| highrise_new | T3 | day | 0 | 2.05417 | 3.09135 | 3 | FAIL |
| highrise_new | T3 | day | 30 | 1.96858 | 3.45729 | 3 | FAIL |
| highrise_new | T3 | day | 60 | 0.76259 | 1.51418 | 3 | PASS |
| highrise_new | T3 | night | 0 | 1.92270 | 3.04669 | 3 | FAIL |
| highrise_new | T3 | night | 30 | 1.69688 | 3.04188 | 3 | FAIL |
| highrise_new | T3 | night | 60 | 0.61492 | 1.53804 | 3 | PASS |
| highrise_new | T3 | wet | 0 | 1.97401 | 2.90684 | 3 | PASS |
| highrise_new | T3 | wet | 30 | 1.82428 | 3.15670 | 3 | FAIL |
| highrise_new | T3 | wet | 60 | 0.76849 | 1.45762 | 3 | PASS |
| highrise_new | T1 | day | 0 | 3.18317 | 2.39677 | 3.68317 | PASS |
| highrise_new | T1 | day | 30 | 4.01873 | 2.99054 | 4.51873 | PASS |
| highrise_new | T1 | day | 60 | 3.97160 | 2.68940 | 4.47160 | PASS |
| highrise_new | T1 | night | 0 | 3.24882 | 2.07756 | 3.74882 | PASS |
| highrise_new | T1 | night | 30 | 4.00554 | 2.39166 | 4.50554 | PASS |
| highrise_new | T1 | night | 60 | 3.87905 | 1.94859 | 4.37905 | PASS |
| highrise_new | T1 | wet | 0 | 3.04795 | 2.08676 | 3.54795 | PASS |
| highrise_new | T1 | wet | 30 | 3.86860 | 2.57885 | 4.36860 | PASS |
| highrise_new | T1 | wet | 60 | 3.85264 | 2.22494 | 4.35264 | PASS |
| temple | T3 | day | 0 | 10.87425 | 0.76370 | 11.37425 | PASS |
| temple | T3 | day | 30 | 21.75578 | 5.12463 | 22.25578 | PASS |
| temple | T3 | day | 60 | 30.97368 | 13.54083 | 31.47368 | PASS |
| temple | T3 | night | 0 | 8.95504 | 0.60262 | 9.45504 | PASS |
| temple | T3 | night | 30 | 18.22105 | 5.57072 | 18.72105 | PASS |
| temple | T3 | night | 60 | 26.78795 | 14.24945 | 27.28795 | PASS |
| temple | T3 | wet | 0 | 10.09757 | 0.79371 | 10.59757 | PASS |
| temple | T3 | wet | 30 | 20.19854 | 5.11246 | 20.69854 | PASS |
| temple | T3 | wet | 60 | 28.75904 | 13.45774 | 29.25904 | PASS |
| temple | T1 | day | 0 | 16.22308 | 0.26584 | 16.72308 | PASS |
| temple | T1 | day | 30 | 24.30239 | 6.56271 | 24.80239 | PASS |
| temple | T1 | day | 60 | 31.29083 | 13.93172 | 31.79083 | PASS |
| temple | T1 | night | 0 | 13.25496 | 0.23440 | 13.75496 | PASS |
| temple | T1 | night | 30 | 20.00735 | 7.45137 | 20.50735 | PASS |
| temple | T1 | night | 60 | 27.29464 | 15.48868 | 27.79464 | PASS |
| temple | T1 | wet | 0 | 14.75173 | 0.24315 | 15.25173 | PASS |
| temple | T1 | wet | 30 | 22.44401 | 6.66491 | 22.94401 | PASS |
| temple | T1 | wet | 60 | 29.07461 | 13.93658 | 29.57461 | PASS |

ΔE rows hoàn tất: 90, trượt relative gate: 5. Sample dùng bakeCards wrapper để expand component inputs; family filter giữ camera/condition và builder thực. T2/T2M được cắt theo thứ tự ưu tiên thời gian; T3/T1 phải hoàn tất mới nhận gate. Probe absolute mean≤3 có thể trả false ở cả base; báo cáo so đúng relative threshold binding, không đổi implementation của probe. SwiftShader chỉ chứng minh composition/path consistency, không chứng nhận màu/GPU thật.

## Determinism và tính thuần

| Generator | run | exit | bytes | SHA-256 |
| --- | --- | --- | --- | --- |
| plan | a | 0 | 1101355 | af407e7f0195c8b4be6d8683d19ceac7ab78e60cf94a8829c4a1b8eac0f0954b |
| plan | b | 0 | 1101355 | af407e7f0195c8b4be6d8683d19ceac7ab78e60cf94a8829c4a1b8eac0f0954b |
| catalogue | a | 2 | 49423 | 3f4059b330ccdf31c42f1cb938e6786527e79265cec39078b7aa1ceeee6af22e |
| catalogue | b | 2 | 49423 | 3f4059b330ccdf31c42f1cb938e6786527e79265cec39078b7aa1ceeee6af22e |
| hashes | a | 0 | 2485 | 846146ee6b429c27e443cd60cdd9786993028eb0aeb9def54873a6166a4dc501 |
| hashes | b | 0 | 2485 | 846146ee6b429c27e443cd60cdd9786993028eb0aeb9def54873a6166a4dc501 |

| Output | SHA run A | SHA run B | Byte equal |
| --- | --- | --- | --- |
| silhouette base | 657dcf697406a8a1a6575eef55ac026e51e9a28d4b3ba27a797a953ae93840af | 657dcf697406a8a1a6575eef55ac026e51e9a28d4b3ba27a797a953ae93840af | True |
| silhouette final | 699b36c14856c7cff694d061af33de21b3fa7c5964b9f0b3b3a83b15332992c9 | 699b36c14856c7cff694d061af33de21b3fa7c5964b9f0b3b3a83b15332992c9 | True |
| stupa base | 12ce0bf3642f228decf5fad970449443947b02cd0b35e4a2bafffa7e96f0e5ae | 12ce0bf3642f228decf5fad970449443947b02cd0b35e4a2bafffa7e96f0e5ae | True |
| stupa final | 3ec07ec546e70a07bd418a2529ddf4023bce815c68dedf977c00e630bbcbe6de | 3ec07ec546e70a07bd418a2529ddf4023bce815c68dedf977c00e630bbcbe6de | True |
| neighbours base | 601a7c150d49db2c2dda1d823882abca7c704c712b0b6a1ff55f93a0f391c1e3 | 601a7c150d49db2c2dda1d823882abca7c704c712b0b6a1ff55f93a0f391c1e3 | True |
| neighbours final | 0f5dcfcf7293bc5fd0a55f9d374c4cd1d704f9cf5f0d8e607a4522b7cf51c8cf | 0f5dcfcf7293bc5fd0a55f9d374c4cd1d704f9cf5f0d8e607a4522b7cf51c8cf | True |

Mọi module mới chỉ được import bởi kit/tools/tests. Static pure check cấm ambient random/time/eval/Function/DOM/Three trong module mới; worker round trip và lit identity contract chạy thật. Isolation gate toàn repo vẫn có importer kế thừa `ao_geometry.js → dialects.js`; không tự mở allowlist để giấu lỗi.

## Test toàn bộ, selector, waterbfs và pin thay đổi

| Suite | Tests | Pass | Fail | Skip | Todo |
| --- | --- | --- | --- | --- | --- |
| base root | 3078 | 2950 | 12 | 115 | 1 |
| final CPU root | 3100 | 2972 | 16 | 111 | 1 |

Selector chính thức: `TEST_SELECT pass=1648 fail=59 files=202 ms=1783806 skip=24`. Raw `final/test-select.txt`. Whole CPU chạy tất cả root test trừ hai file mở browser (`gfx_xb2bk_baker_api`, `gfx_xb2c_health`); hai file đó nằm trong browser lane serial của selector, không mở Chromium song song. Whole CPU hoàn tất trước thay đổi import policy và sửa tỷ lệ roof screen. Selector chạy sau import policy nhưng trước sửa screen. Sau sửa screen, toàn bộ 31 test mới và bộ kit CPU được chạy lại; không tuyên bố whole suite đã chạy lại trên hình học cuối. Hash/source freeze ghi rõ từng lượt.

| Kit acceptance lane cuối | Tests | Pass | Fail | Skip | Todo |
| --- | --- | --- | --- | --- | --- |
| all XB2a/b/c/ART trừ health | 228 | 221 | 1 | 6 | 0 |
| health browser serial | 3 | 2 | 1 | 0 | 0 |

ENV skips được giữ nguyên, không tính PASS:

- ﹣ XB2b every core family has complete measured LOD1 coverage: T3 (0.197958ms) # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- ﹣ XB2b every core family has complete measured LOD1 coverage: T2 (0.183292ms) # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- ﹣ XB2b every core family has complete measured LOD1 coverage: T2M (0.177932ms) # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- ﹣ XB2b every core family has complete measured LOD1 coverage: T1 (0.181368ms) # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- ﹣ XB2b every core family has complete measured LOD1 coverage: T0 (0.194241ms) # ENV: set XB2B_CORE_COST_DIR to the measured full-core cost directory
- ﹣ XB2b visible street night lit sets equal at 0, 30 and 60 degrees (0.228214ms) # ENV: set XB2B_STREET_NIGHT_OUT for the serial Chromium street gate

| Core coverage với raw đo đủ 5 profile | Tests | Pass | Fail | Skip | Todo |
| --- | --- | --- | --- | --- | --- |
| gfx_xb2b_core_coverage | 6 | 6 | 0 | 0 | 0 |

Năm ENV skips core-coverage của lượt kit CPU được chạy lại với đúng raw output sau khi toàn bộ cost xong; provenance SHA ở `final/core-coverage-cost/*-source.json`. Không đổi population/build radius hoặc assertion. Raw test `final/core-coverage-tests.txt`.

| World cache retry | Load | Pass | Cache hits | Cache errors | Worker timeouts | Upload errors |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | first | True | 0 | 0 | 0 | 0 |
| T1 | second | True | 1 | 0 | 0 | 0 |
| T3 | first | False | 0 | 1 | 0 | 0 |
| T3 | second | False | 1 | 1 | 1 | 0 |

World result toàn bài: False; các error/request arrays và mọi cell traversal giữ ở `final/health-retry/world/health.json`. T3 first/second cùng `kit cache timeout`; second có 1 worker timeout/fallback. Test exit 1, không OOM trong retry (guard max 6.150.516.736 bytes, stopped=false). Không suy hiệu năng GPU từ timeout CPU/SwiftShader; cache/worker file thuộc must-not nên ghi rõ, không nới timeout.

| Street-night ENV gate retry | Tests | Pass | Fail | Skip | Todo |
| --- | --- | --- | --- | --- | --- |
| gfx_xb2b_street_night | 2 | 1 | 1 | 0 | 0 |

| Street-night | Angle | Missing IDs | Extra IDs | Gate |
| --- | --- | --- | --- | --- |
| T3 | 0 | — | — | PASS |
| T3 | 30 | — | 213585,5040119,6517511 | FAIL |
| T3 | 60 | — | 4445641,4605973,5040119 | FAIL |
| T2 | 0 | — | — | PASS |
| T2 | 30 | — | 4605973,5040119,6517511 | FAIL |
| T2 | 60 | — | 4445641,16243371 | FAIL |
| T2M | 0 | — | — | PASS |
| T2M | 30 | — | 5040119,6517511 | FAIL |
| T2M | 60 | — | — | FAIL |
| T1 | 0 | 9349441 | 3370013 | FAIL |
| T1 | 30 | — | 4072163,5040119,6517511,11606329,16243371 | FAIL |
| T1 | 60 | — | — | PASS |

Occlusion control: True; errors 0. Base opt-in street gate: False; raw cả hai cây giữ nguyên.

Base và final đều trượt 8/12 view; missing/extra IDs và position-failure IDs trùng ở cả 12 view, không có ID lỗi mới. Đối chiếu script ở `final/street-night-comparison.json`. Test vẫn FAIL kế thừa, không đổi assertion.

Street-night gate chạy nguyên file với `XB2B_STREET_NIGHT_OUT`, giữ mọi missing/extra pixel và occlusion check; raw `final/street-night-test.txt` và `final/street-night-retry/street-night-equality.json`.

Các tệp kit CPU chạy đúng danh sách `final/kit-suite-files.json`; health là cùng file acceptance, tách riêng để chỉ một Chromium và tránh RAM pressure. Selector trước đó bị OOM ở world-cache (`final/health-oom.json`), không nhận là PASS. Kết quả retry ở `final/health-retry.txt`/`.exit` và `final/health-retry/`; thiếu completion được ghi là chưa kiểm chứng.

Failures có sẵn trên base (theo đúng tên):

- J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract
- E10 every pinned Git, host or box input declares its environment contract
- E15 allowed shader statements are pinned; interfaces and texture reads equal base
- E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích
- X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures
- X0a all static shader targets exist
- XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist
- immutable authored provenance, pass1/2 bytes, source words and no caller mutation
- CPU fixed-state alias and coverage both pass at the same source camera
- every J11 CSS rule excludes the desktop HUD
- two generator runs produce byte-identical checked-in outputs
- frame annotations reject allocation syntax; blank river and lazy byte budget

Failures mới so base (không sửa test để làm xanh):

- AO1a: generated default data imports inertly and validates against current real inputs
- AO1a: helper-expanded shop occurrence, conservative cutout policy and sibling isolation
- XB3R residency pins every local source even when CITYX is absent
- XB8b1 triangulation fallback is a no-op on three previously working records

AO1 consumer dùng một closure khác có literal dynamic imports và giả định cards là JSON-literal; hai test phát hiện stale upstream kitGeometry. AO1 code/data nằm ngoài allowlist. XB3 residency ghim SHA source/cataloque cũ: bắt buộc owner chạy `material_budget --check` sau merge; không sửa residency hoặc chạy phép kiểm 45–90 phút trong hộp. XB8b1 test ghim full-geometry hash của ba building trước khi kit được thay hình; fixture finite/topology khác vẫn chạy, nhưng pin cũ phải được owner xem lại. Không ghi các lỗi mới này là lỗi nền.

Các failure selector ngoài root suite được giữ riêng trong `final/selector-triage.json`: server I1g child trả null/timeout, KF1c process bị lỗi, và G17b DOM layout/contrast. Các tệp nguồn tương ứng không đổi (`final/selector-unchanged-sources.json`); chưa có đối chiếu base đầy đủ cho các lane này, nên không tự gán chúng là lỗi nền. Root CPU có đối chiếu theo tên như bảng trên.

Các assertion được phép đổi vì ghim số/tọa độ hình học chủ ý:

| Pin cũ | Pin mới | Nguyên nhân |
| --- | --- | --- |
| F5 walls 4×ceil(floors/4) = 12 trên fixture | 8×(ceil(floors/4)+1) = 32 | chamfer tạo tám cạnh + parapet band |
| civic plinth-strip 4 | 14 | nhiều bar/wing và pavilions trong cùng pool |
| party cover=eave | party cover=eave+parapet | fixture che đủ envelope mới; vẫn cấm visible windows sau party |
| pavilion face ở top assembly + projection z<−0,5 | face trong central component, protected massing key; windows z≥−0,05 | lùi flank để projection nằm trong RB |
| French T1 mọi reveal=0, inset=0 | fr_shop fixture chính xác 21 reveal faces; D3-K 0,3 m và window 0,4 m | giữ X12 trên party lots; các family khác vẫn kiểm 0 |

Water BFS raw:

```text
Cửa sông Cấm: TỚI ĐƯỢC ✓
Bến Nghiêng Đồ Sơn: TỚI ĐƯỢC ✓
Hòn Dấu: TỚI ĐƯỢC ✓
Bến Cát Bà: TỚI ĐƯỢC ✓
Vịnh Lan Hạ: TỚI ĐƯỢC ✓
đã ghi water_debug.png 1373 x 790
```

Brand grep toàn repo trả lỗi với hai hit kế thừa (SHELL horizon và iPhone profile); scan phần JS thay đổi trong `final/brand-changed.json` có 0 hit. Đã review một lần hình tự dựng: panels blank, không lettering, không logo/brand, tượng trừu tượng. Không nhận full global grep PASS khi nó còn hit nền.

## Constants provisional và material refs cho host

Chỉ thêm keys KIT_RENDER; các trường không có trong JSON đều gắn `provisional (XB2aART)` và citation XD2-f123 §3 / f456 §3 / f789 §2/§4. Giá trị cụ thể được giữ trong nguồn sau để review, không sửa authored data:

```js
 artTemple:{mieuDepth:4,mieuYard:2,mieuH:3,hallDepth:8.5,modernDepth:10,frontDepth:6,
  sanctuaryDepth:6,linkDepth:3,linkWidth:3,linkWidthFraction:.22,sanctuaryWidth:.35,
  yardDepth:6,gateDepth:3,gateWidth:9,gateH:5.2,modernGateH:7,ancestorsDepth:5,gardenDepth:4,
  hallWidthFraction:.74,podiumMin:.9,podiumMax:1.5,yardH:.04,sideBarM:3,sideBarHeight:.7,
  bellM:3.2,bellH:3.2,sideWidthFraction:.2,bonsaiFraction:.32,statueM:1.6,statueH:3.6,
  stupaM:2.2,stupaTierH:.9,stupaTaper:.83,stupaTierWeights:[.35,.45,.2],stupaPlanWeights:[.65,.2,.15],
  skirtH:1.1,skirtInset:.6,pillarM:.8,gateBeamH:.7,bellRadius:.45,bellMetalH:.9,statueWhite:'#ECE8DE',pondDepth:.3},
 // provisional (XB2aART), XD2-f789 §4: zone minima/fractions and uniform packing;
 // source modules supply gate/bell/stupa/skirt/statue sizes and authored tier/plan weights.
 artHighrise:{roofForm:'flat',parapetH:1.2,frameH:3.6,memberM:.4,frameSpan:6,frameBeamH:1.2,
  finH:[4,8],finSpacing:1.5,finWidth:.24,finDepth:.6,slopedH:[6,9],slopeDegrees:[25,35],
  barSetback:2,canopyH:.2,barTreeAnchors:4,screenArea:[.3,.6],screenH:[3,4.5],
  tanks:[2,6],tankR:.5,tankH:2.5,bmuH:.15,antennas:3,antennaH:3,antennaWidth:.08,antennaSpacing:1.2,
  chamferM:1.5,glazedCornerM:2,glazedRevealM:.25},
 // provisional (XB2aART), XD2-f456 §3 and highrise_new roof/crown modules: member width,
 // frame span, fin width, canopy and antenna spacing; the remaining ranges are authored.
 artScreenClipIterations:24, // provisional (XB2aART), XD2-f456 §3: numerical fit to 30–60% of the actual roof polygon.
 artCivic:{schoolDepth:7.8,hospitalDepth:12,maxBarFraction:.28,minPlanWidth:15,minPlanDepth:12,
  linkFraction:.45,projection:.9,extraH:1.2,joinM:.1,stairWidthFraction:.2,stairExtraH:1.2,
  crownWidth:12,crownDepth:12,crownFraction:.4,crownBaseH:.6,crownPitch:29,
  arcSegments:{T3:12,T2:10,T2M:8,T1:6},gallerySlabMaxH:.3,surveyRoofStep:.35},
 // provisional (XB2aART), XD2-f789 §2: minimum hosts, fractions and arc tessellation;
 // school depth, hospital depth, projection/extra height and crown dimensions follow prose/modules.
 artIdentityStride:1024, // provisional (XB2aART), XD2-f123 §3: stable bay range per massing component.
 artFrench:{minWidth:7,minDepth:5,barFraction:.65,wingFraction:.36,avantDepth:.6,
  avantMin:.8,avantMax:1.5,towerM:3,addedSetbackM:1,minAddedArea:4,cantedBayM:2.5},
 // provisional (XB2aART), XD2-f123 §3 fr_shop/fr_villa: composition fractions/minimum host sizes;
 // projection, tower, setback and canted-bay sizes are the cited authored dimensions.
 artRetrofit:{awningDepth:1.3,awningThickness:.08,awningPitch:10,awningFraction:.8,acCount:3,closedWidth:3.8,closedH:2.4,closedDepth:1.1},
 // provisional (XB2aART), XD2-f123 §3 fr_shop: dimensions only where the authored module has no field.

```

Các refs/uid được dùng thêm so union của cùng family trên base (không phải thêm material row). Tuple là `matRef | texRef | uid`; toàn inventory nằm trong audit release. Host phải kiểm residency sau merge:

**fr_villa**: không có ref/uid mới so union base.

**fr_shop**: `cut|t9_windows_a/alu_blue|XD2-f123/xd2_t9_windows_a`; `metal|m.ac_white|flat:metal`; `metal|m.steel_dark|flat:metal`; `roof|roof_ton_rust|XD2-f123/xd2_roof_ton_rust`; `wall|tn_paint_smooth|XD2-f123/xd2_tn_paint_smooth`.

**civic**: `stone|civ.stone.washed|XD5/wall_terrazzo_wall`; `wall||XD5/wall_plaster_cream_a`; `wall||XD5/wall_plaster_cream_b`.

**temple**: không có ref/uid mới so union base.

**highrise_new**: `f5.glass_blue||XD2-f456/f5_curtain_blue`; `f5.glass_green||XD2-f456/f5_curtain_green`; `f5.glass_neutral||XD2-f456/f5_curtain_neutral`; `f5.inox||flat:metal`; `f5.trim.screens||XD2-f456/f5_trim_fins_rails`.

## Tự phê bình, HOST và còn mở

Chi phí LOD1 tăng vì giữ cả component/roof/crown và dùng thêm một số pool hiện có trong từng building; việc merge theo pool chưa giữ được số chunk/call của base. Đây là thiếu sót triển khai cần sửa, không phải lý do tăng budget. Năm ΔE cao tầng T3 cũng cần xử lý trong path card/massing trước khi đóng mục 6. CPU raster cho thấy khác biệt hình khối và mức giữ silhouette trong fixture/core đo được; không chứng minh thời gian render thật của số triangle thêm, memory trên điện thoại, art texture đầy đủ, perceptual colour hay draw scheduling trên GPU thật. Core temple nhỏ nên nhiều compound rơi vào fallback; phải xem từng record thay vì suy từ synthetic. Không có parcel thật nên không suy sân/vườn hay collision từ phần lõm của massing.

- HOST: real-GPU/gpulock shots T3/T1 và các crown/temple/civic views; đo GPU time, residency và phone memory theo profile, không theo touch input.
- HOST: full-art KTX2 bake theo `## Card bake runbook (host)`, kiểm density/residency và freshness trước publish; không publish catalogue hiện tại vượt card-memory plan.
- HOST: **XB3 residency `material_budget --check` after merge**; đồng bộ nguồn mới và xem các ref/uid liệt kê trên, không tăng cap.
- HOST/AO1: hợp nhất cách tính closure/đọc compressed catalogue, rebake consumer riêng và chạy lại test upstream.
- HOST/XB8: review geometry pins của ba record bị kit ART thay đổi.
- Cắt theo deadline: acceptance 10 in-game smoke, toàn bộ best-effort item 7 (a→e) chưa làm; không chạy game-shot smoke hoặc nhận perf PASS; health/cache có boot riêng nếu hoàn tất, ghi đúng lane ở phần test.
- Còn mở ngoài scope: villa low-tier boundary và parcel/yard data; F11 row end caps (không có F11 core); DESIGN numeric-p recovery; hourly colour temperature/lamp spectra; XB4c light-grid; XB5b/G8 legacy shop signs; XB6 trees/gardens; X0e/XB3 texture/atlas ingestion; mọi budget change và publishing cards.
- Item 7 còn mở: reflex-hip split events (giữ finite-edge fallback), lean-to market rows, F12 scaffold/net/hoarding/crane/foundation/sag, tube/collective roof-balcony clutter/AC distribution, warehouse yard chỉ với parcel/yard supplied.

Scope/source checks: 0 tệp lệch freeze; 0 path ngoài allowlist; runtime chỉ 1 / 1 / js/gfx/kits/runtime.js; 0 dòng source viết tay mới dài >1.000 ký tự. Generated plan/cards giữ format serialization vốn có; fixture mới 1186 bytes. Bằng chứng `final/scope-proof.json`, `final/source-constraints.json`.

## Trạng thái các cổng bắt buộc

| Cổng | Kết quả | Giới hạn / lý do |
| --- | --- | --- |
| 1 / tests | FAIL | 31 test mới xanh; 1 kit isolation kế thừa; 4 root regressions mới; health/ENV lane theo bảng test |
| 2 / feature presence | PASS trên ma trận | 168 main + 18 stupa rows; crown/temple pairwise đạt |
| 3 / X12 | PASS trên ma trận | coverage/height/part keys + family medians so base đều đạt |
| 4 / X13 | PASS trên core audit | 0 identical pairs; 0 share failures; fallback nêu theo giá trị/host |
| 5 / caps | PASS | Số profile audit cuối 4/4 |
| 5 / cost | FAIL | raw cuối T0,T1,T2,T2M,T3; LOD1/2/chunks/bytes vượt, không đổi budget |
| 5 / programs | PASS | Toàn ma trận trong final/program-comparison.json |
| 6 / determinism/purity | PASS; isolation kế thừa FAIL | plan/cards/hashes/silhouettes byte equal, worker/pure tests đạt; importer AO1 có sẵn vẫn trượt |
| 7 / freshness | PASS | closure temp edits, stale fallback, stale bake refusal, plan/card SHA/cache key |
| 8 / night | Node/parity PASS; street raster FAIL kế thừa | 2 × 240.000 so sánh 0 mismatch; 8/12 street view trượt giống base; 0 ID lỗi mới |
| 9 / DeltaE | FAIL | 5/90 relative rows trượt; T2/T2M cắt theo cut order |
| 10 / game-shot | CUT | ưu tiên đo core/cost; không dùng SwiftShader cho perf |
| 11 / copyright/brand | changed code PASS | 0 hit mới; 2 hit global kế thừa; review generic blank panels/statue |

## Diff stat

```text
KNOWLEDGE.md                                 |  16 +
 docs/XB2aART_REPORT.md                       | 940 +++++++++++++++++++++++++++
 docs/gfx/XB2_KITS.md                         |  61 +-
 js/gfx/kits/assemble.js                      | 259 ++++++--
 js/gfx/kits/cards.js                         |  30 +-
 js/gfx/kits/cards_data.js                    |   2 +-
 js/gfx/kits/highrise.js                      |  72 ++
 js/gfx/kits/lod0.js                          |  35 +-
 js/gfx/kits/lod1.js                          |  94 ++-
 js/gfx/kits/lod2.js                          |  41 +-
 js/gfx/kits/massing.js                       | 379 +++++++++++
 js/gfx/kits/plan_core_data.js                |   4 +-
 js/gfx/kits/render_consts.js                 |  31 +
 js/gfx/kits/runtime.js                       |   2 +-
 js/gfx/kits/temple.js                        |  62 ++
 tests/fixtures/gfx_xb2a/building_hashes.json |  56 +-
 tests/fixtures/gfx_xb2aart/visual.json       |  13 +
 tests/gfx_xb2a_followup.test.mjs             |  13 +-
 tests/gfx_xb2a_polish.test.mjs               |   8 +-
 tests/gfx_xb2aart_contracts.test.mjs         | 119 ++++
 tests/gfx_xb2aart_freshness.test.mjs         |  68 ++
 tests/gfx_xb2aart_massing.test.mjs           |  46 ++
 tests/gfx_xb2b_families.test.mjs             |   7 +-
 tools/gfx/bake_kit_cards.mjs                 |  14 +-
 tools/gfx/kit_cost.mjs                       |   5 +-
 tools/gfx/kit_plan.mjs                       |  42 +-
 tools/qa/gfx/xb2aart_audit.mjs               |  88 +++
 tools/qa/gfx/xb2aart_cost.mjs                |  32 +
 tools/qa/gfx/xb2aart_silhouette.mjs          | 229 +++++++
 tools/qa/gfx/xb2aart_visual.mjs              |  44 ++
 tools/qa/gfx/xb2b_probe.mjs                  |  12 +-
 31 files changed, 2710 insertions(+), 114 deletions(-)
```

STATUS: NO-GO: sau mục 1 còn 2 lỗi consumer AO1; mục 6 tăng chunks/chi phí LOD1–LOD2 và bytes vượt cổng, 5/90 ΔE cao tầng T3 trượt; pin residency XB3 và geometry XB8 chưa đồng bộ; world/cache T3 có cache/worker timeout; không đủ điều kiện đóng mục 0–6
