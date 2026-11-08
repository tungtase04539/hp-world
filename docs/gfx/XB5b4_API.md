# XB5b4 — pass 6 và bộ dựng xe đỗ

Hai module còn inactive. XB5b8 sở hữu composition/activation; XB5b sở hữu ảnh C2/C3 và nghiệm thu cuối. Không có thay đổi game hook, collider thế giới, vehicle template hoặc simulation.

## Lập plan

`parked.js` xuất `parkedPass = {id:6,name:'bikes',run(state)}`, `prepareParkedInput(input,{densityAt})`, `PARKED_CALIBRATION` và `PARKED_ENVELOPE`.

Chạy trên state full T3 của `createDressingState`, sau các pass 1–5 đã merge; gọi `finishDressingPlan(state,profile)` một lần để trim. Module không import kerb/seating producer. Planner và dependency của nó chạy trong worker Node không có Three, window hoặc document.

`prepareParkedInput` sao chép input chuẩn hóa của XB5b1, không sửa caller. Nó giữ `bikeDensity[k]`/`vb[k]` nếu còn trong input gốc, hoặc gọi `densityAt(x,z,side,slot)`. Mặc định callback đọc `evDensity(x,z,EV_BIKE)` đã có trong repo, không đọc mạng. Giá trị hữu hạn >=0 là mật độ xe/m; âm/không biết dùng fallback có đếm. Cell có ordinal evidence xe bằng 0 vẫn giữ 0. Ordinal dương không được xem như mật độ.

Nếu `prepareStreetInput(raw,ctx)` đã loại `vb`, truyền callback lấy mật độ từ SL gốc theo side ID/slot; không chuyển ordinal 1/2/3 thành xe/m. Ví dụ integration sau này:

```js
const normalized = prepareStreetInput(raw, ctx);
const input = prepareParkedInput(normalized, {
  densityAt: (x, z, side, slot) =>
    densityBySide.get(side.id)?.[slot] ?? evDensity(x, z, EV_BIKE),
});
const state = createDressingState(input);
// Các pass 1–5 đã merge chạy trước đây.
parkedPass.run(state);
const plan = finishDressingPlan(state, profile);
```

Input chuẩn hóa được đánh dấu `parkedEvidenceVersion:1`, thêm `sides[].bikeDensity`, `bikeEvidence` và `bays[].bikeDensityPerM`. `trees`/`parkedBlockers` được sao chép nếu caller cung cấp. Tree fact nhận `{x,z,r?}`; blocker nhận thêm `kind:'tree'` nếu cần khoảng hở cây. Không suy diễn cây/lễ hội/giờ từ producer khác.

Mật độ tính đúng source: `bikes_per_m[class] × use.bikes × family/overlay.bikes × hour × night × evidenceFactor`, chặn đỉnh 1,3/m. `evidenceFactor=rho/0.5` khi có số đo; fallback là 1. `0.5` là calibration trong props.js, không phải một hệ số nhân thêm cho mọi cell. Đêm [22,24)∪[0,5) nhân 0,15 trừ `drink_night`/curve `always`. Residential dùng `1-residential[hour]` trong 07–21; ngoài đó bằng 0. Không có `input.hour` thì skip có diagnostic, cần replan khi clock thật đến.

Các block liên tiếp trên cùng side/cell/use dùng RNG theo ID, không theo thứ tự thăm cell. Pitch đề xuất giữa tâm xe là triangular 0,68/0,76/0,95 m; footprint chồng nhau bị loại. Angle 90/75/60, jitter yaw ±7°, lateral ±0,12 m, facing theo run 4–12; gap 0,9–1,4 m sau 6–14 xe đã đặt. Đo footprint sau yaw, không chỉ đo anchor. Envelope dùng chung 0,66×1,9×1,5 m, gồm lean và extras. Xe bị từ chối nếu không giữ được non-shop door 1,2 m, nửa hè phía facade của shop đang mở, pole 0,4 m/tree 0,5 m, walk lane, pano, carriageway hoặc occupancy trước đó. Một số hè thật hẹp không có chỗ hợp lệ; rejected/requested không được tính là xe đã vẽ.

Theo XD3 §7–8, entry `6 bikes` trong `STREET_RULES.passes` và `zones.walk`/`zones.kerb`, shop mở chỉ dùng nửa hè phía bó vỉa, làn đi bộ P/S/T liên tục, dải kerb sâu 0,7 m. Ví dụ đường thật 0 rộng hè 3,5 m: nửa hè 1,75 m kết thúc trước mép walk lane 1,9 m; không có pose hợp lệ với row depth 1,9 m. Không mở rộng dải này để tăng yield. Fixture `real_roads.mjs` đo tám đường thật × ba giờ; đường 12/22 có row ở frontage đủ chỗ, xem `docs/XB5b4FU_REPORT.md`.

