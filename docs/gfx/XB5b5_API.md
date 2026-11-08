# XB5b5 — clutter và decal nền

Hai producer thuần và factory decal chưa được nối vào `place.js`/`index.js`. ABI gốc là XB5b1 trên `442fa8547cac413c63dca500fc384a8620d28695`; không cần producer đang làm song song để import hoặc test. Các source JSON, renderer, material library và policy XB3 được dùng nguyên bản.

## Lập kế hoạch

```js
import {createDressingState} from '../../js/gfx/street/context.js';
import {clutterPass} from '../../js/gfx/street/clutter.js';
import {decalsPass, finishStreetDecalPlan} from '../../js/gfx/street/decals.js';

const state = createDressingState(normalizedInput);
// Composition chạy các pass 1–6 đã được merge vào cùng full-T3 state ở đây.
clutterPass.run(state); // {id: 7, name: 'clutter', run}
decalsPass.run(state);  // {id: 8, name: 'decals', run}
const plan = finishStreetDecalPlan(state, 'T3');
```

Composition phải dùng `finishStreetDecalPlan` cho kế hoạch có pass 8. Hàm này gọi `finishDressingPlan`, giữ nguyên ID/seq do XB5b1 cấp, rồi loại decal có cha bị trim khỏi `items`, `bikeRows`, `seats`, `bikes`, `facades` hoặc `input.bays`. Groups/ownership/counts được cập nhật. Không lấp lại chỗ trống sau join: cách chọn bảo thủ giữ tập ID lồng nhau giữa các profile, có thể để trống một phần cap. `finishDressingPlan` đơn lẻ chưa biết quan hệ cha này. Factory kiểm lại quan hệ để tránh render orphan nếu caller dùng sai finalizer.

Pass 7 đọc canonical `input.bays`, `state.choices`, `state.bays` đang được xử lý và snapshot các hàng đã nhận của pass trước. Pass 8 đọc `state.items` có `kind:'pole'`, `bikeRows` và `seats`; không tự sinh lại vị trí của chúng. Những hàng này cần `id`, `side`, `cell`, pose, group/bay ID khi có, và body footprint thật. Polygon world/local, bounds box và scale/yaw của hàng xe được hỗ trợ; contact patch có pitch/roll không rõ bị từ chối. Bộ chia worker cần giữ nguyên normalized input/choices đầy đủ và cung cấp các cha/blocker liên quan ở ranh giới; chỉ phân vùng công việc, không chuẩn hóa lại từng mảnh. Lượt pass chạy một lần trên mỗi state; tạo state mới khi clock/calendar đổi.

Mọi RNG dùng `rng(side, stableId, pass)`. Thứ tự thăm cell không cấp số, không chọn lại shop hoặc vị trí cha. `seq` chỉ được cấp trong finalizer XB5b1. Output là dữ liệu hữu hạn, JSON được và đóng băng; không đổi input hoặc descriptor của producer trước.

## Nguồn và sở hữu

`CLUTTER_OWNERS` là bảng đóng băng để kiểm tra đủ 14 thành viên của kit.

| Thành viên | Nguồn được dùng / chủ sở hữu |
| --- | --- |
| `bin_240`, `bin_pedal`, `bollard` | Pass 4; pass 7 chỉ đọc để tránh trùng. |
| `bin_120` | Residential `.15`, class/family/overlay multiplier; bỏ nếu bay đã có bin của pass 4. |
| `plant_styro` | Residential `.3` hoặc spill quán cà phê. |
| `water_jugs`, `goods_shelf` | Spill loại shop tương ứng. |
| `tyre_stack`, `compressor` | Spill sửa/lốp xe; tyre cũng từ warehouse/PORT. |
| `carton_stack` | Spill shop, warehouse `.3`, PORT. |
| `flower_buckets` | Shop hoa; pagoda `.4` tại gate, ngày âm lịch được xác nhận. |
| `helmet_rack` | Market hall có hàng xe đã nhận trong cùng bay. |
| `trash_bags` | `[18,21)`, tối đa một bay đủ điều kiện trên mỗi đoạn P/S/T hoàn chỉnh 50 m. |
| `burn_bin` | Residential `.05` hoặc pagoda `.6`; chỉ `{day:1|15, confirmed:true}` và `[17,20)`. |

Class/family/overlay multiplier áp dụng vào xác suất clutter, trừ lịch thu gom rác theo đoạn. `ice_box` còn được nhận từ spill shop nếu chỗ đó chưa có vật tương ứng. `bikes_display` là tham chiếu pass 6, không phải hình kit chưa biết. Cart/stall, đồ ngồi và facade/sign vẫn thuộc các producer trước. Clutter không rải đều theo diện tích.

| Decal row | Điều kiện / xác suất |
| --- | --- |
| `xd3_d_pole_base` | Cột thực có trong state, `.7`. |
| `xd3_d_oil_drips` | Một patch mỗi 4 m hoàn chỉnh của footprint hàng xe thực; repair `.8` thêm một patch nhỏ trong hàng đó. |
| `xd3_d_quan_spill` | Food `.5`, cafe `.4`, tea `.7`; ưu tiên cha seating thực. Tea độc lập cần tea-kit/table group thực. |
| `xd3_d_food_grease` | Food `.3`. |
| `xd3_d_market_litter`, `xd3_d_wet_wash` | MARKET sáng `[5,11)`, lần lượt `.6` và `.4`. |

