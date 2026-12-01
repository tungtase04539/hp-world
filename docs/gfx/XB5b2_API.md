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
| `sign` / `blank-sign` | Biển vacant trống: dựng `item:'sign_band'` với pose/scale nguồn như một kit. Không có `sign`, `words`, palette hay bước vẽ chữ. |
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

### Vacant: blank band, không có descriptor chữ (XB5b2BFU)

Nguồn `ground_uses.vacant` quy định `sign:.05`, `shop_types:[]` và ghi “5 % carry a faded blank band sign”. Pass chọn band bằng chính `rng(sideId,bayId+':sign',3)` với `.05 × class.signs × family/overlay.signs`, rồi kiểm clearance/cap bình thường. Band dùng geometry/màu sẵn có của kit `sign_band`, rộng bay trừ 0,1 m, giữ chiều cao/độ sâu nguồn; French band vẫn nằm dưới impost và trên ground +2,6 m. Không thêm trọng số frame/palette hoặc shop type giả.

Hàng có `renderRole:'blank-sign'`, `item:'sign_band'`, `bucket:'signs'`, `wallAttachment:true`, `replacementId` và `legacyIds` thật nếu được cung cấp. Nó nằm trong `facades`, không nằm trong `signs`/`signDescriptors`; ownership không có `signId` vì không có descriptor chữ, còn `ready:false` chờ consumer dựng kit. Không gửi hàng này vào atlas/glyph painter. Guard chữ có nguồn giữ nguyên cho mọi descriptor có chữ.

Chọn bảo thủ chỉ làm band trống ở tỷ lệ 0,05. Ghi chú nguồn còn nhắc banner “CHO THUÊ” 10 %, nhưng không có join/representation có cấu trúc cho vacant. Không phát sinh banner hay chữ từ ghi chú; câu hỏi về banner riêng, palette và mức phai cụ thể được ghi ở `docs/XB5b2_REPORT.md`.

Câu hỏi mở cho owner (XB5b2BFUFU): có duyệt banner “CHO THUÊ” riêng ở tỷ lệ 10 % không, và mức phai của band vacant phải được biểu diễn bằng palette/substrate/age nào? Cả hai quyết định còn chờ owner; chưa triển khai banner 10 % hoặc mức phai mới.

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

## Anchors the consumer adapter must supply (XB5b6/7/8)

Live RB road 0 có 124/124 bay thiếu upper/roof anchor và bốn mặt sign được chọn thiếu sign-owner anchor. Adapter XB5b6/7/8 phải cung cấp:

- Upper slots có ID ổn định, bay/frontage join và pose world-space thật cho AC/laundry/plants/cage; không suy từ số tầng.
- Roof slots rõ `kind:'roof'` cho `inox_tank`; neo `flag_holder` và `eventId` nối với holiday fact active thật.
- `sign_face` cho cart/kiosk có đúng `frame`, `ownerId` của instance thật và pose world-space gồm yaw. Consumer dựng owner một lần, pass chỉ đề xuất mặt chữ.
- `legacyIds` từ đúng hệ legacy/owner, nối với replacement ID đã ready. Thiếu join thì giữ danh sách rỗng và legacy hiện có; không dùng bay ID thay atlas ID.

Cho đến khi adapter cung cấp các dữ kiện đó, upper clutter, flag/tank và cart/kiosk faces trên fixture này đều bằng 0. Diagnostic thiếu neo là kết quả dự kiến, không phải chứng nhận world-budget/visibility đã đầy đủ.

## Khoảng trống dữ liệu có hành vi quy định (XB5b2BFU)

Đã đối chiếu `content/gfx/street_rules.json`, `sign_system.json`, generator sở hữu dữ liệu `tools/gfx/street_rules.mjs` và XD3_SPEC đính kèm. Không có nguồn bổ sung cung cấp bảng mái hoặc ground-use join của `vlxd`. Không thay giá trị hay hash nguồn, không sửa tay output sinh; `node tools/gfx/street_rules.mjs --in content/gfx --check` phải đạt.

| Nhánh | Dữ liệu nguồn | Hành vi pass bắt buộc |
| --- | --- | --- |
| `highrise` | `mult.awnings:.3`, không có `awning_types` | Sau khi bay thắng phép chọn tỷ lệ mái, ghi `awning-types-unavailable`, không đặt mái. |
| `kiosk_temp` | `mult.awnings:.5`, không có `awning_types` | Cùng diagnostic, chỉ cho bay thắng phép chọn tỷ lệ mái. |
| `market_hall`, MARKET không chọn bạt | Không có `awning_types`; `MARKET.tarp_tied:.5` | Bay thắng tỷ lệ mái rồi thua phép chọn bạt ghi diagnostic; nhánh chọn bạt vẫn đặt `awn_tarp_tied` theo nguồn. Fixture 80 bay: 27 tarp, 21 diagnostic. |
| `vlxd` | Có words/alt/sub/frame/palette trong sign_system, không thuộc bất kỳ `ground_uses[*].shop_types` nào | Không tự gán retail/tech; supplied shop type không tương thích vẫn được diagnose. 51/52 type có ground-use join, gồm `sap_cho` cố ý không có biển; 50/52 type có thể tự sinh biển có chữ. |

Test kiểm chính xác tập bay theo seed cho cả ba nhánh mái, không chỉ kiểm số lượng. Khi owner cung cấp bảng có thẩm quyền, đưa qua generator XD3/XB5b1 rồi cập nhật hợp đồng này cùng test; pass đã đọc `family.awning_types`, không có fallback trọng số tự tạo.

Chi phí kit/clearance đã kiểm bằng builder hiện có. Draw calls, sign factory, glyph, atlas, warm programs, full-world budget và visual/GPU thuộc các job render, activation và nghiệm thu cuối. Xem `docs/XB5b2_REPORT.md` và bằng chứng ngoài repo.