## Dữ liệu đầu ra

`state.bikes[]` là member thật, mỗi member có `count:1`, `pass:6`, `renderRole:'parked_bike'`, `collection:'bikes'`, `bucket:'bikes_mid'`. Không có `item` giả trong danh sách 67 kit item. Member chứa stable `id`, `groupId`, `rowId`, side/cell/bayId, pose/scale, body/footprint world, semantic type, uint32 `paintToken`, seed 0–255, extras và thông số placement. `seq` chỉ do `finishDressingPlan` gán.

`state.bikeRows[]` là metadata `{id,groupId,cell,side,bayId,pose,members,memberFootprints,...}`. `count:0` bảo đảm metadata không ăn thêm bike cap; `members` chỉ chứa ID đã reserve thành công. Không có row rỗng. Các row trong một block cùng atomic group với member để shared trim giữ nguyên transforms và không sinh orphan. `passCounts[6]` của ABI đếm descriptor (member + metadata); số xe là `bikes.length`, không phải passCounts.

`stats.parked` ghi evidence/zero/fallback theo side-slot có bay, density factors từng bay, clockUnavailable, requested/placed/rows và rejected. Đây là thống kê full T3 trước trim. Profile dùng shared `trimDressing`, giữ private occupancy T3 và nested subsets. `plan.bikeLods.near`/`mid` chỉ là eligibility của cùng identity; adapter quyết định một band hiện tại.

## Bộ dựng

`buildParkedRows(plan,options)` nhận plan đã finish và trả common ABI:

```js
const visual = buildParkedRows(plan, {renderer});
await visual.ready;
for (const mesh of visual.meshes) scene.add(mesh);
visual.update(camera, {budgetUsage});
const stats = visual.frameStats();
visual.dispose();
```

`meshes` giữ cùng array identity. Không dùng mesh trước `ready`; gọi `update` trước frame render để chọn drawRange. `options.profile` nếu có phải bằng `plan.profile`. T3/T2/T2M có far cards và cần renderer thật được inject; T1/T0 không bake. Không lookup renderer toàn cục, không tạo renderer, tải file, tạo font/canvas hoặc ghi asset.

| Semantic source mix | Đường geometry thật |
| --- | --- |
| scooter 52% | `motorbikeGeometry('scooter',{rider:'none'})`; far `motorbikeFarGeometry({rider:false})` |
| underbone 30% | Kit underbone riderless; far bỏ fairing sơn rồi thêm frame mở |
| manual_sport 8% | Adapter tự dựng: bánh/seat/handlebar kit riderless, frame mở, tank, engine và exhaust riêng |
| ebike 7% | Bicycle frame thật, battery, hub và rack tự dựng |
| bicycle 3% | `bikeGeometry(true).clone()`; far diamond frame/bánh low-poly tự dựng |

Các variant manual/electric/far bicycle là nội dung thủ tục tự làm, không phải G5 truck kit. Tất cả semantic source types có đường adapter, nhưng chưa có chứng nhận look C2/C3/GPU. Extras được seed: mũ gương/mũ yên, áo mưa khi wet và cover đêm; near motorbike dùng gate helmet sẵn của kit, các đường khác thêm geometry riêng. Mỗi mũ ở LOD0 có brim/visor 12 tam giác và ridge 6 tam giác, tối đa 36 tam giác/xe; LOD1 giữ shell đơn giản. Chi tiết dùng cùng `CH.HELM`/kit material, không thêm draw hoặc material. Không rider. Shared `kitMaterial` giữ nguyên ownership; `paintToken % BIKE_PAINT.length` chọn đúng paint whitelist, `optWord([OPT.PARKED,...],seed)` tắt head/tail lamp. Explicit paint/opt không khớp bị từ chối.

Fit chỉ trên thân xe sau lean, loại gương và `CH.HELM` trước khi ghép extras; một hệ số `min(1,(width-.02)/size.x,(height-.02)/size.y,(depth-.02)/size.z)` lấy từ thân LOD0 và cache theo type cho mọi LOD, kể cả far cards (fit on body only, one factor for all LODs). Thân xe được căn trong envelope; chỉ gương/mũ được nhô ra tối đa extent của chúng. `geometry[type+':'+lod].bodyBounds` ghi kích thước thân sau lean, `sourceBounds` vẫn gồm extras và `fitScale` vẫn là `[fit,fit,fit]` với `fit<=1`. Đây là scale hình vẽ; footprint vật lý của planner vẫn 0,66×1,9 m. Pose có pitch/roll/scale dùng cùng thứ tự transform với shared layout. Mesh chứa geometry thực của member, không là cube/card giả ở near; không ghép 67 variants rồi collapse theo mỗi instance. Near geometry stream khi tập identity gần đổi, mid resident; mỗi cell tối đa một near mesh + một mesh mid/cards. Không material/draw riêng mỗi xe.

