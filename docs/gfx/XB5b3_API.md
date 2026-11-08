# XB5b3 — kerb và quán

Hai producer thuần, chưa nối vào `place.js`/renderer:

```js
import {kerbPass} from '../../js/gfx/street/kerb.js';
import {seatingPass} from '../../js/gfx/street/seating.js';

// input đã qua prepareStreetInput; hour hữu hạn trong [0,24).
const state = createDressingState(input);
// Trong composition: chạy pass 1, 2, 3 trước đây.
kerbPass.run(state);    // { id: 4, name: 'kerb', run }
seatingPass.run(state); // { id: 5, name: 'seating', run }
const plan = finishDressingPlan(state, profile);
```

Chỉ `street_data.js`, `seed.js` và `layout.js` là dependency runtime của phần mở rộng riêng `stalls.js`. Không import facade/bikes/clutter của job song song. Không đọc JSON runtime, clock toàn cục, DOM, renderer, tài nguyên mạng hay NPC. Producer không tạo collider. Một lần gọi lại cùng state là idempotent; đổi giờ phải tạo state mới từ input mới. RNG của từng quyết định mang side, ID/slot ổn định và pass; giờ chỉ quyết định presence/spread, không đổi seed của thùng rác, bollard hoặc part layout.

## ID, collection và ownership

Pass 4 xuất bins, bollards, carts/stalls và **mọi** ô dù. Pass 5 xuất các piece của bốn `STREET_RULES.quan_sets`, kể cả kit trà, ice box, carton và stack khi đóng cửa. Quan pieces nằm trong `state.seats` theo ABI XB5b1; `seat` lồng trong piece là descriptor chỗ ngồi, không phải một instance nữa.

ID của quán thường là `<bayId>/quan`; quán trà cạnh anchor dùng `<anchorId>/tea`. Ô dù chỉ có ID `<groupId>/umbrella`, dù xuất hiện qua extra của bộ trà hay mật độ của pass 4. `stall_table_umb` có canopy tích hợp, không nhận ô thứ hai. Nó là một item nguồn, một piece trong bucket `clutter` cùng các cart rời; T0 bỏ cả stall và canopy để không còn bàn/quán. Ownership canopy vẫn thuộc pass 4, không tạo dù rời thay thế. Một group có thể chạm nhiều cell, nhưng trimming vẫn nguyên nhóm và tính mỗi piece vào cell thực của pose. `seq` chỉ xuất hiện sau `finishDressingPlan` và do helper XB5b1 gán theo stable ID.

Một piece có `id`, `groupId`, `pass`, `item`, `kind`, `bucket`, `collection`, `side`, `bayId`, pose/scale, `body`, `canopyBounds`, `canopyLift`, `count:1` và provenance của layout khi áp dụng. `sourceIndex`, `sourceOffset`, `sourceYaw` (radian), `repeatIndex`, `repeatOffset`, `rowIndex` giữ phép nối với nguồn. Source degrees được đổi sang radian đúng một lần; yaw nguồn được compose với pitch/roll/yaw của parent, không cộng Euler sai thứ tự. Cafe giữ offsets nguồn, còn hướng thực của ghế theo rule “facing the street” của layout. WATERFRONT quay cả nhóm về phía ngoài của bên phố (ngược hướng carriageway).

```js
piece.seat = {
  id: piece.id + '/seat',
  parentGroupId: piece.groupId,
  itemId: piece.id,
  pose: { x, y, z, yaw }, // mặt ghế thật; ghế cafe nhìn ra phố/nước
  capacity: 1
};
```

Tea kit trỏ `supportId` tới đúng table piece và `supportTop` tới cao độ mặt bàn thật (low table 0,45 m), giữ cả transform của table. Descriptor và group biến mất cùng nhau khi trim. Consumer NPC sau này chỉ được đọc descriptor; module này không spawn hay di chuyển người.

## Footprint và source rules

Helper chung mở toàn bộ source parts thành conservative bounds, kể cả bánh xe, tay cầm, card, source tilt 14 độ và canopy. Nó dùng đúng phép nâng canopy lên 2,60001 m và kéo dài trụ như geometry nguồn hiện hành; chân/bệ vẫn trên ground. `canopyLift` ghi phép nâng này cho consumer hình học. Bounds của builder nguồn được test từng vertex; đây không phải chứng nhận renderer mới.

Footprint của group bao gồm rectangle `footprint_m`, mọi repeat/row và extras. Piece đầu và ô dù đại diện giữ envelope đầy đủ; không có instance giả dùng để chiếm chỗ. Các phase kiểm cùng full group trước khi đưa row qua `reservePlacement`; geometry failure loại cả nhóm. Low stools/basins vẫn có clearance prism chạm body band để không lọt qua walk/pano check chỉ vì thấp hơn 0,3 m. Public bins quay dọc kerb để toàn bộ bánh nằm trong dải 0,7 m.

Bounds kiểm cả phần thân và canopy, kể cả pano khi mái dù cao hơn body band và mép mái dù xa shaft; canopy grid tối đa 0,2 m dùng phần bù nửa đường chéo để không bỏ khe. Overhang cũng kiểm carriageway của đoạn đường giao cắt. Bounds kiểm source cells `ok`, occupancy có sẵn, ngoài sidewalk, cửa không-shop, pano, carriageway, walk lane, pole/tree discs và canopy overhang tối đa 0,3 m. Legacy occupancy bit 1 có disc cột thật được kiểm riêng; các bit còn lại thiếu body chính xác nên giữ cả source cell bị chặn. H/W vẫn dùng lane 1,6/1 m của ABI. R giữ gap 0,8 m mỗi 10 m; T tiếp tục giữ lane 1 m theo COMMON, kể cả spread buổi tối. Không nới clearance để đủ mật độ.

