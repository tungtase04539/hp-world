# XD7 — Phân khu và vị trí đề xuất cho vành 10 km

Trạng thái: chủ dự án (chat 13/11/2026) đã duyệt **một** bản đồ tổng. Payload do `xd7_build.mjs` sinh luôn có `approved:false`; chỉ `tools/gfx/xd7_approve.mjs --approval content/gfx/xd7/approval.json --dir content/gfx/xd7` được đóng dấu `approved:true`, ràng buộc SHA-256 byte bản đồ và payload nguồn chưa duyệt. Gói này chỉ sinh dữ liệu offline và tài liệu. Không thay đổi thế giới chạy, bảng v2, giá, ngân sách hay tuyến xe.

Quyết định chủ dự án (2): “(2) vành 10 km — Claude Design làm theo tỉ lệ khu trung tâm (1,6–6 km dày như trung tâm, 6–10 km ≈ ½), chủ dự án duyệt 1 bản đồ tổng;”. Giữ “mỗi mặt tiền một chủ”. Quyết định (3) được chép nguyên văn trong `policy.ownerDecision3`, thuộc XB1R; XD7 không thi hành cap hay tái tạo predicate nhà nhỏ.

## Nguồn, tọa độ và phép tính (Quy tắc 1)

Đơn vị mét thật, gốc Nhà hát lớn, +x đông, +z nam; Bắc là −z. Ô 450 m theo `floor(x/450),floor(z/450)`. Nhãn A/B là nhãn **tâm ô** của R0, không cắt ô tại 6/10 km. Vì thế ô mép có thể vượt vòng tròn. Công trình thuộc vành khi centroid r > 1.750 m và có sector; trung tâm đo centroid r < 1.600 m. Không đếm vùng đệm 1.600–1.750 m.

Tất cả độ dài lấy từ **cùng** `readRing(ring,'graph')`, bao gồm đường trung tâm. Từng đoạn thẳng của polyline chia đều thành phần dài ≤ `basis.pieceMaxM`; gán phần theo midpoint. Mặt tiền dùng c p/s/t hoặc r có tên NFC khớp `^Phố\s`; buýt chỉ p/s/t. Phần r < coreM thuộc trung tâm, phần r > bandM có sector thuộc nhãn vành của ô. Tính chiều dài từ tọa độ, không cộng hai chiều xe thành hai con đường.

Cơ sở sạp là tổng diện tích footprint các family dân cư trong `basis.residentialFamilies`: tube (và các generation tube* nếu có), fr_shop, fr_villa, collective_old, highrise_new, f10_suburban, f11_estate, f12_roadside. Trung tâm dùng `loadCore()` → `prepare()` → `classify()`. Vành dùng bundle R0b, không phân loại lại hoặc lọc flags khỏi phép đo.

Số đang có lấy từ bảng hiện hành: tổng `shops.counts.frontsByZone`, `shops.counts.stalls`, số `transit.positions` có kind bus_stop. Không dùng tổng điểm dừng D7 cũ. Công thức mỗi kind: `density = coreCount/coreBasis`; `target = round(density * ringBasis * ringFactor)`, mặc định A=1, B=0,5. Số liệu hiện hành nằm ở JSON và báo cáo sinh tự động.

So sánh theo đất chỉ để chủ dự án đánh giá lựa chọn: `round(coreCount/coreLandKm2 * ringLandKm2 * factor)`. Lưới đất có bước `basis.sampleM`, phase tâm mẫu (7,5 m với bước mặc định 15 m) trùng raster R0. Trung tâm dùng `groundHeightNoDeck`, nước khi h < 0,25. Vành đọc Int16 centimet từ `terrain_15m` đúng thứ tự sector nguyên bản, nước khi h < 0,25 **hoặc** nằm trong polygon nước OSM không phải wetland; tôn trọng lỗ polygon. Chỉ đếm mẫu thuộc phần sở hữu r > bandM. Không dùng so sánh đất để đặt vị trí.

## Phân lớp, mix, bề mặt và dressing (Quy tắc 2–3)

