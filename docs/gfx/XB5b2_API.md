# XB5b2: API đặt mặt tiền pass 3

`js/gfx/street/facade.js` xuất `facadePass`, object frozen có `id: 3`, `name: 'facade'`, `run(state)`. Module thuần và chưa đăng ký trong `place.js`.

```js
// Đường dẫn minh họa từ tools/.
import {createDressingState, finishDressingPlan} from '../js/gfx/street/context.js';
import {facadePass} from '../js/gfx/street/facade.js';

const state = createDressingState(normalizedInput);
const proposals = facadePass.run(state);
const plan = finishDressingPlan(state, 'T3');
```

Input phải qua `prepareStreetInput` của XB5b1; `createDressingState` cũng nhận raw input qua chính adapter đó. Producer dùng wall/bay thật, giờ finite `[0,24)` hoặc `null`, callbacks ground/clearance và các dữ kiện sự kiện được tiêm. Thiếu dữ kiện được diagnostic.

`run` reserve vào state full T3 và trả `{candidates, diagnostics}` frozen. `candidates` chứa toàn bộ đề xuất của shard, kể cả đề xuất bị clearance/occupancy loại ở shard; `diagnostics` là các hàng `{id, reason}`. Rejection hình học nằm trong `state.rejections`. Gọi lại trên cùng state trả cùng kết quả; đổi giờ/sự kiện/anchor cần state mới. Chỉ `finishDressingPlan` cắt profile và gán `seq` bằng sort stable ID.

Use/shop/frame/palette/substrate/age/words dùng canonical choices XB5b1 và `STREET_SIGN_SYSTEM` bất biến. Presence biển/mái lấy ground-use × class × family/overlay; các draw riêng từ `rng(sideId, stableBayOrAnchorId, 3)`. Residential/gated/market có sign=0 đúng nguồn; `sap_cho` không biển. D8 plate thuộc G8 nên bị bỏ và diagnostic. Neighbour decisions đọc toàn bộ input canonical.

Sign descriptor giữ đúng thứ tự và đúng 15 trường COMMON:

```js
{id, bayId, groupId, cell, shopType, frame, palette, substrate, age,
 words: {primary, secondary}, blade, size: [w, h], pose: {x, y, z, yaw}, lit}
```

`secondary` là từ authored hoặc `null`; banner dùng nguyên event word trong `extra_words`, bỏ `SỐ`. Banner cần event active và giờ thật; tối đa một biển mỗi 40 m trên cùng street, xét cả bay ngoài shard. Blade xoay thật `yaw + π/2`. French band nằm dưới arch impost trừ 0,1 m. Villa/warehouse/civic chỉ chọn một gate bay; civic dùng band trắng/xanh hoặc navy/trắng có join shop. Waterfront/PARK_EDGE bỏ biển và mái; pagoda không bị trang trí trục cổng.

Placement biển có `kind: 'sign'`, `renderRole: 'sign_face'`, `collection: 'facades'`, `bucket: 'signs'`, `sign`, `frameItem`, `replacementId === id`. `plan.ownership` liên kết `signId`, `replacementId`, `ready: false`. Downstream factory chỉ công bố readiness sau khi face/material/font sẵn sàng. Pass 3 không cấp quyền ẩn biển legacy.

Cart/kiosk chỉ có face khi state đã chứa instance thật cùng bay và item tương ứng. Face dùng `ownerId`, `supportId`, `faceOnly: true`, `frameItem: null`, pose/scale của face authored trên owner. Placement và descriptor lấy `groupId = owner.groupId ?? owner.id`, nên cap trim bỏ cả host/face cùng nhau. ABI XB5b1 giữ canonical sign descriptors cho bake trong `plan.signs`; factory phải lấy face từ placement `plan.facades` được chọn, kiểm actual owner và readiness trước vẽ/ẩn legacy. Thiếu host hoặc transform hợp lệ được diagnostic. Trong registry chạy pass số tăng dần, cart tương lai của pass 4 chưa tồn tại tại pass 3; composer cần cung cấp host thật trước khi bind face. XB5b2 không đoán ID/API của producer độc lập và không tự chạy lại sau pass 4. Frame override explicit của supplied bay được giữ theo ABI XB5b1; mặc định chọn frame theo shop weights.