Bin candidates có bước 60–90 m trên P/S/T; lobby bollards 1,5 m. Carts chỉ dùng corner/gate/lobby thật và thưa ít nhất 40 m theo arc length, tính trên canonical facts trước mọi placement, không chọn lại sau rejection. Market perimeter stalls là stream khác với carts rời. Umbrella market candidates có pitch 2,5–3,5 m; loại canopy được giới hạn bằng khoảng cách hai hàng xóm canonical để không tự tạo trùng canopy.

Source `repeat`/`repeat_pitch_m`, `extra` probabilities, `people_slots` và hour curves đến nguyên từ ba bảng XD3. Cart có trong `shop.spill` dùng đúng `shop.hours`: cùng `seafood_basins` dùng `dinner_late` ở quán hải sản và `morning_market` ở sạp chợ. Cart extra không có shop owner dùng curve theo loại nguồn; MARKET morning dùng curve chợ và target bắt buộc khi có chỗ. Cafe có hai rows khi sidewalk từ 3,5 m; nếu toàn footprint không fit lane, cả nhóm bị loại. Nhậu sau 18 h mở theo chiều sâu hướng kerb với pitch 1,6 m, số repeat được giới hạn trước reservation bằng chiều sâu có thể dùng; seed số repeat gốc giữ nguyên và có `sourceRepeat`. Closed curve bằng 0 chỉ sinh `stools_stack` với xác suất nguồn 0,5 hoặc không có quán; thiếu clock bỏ toàn bộ scheduled pieces.

French villa không có yard anchors trong ABI nên không tự dựng quán/ô trên sidewalk. Warehouse cấm ô, chỉ dress gate. Civic chỉ có quán/carts ngoài gate lúc 07–08 và 11–12; bollards tĩnh không phụ thuộc cửa sổ này. Pagoda không tự có seller/calendar/gate-axis giả. PARK_EDGE chọn carts tại park gate thật và chỉ dùng dải kerb 0,7 m. Fruit/sugarcane cart nguồn rộng hơn dải này nên bị loại với reason, không dịch qua spill hoặc lấn lane. Hai ID vẫn reachable tại corner có spill phù hợp ngoài PARK_EDGE. Extra umbrella 2,4 m của overlay có seed riêng, dùng chung ID ô của group nên không nhân đôi ô.

## Anchor facts và worker reduction

`input.poleI`/`poleLampI`/`trafoI` là nguồn cột. Existing `bay.evidence.anchors` có thể cung cấp `{id,kind:'tree'|'corner',x,z,radius?}`; đây là convention riêng của producer trong trường evidence đã có, không phải upstream tree adapter mới. Side có `parkGate:{id?,x,z,width?}` là gate thật; boolean hoặc tên không có tọa độ không đủ. Giao lộ chỉ được suy từ intersection hữu hạn của hai road segments không song song trong canonical side index. Đầu đoạn cô lập không trở thành corner.

Tea tại pole/tree/corner dùng xác suất `class.quan * 0.15`, hour curve `tea`, full footprint và cùng source extras. Pole có thể không có bay/wall; chỉ nhóm trà được tạo, không tạo frontage giả. Không có tree/gate facts thì không tự rải cây/cổng; `stats.xb5b3.facts` và `input.completeness.omissions` cho consumer thấy phần dữ liệu hiện có. World adapter phải cấp tree/gate facts thật nếu muốn coverage tương ứng.

Trong test worker, mỗi state giữ toàn bộ immutable input/choices và chỉ chọn `state.bays` của canonical cells được giao; producer không đọc kết quả worker trước. Packets là group proposals chưa có seq, kể cả proposal bị occupancy cục bộ từ chối. Coordinator reduce bằng helper private `reserveGroups` trên state full T3, rồi gọi **một** `finishDressingPlan`. Vì vậy conflicts xuyên cell và cap/group trimming có cùng kết quả như main thread; không ghép các plan đã trim hoặc seq từng shard. Helper private `proposedGroups` phục vụ proof này, không phải renderer/registry API mới. Source public-side proposals không có owner bay có thể lặp packet và được dedupe theo ID khi reduce.

## Accounting và lifecycle

`state.stats.xb5b3` là snapshot sau pass 4/5: groups, attempted/accepted pieces, rejected group/reason, số anchor facts và accounting MARKET theo side. MARKET morning tính riêng `freeM`, `targetM=freeM*0.5`, `candidateM`, `geometryAdmissibleM`, `admissibleM` sau canonical occupancy, `placedM`, `rejectedM` và `shortfallM`. Free metres là union các source runs hợp lệ, bỏ source cells đã bận; admissibility dùng **toàn** footprint. Đây là accounting full-T3 trước profile trim. Consumer composition phải báo thêm counts sau final trim, không coi mục tiêu luôn đạt khi pavement hẹp.

Producer chỉ giữ descriptors; không tạo geometry, materials, texture, canvas, program, warm registration, timer hay listener. Item bounds cache bị chặn bởi catalogue 67 IDs; facts/state/proposal ownership dùng WeakMap và hết lifetime cùng input/state. Replan theo giờ tạo state mới; renderer/NPC consumer tự quản lý lifecycle tài nguyên của mình. Budget submitted/main/shadow, real-world all-cell coverage và factory disposal thuộc XB5b6/XB5b8; source geometry triangle sums trong report chỉ là số đo planning, không phải GPU certificate.
