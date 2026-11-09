# XB5b6 — renderer phiên hai và chi phí

Renderer vẫn inactive: không thay `PASSES`, flag, `place.js`, `index.js` hoặc `props.js`. Phần này dùng ABI của dispatch base sau XB5b9; không phải chứng nhận golden hay GPU.

## Factory

```js
import {buildStreetVisuals} from './js/gfx/street/render.js';
import {dressingCosts, DRESSING_LIMITS} from './js/gfx/street/cull.js';

const visuals = buildStreetVisuals(plan, {
  renderer, profile: plan.profile,
  library, tokens, texManifest,
  shadowPasses: 1, castShadow: true,
});
await visuals.ready;
scene.add(...visuals.meshes);
visuals.update(camera, {night: 1, shadowPasses: 1, worldSample});
const costs = dressingCosts(plan, {camera, shadowPasses: 1, worldSample});
// Khi owner kết thúc:
visuals.dispose();
```

`plan` là finished plan, profile phải trùng. Factory không sửa plan. `meshes` giữ nguyên danh tính mảng qua readiness/restore. `ready` chờ font, atlas, row-card bake và lease decal. Thiếu art bắt buộc làm promise reject; không bỏ decal để nhận PASS. T1 ground decals là policy-disabled theo XB3; T0 có cap zero.

`renderer` là WebGLRenderer do caller cấp. Khi có renderer, factory chờ đúng `sharedMaterialLibrary` singleton hoặc library được inject; nó không gọi dispose library. Không có renderer chỉ hỗ trợ geometry/lettering khi có canvas adapter và không cần bike-card/decal. Không có global renderer fallback. `materialOptions` chuyển cho shared singleton; mọi capacity/policy của XB3 giữ nguyên. `signs`, `bikes`, `decals` là các tùy chọn adapter của factory tương ứng, không mở rộng ABI upstream.

`view` nhận `night` hữu hạn rồi clamp 0..1, `shadowPasses` nguyên không âm, `direction`, `intersectsBox` và `worldSample`. Camera Three cung cấp frustum từ projection/matrixWorldInverse; camera thuần có thể inject bounds predicate. Cập nhật matrix camera trước update. `shadowPasses` đếm số lượt/mặt shadow thực sự submit: ví dụ một point light là sáu mặt. Giá trị mặc định 0 là giả thiết không có lượt shadow, không phải phép đo light grid. Caller phải cấp số phù hợp với pipeline của mình. `castShadow` bật parked near shadow; kit/session-1 giữ chính sách riêng đã công bố. Chi phí shadow là upper bound theo mọi batch cast đang submit khi chưa cấp frustum riêng của shadow camera.

Bike near topology được factory thật stream theo view. Vì vậy phải gọi `update` cho camera đó trước `dressingCosts` nếu plan có bikes. `dressingCosts` với plan chỉ có kit/wires có thể chạy offline bằng geometry thật. Plan có atlas/bikes/decals chưa ready sẽ throw. Khi nhiều owners dùng cùng plan, lời gọi mặc định lấy live model đăng ký sau cùng; dùng chi phí của `frameStats()` nếu cần chỉ định một owner cụ thể.

## Batches, LOD và bounds

Pass1/2 vẫn dùng nguyên `buildKitMeshes` và `buildWireMeshes`. Không thay variant collapse cũ, wire records, geometry hoặc material. Phần mới tách role trước khi nhìn `item`: glyph face, bike member/row, decal và clearance metadata không vào kitgeo. Bàn giao producer `partIndices`/`partTransforms` được tôn trọng; cloth có điểm sag/scallop thật; cross card được dựng chéo. Transform pose/scale dùng thứ tự YZX của layout, có height/pitch/roll/yaw.

Session2 kit dùng các batch cell × opaque/emit × shadow eligibility. Geometry chứa các range LOD; chỉ index của range đang chọn được submit. Bởi vậy kit mới có active = submitted, không có 67 biến thể bị collapse trên từng instance. Gộp material theo vai trò, không tạo material theo prop. Material emit được clone tối đa một lần theo vai trò/owner để night của sibling không ghi đè nhau; cached source materials vẫn do caller sở hữu. Không tăng số program key theo prop.

Bounds kit là union của geometry đã transform ở mọi LOD. Culling/LOD dùng khoảng cách tới full XZ bounds, authored radii, direction và frustum. Sign adapter giữ buffer/atlas/material của `buildStreetSigns`, đóng quad đúng `size`/pose; descriptor blade của facade producer đã chứa yaw thật nên không quay thêm lần nữa. T1/T0 chỉ chọn baked glyph card; T1/T0 awning là plane hai tam giác. Geometry xa của umbrella có mô tả “cross card none; far = coloured disc” không bị coi nhầm là zero-category.

Parked geometry/LOD/card/culling tiếp tục theo `buildParkedRows` dispatch ABI, gồm T1 cull80m và T0 mid-only. Composition không thay thuật toán khoảng cách tâm bike upstream bằng full-bounds bike culling. Nếu cần thay chính sách đó, owner parked phải cung cấp ABI tương ứng; đây là giới hạn được báo cáo, không phải full-bounds certificate cho bikes. Decal submission do composition kiểm bằng cùng bounds/frustum đã dùng cho chi phí, không có phép sphere-cull ngầm thứ hai.

