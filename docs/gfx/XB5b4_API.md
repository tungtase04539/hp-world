# XB5b4 — Pass 6 và bộ dựng xe đỗ

Module còn độc lập, chưa nối vào `place.js`, `index.js` hay game. XB5b8 sở hữu composition/activation sau XB5b9. Không thay registry 67 item, xe chạy, template phương tiện, collider thế giới hoặc các cờ.

## Lập kế hoạch

```js
import {prepareParkedInput, parkedPass} from '../../js/gfx/street/parked.js';
import {createDressingState, finishDressingPlan} from '../../js/gfx/street/context.js';

const normalized = prepareParkedInput(rawInput, context);
const state = createDressingState(normalized);
// Chạy các pass trước trên cùng state T3, với blocker canonical đầy đủ.
parkedPass.run(state);
const plan = finishDressingPlan(state, profile);
```

`parkedPass = {id:6,name:'bikes',run(state)}` chỉ chạy một lần trên mỗi state. Đồng hồ là `input.hour`; thiếu giờ thì không sinh xe và tăng `stats.parked.clockMissing`. Profile chỉ được trim bởi `finishDressingPlan`/`trimDressing`. Pass không gán `seq`, không sửa SL, RB, caller input hoặc luồng RNG của pass 1/2.

`prepareParkedInput(raw,context)` gọi ABI XB5b1 rồi sao chép thêm bằng chứng. Thứ tự ưu tiên theo từng street slot:

1. `side.ev[k].bikesPerM`, kể cả số 0.
2. `side.vb[k]` từ legacy, với số âm là chưa biết.
3. Callback `raw.bikeDensity(x,z,side,k)` hoặc `context.bikeDensity`; nếu không inject thì dùng `evDensity(x,z,EV_BIKE)` hiện có khi `HAS_VIEW_EV`.
4. Fallback XD3, được đếm riêng. Callback trả số âm/null/không hữu hạn nghĩa là chưa biết, không phải mật độ 0.

Bằng chứng được giữ ở cả `normalized.sides[].ev[]` và `normalized.bays[].evidence` với `{bikesPerM,source,legacy}`. Cần gọi cầu nối này **trước** `createDressingState`; gọi pass trực tiếp trên input XB5b1 thiếu trường đo sẽ được ghi là fallback, không tự suy mật độ từ mức ordinal legacy.

Mật độ nguồn = `bikes_per_m[class] × ground_uses[use].bikes × family/overlay multiplier × activity × nightFactor`, chặn ở 1,3 xe/m. Với mật độ đo `rho`, `coverage=rho/.5`, mật độ tham chiếu là `.5*coverage=rho`; đo đã chứa use/family/overlay của địa điểm nên không nhân chúng lần nữa. Activity và lịch đêm vẫn áp dụng. `.5` không phải xác suất hoặc hệ số giảm bổ sung. Cộng phần lẻ nhu cầu qua các bay canonical rồi lấy floor; clearance có thể giảm số thực đặt.

Activity dùng hour curve của choice canonical. Residential dùng `1-hours.residential[h]` chỉ trong `[7,22)`; các giờ khác bằng 0. `[22,24)∪[0,5)` nhân `.15`, ngoại trừ `drink_night` và curve `always`. Bảng `stats.parked.densities` giữ đầy đủ từng hệ số, mật độ đo và mật độ cuối; `fallbackCells/evidenceCells/zeroCells` tính street slot duy nhất.

Nếu hai bay ở hai ô 300 m dùng chung một street slot, bay đầu theo thứ tự canonical dọc side sở hữu counter đó. Mọi shard đọc owner từ toàn bộ input trước khi lọc output; tổng counter và full-plan hash vì vậy bằng main thread, không đếm lặp khi ghép worker.

Family `french_villa` chỉ dùng bay cổng thật (`choice.gate` từ `isGate`/frontage gate của XB5b1), và toàn bộ footprint xoay phải nằm trong bề rộng bay đó. Thiếu anchor hoặc tràn bay được đếm `villa-gate-only`. Các family khác vẫn dùng density nguồn và shared door clearance; hạn chế biển/quán civic, ô warehouse và dây qua trục pagoda không được biến thành luật xoá xe ngoài nguồn.

`raw/context.parkedObstacles` nhận `{id,kind:'pole'|'tree'|'umbrella',x,z,radius}` canonical. Legacy pole inputs, canonical twin-shaft colliders và các occupancy trước pass 6 cũng là blocker. Khoảng cách là mép footprint tới mép disc: cột `.4`, cây `.5`. Nhà/cửa/lối đi/pano/carriageway/ground obstacle tiếp tục qua `reservePlacement`; private occupancy không được giải phóng khi trim profile.

