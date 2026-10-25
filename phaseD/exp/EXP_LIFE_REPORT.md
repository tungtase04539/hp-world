# EXP-LIFE — 25/10/2026

Nhánh riêng `d-exp-life` từ `tonghop`. Không gộp nhánh, push, phát hành,
đổi ASSETS_SHA, mở trình duyệt/GPU hay tạo tác tử con.

## Gói mã

`js/exp_life.js` là bộ lập quần thể và registry LIFE theo hợp đồng ô 250 m.
Không tự bật trong demo. Nhận đầy đủ `data.layers` của EXP-ENGINE, không dùng
hai registry traffic/NPC đã rút gọn vì chúng làm mất water/landuse/seeds.

- Khử trùng `(layer,id)` trước khi dựng mạng bằng `buildRoadGraph` hiện hữu.
  Mạng có hướng, làn, offset giữ phải, lượt rẽ qua `traffic_rules`, kể cả
  OSM `oneway=-1` đã mã hoá thành 2. Không đảo points thêm lần nữa.
- Dùng chính `createJunctionControl` và `signalPhase` D16, không tạo đồng hồ
  riêng. Nhận `junctions` có arms/stop-line từ roadnet đã trim; không biến
  một nút `{at,roadIds}` thành đèn hoặc tự bịa vạch dừng.
- Điểm sinh xe tất định trên làn, điểm sinh N4 trên descriptor vỉa hè;
  ID vai trỏ vào catalog N4 hiện có. Nhà ở: 24/26/32/36; thương mại có bằng
  chứng footprint retail/commercial: 01/02/08/12/24/37; polygon công viên rõ:
  26/33/37/38/39. WorldCover cây/cỏ không tự coi là công viên công cộng.
  Consumer N4 vẫn phải áp lịch/feature gate/LOD/animation của vai hiện hữu.
- Cây/đồ phố nhận seeds EXP-DATA. Loại lòng đường kể cả đường cắt ngang,
  nước/WorldCover wetland, footprint nhà, vị trí thuộc ô chưa resident và
  lõi dưới bán kính 1600 m. Không có ngoại lệ đặt trên đường.
  Đồ phố phải có dấu chân kit thực từ `propFootprint(geometry,variant)`;
  thiếu footprint thì bỏ. Kiểm xoay/scale qua `propFitsCarriageway` fix-lamps.
  NPC tránh cả seed cây/props. Chân NPC theo mặt vỉa; props ngoài mặt lát lấy
  ground thật, trên mặt lát cộng surfaceAt, không ép LAND_H.
- `register(id,data)` trả hàm release idempotent; đổi snapshot theo
  prepare/commit/dispose, rollback khi đăng ký lỗi. Dỡ ô mà consumer chuẩn bị
  lỗi thì dỡ toàn quần thể mở rộng và báo onError, không để actor giữ ô đã mất.
  Không dispose material/geometry chung của lõi. Không timer, listener hay cache
  tích luỹ sau dispose.

## Budget

| TIER | Ô resident | Xe tối đa | N4 tổng chia sẻ | Cây | Props |
|---|---:|---:|---:|---:|---:|
| 0 | 4 | 24 | 24 | 64 | 80 |
| 1 | 9 | 56 | 56 | 160 | 200 |
| 2 | 16 | 112 | 112 | 320 | 400 |
| 3 | 25 | 176 | 176 | 560 | 700 |

Trừ `coreNpcCount` (named + ambient đang sống) và `coreVehicleCount` khỏi trần
tương ứng. Các trần áp cho toàn snapshot resident, không nhân mỗi ô. Hash
sampling không ưu tiên đường đầu vào. Khi đổi snapshot, tối đa hai snapshot
cùng tồn tại trong prepare; đây là giới hạn số lượng, chưa là chứng nhận
heap/VRAM/triangles. EXP-ENGINE phải tính chi phí kit thực vào admission.

## Cách nối sau demo

```js
const life = createTileLife({
  tier, coreNpcCount, coreVehicleCount,
  ground: world.groundHeightNoDeck,
  surfaceAt: (x,z) => residentRoadnet.surfaceAt(x,z),
  water: (x,z) => waterDistance(x,z) < 1.2,
  blocked: (x,z) => footprints.blocked(x,z,.45),
  footprints: actualKitFootprints,
  junctions: trimmedRoadnetJunctions,
  consumer, onError,
});
// TileEngine: registries: [...existingRegistries, life]
// Engine dispose trước; life.dispose() sau.
```