`coverage = footprintArea / (landKm2 * 1e6)`. `c50` là median coverage của mọi ô 450 m có cả bốn góc nằm trọn trong r < coreM. Mẫu số đất của ô chuẩn dùng cùng lưới trung tâm. Báo cáo ghi số ô, c50 và hai ngưỡng thực.

Thứ tự khớp đầu tiên, đọc toàn bộ ngưỡng từ params:

1. `nuoc` / “Sông, hồ, biển”: landShare của mẫu thuộc vành < 0,20.
2. `cong_nghiep_cang` / “Khu công nghiệp / cảng”: phần đất trong hợp landuse industrial/port/military/landfill ≥ 0,50, hoặc diện tích footprint port_warehouse+civic ≥ 0,60 tổng footprint.
3. `pho_day` / “Phố dày”: coverage ≥ 0,50 × c50.
4. `pho_thua` / “Phố thưa”: coverage ≥ 0,20 × c50.
5. `lang_ruong` / “Làng và ruộng”: còn lại.

Landuse share là tỷ lệ mẫu **đất** có điểm nằm trong polygon, không dùng bounding box làm diện tích. Overlap cùng loại chỉ đếm mẫu một lần. Histogram family đo từ bundle và so `sector_stats.buildings.families`. Khi khác, ghi thêm `committedFamilies`, liệt kê `audit.familyDifferences`; số đổi tối thiểu là nửa tổng chênh lệch tuyệt đối histogram. Hơn 1% công trình đổi family làm PARTIAL. `buildings`, `dominantFamily`, `dominantShare` chỉ mô tả dữ kiện. Không thêm family weights và không thay family từng nhà.

Dispatch này không có `tools/gfx/xb1_lib/cellmix.mjs`: mọi `cellMix:null`, báo cáo “XB1R chưa gộp”. Không giả lập `cellMix`, `smallHouse`, `strictAudit` hay các ngưỡng XB1R. Policy có authority `content/gfx/cell_mix.json (XB1R)` và lặp nhà bắt buộc “no two identical houses near each other (G1/G2 = 0 within 60 m), mandatory in every class”. Khi XB1R được gộp, receiving job phải bổ sung gọi đúng API thực; không diễn giải null là được miễn cap.

Dressing theo lớp: phố dày → `pho` (mọi mult ×1), phố thưa → `ven_do`, làng/ruộng → `lang`, công nghiệp/cảng → overlay XD3 `PORT`, nước → `none`. Params chứa đủ signs/awnings/quan/umbrellas/bikes/clutter/wires/stalls; khóa không liệt kê dùng defaultMultiplier=1. `langPoleClasses` giới hạn cột điện p/s/t/r, không ngõ. `dressing.PORT` chép nguyên overlay hiện hành, còn `industrialOverlay` là tham chiếu PORT. MARKET/WATERFRONT/PARK_EDGE/LANDMARK vẫn áp lên theo `when` của XD3; XD7 không ghi đè điều kiện đó.

Fields là hợp landuse farmland/paddy/meadow/orchard/plant_nursery/greenhouse_horticulture/greenfield; `fields.presentKinds` liệt kê loại thực có. Chỉ trong lang_ruong, open land là mẫu đất cách **mọi** footprint ≥25 m và mọi tim đường/ngõ ≥12 m. Footprint cản gồm RB (kể cả band) và bundle, không lọc flags. Không tạo vật thể mới. `fieldShare`, `openLandShare` chia số mẫu phù hợp cho số mẫu đất. Ponds chỉ là polygon nước pond/basin/reservoir hoặc landuse aquaculture/salt_pond; `pondShare` cũng chia trên **đất** theo đề, nên polygon nước đã bị mask thường cho 0. Không bịa ao.

`samples.A`: A, pho_day, 3.000≤rc≤5.000 m, nhiều nhà nhất. `samples.B`: B, lang_ruong, 7.000≤rc≤9.000 m, ≥50 nhà, lớn nhất fieldShare+openLandShare+pondShare. Tie theo key thứ tự mã ký tự, không theo locale. Không có thì null và PARTIAL.

## Thứ tự đặt và phân bổ