Các xe dùng pitch triangular `.68/.76/.95`, góc 90/75/60, jitter yaw ±7°, lateral ±.12 m và facing runs 4–12. Hàng đủ 6–14 thành viên mở khoảng hở `.9–1.4 m`, đo từ footprint đã xoay. Vùng bị chặn hoặc mật độ thưa có thể kết thúc hàng sớm/mở khoảng hở lớn hơn. Hàng không kéo qua ô không có bằng chứng: footprint không lấn bay có mật độ đo 0. Mỗi footprint nằm hoàn toàn trong ô 300 m sở hữu để sharding không phụ thuộc placement ở worker hàng xóm.

Giữ corridor cửa không-shop 1,2 m, lối đi P/S/T và gap R 0,8 m mỗi 10 m. Bay shop mở chỉ nhận xe trong nửa chiều sâu phía kerb; nửa phía mặt tiền được để trống. Khi chiều sâu còn lại không chứa được xe/lateral jitter, pass ghi `row-depth` và bỏ ứng viên. Đây là hạn chế đáng kể trên các vỉa thực 2–3,5 m; không nới ABI clearance để đạt số đếm.

## Dữ liệu đầu ra

`state.bikes` chỉ chứa thành viên thực đã được reserve. Mỗi bản ghi có `id,pass:6,kind:'bike',rowId,groupId,cell,side,bayId,pose,scale,body,footprint,type,appearance,pitch,angle,yawJitter,lateralJitter,facing,densityPerM,groundUse`. Không có `item` lạ trong `state.items`.

`state.bikeRows` chứa summary không rỗng: `memberIds`, `memberFootprints:[{id,polygon}]`, `memberCount`, world `bounds:[xmin,ymin,zmin,xmax,ymax,zmax]`, `pose`, `depth`, `angle`, `gapEvery/gapAfter`. Summary có `count:0`, `bucket:'bikes_mid'` và cùng group với các thành viên; shared trim tính mỗi xe một lần và giữ/bỏ hàng nguyên tử. Vì helper chung cũng trả ID summary trong `bikeLods`, consumer phải lấy giao với ID của `plan.bikes` khi đọc band near/mid. Adapter làm việc này và không tạo hai xe cho một ID.

`state.parkedCells=[cellId,...]` là tùy chọn cho worker. Mỗi worker vẫn nhận toàn bộ input/choices/blocker canonical; chỉ reserve ô được giao. Ghép raw collections/rejection counts/stats theo ID, rồi gọi `finishDressingPlan` một lần để gán sequence toàn cục. Không finish riêng từng shard rồi coi sequence của shard là sequence thế giới.

## Visual factory

```js
const visual = buildParkedRows(plan, {renderer, camera});
await visual.ready;
scene.add(...visual.meshes);
visual.update(camera, {otherStreet, otherWorld});
const measured = visual.frameStats();
// Khi tháo hệ thống:
visual.dispose();
```

ABI trả `{meshes,ready,update(camera,view),frameStats(),dispose(),setVisible(boolean)}`. Nếu renderer đến muộn, truyền `options.rendererReady` hoặc `update(camera,{renderer})` **trước khi await ready**. Với profile có card, khi thiếu renderer, số planned vẫn có nhưng submitted/calls/visibleIds đều 0, meshes ẩn và ready còn pending. Attach mesh sau ready để nhận đủ batch card. Disposed/failed work không publish mesh muộn; ready reject lỗi, dispose idempotent.

Options: `renderer`, `rendererReady`, `camera`, `atlasSize` (bội 128, 256–2048, trong budget profile), `castShadow` (mặc định false), `otherStreet`, `otherWorld`. View có thể cung cấp renderer và chi phí các hệ còn lại. Pose là world coordinates; gắn các mesh vào root identity. Transform thành viên thực hiện scale → pitch → roll → yaw → translation đúng ABI layout, không thêm độ nâng vỉa hè.

| Loại | Near | Mid / nguồn bake |
|---|---|---|
| scooter | `motorbikeGeometry('scooter',{rider:'none'})` | `motorbikeFarGeometry({rider:false})` |
| underbone | `motorbikeGeometry('underbone',{rider:'none'})` | Far kit giữ bánh/yên/đèn, thay shell bằng spine/apron hẹp |
| manual_sport | Kit tự dựng: bình xăng cao, engine lộ, ống xả, khung/phuộc | Cùng silhouette với segmentation giảm |
| ebike | Kit tự dựng: khung bàn đạp, pin, hub motor, baga | Cùng silhouette với segmentation giảm |
| bicycle | Clone `bikeGeometry()` và bàn đạp tự dựng | Khung diamond/bánh nan thủ tục ít mặt |

