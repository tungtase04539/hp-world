# XB5b1 — ABI dữ liệu trang trí phố

XB5b1 cung cấp lớp dữ liệu thuần cho các producer XB5b sau. Module không bật cờ phố, không dựng mesh và không đọc JSON lúc chạy.

## Nguồn sinh

`node tools/gfx/street_rules.mjs --in content/gfx --check` kiểm tra ba nguồn XD3 và sinh [street_data.js](../../js/gfx/street/street_data.js). Runtime xuất `STREET_KIT`, `STREET_RULES` và `STREET_SIGN_SYSTEM`; thứ tự `material_classes` được giữ nguyên. `STREET_SIGN_SYSTEM` bỏ trường `source` ở lớp runtime nhưng giữ nguyên `frames`, `palettes`, `shop_types`, `words` và `extra_words` đã được chuẩn hóa.

## Chuẩn hóa đầu vào

```js
const normalized = prepareStreetInput(input, ctx);
```

`input.SL` hoặc `input.sides` được ưu tiên khi có. Không có SL, hàm nhận `ROADS_DT` và tạo mỗi bên của từng đoạn hợp lệ các bay 3 m theo ID ổn định `ri:si:side`. Cầu nâng, đoạn ngắn, nước, địa hình không phẳng và ô nằm ngoài phạm vi được ghi trong `completeness.omissions` hoặc `side.rj`.

`ctx.footprints = { D, grid }` dùng dữ liệu RB chung; plan lõi được giải mã một lần và nối qua `recordFromPlan`. Chỉ cạnh `EDGE.FRONT` của nhà sống được nối với bên phố theo hướng, khoảng cách mặt tiền và chỉ mục không gian. Cạnh sau, cạnh bên, cạnh party, nhà chết, family không tương thích và record có ID sai đều được bỏ qua kèm chẩn đoán. Family kit được nối tường minh sang family XD3; khi plan lệch, fallback theo `STYLE` được ghi là `STYLE-fallback`.

Snapshot `sides`, `frontages`, `bays`, cửa và anchor là bản sao đóng băng. Callback `inBuilding`, `onCarriage`, `nearPano`, `groundY`, `surfaceY`, `openReal`, `obstHit`, `featured`, `wideAt` vẫn là callback được inject, không bị gọi ngoài đường dữ liệu. `completeness.complete === false` khi thiếu RB/grid, đường, terrain, water hoặc chỉ mục cầu nâng cần thiết; một thế giới rỗng không được coi là đầy đủ.

## State và dấu hiệu

```js
const state = createDressingState(normalized);
const plan = finishDressingPlan(state, 'T3');
```

State có các trường pass cũ `input`, `items`, `wires`, `anchors`, `byLegacy`, `colliders`, `seq`, `stats`, cùng `facades`, `signs`, `bikes`, `bikeRows`, `decals`, `seats`, `groups`, `ownership`, `privateOccupancy`, `rejections` và `rejectionCounts`. Pass 1–8 dùng cùng một state đầy đủ T3; profile chỉ cắt ở `finishDressingPlan`. `hour` phải là số hữu hạn trong `[0,24)`; thiếu giờ, lịch, thời tiết, sự kiện hoặc cổng công viên được ghi nhận để producer có thể lập lại.

Mỗi bay giữ `groundUse`, `shopType`, `frame`, `palette`, overlay và quyết định theo giờ trong `state.choices`. Use đến từ `ground_uses`/`use_mix`; shop type, frame, palette và từ biển đến `STREET_SIGN_SYSTEM`. Hàng xóm đọc canonical choices đã tạo trước, không phụ thuộc thứ tự duyệt ô. Fallback khi palette hoặc type bị ràng buộc mà hết lựa chọn là deterministic và có chẩn đoán.

Descriptor biển chính xác có dạng:

```js
{
  id, bayId, groupId, cell, shopType, frame, palette, substrate, age,
  words: { primary, secondary: string | null },
  blade, size: [width, height], pose: { x, y, z, yaw }, lit
}
```

Tất cả key, số đo, pose, frame, palette, substrate và từ đều được kiểm tra rồi deep-freeze. Từ chỉ được lấy nguyên văn từ `STREET_SIGN_SYSTEM`; không có tên cơ sở, URL, số điện thoại hoặc pictogram dạng emoji.

## Đặt chỗ và trim

```js
reservePlacement(state, candidate) // boolean
trimDressing(state, profile)        // selected collections
```

Candidate có `id`, `pass`, `kind`/`role`, `side`, `cell`, `bayId`, `groupId`, `pose`, `scale`, `body`/`bodyFootprint` và tùy chọn `canopyBounds`. Footprint được biến đổi theo scale, yaw, pitch, roll, lean và sag trước khi kiểm tra. Vật gắn tường được phép chạm mặt tường; thân, canopy, cửa không-shop 1,2 m, vùng đi bộ, carriageway, pano 3 m và vật cản nền vẫn được kiểm tra riêng. Bàn có `supportTop` phải trỏ tới `supportId` và đặt mặt đỡ ở cao độ đó.

Occupancy riêng của state giữ toàn bộ blocker T3. Mỗi group được trim nguyên tử. Cap là cap theo ô 300 m từ `STREET_RULES.caps.instances`; thứ tự ưu tiên là wires, poles, signs, awnings, bikes, umbrellas, quán, clutter, decals. `all` không bị đổi thành số tự chế. T0 bỏ seating, clutter, decals, facade clutter và near bikes. Quan tính theo số piece (`count`), không theo số group. `finishDressingPlan` mới gán `seq` bằng stable ID sort; kết quả cuối không chứa callback, `Map`, `Set`, cycle hoặc số không hữu hạn.

`finishDressingPlan` giữ blocker và lý do loại, trả `passIds`, `passCounts`, `rejections`, `rejectionCounts`, `capReasons`, `completeness`, counts từng collection và chính sách profile. Module này chưa được import vào `place.js` hay `index.js`; activation thuộc job khác.
