# XB5b3 — producer kerb và quán

Hai export `kerbPass={id:4,name:'kerb',run(state)}` và `seatingPass={id:5,name:'seating',run(state)}` nhận state của XB5b1. Chạy theo thứ tự trên state T3 đầy đủ, sau facade nếu facade đã có; gọi `finishDressingPlan(state, profile)` một lần sau các pass. Không nối registry, renderer, flag, legacy mesh/collider hay NPC trong gói này.

```js
const state = createDressingState(input);
kerbPass.run(state);
seatingPass.run(state);
const plan = finishDressingPlan(state, 'T1');
```

Mỗi lần đổi `input.hour`, tạo state mới. Các seed hình học, repeats, extra và bin độc lập với seed hiện diện theo giờ. Không tái chạy pass trên state đã có reservation. `seq` chỉ do finish gán cho descriptor mới. Pass 1/2 giữ nguyên dữ liệu/seq trước finish.

## Descriptor và quyền sở hữu

Mỗi mảnh có `id`, `groupId`, `parentGroupId`, `pass`, `kind`, `item`, `side`, `bayId`, `pose`, `scale`, `count:1`, `bucket`, `groundUse`, `shopType`, `hourCurve`, `body`, `geometryBody`, `partTransforms`. Pose dùng mét/radian. Tọa độ y lấy từ `input.groundY`; không cộng cao độ hè cố định.

`geometryBody` là bounds local của hình học riêng. `body` của mảnh đầu mỗi pha là envelope world đầy đủ của nhóm, gồm cả vùng trống nằm giữa các mảnh và footprint nguồn. `canopyBounds` tương tự bao hết tán. `reservePlacement` kiểm cửa không-shop, pano, làn đi bộ, nhà, đường và occupancy T3. Helper kiểm thêm mép vỉa hè, khoảng trống R/H/W, ô `ok/occ`, cột thật (kể cả hai chân cột đôi) và vật cản cao ở cả tán. Envelope AABB của ABI là bảo thủ: có thể loại thêm nhóm trên phố chéo; không nới walkway để đạt mật độ.

`partTransforms` liệt kê `{index,position,scale,pitch,yaw,roll}` tương ứng từng part nguồn. Rotation XYZ của source đổi độ sang radian đúng một lần. Tán được nâng đến đáy 2,6 m và trụ kéo dài trong khi chân giữ ở mặt đất. Consumer phải dùng transform này **thay** transform part nguồn, không áp thêm góc nguồn hay một lượt canopy lift nữa. Đây là mô tả dữ liệu cho owner renderer; chưa có consumer runtime trong gói.

Pass 4 sở hữu mọi umbrella, kể cả extra của `tra_da`. `stall_table_umb` có hai descriptor cùng item/group: body chỉ `partIndices` 0–6, umbrella chỉ 7–8. Phải dựng đúng chỉ mục, không dựng hai lần toàn item. Mỗi descriptor tính một instance cho bucket thật; cap nhóm vẫn nguyên tử. Quán có umbrella sẽ biến mất cả nhóm nếu một mảnh bị loại hoặc cap quán bằng 0.

Pass 5 xuất các mảnh quán ở `seats`, không phải chỉ những vật ngồi được. `layout`, `partIndex`, `repeatIndex`, `rowIndex`, `sourceYaw` cho phép truy nguyên JSON. `tea_kit.supportId/supportTop` trỏ bàn và y bằng đỉnh bàn 0,45 m. Quán nhậu buổi tối trên R/T lặp về hướng kerb và chừa khoảng ngang 0,8 m mỗi 10 m; café hai hàng khi hè ≥3,5 m, với pitch theo footprint nguồn. Café nhìn phố; WATERFRONT nhìn theo normal bên hè ra nước. Góc ±90° của source vẫn lưu trong `sourceYaw`; hướng nhìn của café áp quy tắc văn bản nguồn.

Ghế/đôn/băng có `seatSlots[] = {id,parentId,groupId,pose}`; số slot bằng `people_slots × repeats × rows`. Slot không phải reservation riêng, không cộng đôi cap và không tạo/di chuyển NPC. Closed curve chỉ `stools_stack` xác suất 0,5 hoặc không có quán.

## Facts và thống kê