Thứ tự cố định: **điểm dừng → chợ/sạp → mặt tiền**. Điều kiện Acceptance không đặt ở nuoc/cong_nghiep_cang áp cho cả ba loại; trường hợp nguồn rơi vào lớp đó bị bỏ tại chỗ và ghi lý do. Chỉ mặt tiền có các khoảng cách rõ tới sạp/điểm dừng. Không phát minh bán kính cấm sạp quanh điểm dừng khi đề chưa cho con số.

Mặt tiền và điểm dừng chia quota theo km đường phục vụ của từng sector bằng phần dư lớn nhất. Floor trước; phần còn lại theo phần lẻ giảm dần rồi key. Điểm dừng hub hợp lệ được giữ trước quota. Điền từng ô theo score/priority, phần thiếu tràn sang 8 ô kề cùng nhãn vành theo key, cuối cùng toàn vành theo score. Cả hai vành cùng kiểm giãn cách; xử lý A trước B. Quota có thể dồn khỏi góc thiếu cung; không đồng nhất quota với số thực đặt.

**Trường hợp chưa có quy tắc:** đề cho target sạp theo vành và capacity từng chợ, nhưng không cho phép chia quota sạp theo sector/góc. Không dùng diện tích dân cư để tự tạo một trọng số quota thứ hai. `sector.quota.stalls` và target/shortfall sạp theo quadrant = null; `placed.stalls`, supply và target sạp **cấp vành** vẫn đủ. Đây là PARTIAL được ghi rõ cho Claude Design/G0 bổ sung; không cản việc sinh proposal vị trí và bản đồ. Không hỏi/chờ duyệt trong hộp.

## Mặt tiền (Quy tắc 4)

Pool dùng đúng R0b eligibility về frontDistance ≤15 m, frontage 3,5–12 m, area 40–400 m² và bốn flag loại lm/osmWet/terrainWet/sliver; chỉ mở rộng family thành tube/fr_shop/collective_old/highrise_new/f10_suburban/f11_estate/f12_roadside. Đường p/s/t hoặc r có streetKey trong tập P. P là `streetName(e.name)` của cạnh r có tên NFC khớp `^Phố\s`. `streetName()` đã bỏ tiền tố Phố/Đường và lowercase; tuyệt đối không test tiền tố trên streetKey. Key đồng thời có đường r không mang tiền tố Phố vẫn giữ, thống kê trong audit/báo cáo.

Door là midpoint frontEdge của footprint bundle. u theo hướng cạnh, n là pháp tuyến ngoài theo chiều winding polygon, yaw=atan2(n.x,n.z). Nếu normal ngoài hướng khỏi đường nguồn của R0b, loại trường hợp đó; không đảo normal vào nhà để ép khớp. `span=min(L−0,6;8)`, yêu cầu ≥3,4. wallA/wallB là hai đầu đoạn mở span quanh door, frontLen là L toàn cạnh. Một lot cho một building/frontEdge. Kiểm ≥30 m giữa các front cùng streetKey, ≥20 m giữa mọi front; ≥12 m tới node graph có degree≥3; không trong polygon chợ thật (kể cả chợ bị bỏ); ≥10 m tới mọi slot được đặt; ≥15 m tới waiting point được đặt. Không chọn lớp nước/công nghiệp/cảng.

Score: floors 2–5 +3, s/t +2 (p +1), frontage 3,8–8 +2, có shop OSM thật hoặc landuse commercial/retail +1. Shop được join từ `features.poi.kind=shop`, polygon chứa centroid hoặc node trong footprint; không sử dụng tên kinh doanh. Tie buildingId. Không cộng cả hai lần khi đồng thời có shop và landuse. `eligibility` giữ area/frontage/flags/landuse/osmShop làm dữ kiện kiểm được; builder còn đối chiếu trực tiếp bundle trước khi ghi.

## Chợ và sạp (Quy tắc 5)

Chợ thật từ từng row poi_candidates.markets, không lấy tên lên đầu ra. Capacity polygon `min(stallsEstimate,150)`; node area 0 dùng capacity12. Nguồn polygon là hợp polygon OSM thuộc cluster và footprint buildingId của cluster. Node-only dùng hàng ven kerb. Chợ có dưới8 slot hợp lệ bị bỏ.

