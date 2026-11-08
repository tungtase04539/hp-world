# XB5b2 — pass 3 mặt tiền, chưa kích hoạt

`facadePass` từ `js/gfx/street/facade.js` có `{id:3,name:'facade',run(state)}`. Gọi sau `createDressingState(prepareStreetInput(...))`; sau các producer, gọi `finishDressingPlan(state, profile)`. Registry `place.js` vẫn chỉ gồm poles/wires. Pass không tạo mesh, atlas, canvas, texture, collider hoặc đăng ký callback/timer.

```js
const state = createDressingState(normalizedInput);
const proposals = facadePass.run(state);
const plan = finishDressingPlan(state, 'T3');
```

## Đầu vào và tính xác định

Bay, family, ground use, shop type, frame, palette, substrate, age và chữ xuất phát từ ABI XB5b1 cùng ba nguồn XD3 đã ghim. Mỗi quyết định dùng `rng(sideId, stableSlot, 3)`. Xác suất biển là `groundUse.sign × class.signs × family/overlay.signs`, mái là `groundUse.awning × class.awnings × family/overlay.awnings`; chặn ở 1. Kiểm hình học sau chọn có thể loại proposal.

Quy tắc láng giềng xét toàn bộ bay đầu vào theo thứ tự canonical trước khi đặt chỗ. Hai mặt tiền cùng hướng và sát nhau không dùng cùng shop type/palette; khi tập lựa chọn hợp lệ rỗng, ghi diagnostic. Băng rôn cách nhau ít nhất 40 m, kể cả qua ranh giới ô và segment đường. Khoảng cách Euclidean áp dụng bảo thủ cả với đường cong và đường gần nhau.

`state.bays` có thể là một tập con các bay chuẩn hóa để chạy từng ô. `state.input.bays`, `state.choices` và descriptor nguồn phải giữ đầy đủ canonical input. Gọi lại một bay trên cùng state không nhân đôi placement. Khi giờ hoặc dữ kiện thay đổi, tạo state mới từ input mới; không sửa input đã freeze.

`run` trả mảng proposal frozen trước khi resolver loại xung đột. Coordinator ghép **mọi** proposal từ worker, gồm cả proposal thua occupancy cục bộ, dedupe ID, đặt `state.signDescriptors` bằng tập canonical descriptor giống nhau của các worker rồi replay `reservePlacement`. Ghép ownership và diagnostic theo ID, sau đó mới `finishDressingPlan`. Không ghép riêng những hàng đã thắng từng shard và không gán `seq` ở worker. Kiểm thử có main/shuffle/1/2/4 worker trên bốn ô, gồm băng rôn và vỉa hè hẹp.

## Hàng mặt tiền và transform

Tất cả placement mới nằm trong `state.facades`, `pass:3`; `pose` và `scale:[sx,sy,sz]` là transform thực. Yaw dùng radian; local +Z hướng ra phố.

| kind / renderRole | Cách dùng |
| --- | --- |
| `sign` / `sign-face` | Mặt biển đơn vị, tâm tại pose; scale là `[width,height,depth]`. Renderer mặt biển đọc descriptor `sign`; không dựng item xe đẩy. |
| `awning` + `item` | Dùng đúng kit có ID đó, áp dụng pose/scale trên geometry nguồn. |
| `facade_support` / `clearance` | Chỉ giữ occupancy của chân cột. Không dựng thêm geometry; cột đã thuộc item mái. |
| `facade_clutter` + `item` | Kit AC, dây phơi, cây, lồng chim, cờ hoặc bồn; pose được đổi từ datum nguồn sang neo thật. |

Mái có bề rộng bay trừ 0,1 m, độ sâu giới hạn bởi cả sidewalk nguồn và khoảng cách tường–kerb thật. Envelope xét góc nghiêng, sag nguồn và scale, cùng biến đổi nâng canopy/giãn cột đang có trong `buildItemGeometry`. Envelope mái vòm bao cả card LOD1 cao hơn arc LOD0. Nền dưới envelope được lấy mẫu theo bước tối đa 0,2 m; canopy thấp nhất ≥2,6 m. Bạt có hai reservation chân cột độc lập trong cùng group với mái; chỉ nhận nền chân cột đồng mức trong 1 mm, nếu không ghi `awning-support-slope`. Group mái độc lập với biển; lỗi chân cột không xoá biển hợp lệ.

Ma trận renderer tương đương translate(pose) × rotateY(yaw) × scale(scale). Không có trường width/depth/tilt phụ để renderer phải đoán. Support reservations có cùng ma trận với kit; count có tính reservation trong bucket awnings (các profile đều dùng cap chuỗi). Khi tính render cost, bỏ `renderRole:'clearance'` và chỉ đếm một instance mái.

## Descriptor biển và readiness

Descriptor giữ đúng key và được deep-freeze:

```js
{ id, bayId, groupId, cell, shopType, frame, palette, substrate, age,
  words: { primary, secondary }, blade, size: [w, h],
  pose: { x, y, z, yaw }, lit }
```

