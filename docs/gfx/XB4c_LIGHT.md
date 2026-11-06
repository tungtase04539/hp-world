# XB4c — lưới ánh sáng đêm

Các module trong `js/gfx/light/` chỉ chạy khi được khởi tạo. Không module game hiện hữu nào import chúng; XB4H sở hữu cờ `?gfx2=light`, hook vòng lặp và việc ẩn pool cũ. Chất lượng theo `profile.id` của X0d, không theo thiết bị nhập. WebGL2; không có `PointLight` hoặc thay đổi số đèn của Three.

## API cài đặt

```js
import { installLightGrid } from './light/index.js';
const light = installLightGrid({
  renderer, scene, world, profile, propsLists, registerWarm,
  classFor, // tùy chọn: XB7 có thể truyền headlampClassFor của mình
}); // T0: null, giữ pool cũ

light?.update({
  dt, realDt, hours, sunEl, rising, night, weather, camera, playerPos,
});
// sunEl: độ; hours: giờ game; realDt: giây thật; night: 0..1.
// weather.cloud / weather.precipitation: 0..1; playerPos: {x,y,z}.
light?.info();
light?.grid.stats();
light?.dispose();
```

Kết quả gồm `{grid, lamps, lampIndex, spill, headlights, patches, poolMeshNames, update, info, dispose}`. Cài đặt không sửa mesh, vật liệu, visibility, ma trận xe hoặc callback game. Nó chỉ đăng ký vật liệu splat với `registerWarm` được truyền vào; disposer gỡ đăng ký trước khi hủy tài nguyên. XB4H phải warm cả vật liệu thế giới/nhân vật đã nhận patch trước Start; đăng ký splat không tự warm các vật liệu của caller.

`propsLists` là danh sách gốc, **không phải instance matrices của pool**. Trên base này các tuple props thường thiếu `y`: adapter cài đặt dùng `world.groundHeight(x,z)+.25` khi thiếu (PROVISIONAL (XB10/XH1)). Nếu builder đặt chân trên `LAND_H+SIDEWALK_TOP` cố định, XB4H nên truyền đúng cao độ chân qua `y`. `world.gfxLightExtra` là mảng emitter tùy chọn; `world.weatherLampHeads` và `world.nightParks` là hai nguồn còn lại.

## API độc lập

```js
import {createLightGrid, LIGHTGRID_GLSL} from './light/lightgrid.js';
const grid = createLightGrid({renderer, profile, caps});
// caps.forceRGBA8: đường QA ép fallback; caps.cpuOnly: không tạo GPU resource.
// Không có renderer cũng tạo CPU mirror, không phải phép đo capability.
grid.setSources({lamps, spill});
grid.update({playerPos, groundY, night, realDt, headlights});
const rgb = grid.sample(x,y,z,nx,ny,nz); // normal đơn vị, irradiance cộng thêm
// texture, dynTexture, uniforms, patch, info(), stats(), invalidate(), dispose()
```

`setSources` nhận các tuple emitter từ collectors, có thể kèm `on`, `intensity`, `color`. Lamp không có activity được hiểu là sáng đầy đủ. `invalidate()` yêu cầu refresh ở update kế tiếp, bỏ qua giới hạn activity. `frame.groundY` là cao độ mặt phẳng tích phân; mặc định dùng `playerPos.y` khi recentre. Tâm/cao độ của texture chỉ đổi cùng refresh. Trên nền dốc, caller cần giữ cao độ chân đúng; lưới không lấy mẫu địa hình riêng từng texel.

`stats()` trả số static/dynamic renders, số splat hiện tại, tổng/last draw của hai layer, `textureBytes`, `bufferBytes`, `bytes`. Bytes là các texture đích và buffer thuộc lưới; không phải JS heap hoặc tổng VRAM game. CPU mirror trả kế hoạch texture, không giả nhận đã cấp GPU. Diagnostic chỉ ghi `window.__hp.gfx.light={info,stats,caps}` khi đối tượng cha đã tồn tại; dispose chỉ xóa đúng entry do mình sở hữu.

## Dữ liệu và nguồn đèn