Nếu tổng capacity hợp lệ lớn hơn target, phân tỷ lệ nominal capacities bằng phần dư lớn nhất với sàn8; nếu 8×count>target thì bỏ capacity nhỏ nhất trước, tie id. Slot thực không đủ quota thì chỉ phát số slot có, không tạo lot rỗng. Capacity output vẫn là nominal (không tăng capacity để đủ chỉ tiêu); validCapacity cho biết slot có trước scale, quota là phần phân được, stalls là thực đặt. Trường hợp không đủ8 slot được ghi marketIssues.

Khi phần chợ thật còn thiếu so target, xét điểm dân cư town/suburb/quarter/village/hamlet/neighbourhood trong ba lớp dân cư. Ưu tiên tổng footprint dân cư có centroid trong600 m giảm dần, tie id; điểm phải cách mọi chợ thật, kể cả Chợ Sắt LM.market và các chợ bị bỏ, cùng các hàng làng đã chọn ≥1.500 m. Capacity hàng làng = clamp(round(ha đó × mật độ sạp × factor vành),8,24), `estimated:true`. Dừng khi hết thiếu hoặc hết ứng viên. Hàng cuối giữ capacity theo công thức; nếu vượt target thì ghi surplus, không cắt thành hàng dưới8.

Slot polygon là lưới tọa độ toàn cục bội3 m, nằm trong hợp polygon, inset1,5 m từ **biên ngoài hợp**; không inset nhầm đường nối giữa polygon kề/đè nhau. Thứ tự khoảng cách tới entrance (điểm đường motor gần nhất) rồi x,z. Slot trong nhà chợ được phép: footprint chính là vùng chợ. Slot kerb lấy motor way R0 gần nhất trong150 m, offset `hw+sw/2`, pitch3 m, xét gần điểm snap nhất rồi luân phiên dương/âm dọc cùng way hữu hạn. Bỏ slot cách footprint<2 m hoặc trên nước, giữ cùng sourceRing và lớp được phép. Có thể qua ranh sector cùng vành; stall.sector/quadrant tính tại slot thực, không gán nhầm theo tâm chợ.

## Điểm dừng (Quy tắc 6)

Chỉ ứng viên có snap và graph p/s/t; điểm chiếu trên section cùng wayId được chèn thành nút ảo. `directedDistances` gốc và graph đảo chiều cho khoảng cách từ/về origin; tính phần cạnh tới nút ảo theo chiều hợp lệ, không cộng connector OSM. Một chiều chỉ dùng hướng được phép. Hub đi trước và thắng xung đột; sau đó OSM > gap, p > s > t, tie id. Các điểm chờ cách nhau ít nhất300 m, kể cả khác vành.

Phân quota theo km bus-street giống mặt tiền. Nếu sau nguồn gốc và giãn cách còn thiếu, bổ sung gap250 ở mỗi section p/s/t:250,500,… m, không mang phase qua junction; cách mọi nguồn OSM≥250 m; snap và đi/về đều phải hợp lệ. Lưu src:gap250. Hướng kerb là bên phải hướng xe hợp lệ; hai chiều lấy phía nguồn OSM, gap lấy bên phải polyline. Waiting point offset hw+1, halt offset hw−1,6. Name chỉ lấy tên công cộng OSM và brandHits không có hit; còn lại null. Rà nguồn còn có tham chiếu cơ sở kinh doanh không nằm denylist: `stops.nonPublicNameSourceIds` trong params lưu candidateId đã xác định là tên không công cộng; lược tên thành null và ghi audit, không đặt tên thay. Không thêm tên kinh doanh hay thay bộ lọc chung. Không sinh tuyến; row.routes luôn[].

Chỉ tính tham khảo stops÷8≈vòng; trung tâm17xe/3vòng. Cần chủ dự án/G0 quyết số xe; ràng buộc hiện tại17xe, tuyến03dừng ở Sân Lạch Tray.

## ID, row, zone (Quy tắc 7)