Mix nguồn 52/30/8/7/3; không dùng G5 truck kit cho các loại này. Sơn chỉ từ `BIKE_PAINT`, per-vertex tint; `optWord` luôn có `OPT.PARKED`. Không rider channels/limbs, không engine simulation. Lean 9° và mọi phụ kiện được gói trong envelope `.6 × 1.5 × 1.9 m`; chỉ thu nhỏ các chiều vượt envelope. Vì thế mirror width của kit nguyên thủy được thu lại khi cần.

Helmet trên mirror có gate sẵn trên stock near, và hình đơn giản trên manual/e-bike; stock far/bicycle không có mirror-helmet silhouette. Helmet trên yên, raincoat khi wet và cover đêm là mảnh Kit tự dựng, được seed; far dùng hình đơn giản. Không tuyên bố mọi phụ kiện giữ đủ chi tiết ở mọi LOD. Mọi tam giác của gate tắt vẫn nằm trong submitted count.

| Profile | Near | Mid | Row cards | Cull |
|---|---:|---|---|---:|
| T3 | ≤40 m | còn lại tới 120 m | >120 m | 300 m |
| T2 | ≤40 m | còn lại tới 120 m | >120 m | 260 m |
| T2M | ≤25 m | còn lại tới 120 m | >120 m | 200 m |
| T1 | ≤20 m | còn lại tới 80 m | không | 80 m |
| T0 | không | ≤50 m | không | 50 m |

Near eligibility còn chịu cap theo ô từ shared trim. Thành viên hết near quota vẫn có mid silhouette. Một hàng chuyển card khi **mọi** thành viên cùng ở band far; hàng vắt biên dùng từng member kit tới cull. Không near/mid/far duplication. Threshold 120 m của `bike_row` chuyên biệt cho xe thay threshold LOD1 chung của props; cull và near vẫn bị chặn theo profile.

## Chi phí và vòng đời

Mỗi ô đang thấy có tối đa một merged kit mesh cho cả near/mid và một card mesh; không material/draw riêng mỗi xe, không concatenate mọi variant để collapse theo instance. Index/buffer chỉ chứa geometry được chọn. `activeTriangles` bỏ phụ kiện có gate tắt; `submittedTriangles` tính toàn bộ index, kể cả tam giác sẽ collapse. `shadowTriangles` tách riêng; mặc định 0.

Card dùng atlas render target duy nhất, bake 4 hướng từ chính far geometry riderless bằng renderer inject, depth test thật, alpha test và Lambert nhận ánh sáng scene. Tile 128×32, atlas mặc định 2048² T3/T2 (256 hàng) hoặc 1024² T2M (64 hàng); T1/T0 không atlas. LRU theo tập hàng far hiện tại. Vượt sức chứa là lỗi có giải phóng tài nguyên, không âm thầm giấu hàng. Tất cả viewport/scissor/target/clear/XR được restore trong finally.

`PARKED_LIMITS` suy từ `BUDGET`, `SHARES`, `SESSION_LIMITS`, `STREET_RULES`: phần session 2 calls 29/24/14/11/6, triangles 420k/280k/126k/70k/null. Tổng street calls 57/48/27/21/12; T0 không tự tạo triangle share. Khi chưa có chi phí sibling, budget dùng reservation pass 1/2 và đánh dấu `totalStreetVerified:false`; đây **không** phải whole-street certificate.

`otherStreet={calls,submittedTriangles,shadowTriangles?}` là toàn bộ street ngoài adapter; `otherWorld={submittedTriangles,shadowTriangles?}` là toàn bộ pipeline ngoài adapter. Số âm/không hữu hạn/không nguyên bị reject. `totalStreetVerified/wholeWorldVerified` chỉ true khi caller cung cấp số thực. Kiểm caps/chi phí tổng vượt budget sẽ reject/dispose, không loại thêm nội dung để làm đẹp số.

`frameStats` cung cấp counts planned/near/mid/far, visible IDs, per-cell member ranges/path/paint/opt/bounds, per-pass costs, budget và resource ledger. Storage ghi cả CPU backing lẫn GPU color/depth target; atlas 2048² có color 16 MiB, tổng target dự toán 32 MiB. Buffer generation có bản sao tạm trong merge; số ledger là resident sau operation, không phải đo peak VRAM. Warm registration dùng API thật, không dispose shared kit material/depth hay bicycle source cache. Context loss ẩn mesh; restore invalidates/rebakes atlas. Dispose tháo listeners/registrations/owned buffers/textures/materials và bỏ CPU arrays.

Xem `docs/XB5b4_REPORT.md` cho các gate thực chạy. Không chứng nhận world activation, C2/C3, GPU, Gate B hoặc tài nguyên tổng mọi hệ từ riêng adapter này.