```js
import {
  LAMP_TYPES, collectLamps, createLampIndex, lampActivity, cityActivity,
  POOL_MESH_NAMES,
} from './light/lamps.js';
const lamps = collectLamps({propsLists, weatherHeads, nightParks, extra});
// [{id,type,x,y,z,dirX,dirZ,seed,...}], head positions theo mét
const index = createLampIndex(lamps), out=[];
index.nearest(x,z,4,out); // cùng out; không tạo danh sách kết quả trung gian
index.within(x,z,r,out);
const activity=lampActivity({sunEl,rising,cloud,precipitation,realSeconds,lamp});
const city=cityActivity(hours); // {windowsLit,shopsOpen}
```

`light_data.js` được sinh từ XD6, deep-frozen, chỉ giữ ID và dữ liệu số; không đưa mô tả tự do vào runtime. Màu là RGB tuyến tính, chuẩn hóa kênh G về 1 vì `intensity0` và E trong XD6 dùng đơn vị kênh G. `colorHex` được lưu bằng số nguyên. Màu khởi động HPS `[1,.28,.32]` giữ nguyên giá trị tuyến tính XD6.

```sh
node tools/gfx/xb4c_data.mjs --input /path/to/XD6/data/xd6_look.json
# Kiểm tái tạo offline bằng fixture số đã ghim:
node tools/gfx/xb4c_data.mjs --input tests/fixtures/gfx_xb4c/xd6.json --out /tmp/xb4c_light_data.js
node --import ./tests/net/register.mjs --test tests/gfx_xb4c_*.test.mjs
```

Nguồn/typing:

- `cobraI`: cộng reach 2.05m theo `(rx,rz)`, đầu cao 9.4m từ chân. Thành phần liên thông dùng cùng road class, heading lệch không quá 20° (wrap tại ±π), khoảng cách láng giềng không quá 45m. Seed từ class và hai endpoint đã sắp xếp, không phụ thuộc thứ tự input. Cả thành phần chọn HPS/LED với xác suất 70/30 core. CITYX 40/60 chưa có selector, ngoài phạm vi.
- `poleLampI`: hướng `(-S.nx,-S.nz)`, reach 1.7m, đầu 7.9m; 35% HPS theo seed, dùng màu/warm-up HPS nhưng giữ intensity0 của pole-arm.
- `ornI`: một emitter tổng hợp `L_HERITAGE_GLOBE` mỗi post, cao 4.2m theo catalogue; không nhân công suất theo số globes.
- `weatherHeads`: bỏ head trong bán kính XZ 5m của props lamp. Quy tắc provisional khi không có chân: Y ≥18m → mast, ≥8.5m → HPS cobra, ≥6m → pole, còn lại globe. Đây là Y tuyệt đối; caller có cao độ chân cần phân loại trước bằng `extra`.
- `nightParks.posts`: tuple head trực tiếp; hoặc đọc `night_parks_posts_<i>` qua ma trận instance/world, lấy mặt trên post. Mesh posts hiện hữu thấp hơn head 3.8m giả định của catalogue; giữ vị trí thật, ghi seam để XB4H/XB9 duyệt. Không đọc wash meshes.
- `extra`: emitter có type catalogue; mast có alternate LED 20% theo `alt.share`, hoặc caller truyền `cool`. Chưa có nguồn mast/arch trong game được nối vào đây.

`buildLampPools` trong `daynight.js` còn đọc `props_lamp_pools.count` và các ma trận đã bị props culler compact: nó chỉ thấy một tập con theo camera. Không dùng tập con đó làm registry. Weather-head dedup chỉ là hàng rào phụ; nguồn props phải là lists gốc.

## Hoạt động thành phố

Quy tắc XD6 §2.5: chiều bật khi `sunEl<2`, sáng tắt khi `sunEl>1`; storm bật khi `sunEl<10 && cloud>=.95 && precipitation>=.8`. Stagger buổi chiều là seed ×90 giây thật. Storm photocell bật ngay, không nhận stagger chiều. HPS tăng từ intensity .15 và màu khởi động tới màu catalogue trong 75 giây, smoothstep; LED tức thì. Mast ấm cũng warm-up HPS; mast cool tức thì.

`lampActivity` là hàm thuần. `realSeconds` của nó là thời gian từ edge photocell cho phép bật gần nhất, **không phải đồng hồ epoch**. Installer giữ edge đó qua đêm và ngắt khi photocell tắt. Join vào đêm sâu (`sunEl<-12`) bắt đầu ở tuổi 165 giây để registry đã ổn định (PROVISIONAL (XB10/XH1)). Curve windows/shops nội suy tuyến tính, wrap 24 giờ, lấy trực tiếp từ `city` XD6.