Front:lot.ring_a.f_<sha256(buildingId)[0:8]>, B dùng ring_b. Sạp chợ thật:lot.ring_x.m_<hash market id>_<nnn>; sạp làng:c_<hash place id>_<nn>. Stop:stop.ring_x.<hash candidate id>. Nếu va hash, tăng cả loại lên10hex; va tiếp thì lỗi. Row lot đúng ba key id,kind,zone; không đặt geometry vào shops.lots. Zone là ring_a/ring_b theo sector; quadrant theo dấu chỉ số x,z, 0 thuộc đông/nam. queueZoneProposal của front/stop là ring_a_nw…; stall là ring_a_m_<hash>. Đây chỉ là đề xuất, không thay schema. displayCode độc lập ID, đánh số theo loại/vành/góc.

## Sinh lại và bàn giao

Sửa params rồi dùng cùng lệnh build. `--check` so byte params/district_mix/placement ở out với thư mục thứ hai sau khi mọi bất biến qua. JSON sắp key đệ quy, đầu vào và tie được sắp, không random/Date trong data. Báo cáo sinh từ chính hai JSON; ngày chỉ ở header báo cáo. Placement quá2MiB thì dừng trước khi ghi.

```sh
node --max-old-space-size=3072 tools/gfx/xd7_build.mjs --ring tools/data/ring --bundle /work/tmp/r0b/bundle --attach /work/attach/XD7-in --params content/gfx/xd7/params.json --out content/gfx/xd7 --report docs/XD7_REPORT.md
node --max-old-space-size=3072 tools/gfx/xd7_build.mjs --ring tools/data/ring --bundle /work/tmp/r0b/bundle --attach /work/attach/XD7-in --params content/gfx/xd7/params.json --out /work/tmp/xd7-again
node --max-old-space-size=3072 tools/gfx/xd7_build.mjs --ring tools/data/ring --bundle /work/tmp/r0b/bundle --attach /work/attach/XD7-in --params content/gfx/xd7/params.json --out content/gfx/xd7 --check /work/tmp/xd7-again --report docs/XD7_REPORT.md
node tools/gfx/xd7_map.mjs --mix content/gfx/xd7/district_mix.json --placement content/gfx/xd7/placement.json --attach /work/attach/XD7-in --out docs/XD7_MAP.png
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xd7_*.test.mjs
```

R1e nhận rows/geometry A, R2 nhận B; họ tự qua receiving contract và thêm v2. XB8c2 đọc class,dressing,samples,family; không phân loại lại, không thêm trọng số family hoặc cap85%. Chưa quyết: tuyến xe buýt, số xe, queue zone G0/G8 của vành, quota sạp theo sector. approved:false phải được tôn trọng.

Bản đồ dùng canvas2D + HTML, không WebGL, một trang và một Chromium launch, chờ document.fonts.ready và kiểm glyph ộ; font Be Vietnam Pro Vietnamese và latin từ repo. Không dùng SVG text/tspan. Một overview và inset600px quanh mẫu A, ảnh≤2600² và≤4MB. Không có tên doanh nghiệp/chợ trên bản đồ; chỉ tối đa16 địa danh công cộng.

## Schema district_mix, từng trường

Schema literal: `hp.xd7.district_mix/1`. JSON UTF-8, key sắp đệ quy, newline cuối; giá trị số hữu hạn, làm tròn metricDecimals. Tất cả khoảng cách là mét trừ tên trường ghi Km/Ha.

