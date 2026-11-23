# Kho xe đẩy G8 cho G21KHO1

## Đơn vị và chủ sở hữu

| Nguồn | Đơn vị và giới hạn nguồn | Đích |
|---|---|---|
| `player_quan.ingredients` | `integer NOT NULL`, mặc định 0, từ 0 đến 80, theo `account_id` kiểu `uuid`. Một đơn vị đủ nấu một phần. | Số nguyên JSON `ingredients` trong cột `jsonb` `v2_shop4_holders.data` của chính xe, hoặc trong `shop4.state.lots[lotId]` của SoloStore. Hàng G8 cũ thiếu trường đọc là 0. |
| `player_quan.stock`, `dish_id` | `stock` là `integer NOT NULL`, mặc định 0, từ 0 đến 40 phần của món `dish_id` kiểu `text`. Mỗi lần nấu 1–5 phần, số tồn thô giảm đúng bằng số phần thêm vào quầy. | `dishId` giữ ID nguồn. Mỗi dòng `stock` có dạng `{"id":"banh_da_cua","quantity":2}`. Với nguồn 0 dùng `[]`. |
| `player_quan_food.quantity` | `integer NOT NULL`, mặc định 0, từ 0 đến 40 phần **trong túi cá nhân** theo cặp chủ và món, đã tách khỏi quầy khi lấy hoặc mua. | Túi thuộc phạm vi G10/I1. G8 chỉ nhận hai số dư của xe ở trên. |

Trong `GET /v1/quan`, chủ đọc nguyên liệu tại `stall.ingredients`, phần ở quầy tại `stall.stock` và túi tại `food[]`. Người chơi gần đó thấy món và số phần ở quầy qua `nearby[]`. Sang `GET /v1/shop4`, danh sách `places[]` lọc bằng chủ của phiên và trả với `Cache-Control: private, no-store`. [View Quán](../../server/src/game/quan.js) · [API cửa hàng](../../server/src/api/shop4.js)

Giá mua nguyên liệu cũ là 500 đ/đơn vị, tối đa 10 đơn vị mỗi lần. Lệnh G8 `restock` vẫn mua trực tiếp 1–100 phần theo giá bán của thực đơn và `shops.ingredientsFraction`, ghi chi phí `shop4_ingredient`. Lệnh `cook` dùng số lượng theo luật Quán và không ghi dòng tiền. Ví và két có số dư riêng. [Schema nguồn](../../server/src/db/migrations/151_player_quan.sql) · [Các lệnh Quán](../../server/src/game/quan.js) · [Luật G8](../../js/shared/v2/shop_sim.js)

## Byte G21KHO1 ghi

Dùng `m = legacyQuanToShop(row)` và kiểm tra `m.ok !== false`. Khi tạo holder mới, gán **một lần** `data.ingredients = m.ingredients` trong cùng giao dịch ghi biên nhận. G21 đã ghi `dishId` và `stock`.

Với xe G21 **đã chuyển**, phần cần bổ sung cho nguồn 3 đơn vị chỉ là `{"ingredients":3}`. G21KHO1 đối chiếu biên nhận, nguồn và holder dưới khóa chủ xe, rồi có thể dùng câu lệnh sau ngay trong giao dịch. Ba tham số lần lượt là UUID chủ, ID xe trên biên nhận và `m.ingredients`.

```sql
UPDATE v2_shop4_holders
   SET data = jsonb_set(data, '{ingredients}', to_jsonb($3::integer), true)
 WHERE account_id = $1 AND lot_id = $2 AND kind = 'cart'
   AND NOT (data ? 'ingredients')
RETURNING lot_id, data->'ingredients' AS ingredients;
```

Điều kiện kiểm tra sự có mặt của trường trong JSONB. Số 0 có thể là số dư đã dùng hết. Ghi lại từ nguồn khi đó sẽ nhân đôi kho. Lệnh chỉ bổ sung trường còn thiếu và giữ các phần đã mua, giá, thực đơn cùng dữ liệu hiện tại của xe. View riêng luôn trả một con số nên G21KHO1 kiểm tra điều kiện ghi trên holder.

Fixture `dish_id="banh_da_cua", ingredients=3, stock=2` dùng đối tượng JSON sau cho `data` lúc tạo holder. Giữ `account_id` của chủ, `kind='cart'`, `open=false` và khóa xe theo G21. JSONB so sánh theo trường và giá trị.

```json
{"dishId":"banh_da_cua","shopType":null,"price":0,"priceFactor":1,"helpers":0,"hours":{"start":6,"end":18},"decor":[],"stock":[{"id":"banh_da_cua","quantity":2}],"ingredients":3,"feeDays":{},"accruedAt":1793941200000,"temporaryClosed":false}
```