Shop decal riêng được lấy từ `STREET_SIGN_SYSTEM`, giữ xác suất ground-use đã có. Không có giờ thì bỏ phần theo lịch; không suy ra lịch âm, sự kiện hoặc gate. Thiếu/bị đóng/gated/vacant, water, cửa, landmark và pano bị loại. H/W giữ lane 1.6/1 m; P/S/T giữ 1.5/1.2/1 m; R giữ gap .8 m mỗi 10 m qua `reservePlacement` gốc. Fixture H/W sát tường không còn chỗ nên bị loại, không phải chứng nhận phủ đủ mọi ngõ thực.

## Descriptor và mặt nền

Decal có `id`, `pass:8`, `kind:'decal'`, `parentId`, `parentGroupId`, `parentCollection`, `groupId`, `side`, `cell`, `bayId` nếu có, `source`, `sourceProbability`, `materialRow`, pose/scale/size, `surface`, `depthBias`, `bounds` và body world. `surface` gồm height, gradient, normal, bốn đỉnh footprint theo Y thật, bounds và `materialRow` của nền nếu caller biết. Row art nằm ở `descriptor.materialRow`; row nền nằm ở `descriptor.surface.materialRow` và có thể `null`.

`groundY` normalized ưu tiên `surfaceY` đã render. Mỗi patch lấy mẫu cách nhau tối đa .12 m, phải nằm trọn trên pavement, trong một cell 300 m và trong footprint cha nếu có. Slope > .2 hoặc lệch mặt phẳng > .0005 m bị loại; không dùng một tấm nối qua bậc/tường. Độ lệch sâu là 2 mm theo Y, giữ nguyên X/Z; bounds gồm cả bias. Clutter lấy bounds từ primitive thực (kể cả quay/taper), kiểm tra nền cách .15 m, chênh cao hỗ trợ tối đa .04 m. Đây là kiểm tra rời rạc bảo thủ; composition vẫn phải cung cấp callback mặt nền và vùng cấm đúng.

## Factory chỉ dựng decal

```js
import {buildStreetDecals} from '../../js/gfx/street/decal_render.js';
const visual = buildStreetDecals(plan, {
  library, tokens, renderer, texManifest, hostMaterialRow,
  // Số đo của phần street còn lại trong phạm vi batch đang dựng:
  allocation: {otherStreetCalls, otherStreetTriangles},
});
await visual.ready;
for (const mesh of visual.meshes) scene.add(mesh);
visual.update(camera, {visible: true});
const stats = visual.frameStats();
// Khi giải phóng chunk:
visual.dispose();
```

`library`, `tokens`, `renderer` phải được inject từ chủ sở hữu hiện có; factory không gọi `createMaterialLibrary` hoặc tải tài nguyên. `profile` tùy chọn phải trùng `plan.profile` và library nếu library khai báo. `texManifest` cần row UID và đường dẫn albedo full/lite trong `files`; thiếu art được chẩn đoán và bỏ, không chế ảnh thay thế. Nền cần token hoặc material row hợp lệ từ `surface.materialRow` hoặc `hostMaterialRow`.

Factory gọi đúng XB3 `createDecalBatch` qua import async. Catalogue view chỉ giới hạn các row cùng pool đã acquire, mọi lease/material vẫn thuộc library được inject. Mặc định một batch/draw cho mỗi cell/pool; nếu cần hơn một pool/cell, caller phải cấp `maxPoolsPerCell` và `allocation` đo được. Vượt allocation hoặc cap thì `ready` reject và không công bố mesh từng phần. Tổng calls/triangles lấy từ `BUDGET`, `SHARES`, `STREET_RULES`; không tự gán street triangle share cho T0. Không có allocation thì `combinedChecked:false`: caller vẫn phải làm world-budget gate.

ABI: `{meshes, ready, update(camera,view), frameStats(), dispose()}` và `setVisible(boolean)`. `meshes` là cùng một array qua lifecycle; `ready` là getter promise hiện tại, phải đọc lại sau context restore. `update` cull theo khoảng cách đến cell và radius profile. T1 tắt ground decal theo policy XB3, ghi `planned/rendered/policyDisabled`; T0 dựng zero. Transparent depth-tested, depthWrite false, renderOrder cố định 1; không cast/receive shadow, không tăng sort order theo instance.

`frameStats` gồm planned/rendered/policyDisabled/orphaned/missingArt/invalid, active calls/triangles/submittedTriangles, shadow zero, số batch/poolSplits và danh sách cell/pool, allocation, buffer/CPU backing bytes, shared-library bytes/fits, lease/warm counts và diagnostics. Chi phí shared library là tổng của chủ sở hữu, không được cộng lặp như tài nguyên riêng mỗi factory. Có `ownedTextures:0`, `ownedCanvases:0`; geometry, instance buffers, lease và warm registration thuộc factory.

`dispose` idempotent, gỡ mesh khỏi scene, dispose geometry/instance buffers, trả lease, huỷ warm registration/listener. Shared material, texture và library không bị dispose. Async cũ không được publish sau dispose/loss. Context loss trả tài nguyên riêng; restore tạo lại geometry/matrices và gắn về parent scene cũ. Nếu texture shared còn CPU backing thì reupload qua renderer. Với pool GPU-only hoặc loss giữa readiness, caller phải inject `restoreMaterials({library,tokens,renderer})`, promise chỉ resolve sau khi chủ library đã serialize outstanding uploads và phục hồi pool/table. Không có barrier đó thì fail closed với diagnostic; callback kiểm thử không chứng nhận phục hồi GPU thực.

Catalogue `content/gfx/materials.json` và manifest `content/gfx/textures.json` trên base chưa có sáu ground-decal row XD3. Test dùng pixel tự tạo trong RAM để chứng minh ABI/chi phí, không chứng nhận art xuất bản. Việc đưa art vào library và nối composition/finalizer thuộc lane sau; factory này chưa đủ điều kiện chứng nhận hình ảnh/GPU/Gate B.