| Trường | Kiểu và ý nghĩa |
|---|---|
| schema / approved | Literal schema trên / false khi build; true chỉ qua `xd7_approve.mjs` + `approval.json` (chủ dự án 13/11/2026), gắn SHA-256 bản đồ và payload nguồn. |
| sources.baseSha | Commit cuối thay các nguồn dữ liệu bảo vệ, chính là nền dispatch trong hộp; không lấy HEAD mới của commit XD7. |
| sources.files | Map đường dẫn → SHA256 nội dung nguồn (CRLF chuẩn LF); đường dẫn attach được rút thành XD7-in, ring thành ring. |
| sources.paramsSha256 | SHA256 canonical params; không phụ thuộc whitespace đầu vào hay thư mục out. |
| sources.bundle.A / B | SHA256 nội dung giải nén bundle, kiểm với MANIFEST đã commit. |
| coreReference.counts | fronts/stalls/stops đang có lấy từ v2. |
| coreReference.bases | frontStreetKm, busStreetKm, residentialFootprintHa, landKm2 của trung tâm. |
| coreReference.densities | fronts/km front-street, stops/km bus-street, stalls/ha nhà ở. |
| coreReference.c50 / cells | Median coverage / số ô chuẩn nằm trọn core. |
| coreReference.cellMetrics[] | key, landKm2, footprintArea (m²), coverage từng ô chuẩn để kiểm median. |
| classes[] | id, label tiếng Việt, dressing và colour mã màu bản đồ; đúng năm lớp. |
| dressing | defaultMultiplier, pho, ven_do, lang, langPoleClasses, industrialOverlay, additionalOverlays từ params và PORT chép XD3 hiện hành. |
| policy.familyCapAuthority | Tham chiếu authority XB1R, không phải code cap của XD7. |
| policy.ownerDecision3 / repetition | Quyết định (3) nguyên văn / câu ràng buộc G1/G2 nguyên văn. |
| policy.cellMixStatus | “XB1R chưa gộp” ở dispatch này. |
| policy.familyChanged / familyChangedShare | Số công trình đổi tối thiểu từ histogram / tỷ lệ trên tổng bundle. |
| policy.familyDifferenceSectors | Danh sách key khác histogram commit, tie sắp key. |
| policy.stallsSectorQuota | Giải thích null: chưa có quy tắc quota sạp theo sector. |
| fields.kinds / presentKinds | Danh sách loại được phép / loại thực xuất hiện trong features. |
| fields.openLand | Các loại fields, footprintClearM và roadClearM từ params. |
| ponds.waterKinds / landuseKinds / shareBasis | Nguồn polygon được phép và mô tả mẫu số đất. |
| samples.A / B | Key sector mẫu theo Quy tắc3, hoặc null. |
| sectors[].key / ring / quadrant / rc | Ô, nhãn A/B nguồn, nw/ne/sw/se và bán kính tâm ô R0. |
| sectors[].landKm2 / landShare | Diện tích đất phần sở hữu / tỷ lệ mẫu đất trên mẫu thuộc vành của ô. |
| sectors[].footprintArea / coverage | Tổng area công trình có centroid thuộc ô / coverage trên đất. |
| sectors[].industrialLandShare | Phần đất nằm trong hợp nhóm landuse công nghiệp/cảng. |
| sectors[].industrialFootprintShare | (port_warehouse+civic) area / tổng footprint. |
| sectors[].class / dressing | ID lớp và preset hoặc PORT/none đã quyết theo thứ tự quy tắc. |
| sectors[].families / buildings | Histogram family bundle / tổng công trình, gồm cả flags. |
| sectors[].committedFamilies | Chỉ xuất khi khác: histogram sector_stats đã commit. |
| sectors[].dominantFamily / dominantShare | Family nhiều nhất (tie tên) / phần công trình của family đó; null/0 nếu ô rỗng. |
| sectors[].cellMix | null do chưa có XB1R; không phải kết quả cap tự tính. |
| sectors[].fieldShare / openLandShare / pondShare | Tỷ lệ của mẫu đất; openLandShare chỉ tính lang_ruong. |
| sectors[].frontStreetKm / busStreetKm | Độ dài theo midpoint graph, dùng trực tiếp chia quota. |
| sectors[].residentialFootprintHa | Tổng footprint family dân cư của sector /10.000. |
| sectors[].quota | fronts/stops integer từ phần dư lớn nhất; stalls:null do thiếu quy tắc chia ô. |
| sectors[].placed | fronts/stalls/stops integer thực đặt; sạp gán theo vị trí slot. |

## Schema placement, từng trường