G21 dùng thời điểm chuyển thật cho `accruedAt`. Xe mới có `ingredients:0`. G8 tính `cooking` khi đọc một xe có món, nguyên liệu hoặc phần tại quầy. Xe trống chưa chọn món hiển thị hai số 0. Biên nhận cũ thiếu trường kho cũng đọc số thô bằng 0, theo ảnh chụp tại thời điểm giao dịch. [Writer hiện tại](../../server/scripts/v2_migrate.mjs) · [Holder G8](../../server/src/db/migrations/223_shop4.sql)

## Thực đơn và thao tác của chủ xe

G8 tra đúng `dishId === recipe.foodId` trong `rows` và `remainingRows` của bảng công thức. Nghề `recipe.jobId` phải thuộc `shopJobs[shopType]` trong bảng G4. Khi chạy solo chỉ với bảng G8, dùng nghề chính của quầy và nghề `phu_bep` ở hai thực đơn trong bảng dưới. Fixture đối chiếu mọi cặp công thức và thực đơn với G4. Chủ có thể lưu thực đơn và nấu trong phần quản lý xe đang đóng. Mở bán dùng luật vị trí, giờ, phí và cấp hiện hành. [Công thức](../../content/v2/recipes.json) · [Thực đơn theo nghề](../../content/v2/jobs_food.json)

| Món nguồn | Thực đơn G8 dùng được nguyên liệu |
|---|---|
| `banh_da_cua` | `banh_da_cua` |
| `nem_cua_be` | `nem_hai_san` |
| `bun_ca_cay` | `banh_da_cua` hoặc `nem_hai_san` qua nghề `phu_bep` |
| `banh_mi_cay`, `lau_cua_dong`, `banh_duc_tau`, `gia_bo`, `che` | Chưa có cặp khớp. G8 giữ ID món cùng cả hai số dư. |

View riêng trả `places[].ingredients`, `stock` và, với xe đẩy, `cooking.{prepared,maxQuantity,reason}`. `prepared` là tổng số phần đang ở quầy. `maxQuantity` tính từ số nguyên liệu, trần 5 phần/lệnh và chỗ trống tới 40 phần trên xe. Mọi phần mua bằng tiền và phần đã nấu đều chiếm chỗ khi xét lệnh nấu. NPC chỉ mua những dòng khớp với thực đơn, kể cả khi ID món khác ID thực đơn. `recipe_unmapped` cho biết món hoặc thực đơn còn thiếu hoặc không khớp. Khi thiếu nguyên liệu hay hết chỗ, API trả `no_ingredients` hoặc `stock_full` và hoàn tác cả lệnh.

Trên điện thoại, vào **Cửa hàng của bạn**, xem hai số trên thẻ xe, mở **Mặt hàng và giá**, chọn thực đơn khớp rồi **Lưu**. Mở **Nấu từ kho**, chọn số phần và nhấn **Nấu**. **Hủy** đóng lựa chọn trước khi gửi. **Mua 10 phần bằng tiền** là thao tác nhập hàng riêng.

## Đọc lại qua API

Với phiên của chủ, gọi `GET /v1/shop4` rồi lấy `cart = state.places.find(p => p.id === lotId)`. Xe G21 có ID `lot.k1.g21_` nối với UUID chủ viết thường bỏ dấu gạch ngang. Ví dụ sau dùng hai body JSON với `POST /v1/shop4/command`, thay `LOT` bằng ID xe thật.

```json
{"kind":"menu","lotId":"LOT","shopType":"banh_da_cua","price":15000,"requestId":"g8_menu_01"}
```

```json
{"kind":"cook","lotId":"LOT","quantity":1,"requestId":"g8_cook_01"}
```

Với fixture trên, ví 150000 và xe đóng, kết quả trả `ingredients:2`, `stock:[{"id":"banh_da_cua","quantity":3}]` và `state.wallet:150000`. Mở lại kết nối, đăng nhập cùng chủ và gọi lại GET để lấy số dư hiện tại. Gửi lại nguyên body `g8_cook_01` trả về biên nhận cũ. Đổi số lượng nhưng giữ ID sẽ trả `idempotency_conflict`. Solo dùng `createSoloShop4(...).state()` và `.command(body)` với cùng hợp đồng.

Hai fixture kiểm qua SoloStore, nút trên điện thoại VI/EN và HTTP trên PGlite đóng/mở lại từ đĩa. G21KHO1 phụ trách writer và chứng nhận dữ liệu migration. [Fixture solo và điện thoại](../../tests/v2/g8kho1_stock.test.mjs) · [Fixture HTTP](../../server/test/g8kho1_stock.test.js)