## Spill cửa hàng

```js
import {collectShopSpill} from './light/spill.js';
const spill=collectShopSpill({signs, hours}); // mặc định SHOP_SIGNS
```

Mỗi vị trí XZ cho một box; civic/non-shop loại theo prefix liệt kê trong report. Vị trí chỉ có từ café/quán ăn luôn warm. Vị trí gộp cả từ quán ăn và bán lẻ có loại mơ hồ: chọn có seed trong nhóm này để đủ warm 25%; phần còn lại chọn tube 50% và neutral 25%. Nếu input tùy ý không đủ nhóm hỗn hợp để đạt quota thì giữ loại không mơ hồ và báo tỷ lệ thực tế. Bộ dữ liệu shipped đạt cả ba quota.

Box hướng trước facade `(sin(rotRad),cos(rotRad))`. Opening width 3.5m là PROVISIONAL (XB10/XH1); XD6 cho multiplier width 1.15/1.3, depth 4/4.5m và height 2.4/2.6m. Soft-edge provisional: ngang .5m, mép sát facade .25m, mép ngoài .75m. E giữa box tại 1.5m chính là `targetsLinear.sidewalk1m5`. Box phản chiếu lên tường theo hướng về cửa hàng, cùng E G tại plane 1.5m; chưa có target tường riêng cho spill.

`collectShopSpill` dùng y=0 khi không có cao độ trong signs; caller độc lập cần đặt lại y chân box. Installer đã dùng world.groundHeight cho bước này.

Mỗi cửa hàng dùng threshold seed < `cityActivity(hours).shopsOpen`; loại/threshold giữ nguyên khi giờ đổi. Không có registry cửa sổ/facade ground-floor rẻ trên base: `grammar.layout` có bays mẫu, không có registry vị trí cửa sổ sống trong world. `W_WINDOW` chưa tạo spill, là cut đầu tiên được spec cho phép; curve/mix vẫn có trong generated data.

## Encoding và sampling

Hai attachment trên **cùng MRT**, được ghi bởi một draw instanced cộng sáng:

- MRT0 RGB = irradiance cộng thêm ở mặt phẳng nền; A = `Σ(Egreen × clamp((h+32)/64,0,1))`.
- MRT1 RGBA = irradiance ở cao độ nền +1.5m ứng với mặt tường quay lần lượt +X, −X, +Z, −Z, đều không âm.

Hai texture đều chia cho `gfx4c_exposure` khi ghi và nhân lại khi đọc. Một kênh chiều cao đơn lẻ không giữ được hướng đèn cho tường; attachment thứ hai giữ bốn moment hướng mà không thêm draw hoặc chương trình. Đây là quyết định encoding provisional để XB10/XH1 duyệt.

Với đèn xuống, `h=source.y-groundY`, `r=length(source.xz-texel.xz)`, `d²=r²+h²`:

```text
cone = 1                                  (omni)
     = smoothstep(0,1,(outer-θ)/(outer-inner))
θ = atan2(r,h)
I(θ) = I0 × (1 + bat × sin²θ) × cone
Eground = I(θ) × max(h,0) / (r²+h²)^(3/2)
Ex+, Ex−, Ez+, Ez− at y=1.5 use positive/negative horizontal offsets
```

Soft radial cutoff từ .8 radius tới radius là provisional, không thay các điểm kiểm XD6. `downBias` của omni được giữ trong catalogue nhưng không nhân thêm vì generator XD6 không dùng nó khi suy ra targets. Nadir, ground1m, wall3m ở 1.5m, ground6m và mast ground30m đều dùng phân bố vật lý trên.

World position của texel splat lấy từ `gl_FragCoord`, tránh vị trí nội suy bị lượng tử hóa bởi rasterizer quad. RGBA8 tạm tắt GL DITHER khi ghi và phục hồi trạng thái cũ. CPU `sample()` tính đúng bốn texel lân cận, cộng/quantize theo format rồi bilinear như shader, không trả công thức analytic trực tiếp tại query.

Khi sampling, giải chiều cao `H=64*A/G-32`. Tường dùng tổng các moment với thành phần normal cùng dấu. Màu tường lấy chromaticity RGB/G từ ground; đèn chồng nhau vì vậy có thể trộn màu gần đúng. Chuyển plane khác dùng inverse-cube với footprint 3m, giới hạn ×4; fade lên trên head trong 3m. Đây là PROVISIONAL (XB10/XH1), không thay nghiệm tại plane 0m/1.5m. RGBA8 làm tròn height; có guard để moment âm do rounding không biến đèn xuống thành uplight.