Schema literal: `hp.xd7.placement/1`. Geometry đề xuất tách khỏi row v2. Build luôn xuất `approved:false`; `approved:true` chỉ do `xd7_approve.mjs` + `approval.json` (chủ dự án 13/11/2026) đóng dấu theo SHA-256 bản đồ và payload nguồn. Không có tuyến mới.

| Trường | Kiểu và ý nghĩa |
|---|---|
| schema / approved | Literal schema trên / false khi build; true chỉ qua `xd7_approve.mjs` + `approval.json` (chủ dự án 13/11/2026), gắn SHA-256 bản đồ và payload nguồn. |
| frame | unit:metres, x:east, z:south, origin:Nhà hát lớn, mô tả yaw0→+z. |
| sources | Cùng cấu trúc và SHA như district_mix.sources. |
| ratios.coreCounts / coreBases / densities | Số gốc, cơ sở tính và mật độ trước nhân factor. |
| ratios.ringFactor | A/B từ params, mặc định1/0,5. |
| ratios.ringBases | A/B chứa frontStreetKm,busStreetKm,residentialFootprintHa,landKm2. |
| ratios.targets / supply / placed / shortfall / surplus | A/B → fronts/stalls/stops; shortfall=max(0,target−placed), surplus=max(0,placed−target). Supply trước ràng buộc giữa các ứng viên; sạp dùng slot thực có. |
| ratios.landAreaComparison | A/B → từng kind theo công thức đất, chỉ để so sánh. |
| ratios.quadrants | A/B → nw/ne/sw/se → từng kind → target,supply,placed,shortfall. Hai trường target/shortfall sạp là null. |
| fronts[].id / row | ID hash building; row đúng {id,kind:front,zone}. |
| fronts[].sourceRing / sector / quadrant | Nhãn A/B và ô centroid công trình, góc theo dấu ô. |
| fronts[].queueZoneProposal / displayCode | Đề xuất queue zone G0/G8 / mã trình bày độc lập. |
| fronts[].buildingId / edge | Building ID R0b / chỉ số frontEdge, một lot duy nhất. |
| fronts[].streetKey / streetClass | Key streetName đã chuẩn hoá / p,s,t hoặc r có tên Phố. |
| fronts[].door | {x,z} midpoint cạnh, không offset khỏi tường. |
| fronts[].yaw / u / n | Hướng mặt phố / vector dọc cạnh / normal ngoài, hai vector đơn vị. |
| fronts[].span / frontLen | Chiều mở cửa giới hạn / chiều dài toàn cạnh. |
| fronts[].wallA / wallB | [x,z] hai đầu đoạn mở span, không phải hai đỉnh toàn footprint. |
| fronts[].floors / family / frontDistance | Dữ kiện bundle; floors có thể null. |
| fronts[].score | Tổng điểm Quy tắc4, tie buildingId. |
| fronts[].eligibility | area m², frontage, landuse, osmShop bool và flags chỉ gồm bốn flag loại; giữ dữ kiện để kiểm đầu ra không cần chép bundle vào repo. |
| markets[].id / sourceId | ID geometry đề xuất / candidate market hoặc place id gốc. |
| markets[].kind / estimated | market hoặc village_market / false hoặc true tương ứng. |
| markets[].sourceIds | Chợ thật {osm:[ids],buildings:[ids]}, hàng làng {place:id}. Không có tên kinh doanh/chợ. |
| markets[].x / z / sector / sourceRing / quadrant | Tâm nguồn, ô và nhãn vành của tâm, góc tương ứng. |
| markets[].capacity / validCapacity | Capacity nominal; validCapacity chỉ chợ thật: số slot thực tối đa trước scale. |
| markets[].quota / stalls | Số phân theo phần dư lớn nhất hoặc capacity làng / số thực đặt. |
| markets[].road | wayId,c,x,z,dist,section,along,offset. Điểm snap entrance, section:null cho full way; offset hw+sw/2 của kerb hoặc null cho polygon. |
| markets[].slots | [[x,z,yaw],…], một lot mỗi slot; yaw polygon0 là frame trung tính, chưa phải thiết kế aisle; kerb quay normal ra ngoài đường. |
| markets[].placementMode / polygons | polygon hoặc kerb; mảng footprint/OSM polygon nguồn (kerb=[]), dùng kiểm inset và người nhận geometry. |
| markets[].residentialFootprintHa600 | Chỉ hàng làng: cơ sở diện tích trong600 m để tái kiểm công thức capacity. |
| markets[].queueZoneProposal / displayCode | Đề xuất queue zone theo chợ / mã bản đồ tách authority id. |
| stalls[].id / row | ID hash nguồn và số slot; row đúng {id,kind:stall,zone}. |
| stalls[].market / slot | Market geometry ID / chỉ số zero-based vào markets[].slots. |
| stalls[].sourceRing / sector / quadrant | Nhãn vành; ô và góc của **slot**, có thể khác ô tâm chợ trong cùng vành. |
| stalls[].queueZoneProposal | Queue đề xuất chung chợ, chưa đổi schema G0. |
| stops[].id / candidateId / src / hub | ID hash, ID nguồn, osm/gap/gap250, cờ hub nguồn. |
| stops[].x / z / yaw | Waiting point tại kerb và hướng xe. |
| stops[].halt | {x,z,yaw} vị trí xe dừng trong làn. |
| stops[].snap | node ID ảo, x,z,wayId,section,a,b,along,geometryLength,edgeLength,ow,c,dist. Phân số along/geometryLength nhân edge.len để dùng đúng trọng số graph. |
| stops[].wayId / c | OSM way và class p/s/t. |
| stops[].routeMOut / routeMIn | Mét đường có hướng từ/về origin tới snap ảo, đều hữu hạn. |
| stops[].name | Tên công cộng OSM qua brandHits hoặc null. |
| stops[].sourceRing / sector / quadrant | Ô waiting point và nhãn/góc tương ứng. |
| stops[].queueZoneProposal / displayCode | Đề xuất zone và mã trình bày. |
| stops[].row | Chính xác {id,kind:bus_stop,zone,x,z,yaw,routes:[],name}; chưa ghi transit. |
| attribution.osm | copyright,license,attribution URL,licenseUrl sao từ SOURCE. |
| attribution.overture | release,attribution,licenses,licenseURL sao từ ov_ring.source. |
| audit.candidateMatch | total,matched,mismatches[{id,buildingId}], gate midpoint≤0,05m. |
| audit.bundleBuildings / bundleMethod | Tổng record / mô tả kiểm SHA canonical bundle. |
| audit.familyDifferences | [{key,changed,measured,committed}] hoặc []. |
| audit.ambiguousResidentialStreetKeys | P key cũng mang tên r không bắt đầu Phố; vẫn giữ. |
| audit.stopNonPublicNamesOmitted | CandidateId có tên nguồn tham chiếu kinh doanh đã lược thành null; không chứa tên đó. |
| audit.keptHubIds / stopRejectedCounts | Hub candidate IDs được chọn / số ứng viên bị loại theo lý do. |
| audit.marketIssues / frontRejects | Các row chợ dừng tại chỗ, số slot/capacity khi có / thống kê loại front theo điều kiện. |
| audit.hashLengths | front,stop,real,village đang dùng8 hoặc10hex. |
| audit.status / reasons | GO hoặc PARTIAL và các lý do số học/dữ liệu; builder lỗi bất biến thì exit1 trước ghi. |

## Nguồn và giấy phép

Dữ liệu từ tools/data/ring/SOURCE.json:

Copyright OpenStreetMap contributors.
This derived geographic database is made available under ODbL 1.0.
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/

Dữ liệu footprint từ /work/attach/R0-ov/overture/ov_ring.source.json, release2026-09-23.0:

Overture Maps Foundation; OpenStreetMap contributors; Microsoft; Google Open Buildings

- ODbL 1.0 (OpenStreetMap)
- CDLA-Permissive-2.0 (Microsoft)
- CC-BY-4.0 / ODbL (Google Open Buildings)

https://docs.overturemaps.org/attribution/

Không dùng imagery hay ảnh Street View. Nội dung bản đồ và mã XD7 tự tạo. Các tên trong attribution được giữ nguyên vì nghĩa vụ giấy phép.