`secondary` là chuỗi nguồn hoặc null. Không tên người chơi, số nhà, số điện thoại hoặc chữ mới. Blade có pose xoay 90° so với mặt tiền và đáy ≥2,8 m. French band có đỉnh dưới arch impost 0,1 m; thiếu impost thì bỏ. Villa/warehouse/civic chỉ có biển ở gate, civic dùng band và palette white_blue/navy_white. WATERFRONT/PARK_EDGE không có biển hoặc mái; pagoda không có biển. LANDMARK kiểm cả envelope với callback `featured`/`nearPano`, kể cả phần trên body band.

Hàng sign có `replacementId` trỏ tới ID mặt thay thế và `legacyIds` chỉ lấy từ neo đã được adapter nối thật; cart/kiosk chỉ nhận ID thuộc đúng owner được chọn trong bay. `state.ownership` chứa `{id,signId,replacementId,legacyIds,ready:false,ownerId?}`. Producer **không** chứng nhận font/atlas đã sẵn sàng. Consumer chỉ thay legacy ID sau khi factory xác nhận đúng replacement ID đã ready; không dùng bay ID làm atlas ID và không ẩn cả atlas. `finishDressingPlan` chỉ giữ ownership của hàng còn được chọn.

## Payload neo được pass 3 đọc

Các payload dưới đây dùng trường opaque `upperAnchors` hiện có của XB5b1; không đòi export hoặc hàm mới từ job chạy song song. Neo trên frontage có `bayId` hoặc được nối với bay gần nhất trong nửa bề rộng bay +0,1 m. Neo trên bay được ưu tiên; ID trùng được dedupe. Pose là world-space, không tự đoán tầng hoặc mái.

```js
// AC: pose.y là tâm khối AC, không cộng thêm 3,2 m từ kit gốc.
{ id, item: 'ac_unit', pose: { x, y, z, yaw? } }
// Chọn theo tỷ lệ từng loại ở một slot tầng trên, hoặc item chỉ định.
{ id, pose: { x, y, z, yaw? }, item?: 'laundry_line' }
// Chỉ neo roof rõ ràng mới có bồn; stand bắt đầu ở pose.y.
{ id, item: 'inox_tank', kind: 'roof', pose: { x, y, z, yaw? } }
// Chỉ event explicit active mới có cờ, không dựng lịch thay thế.
{ id, item: 'flag_holder', eventId, pose: { x, y, z, yaw? } }
// Mặt thuộc owner đang có; không dựng cart_glass/kiosk_steel lần nữa.
{ id, kind: 'sign_face', frame: 'cart', ownerId,
  pose: { x, y, z, yaw }, legacyIds?: [actualLegacyId] }
```

Flag yêu cầu `input.events` có `{id:eventId,kind:'holiday',active:true}`. `kind:'roof'` và neo flag phải ở trên ground +2,6 m. Thiếu event/roof/upper/owner được ghi vào `state.stats.facade.diagnostics`. Cart/kiosk còn dùng hour curve nguồn; giờ không có thì chưa đặt mặt. Biển cố định không biến mất theo giờ đóng cửa; lightbox/blade/cube sáng theo đêm và night class nguồn.

AC/laundry/plants/cage dùng tỷ lệ `.35/.25/.30/.06` nhân family `ac/laundry/plants/cages`. Không tạo upper slot từ số tầng. Villa chỉ nhận neo tại bay gate; các family khác dùng neo thật và multiplier của mình.

## Các chỗ nguồn chưa đủ — chưa được chứng nhận hoàn tất

- `highrise` và `kiosk_temp` có multiplier mái dương nhưng thiếu `awning_types`. MARKET cho phép chọn bạt với xác suất nguồn 0,5; nhánh còn lại của `market_hall` cũng thiếu bảng loại. Pass ghi `awning-types-unavailable`, không tự tạo phân bố. Owner nguồn cần bổ sung bảng có thẩm quyền trước nghiệm thu đủ các nhánh này.
- `vacant.sign=.05` nhưng `shop_types=[]`; không có join shop/word hợp lệ để tạo descriptor frozen. Pass ghi `sign-word-join-unavailable`; blank band và banner cho thuê của nhánh vacant còn thiếu. `vlxd` tồn tại trong 52 shop type nhưng không thuộc ground-use mix nào; 50 type có chữ và có join đều đạt kiểm tra reachability, `sap_cho` đúng là không có biển.
- Core plan của tuyến RB kiểm trong hộp không cung cấp upper/roof anchor. Diagnostic giữ rõ thiếu này; không coi số upper bằng 0 là gate thế giới đã đạt.

Chi phí kit/clearance đã kiểm bằng builder hiện có. Draw calls, sign factory, glyph, atlas, warm programs, full-world budget và visual/GPU thuộc các job render, activation và nghiệm thu cuối. Xem `docs/XB5b2_REPORT.md` và bằng chứng ngoài repo.