## Dữ liệu chi phí

`DRESSING_LIMITS` frozen hai cấp, derive từ `BUDGET`, `SHARES`, `budgetFor`, `STREET_RULES` và `SESSION_LIMITS`. Không thay SESSION_LIMITS.

| Profile | Session2 calls | Street calls | Session2 submitted triangles | Street submitted triangles |
| --- | ---: | ---: | ---: | ---: |
| T3 | 29 | 57 | 420000 | 900000 |
| T2 | 24 | 48 | 280000 | 600000 |
| T2M | 14 | 27 | 126000 | 270000 |
| T1 | 11 | 21 | 70000 | 150000 |
| T0 | 6 | 12 | null | null |

`dressingCosts(plan,view,profile)` và `frameStats()` dùng chung model của batch thật. Các trường cấp đầu là subtotal pass3..8:

- `calls`, `triangles` (active), `submittedTriangles` (drawRange × instance count).
- `shadowCalls`, `shadowTriangles`, `shadowSubmittedTriangles`; `callsTotal` và `trianglesPipeline` gồm shadow tương ứng.
- `perPass[1..8]`: visible identities, calls, active/submitted/shadow; texture/canvas/render-target theo owner. Call thuộc batch dùng chung được ghi cho mỗi pass tham gia, vì vậy không cộng `perPass.calls` để tính tổng.
- `street`: pass1..8 thực, giữ cả variant triangles pass1/2 bị collapse. `cells`: contributions của mỗi cell, gồm pole/wire legacy; batch pole hoặc atlas page chung tính một call ở street và một participation tại từng cell nên tổng cell calls có thể lớn hơn street calls. Tổng triangle/submitted/shadow theo cell vẫn bằng street. Đường offline và live dùng cùng direction/frustum và trả cùng cell costs cho plan chỉ có kit/wires.
- `budget`: literal session2/street gates, cell limits13 kit +2 bikes +1 decal, full-pipeline triangle lower bound và kết quả `evaluate` của worldSample. Thiếu worldSample giữ `budget.complete=false`; T0 luôn báo whole-world triangle ceiling400000, không tự đặt share.
- `complete`: model geometry của view đã đủ để đo; nó độc lập với chứng nhận whole-world trong `budget.complete`.

Unknown KIT_COSTS throw. Bảng đủ67 source item/3LOD được lấy từ geometry thật; 13 giá trị pass1/2 cũ giữ nguyên. Không thêm padding hoặc zero-default cho loại không biết.

## Tài nguyên và warm

`frameStats().resources` tách `geometryBytes`, `textureBytes`, `cpuBackingBytes`, `sharedTextureBytes`, `sharedCpuBackingBytes`, `bakePeakBytes`, canvas/render-target/texture/lease/warm counts. CPU backing gồm typed geometry/index, pixel canvas, occupancy/range indices và cached bike source geometry; số range JS được báo riêng `rangeMetadataRows`, không giả định byte size của object. Texture budget cộng owned atlas/card với allocated bytes của library và kiểm budget whole-profile; CPU backing được kiểm riêng. `gpuBytes` owned gồm geometry + owned textures; không được cộng library lần nữa cho mỗi sibling.

Atlas giữ upstream bound tối đa4pages; card bake giữ atlas capacity của parked. `registerWarm` nhận material/object đồng bộ sau readiness, có lit/depth/point-distance; alpha card/decal, night và LOD dùng program variants thật. Không truyền async shared-library factory vào warmAll. Browser checkpoint chứng minh program stability cho scene synthetic ở thời điểm capture; chưa chứng minh point-shadow rendering hoặc context restore bằng WebGL thật.

`contextLost(event)` ngừng publication và dọn owned meshes/leases/warm; `restore()` trả promise mới, dựng lại và gắn mesh về parent đã nhớ. `dispose()` idempotent. Cancellation/failure không publish stale mesh, không dispose shared library/pole materials/global geometry hoặc tài nguyên sibling. Lỗi ready/update tháo đúng hai listener của owner; explicit restore gắn lại. `frameStats().failure` giữ phase/message và chi phí gây reject khi update vượt cap. Nếu view cũ sai, caller cấp view hợp lệ bằng `update` trước restore; readiness áp dụng lại view đã nhớ. Restore dùng cùng shared singleton; việc khôi phục residency của shared library vẫn thuộc owner XB3.

## Giới hạn bàn giao

Dispatch thiếu sáu material rows decal XD3 và manifest art tương ứng. Factory thật của pass8 chẩn đoán thiếu art và composition reject trên fixture full producer. Fixture synthetic dùng một published descriptor XD5 để kiểm geometry/batching; không thay các source `xd3_d_*` trong plan thật. Việc publish art, đóng world-budget/golden và kiểm duyệt look/GPU thuộc owner tiếp theo. Xem `docs/XB5b6_REPORT.md` cho kết quả gate và lỗi nền cụ thể.