`L_BRIDGE_ARCH` chưa có I0 hoặc khoảng cách receiver trong XD6. Provisional: mặt quay xuống ở 6m trên đầu đèn, `I0=targetsLinear.surface×6²`, giữ cone up từ catalogue; height âm đánh dấu uplight. Vertical fade của nhánh này là exp với scale 3m. Không có nguồn arch được tự động collect; XB9 phải cấp placement/receiver thật trước tích hợp landmark.

## Patch và XB3

Patch có `{id,appliesTo,transform,cacheKey,uniforms,xb3Chunks}`. Chỉ Lambert, Phong, Standard, Physical được áp dụng. `transform` thêm sau **whole include lines** `common` và `lights_fragment_end`, mỗi target phải xuất hiện đúng một lần; thiếu hoặc trùng ném `xb4c: missing <chunk>`. Marker làm transform idempotent. Không đổi vertex shader hoặc thêm varying. Uniform objects dùng chung bằng reference cho mọi vật liệu; cache key cố định theo profile trong phiên.

World fragment position/normal dùng `(-vViewPosition-viewMatrix[3].xyz)*mat3(viewMatrix)` và `normalize(normal*mat3(viewMatrix))`. Lighting thêm `gfx4c_grid(...) * BRDF_Lambert(diffuseColor.rgb)` vào `reflectedLight.indirectDiffuse`. Khi night bằng 0, helper trả trước texture fetch. T3 có `GFX4C_SPEC=1`, bốn đèn gần player từ index, isotropic GGX/Schlick dùng F0 vật liệu r186; các profile khác bằng 0. Slot trống bị bỏ qua. Không có light-count define thay đổi theo đèn bật/tắt.

```js
// Built-in / XB7 actor: sau hook riêng của material.
const previous=material.onBeforeCompile;
const key=material.customProgramCacheKey();
material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  patch.transform(shader,renderer);
};
material.customProgramCacheKey=()=>key+':'+patch.cacheKey;
material.needsUpdate=true;

// XB3: dùng chunks để không áp hai lần cùng một nguồn sáng.
for(const entry of patch.xb3Chunks) library.registerChunk(entry.slot,entry);
```

`frag_pars` chứa khai báo uniform/helper; `light_end` chỉ có statements trong main. ID bắt đầu `20-xb4c`; registry XB3 sort theo ID, nên XB4H phải đảm bảo cloud shadow đứng trước và puddles đứng sau. Với các transform đều chèn ngay sau cùng include, cần compose theo thứ tự chèn đảo hoặc ghép code một lần để code cuối là cloud → grid → puddles. Smoke đã compile instanced và skinned MeshStandardMaterial; XB7 có thể chuyển patch qua `registerActorPatch` của mình.

`LIGHTGRID_GLSL` gồm uniform declarations và `vec3 gfx4c_grid(vec3 worldPos, vec3 worldNormal)`. Shader ngoài như mưa/sương lấy cùng `grid.uniforms` theo reference, khai báo defines cố định trước warm; không tự tạo texture/cache key mỗi frame. `gfx4c_debug` chỉ phục vụ QA linear irradiance readback.

## Đèn xe: seam XB7/XB4H

```js
import {headlightClassFor,createHeadlights} from './light/headlights.js';
const klass=headlightClassFor(seed); // frozen {id,color,cct}, seed 0..255
const headlights=createHeadlights({profile,classFor:headlightClassFor});
headlights.setScene(scene); // scan một lần; gọi lại khi thay mesh traffic
headlights.update({scene,playerPos,night});
// sources: một beam tổng hợp và một tail spot mỗi xe được chọn
```

`headlightClassFor` là permutation 256 seed, 154 halogen /102 LED, tương ứng 60/40 XD6 trong ±3 seed. Class không đổi theo thời gian. Seed đọc **read-only** từ `floor(aOpt/8192)&255`; `aOpt` chứa cả option bits và seed của `models_kit.optWord`. `classFor` cho phép XB4H dùng đúng class của XB7 để mặt đèn và splat khớp nhau.