Carts dùng chosen shop spill hoặc corner thật (hai segment khác road giao endpoint trong 0,25 m, không thẳng hàng). Park gate đọc `side.parkGate` là object hoặc array có tọa độ x/z; không coi boolean/mật độ là cổng. Lọc khoảng cách ≥40 m trên canonical candidates trước occupancy. PARK_EDGE chỉ thử kerb: thân cart không vừa dải 0,7 m trên P/S/T thì loại. Bin 120 L xoay 90° nằm gọn trong dải kerb, bước nguồn 60–90 m. Bollard office/bank/lobby bước 1,5 m.

`stats.kerb.market[]` báo từng side: `freeMetres`, `targetMetres`, `attemptedMetres`, `admissibleMetres`, `acceptedMetres`, `rejectedMetres`, `shortfallMetres`. Free là hợp ô canonical `ok && !occ`; target = 50%. Attempted/accepted là hợp chiều dài bàn sạp 1,8 m, không phải số slot nhân pitch. Admissible loại lỗi hình học, còn occupancy competition nằm trong rejected. Số này mang `planningProfile:'T3'`, trước trim cuối; không phải số mảnh nhìn thấy ở mọi profile. Morning 05≤h<11 ưu tiên target; ngoài khoảng này dùng curve `morning_market`. Pitch market 2,5–3,5 m; umbrella chỉ chọn loại vừa khoảng cách hai hàng xóm canonical.

`stats.dressingRejections` giữ lý do bổ sung ở helper; `plan.rejections` giữ lý do ABI. `stats.seating` báo groups/seatSlots. Từ XB5b3BFU, `treeAnchorsUnavailable:true` chỉ xuất hiện khi input không có mảng facts cây; mảng rỗng là nguồn đã biết không có neo. Trà ở pole, tree hoặc corner dùng xác suất class.quan × 0,15 và curve trà độc lập.

## Neo cây (XB5b3BFU)

`prepareStreetInput` bổ sung tùy chọn `treeAnchors[] = {id,kind:'tree',x,z,candidate?:true}`. Adapter đường world mặc định và SL dùng cùng `ROADS_DT` đọc `TREES` từ `js/mapdata.js`; nguồn này do `tools/process_osm.mjs` lấy từ node OSM `natural=tree`, đã chiếu sang mét X/Z và làm tròn 0,1 m. Nguồn không giữ OSM node ID hoặc loài cây, nên ID mặc định là `tree:<x>:<z>` và kind chỉ là `tree`. Không đọc callback để suy vị trí, không thay dữ liệu sinh tự động. Từ XB5b3BFUFU, nguồn mặc định được lọc như phần thuần của world và mọi neo mặc định có `candidate:true`; chúng còn chờ kiểm tra va chạm runtime.

Caller có `input.sides` riêng hoặc đường nguồn riêng cung cấp `input.treeAnchors` hoặc `ctx.treeAnchors` nếu có facts, ưu tiên input. `input.sides === SL.sides` do adapter legacy gán vẫn dùng nguồn world. Nguồn nhận `[x,z]` hoặc object `{id?,kind?:'tree',x,z,candidate?:true}`. Adapter sao chép, loại điểm không hữu hạn/kind khác, gộp ID trùng cùng tọa độ, loại toàn bộ ID có tọa độ mâu thuẫn, sort ID rồi deep-freeze riêng mảng mới. Không freeze caller. `null`/thiếu nguồn giữ chẩn đoán unavailable; `[]` là nguồn rỗng đã biết. Trường `trees` của consumer khác giữ nguyên. Mọi field ABI cũ và completeness giữ byte cũ; fixture pin ba đường supplied/ROADS_DT/SL được chụp từ base trước sửa.

### Bộ lọc mặc định (XB5b3BFUFU)

`input.js` dùng phương án thu hẹp nguồn mặc định trong allowlist, giữ nguyên byte `world.js` và `terrain.js`. Helper private `worldTreeCandidate(x,z)` phản chiếu đúng ba bước ở vòng OSM `TREES` của world: loại khi `abs(groundHeightNoDeck(x,z) - 2) > 0.4`, `riverFactor(x,z) > 0.01`, hoặc khoảng cách bình phương tới bất kỳ điểm `LM` nào `< 18 * 18`. Dùng truy vấn terrain/mapdata thật, độc lập với callback cao độ/vỉa hè do caller cung cấp. Không dùng `isWater` thay `riverFactor`, không đổi dấu so sánh ở biên. Snapshot này giữ 201/211 điểm (9 bị loại bởi sông, 1 bởi địa danh).