Sáu mái hiên dùng type weights nguồn; MARKET market-use dùng `tarp_tied` .5. Width `bay.width - .1`, depth `min(U(.8,2.4), sidewalk-.6)`. Hàng chính mang `item`, `partIndices`, `pose`, `scale: [sx, sz, sz]`, `body`, `canopyBounds`: transform thật sau native canopy lift của kit. Y/Z cùng tỷ lệ giữ góc nghiêng; sag authored nhân theo Y. `width`, `depth`, `clothSag`, `nativeLift` giải thích transform. Renderer phải lấy đúng source part indices, áp native kit lift, rồi scale/pose.

Tarp tách hai post bằng `partIndices: [index]`, `kind: 'awning_support'`, `ownerId`, `supportFor`, tỷ lệ Y riêng và cùng group shop. Roots lấy ground callback tại vị trí post; main canopy nâng theo ground cao nhất của footprint sampling 0,2 m. Envelope bảo thủ tính tilt/sag và mọi part. `reservePlacement` loại canopy thấp hơn 2,6 m; body 0,3–2,6 m kiểm carriageway, non-shop door, pano, walk lane, obstacle. Group invalid bị loại nguyên khối; không tạo collider thế giới.

Anchor tầng trên ở `bay.upperAnchors` hoặc `frontage.upperAnchors`:

```js
{id: 'stable-anchor', kind: 'ac', bayId: 'real-bay', floor: 1,
 pose: {x: 10, y: 6, z: 20, yaw: 0}}
```

`kind`: `ac`, `laundry`, `plants`, `cage`, `upper`, `flag`, `roof`; aliases: `ac_unit`, `laundry_line`, `balcony_plants`, `bird_cage`, `flag_holder`, `inox_tank`. Generic `upper` thử bốn category tại cùng anchor rồi clearance chọn. Floor nếu có là chỉ số upper 1…floors−1; pose phải finite. Frontage anchor không có `bayId` gán bay gần nhất của chính wall; ID trùng bị diagnostic. Thiếu upper/roof/gate/arch hoặc không đủ chỗ được ghi rõ.

AC/laundry/plants/cage thử `.35/.25/.30/.06` × đúng family multiplier; mỗi anchor/item có seed độc lập. Y-rel dùng độ cao anchor; AC chuyển native centre 3,2 m về anchor. Cờ cần real `flag` anchor, input event `{id, kind: 'holiday', active: true}` và giờ thật. Tank chỉ dùng `roof` anchor. Banner nhận `{id, kind: 'banner', active: true, word}`. Caller cung cấp event thật; XB5b2 không tạo lịch.

Mỗi worker giữ toàn bộ normalized canonical input, gọi create state rồi chỉ lọc `state.bays` theo tập cell. Giữ `state.input.bays`/choices nguyên vẹn cho neighbour/banner/anchor decisions. Gộp mọi `result.candidates`, sort ID, đăng ký corrected `c.sign` vào `state.signDescriptors`, reserve vào state mới, gộp ownership và diagnostics theo ID/reason, cuối cùng finish một lần. `tests/fixtures/gfx_xb5b2/frontages.mjs::combine` minh họa merger kiểm thử. Các shard phải dùng cùng obstacles, giờ, events và owner hosts canonical.

Profile không reroll. Full-T3 occupancy giữ blocker khi trim; source caps/group atomic do ABI XB5b1 thực hiện. T0 bỏ facade clutter; literal `all`, baked-only/planes là policy cho downstream renderer, không đổi thành cap số. Dense cùng cell chứng minh 554/554/500/250/0 facade clutter cho T3/T2/T2M/T1/T0.

Lifecycle chỉ có dữ liệu JS và cache envelope từ source kit. WeakMap idempotency không giữ state sống. Không có canvas/texture/worker sống nền, shared-library lease, collider hay GL resource. Factory/readiness, LOD bake, actual submitted/shadow/calls, atlas glyphs, world budgets và activation thuộc XB5b6/7/8; final XB5b giữ golden/Gate B. Xem báo cáo và evidence để biết số đo thật và giới hạn.