Chỉ InstancedMesh có `aOpt`, được `subsystemOf` phân loại traffic hoặc tên khớp RULES traffic khi chưa tag. Bỏ walker/ped/shadow; chỉ đọc mesh visible, count hiện tại, instance/world matrices và attribute hiện tại (kể cả traffic thay buffer). Caller phải cập nhật matrixWorld trước; module không cập nhật ma trận hoặc mô phỏng. Chọn xe gần nhất trong 120m, theo cap profile. Scan lại scene bằng `setScene` khi graph mesh thay đổi.

Offset đầu/tail ±1m, cao .65m trên origin xe, head E amplitude 1, tail point radius 2m/I0 .12 đều PROVISIONAL (XB10/XH1): XD6 cho range, cone, colour và emissive nhưng chưa cho irradiance/head placement chi tiết. Halogen/LED lấy range 25/35m và outer 22°/26°; inner dùng .7 outer theo fallback của generator XD6. Một shader/instanced draw dùng chung cả static/dynamic; không có draw riêng từng xe. T1/T0 không có dynamic layer.

## Profile, caps, refresh và handoff

| Profile | Static / phủ | Dynamic | Cap xe | Specular |
|---|---|---|---:|---|
| T3 | 512² /384m | 256² | 96 | 4 lamp |
| T2 | 512² /384m | 256² | 64 | không |
| T2M | 512² /384m | 128² | 32 | không |
| T1 | 256² /384m | không | 0 | không |
| T0 | không, installer null | không | 0 | không |

Kích thước/cap dynamic là provisional của job; static texel .75m hoặc 1.5m. Cả layer có hai attachment. Không MSAA, depth, mip hoặc post pass riêng cho lưới.

Install kiểm `EXT_color_buffer_float`, `EXT_color_buffer_half_float`, `EXT_float_blend`, rồi render/blend/readback hai quad .25 vào MRT 1px. Chọn RGBA16F khi test đạt .5 và framebuffer/error hợp lệ; còn lại RGBA8. Không blend 32F; `EXT_float_blend` chỉ được ghi diagnostic. RGBA8 dùng exposure power-of-two chung, min 2; peak được ước lượng từ source/opening centres. Overlap động hoặc peak giữa các điểm ước lượng vẫn có thể clip, cần Gate B/real GPU. Shader sampler/code không đổi theo exposure/format.

Refresh đầu tiên, khi player cách tâm hiện tại >16m, khi nguồn/hoạt động đổi (tối đa một lần/giây thật), hoặc `invalidate`. Tâm snap xuống bội texel. Movement và invalidate được phép refresh ngay; đứng yên với nguồn ổn định không render static thêm. Dynamic render/clear mỗi frame trên T3/T2/T2M; vùng không có source chỉ clear, không có draw instanced vô ích.

XB4H cần:

- Bật/cắt lifecycle sau G1 bằng cờ; T0 tiếp tục pool cũ.
- Truyền lists không cull, cao độ chân, registry weather/park/extra; lắp patch/chunks trước warm, có thứ tự cloud → grid → puddles.
- Ẩn regex `^props_lamp_pools$`, `^night_lamp_pools$`, `^night_parks_wash_\d+$` khi grid hoạt động, phục hồi khi dispose/off. **Không** ẩn `lechan_pools` hoặc `lechan_rain_halos`: đèn tượng chưa được collect.
- XB4H cấp night như hệ số darkness (bao gồm storm khi photocell bật); night=0 yêu cầu helper không fetch và không cộng sáng, kể cả nguồn đang on.
- XB4d/XB4H: rain streak brightness `×(1+3×grid)` (XD6 §5.3, có thể dùng kênh G theo đơn vị XD6); fog lấy RGB từ helper. Không đổi `weatherLampHeads` cũ trong job này.
- XB7: dùng cùng class/seed cho mặt đèn, chia sẻ patch/uniforms với skinned/instanced actors; warm trước Start.

Không có occlusion: sáng xuyên tường, moment màu/chiều cao trộn gần đúng khi nhiều nguồn. Texel .75m đã có blockiness, T1 1.5m rõ hơn; dynamic T2M 3m mất chi tiết tail. RGBA8 có banding, height rounding và clipping ở overlap; window spill chưa có. SwiftShader chỉ chứng minh composition/math, không chứng nhận màu, thời gian khung hoặc 60 FPS. Handoff real GPU/Gate B thuộc XB10/XH1.