Phần còn lại **không thể tái lập chỉ từ facts thuần**: `freeSpot` gọi `world.resolveCollisions(p, 0.5)` rồi chỉ nhận khi độ dịch chuyển `< 0.3 m`. Kết quả phụ thuộc collider đã dựng, thứ tự trồng cây, fabric và CITYX. Kiểm tra đó vẫn áp dụng tại runtime trong world; `candidate:true` không chứng nhận cây đã được render. Consumer cần danh sách chính xác phải nhận facts sau cổng va chạm runtime. Gói này chưa nối producer vào renderer.

Nguồn explicit từ `input.treeAnchors`/`ctx.treeAnchors` thuộc trách nhiệm caller và không bị lọc lại theo world. `candidate:true` của row explicit được giữ khi copy/chuẩn hóa lại; nếu ID và tọa độ trùng, chỉ cần một row mang cờ thì row gộp giữ cờ, độc lập thứ tự. Không có cờ trên nguồn explicit không tự chứng minh cây đã render. Hai kiểm thử XB5b3BFUFU chạy vòng OSM thật đọc từ source với cổng collision chấp nhận để đối chiếu toàn bộ tập neo mặc định, kiểm cờ/alias/nguồn explicit và không dựa vào world stub của bộ nạp test.

Chỉ neo nằm trong chiều dài segment và dải curb–facade bên đó được thử; building/carriageway/pano có thể loại neo. Nhóm dùng `anchorKind:'tree'`, `anchorId` trỏ ID nguồn, group ID `<side>/tree/<anchor>/quan`. Seed hiện diện `<side>, <fact>:tea, 5` so với `class.quan × 0,15`; seed `<fact>:hour` so với `hours.tea[floor(hour)]`, cùng phương pháp pole/corner. Trà lệch 1,5 m dọc phố; khoảng lệch ngang là 1,4 m cộng chiều sâu footprint trà nguồn 1,4 m để chừa gốc rộng hơn cột. Cả body, floor, extras và canopy đều qua `reserveGroup`; gốc cây có bán kính 0,55 m theo `world.streetTree` cộng biên lấy mẫu 0,1 m, với lý do `tree`/`canopy-tree`. Không nới cửa/làn đi bộ/cap khi nhóm không vừa.

## Worker và lifecycle

`stalls.js` là module private của hai producer; không import sibling chưa merge. Worker giữ canonical input/choices đầy đủ, lọc `state.bays` theo cell được giao. Slot bên phố thuộc bay canonical gần nhất; side không có facade vẫn được dùng tọa độ pole/corner thật cho trà, không tạo bay. Proposal của side trống có thể được các worker lặp lại và phải dedupe theo ID trước merge; lựa chọn hàng xóm/carts không đọc vị trí của worker trước.

Private `collectProposals(state)` trả tất cả proposal geometry-valid, gồm cả loser occupancy. Merge lại bằng ABI `reservePlacement` trên một state T3 chung; không merge các plan đã trim. `collectDiagnostics/mergeDiagnostics` gộp hợp đồng đo mét và lỗi theo stable group ID rồi tính lại occupancy. Finish mới sort ID và gán seq. Test shard 1/2/4 kiểm SHA256 của toàn bộ plan cho phố trà qua biên cell, chợ sáng và fixture trà tại bốn cây thật, không chỉ hash vị trí. Mọi worker giữ nguyên mảng `treeAnchors` canonical đầy đủ; phân bay, dedupe ID và merge không đổi.

Cache geometry là Map giới hạn bởi item/part indices; cache nhóm và ledger dùng WeakMap theo state. Không timer, listener, GPU buffer, texture, canvas, material lease hoặc worker do producer tự tạo. Bỏ state/plan là kết thúc đời dữ liệu. Draw-call, submitted triangles, chương trình và GPU Gate B thuộc owner render/composition, chưa được chứng nhận bởi producer thuần.