Near radius T3/T2/T2M/T1/T0 là 40/40/25/20/0 m, bị chặn thêm bởi profile. Far strip đổi sau 120 m khi cả row nằm trong band, hai hướng nhìn bake từ geometry far riderless thật. T1 cull <=80 m, T0 chỉ mid; mọi profile còn chịu source cull. Một row sát ranh band giữ member mid riêng cho tới khi có thể đổi cả row; không near+mid/far identity duplication.

Atlas là WebGLRenderTarget RGBA + depth, hai tile/row, tile 256×64 (T3/T2), 128×32 (T2M), tổng cạnh <=4096/1024. Vượt capacity là lỗi. Bakes phục hồi render target, viewport, scissor, clear, tone mapping và output color space trong `finally`. Card material clone có ownership riêng; geometry stock/shared material không bị dispose.

## Chi phí và vòng đời

`frameStats()` có calls, shadowCalls/callsTotal, active/submitted/shadow triangles, visible identity từng band, cell costs, resources, source adapter paths/geometry và `budget`. `triangles` giữ alias active; admission dùng **submittedTriangles**, kể cả optional vertices bị gate collapse. Geometry stats ghi lần realization đầu theo type/LOD; actual submitted buffers là số đo đầy đủ. Hai band dùng index drawRange loại nhau.

`missingSourceVariants` công bố các phần adapter tự dựng còn chờ final C2/C3 look approval, không phải lỗi thiếu geometry runtime. Danh sách luôn giữ ba mục sau cho tới lần nghiệm thu đó; mỗi snapshot là bản sao riêng:

```js
[
  {type:'manual_sport', part:'body', lods:[0,1], needsLookApproval:true},
  {type:'ebike', part:'body', lods:[0,1], needsLookApproval:true},
  {type:'bicycle', part:'far_geometry', lods:[1], needsLookApproval:true},
]
```

Budget derives từ `BUDGET`, `SHARES`, `STREET_RULES`, `SESSION_LIMITS`; không tự tạo triangle share T0. Session-2 calls T3/T2/T2M/T1/T0: 29/24/14/11/6; street total 57/48/27/21/12. Session-2 triangles 420k/280k/126k/70k/null. `view.budgetUsage` (hoặc options) phải đưa **chi phí còn lại ngoài adapter**: `{callsStreet,callsPipeline,trianglesStreet,trianglesPipeline}`. Thiếu field dùng reservation pass1/2 để kiểm riêng adapter nhưng `budget.complete=false`; không được nhận world-budget PASS. Mọi input âm/nonfinite bị admission từ chối.

Mặc định không cast shadow. `castShadow:true` cần `shadowPasses` nguyên >=0; depth material và warm registration dùng API kit sẵn. Số draw/tri shadow được tính theo số pass caller khai báo; host phải đo lại pipeline thực, kể cả culling shadow camera.

`maxBufferBytes` có thể giảm ngưỡng buffer; không thể nâng quá `BUDGET[profile].gfx2TexMiB` (384/256/96/48/16 MiB). GPU upper accounting gồm geometry buffer + render target màu/depth; CPU backing gồm geometry, range-index copies và source variant cache. Không xem đây là VRAM GPU đã đo hoặc toàn bộ resident GFX2. Build/LOD vượt ngưỡng dọn ownership rồi reject/throw. `budget.ok` còn phải đạt memory gate; orchestration xử lý lỗi để tránh publish một phần. Atlas cần được admit cùng các consumer còn lại khi composition.

`ready` là Promise của generation hiện tại, kể cả rebake sau context restore. Context loss ẩn/dọn mesh; restore bake lại. Dispose idempotent, gỡ warm registrations/listeners, dọn owned geometry/card material/render target, ngăn generation cũ publish. Phải await `ready` lại sau restore trước dùng mesh. `bakePeakBytes` là historical high-water, không phải tài nguyên còn sống sau dispose.

Node tests chứng minh ownership/cleanup, context restore và renderer-state contract với recording renderer. XB5b4FU đã chạy lại browser fixture đúng một lần bằng Chromium SwiftShader/lite, mượn browser capture sau khi đóng game context: đủ năm profile, renderer counts trùng stats, không thêm program sau warm, 54 tile bake không rỗng và owned disposal trở về baseline đã prime `{geometries:0,textures:1}` (DFG_LUT dùng chung). Đây là proof chức năng; context restore trong browser, look C2/C3 và GPU/Gate B vẫn thuộc host. Kết quả, ảnh near và giới hạn ở `docs/XB5b4FU_REPORT.md`, `/work/evidence/xb5b4fu/probe.json`.