Consumer có `prepare(plan)` đồng bộ, tạo tài nguyên detached và trả
`{commit(),dispose()}`. `commit` chuyển nguyên quần thể; nếu throw phải giữ
scene cũ. `dispose` không throw, chỉ dỡ tài nguyên thuộc snapshot đó.
Plan xuất `graph/lanes/control/vehicles/npc/trees/props/budget/counts` và
`lanePoint`/`signal`. Tất cả toạ độ world-space mét, không cộng offset ô.
Consumer dùng kit phố/cây hiện hữu, N4 hiện hữu và một mô phỏng D16 duy nhất;
không nhân mô phỏng lõi cho từng ô. Khi nối consumer phải tắt hình hộp cây/props
trùng của EXP-ENGINE và phối hợp budget lõi. Giữ cờ ô mặc định tắt.

**Giới hạn tích hợp rõ ràng:** gói này cung cấp mạng/điểm sinh/placement và vòng
đời registry CPU. Nhánh hiện tại không chứa EXP-ENGINE; chưa có consumer scene
thực, chưa nối quần thể mới vào `main.js`, `createTraffic` hay `createNpc4`.
Không tuyên bố xe/NPC đã đi trong vùng mở rộng của bản chạy demo. Đây là phần
nối liên nhánh sau demo, không được bỏ qua khi nghiệm thu runtime.

## Kiểm Node

```
node --test tests/exp_life.test.mjs tests/traffic16.test.mjs tests/npc4_policy.test.mjs tests/fixlamps.test.mjs
node tools/exp_life_check.mjs C:/Users/Admin/hp-world-work/exp/out/detail-v1 C:/Users/Admin/hp-world-work/exp/out/life-real-check.json
node --check js/exp_life.js
node --check tools/exp_life_check.mjs
git diff --check
```

46/46 test đạt (11 LIFE + 35 hồi quy), không skip. Có bốn TIER, nguồn dày vượt
budget, seam/dedup, một chiều/làn/rẽ, clock D16, roadnet có/không có stop-line,
nước/nhà/đường cắt ngang/dấu chân support, grounding, rollback, lỗi eviction,
20 lần nạp/dỡ và dispose cân bằng. Lượt đầu một fixture support cách đường
0,5 m nên kỳ vọng loại sai; sửa fixture đưa support thực sự chạm đường, giữ
nguyên kiểm an toàn trong implementation.

Audit HPDT thật kiểm SHA/bytes/header/raw-size toàn bộ **735 ô**, ID vai N4
và hướng làn. Tổng độc lập mỗi ô TIER1: **10.838 điểm NPC, 5.761 cây,
5.975 props, 9.426 điểm xe** sau lọc; không phải quần thể resident đồng thời.
20 ô có đời sống × 4 TIER: mỗi lượt 40 prepare/40 dispose, cuối cùng 0 owner
tài nguyên. Đây là tài nguyên consumer giả CPU, không phải phép đo rò GPU.
Audit dùng support tròn .15 m theo seed đèn DATA, chưa phải kiểm kit render thực.

**0 approach có điều khiển trên dữ liệu thật**: DATA chưa có arms/stop-line.
Fixture roadnet có thẩm quyền đã kiểm được D16 control; cần EXP-ENGINE dựng
nút/vạch và truyền descriptor trước nghiệm thu đèn vùng mới. WorldCover thật
cũng chưa có polygon park có nhãn; role park được kiểm bằng fixture rõ nguồn,
không suy công viên từ cây/cỏ. Cầu/tunnel mới bị loại khỏi mạng mặt đất vì chưa
có deck elevations xác minh.

Bằng chứng JSON ngoài Git: `C:/Users/Admin/hp-world-work/exp/out/life-real-check.json`.
Không chạy GPU, browser, diag/tour, test máy chủ, đo CPU khung hình hay công bố
hiệu năng. Không thêm asset/ảnh/thương hiệu/nguồn giấy phép mới; dữ liệu giữ
attribution OSM/Overture/ESA của EXP-DATA. KNOWLEDGE §10 cập nhật cùng commit.
