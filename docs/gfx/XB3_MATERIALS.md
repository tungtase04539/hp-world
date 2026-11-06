# XB3 — thư viện vật liệu, hợp đồng consumer

Thư viện ở `js/gfx/materials/` chưa được game import. Hook owner XB2/XB4-H nối nó sau cờ GFX2, chọn profile bằng chính sách thiết bị, cấp camera/scene và quản lý cell. Catalogue và residency là dữ liệu sinh; xem `docs/XB3_REPORT.md` trước khi dùng capacity toàn thành phố: các cổng ngân sách chưa đạt đều được giữ nguyên.

## Khởi tạo và vòng đời

```js
import { createMaterialLibrary } from './materials/library.js';
const library = createMaterialLibrary({
  renderer, profile, catalog, residency,
  texManifest,           // object X0e đã parse; bỏ đi để dùng token fallback
  textures,              // tùy chọn: X0e createTextureSystem cùng profile
  wetUniform,            // hook owner truyền WEATHER_WET_U từ js/weather.js
  msaa,                  // true chỉ khi target thực sự có MSAA
  registerWarm           // hook owner truyền hàm X0d; XB3 không import X0d
});
await library.ready;
```

`ready` khởi tạo pool có capacity được cấp và bộ nạp X0e khi cần. Không tự tải catalogue, residency hoặc manifest. `capacities: { [poolKey]: count, default?: count }` là override cho QA và consumer tự cấp ngân sách; không thay đổi kích thước/format của layer. Capacity không tồn tại thì pool đó không được tạo; yêu cầu sử dụng nó báo lỗi. T0 residency chỉ cấp ground; XB2 tự ngân sách cards của mình.

```js
// Mỗi cell giữ một lease. Vòng render vẫn tick trong lúc acquire tải/transcode.
const pending = library.acquire(cellMaterialIds);
// Trong mỗi frame: library.tick();
const lease = await pending;
await lease.ready;  // hoàn tất upload; cần vòng tick đang chạy
const p = library.place(id); // { poolKey, kind, layer }
const material = library.material(p.poolKey, p.kind);
library.prepare(geometry, p);
library.setInstance(geometry, 0, id, { mode: 0, offset: [u, v] });
// Gỡ cell khỏi scene trước khi trả lease.
library.release(lease);
```

`acquire(ids)` giữ refcount ngay khi cấp slot; trả Promise của `{slots, ready, released}` sau các lần load. `lease.ready` chỉ resolve khi queue đã upload hoặc cache đã sẵn. `place(idOrUid)` trả layer null khi texture chưa có lease đang giữ; flat slot luôn có chỉ số sau ready. Truyền uid nếu id ngắn bị trùng giữa package. Acquire đồng thời được tuần tự hóa để không chia sẻ source texture đã dispose. Cùng uid dùng chung công việc đang xếp hàng. `release()` chỉ nhận lease còn sống của chính library; gọi hai lần là lỗi.

`tick(n?)` xử lý tối đa n layer texture (albedo và nrao tính riêng), theo upload slice trong catalogue. Việc tải/transcode bất đồng bộ không chạy bên trong tick; queue giữ tạm source đã decode cho tới tick, vì vậy consumer phải tiếp tục tick khi acquire đang chờ. Sau upload source không được đưa lên GPU riêng và được dispose. Slot refcount về không vẫn cache cho tới LRU tái dùng. Hết slot ném lỗi có pool key, không bỏ layer. Không đổi capacity trong một session.

`wet.uniform` chính là object đã truyền vào; mặc định là object riêng `{value: 0}`. `wet.set(w)` clamp giá trị hữu hạn vào [0,1]. Không có import weather/daynight. Dùng `scene.environment` và giữ object environment ổn định; không đặt material.envMap.

`info()` trả profile, caps, pools/targets/capacities, fallbackPools, programKeys và trạng thái warm. `stats()` trả allocated bytes từng pool, dùng/cache/queue, CPU backing, layer-table CPU, HUD gap, tổng/budget/fits và batchBytes. `dispose()` trả lease, hủy queue, texture, material và bộ nạp do library sở hữu; không dispose bộ nạp được truyền vào. Khi `window.__hp.gfx` đã có, khóa chẩn đoán tồn tại lâu dài duy nhất của XB3 là `.mat = {info,stats}`; object và các khóa trước đó được giữ. X0e mặc định tạm gán `.tex` trong factory: XB3 khôi phục giá trị trước đó ngay sau factory.

## Attribute và mapping

`prepare(target, placement?)` bắt buộc trước khi geometry được consumer dùng. Target là BufferGeometry, Mesh hoặc InstancedMesh; placement thường là kết quả place. Giữ nguyên attribute đã tồn tại, chỉ thêm phần thiếu. Consumer sở hữu geometry chứa feed; các InstancedMesh có bộ tham số khác nhau cần geometry/feed riêng. Vertex colour RGB hiện có được giữ để XB2 ghi canyon AO. Attribute đã tồn tại phải có đúng itemSize; colour RGBA bị từ chối vì nó bật USE_COLOR_ALPHA và tách chương trình của three.

| Attribute | Kiểu | Mặc định explicit | Ý nghĩa |
|---|---|---|---|
| gfxLayer | float | placement.layer, hoặc 0 | slot trong pool material |
| gfxTint | vec3 | (0,0,0) | không tint; texture tint = paint tuyến tính / token typ tuyến tính |
| gfxAux | vec4 | (0,0,0,1) | shelter, mode, offset U/V theo tile |
| color | normalized Uint8 vec3 | trắng | canyon AO/vertex colour |

BufferGeometry dùng BufferAttribute; InstancedMesh dùng InstancedBufferAttribute cho các attribute được thêm. Không dựa vào generic attribute mặc định của GL vì chúng là trạng thái context dùng chung. Không đặt `instanceColor`, BatchedMesh color, morph hoặc skin. Opaque/cut luôn bật vertexColors.

`setInstance(target, index, idOrUid, {paintHex?, shelter?, mode?, offset?})` cần acquire trước. Với InstancedMesh, index là instance; với geometry/Mesh, hàm ghi cùng bộ tham số vào tất cả vertex, phù hợp một phần tường trước khi merge. Consumer merged geometry có thể tự ghi các attribute theo từng range vertex. Paint chỉ áp vào row tint hoặc flat slot. Shelter clamp [0,1], zero là phơi mưa hoàn toàn. Mapping/offset phải hợp lệ; ma trận instance vẫn do consumer cấp.

| Mode | Tọa độ |
|---|---|
| 0 | world-box: chọn trục normal world trội; tile theo mét |
| 1 | world-top: XZ / tileM |
| 2 | UV tác giả theo mét / tileM; XB2 căn theo dốc mái |
| 3 | UV unit do tác giả đặt trong ô atlas/card |
| 4 | U theo mét / tileM; V đã nằm trong strip do trim.js |

Offset là tile units, neo theo building. Repeat là sampler state chung; shader clamp mép nửa texel cho row không tile, hoặc chỉ V cho U-only. World-box có thể lộ seam trên bevel; không dùng thay UV mái có dốc.

## Bảng layer

Mỗi pool màu/decal có RGBA32F DataTexture, width = capacity + số token, height = 8. Pool nrao/mask không sở hữu bảng riêng. Vertex đọc bằng texelFetch; trường chuyển sang fragment bằng flat varying. Layout cột là slot; mỗi dòng có bốn float:

| Dòng | R | G | B | A |
|---|---|---|---|---|
| 0 | tileM.x | tileM.y | roughTyp | metal |
| 1 | envMul | lumDark | lumLight | normal gain = 1 |
| 2 | albedoWetMul | satWetMul | roughWet | puddle |
| 3 | dryTimeMul | porosity | tiling: 0=false, 1=U, 2=UV | noTex |
| 4 | metalMask | cutout | detail | tint |
| 5 | token typ linear R | token typ linear G | token typ linear B | wetSourceXD1 |
| 6–7 | reserved | reserved | reserved | reserved |

X0e đã bake normalStrength vào nrao; gain 1 tránh nhân hai lần. envMul glass theo XD2 khi XD1 không có trường tương ứng; áp phần ánh sáng môi trường. RoughTyp là trung điểm range XD1. `metalOverride` chỉ cho các row XD5 khác class token, như fibrocement và cửa thép.

Các flat slot nằm ở `[capacity, capacity + tokens.length)`, chỉ tồn tại trong bảng, không lấy mẫu texture array ngoài capacity. Resolve bằng token id hoặc `flat/<tokenId>`. Albedo flat = paint linear nếu được cấp, nếu không = token typ. Màu (0,0,0) là sentinel không tint nên không biểu diễn được paint đen tuyệt đối qua feed này.

## Pools và byte accounting

Key `(mapKind,w,h)` dùng kích thước sau pickVariant của X0e. `albedo`, `albedoA`, `nrao`, `decal`, `mask` chia sẻ giữa mọi render class. AlbedoA tách khỏi RGB vì transcode target khác. Với cùng kích thước, RGB và alpha dùng chung miền slot toàn cục do một nrao pool quản lý; hai pool màu đều reserve capacity của union để bảo đảm nrao có cùng layer index. Đổi sang hai nrao key theo màu sẽ đổi hợp đồng key và cần owner quyết định.

Colour arrays là sRGB; nrao/mask linear. Wrap Repeat, anisotropy lấy tex_rules.runtime, giới hạn thêm bằng khả năng renderer. Arrays không tự sinh mip. Cùng pool bắt buộc format, kích thước, số mip và độ dài dữ liệu mỗi mip giống nhau.

Đường bình thường dùng CompressedArrayTexture, source.dataReady=false để texStorage3D chỉ cấp GPU storage; copy từng mip từ source chưa có GPU properties, srcLevel=0/dstLevel=mip. r186 quên CompressedArrayTexture ở nhánh isDst3D: XB3 thêm cờ isDataArrayTexture cục bộ trên texture. r186 còn convert format copy mà không truyền colorSpace; copy compressed sRGB đã lỗi trên GL thật. Vì vậy compressed colour/decal dùng CPU backing + addLayerUpdate trên bản vendor này; nrao/mask dùng đường không giữ bản CPU. Không sửa vendor. `copyFailure` và `cpuBytes` phân biệt các trường hợp trong stats. Nếu copy thất bại sau khi đã bỏ source của layer cũ, fail closed để không xóa mất layer đang resident.

Nếu manifest không có, hoặc một file bất kỳ của pool không nằm trong manifest.files, cả pool dùng RGBA8 DataArrayTexture 4×4; nrao pair cũng về fallback. Albedo = token typ; nrao = (0.5,0.5,roughTyp,1). Cùng chương trình sampler2DArray. Console ghi một lần mỗi library; info liệt kê fallbackPools. Đây là fallback có thể chạy trước publish. Nó không kiểm file HTTP tồn tại trước: file được khai báo nhưng tải lỗi vẫn là lỗi load. QA ghi riêng những layer chưa encode/kiểm được.

`bytes()` tính full mip chain × capacity theo target thực tế, cộng bảng; used layers không giảm allocated bytes. `cpuBytes` chỉ backing giữ lại, không phải queue source tạm; `tableCpuBytes` báo riêng. X0b textureBytes đúng với fallback/bảng/CPU-backed compressed nhưng chỉ tính mip0×depth nếu compressed mip data=null. `hudGap` là chênh lệch đã đo. X0b cần dùng metadata mip/format/capacity để đếm chuỗi mip khi không có CPU pixels; không được sửa số đo XB3 cho khớp số thiếu.

Low-level `createPool({key,capacity,profile,mapKind,w,h,levels,target,renderer,fallback,cpuBacked,flatSlots,ownsTable,anisotropy})` trả `texture`, `table`, `slots`, `acquire(uid,params,preferredSlot?)`, `release(uid)`, `enqueue(slot,source)`, `tick(n)`, `fill(slot,rgba)` (chỉ fallback), `writeTable(slot,params)`, `layer(uid)`, `bytes`, `stats`, `dispose`. Enqueue trả promise upload; hủy khi slot đã được tái dùng không ghi nhầm dữ liệu mới.

## Chương trình và warm

Cache key của material chính xác `gfx2:xb3:v1:<kind>:<profile>:<chunkHash>`. `programKeys()` thêm hậu tố chẩn đoán plain/instanced/batched, không thêm pool/id. Empty registry hash và bộ key cụ thể được ghi trong báo cáo. T3/T2/T2M có opaque×3 + cut×3 + decal-instanced; T1 có opaque×3 + decal-instanced; T0 chỉ opaque×3. T1/T0 vẽ mọi cut bằng opaque, bỏ alpha. Cut dùng DoubleSide; opaque/decal dùng FrontSide. Cut alpha test và alpha-to-coverage chỉ theo render policy + MSAA T3/T2; không có custom depth material nên cut cast solid shadows.

`material(poolKey,program,opts?)` chia sẻ một instance mỗi pool/kind, nhưng cùng key shader giữa các pool. Opt đổi vertexColors, side, flatShading, transparent, alphaTest, alphaToCoverage, premultipliedAlpha, fog, toneMapped, depthWrite hoặc opt không hỗ trợ đều bị từ chối. Không chỉnh trực tiếp các state đó sau khi lấy material. Fog và environment của scene cũng phải ổn định để tránh variant do three quản lý.

`warm(renderer,camera,targetScene?)` đóng registry, tạo geometry explicit đủ attribute và compileAsync cả plain/InstancedMesh/BatchedMesh (decal chỉ instanced), rồi render scissor một pixel trên cùng output target. Truyền scene thật để fog/IBL/lights/shadows có cùng state lúc render. Dùng offscreen target khác sẽ đổi OUTPUT_COLOR_SPACE và tạo program mới. Dummy không cast shadow, nhưng vật thể thật trong targetScene sẽ warm depth programs. `registerWarm`, nếu có, được gọi cho từng key với `{id,material,targets:['scene'],profiles:[profile]}`. Không có dependency X0d; caller nối hook. Renderer's depth cache có thể sống lâu hơn một library; xem giới hạn của probe trong báo cáo.

T3/T2 có detail normal từ cùng layer ở tần số cao hơn, fade theo khoảng cách; các class được phép nằm trong render.detail. T2M không có detail. T1 chỉ textureGrad nrao gần camera cho normal/AO, roughness lấy roughTyp; gradients tính trước nhánh. T0 không tạo nrao, wet chỉ darken albedo. Không đọc touch input.

## BatchedMesh

`batchParams(batchedMesh)` trả `{texture,set(instanceId,idOrUid,opts),dispose}`. Gọi sau khi addGeometry/addInstance, và giữ lease cho tất cả id. Mỗi mesh phải dùng đúng library.material của pool/kind. Dữ liệu RGBA32F có hai texel liên tiếp mỗi instance: `[layer,tintR,tintG,tintB]`, `[shelter,mode,offsetU,offsetV]`. Chưa set dùng explicit defaults; caller phải set mọi instance thực sự vẽ. Shader đọc `getIndirectIndex(gl_DrawID)` do vendored chunks cung cấp, kể cả fallback `_gl_DrawID`. Không dùng draw index làm instance id.

Nhiều batch chia sẻ material. onBeforeRender đổi gfxBatchParams theo mesh và reset active program binding chỉ khi texture thay đổi để r186 refresh Standard uniforms. Không clone material, không thêm cache key. Feed texture được tính vào batchBytes; dispose khi bỏ batch, rồi dispose BatchedMesh của caller.

## Decal

`decalBatch('rgba'|'poster',capacity)` trả InstancedMesh unit quad hoặc null theo profile. `await mesh.setDecal(i,{id,matrix,hostId,opacity,flipX})` trả lease; tiếp tục tick rồi chờ lease.ready trước khi vẽ. Batch bind pool ở lần set đầu; decal khác kích thước/pool bị từ chối. Mesh sở hữu lease từng instance; thay instance sẽ trả lease cũ. `disposeDecals()` gỡ lease và tài nguyên mesh.

Feed gfxDecal = `[clamp(host roughTyp + roughOffset),opacity,flipX,kind]`; kind poster là 1. RGBA được X0e premultiply trong linear, shader unpremultiply để chiếu sáng rồi Standard premultiply đúng một lần. Blending premultiplied, depthWrite=false, polygon offset, normal hình học. Poster shader discard ở alpha 0.5 rồi xuất alpha 1: opaque coverage nhưng giữ chung fixed decal render state, không tạo transparent/opaque material variant riêng. T1 bỏ poster, cho facade rgba; giới hạn một decal/building do consumer giữ. T0 bỏ mọi decal. Rough offsets và danh sách damp/oil/moss/algae ở catalogue/báo cáo; age chỉ chọn variant và decal bên CPU.

## Module thuần

`tokens.js` xuất `createTokens(catalog)`, `srgbLinear(hexOrRgb)`, `clampLum(rgbLin,tok)`. Reader validate schema/token refs/uid và trả `token`, `resolve`, `variantForAge`, `tintFor`, `layerParams`. Tuổi hai variant: ngưỡng XD5; bốn variant: quartile; age không đi vào shader. Tint dùng linear multiply rồi clamp luminance vào dark/light XD1, thay đề xuất HSV của XD2.

`wet.js` xuất `wetParams(tok)` và `wetApply({albedoLin,rough},w,shelter,vertical,params)`. Exposure = w×(1−shelter), mặt đứng ×0.55; XD6 nhân albedoWetMul và saturation, lerp roughWet. Porosity/dryTimeMul/puddle của XD6 là metadata cho XB4d. XD1 fallback dùng thêm porosity trong darkening, không tự mượn hàng XD6 gần nghĩa. T0 shader chỉ darkening. Windward/leeward và dry-time state thuộc XB4.

`trim.js` xuất `stripUV(row,stripIndex,v)` và `remapGeometryV(geometry,row,strip)`. Consumer truyền measuredStrips/textureStrips từ manifest khi có, cùng loadedH. Measured record X0e có rawPx đã inset; bounds nominal cần inset 6 px/2048, scale theo loaded size. Không đọc raster.

## Extension XB4 và xuất bản

`chunks.js` xuất `createChunks()` và SLOTS. `registerChunk(slot,{id,code,uniforms})` trước warm; id duy nhất, registry sort ids trước hash code. Uniform values là object sống, khai báo GLSL do code cung cấp. Slot vertex_pars/vertex_end/frag_pars thêm ở chunk tương ứng; light_end nằm ngay sau lights_fragment_end và có reflectedLight; fog thay toàn bộ fog_fragment khi code không rỗng. Chỉ replace include, thiếu target ném lỗi. Cloud shadow XB4a scale directDiffuse/directSpecular; light grid XB4c cộng irradiance/indirect theo hợp đồng của owner. Mask pool `maskArray()` tạo theo yêu cầu XB4d, trả `[{key,texture}]`; acquire id mask và tick trước khi lấy mẫu.

Host XH1 có thể mở trang probe với ?cost=1&profile=T3&passes=N trên GPU thật. Runner mjs trong box luôn bật SwiftShader; không dùng số thời gian từ runner đó. Trang cost chỉ ghi timer-query khi phát hiện renderer phần cứng, kiểm disjoint; factory fabricMaterial phụ thuộc game nên so reference trong game.

REL2/XB11 cần thêm dòng manifest Pages cho `content/gfx/materials.json` và `content/gfx/material_residency.json` (và provenance nếu trang provenance sử dụng). Manifest hiện đã ship js/**/*.js và lib/**/*.js. XB3 không sửa tools/pages_manifest.json, không publish textures.json hay KTX2. Công cụ build không thuộc runtime Pages.

Các việc mở: chốt ngân sách/overflow residency với XB10; visual check XD2-f789 và uid bị từ chối; cut shadow XB4b; emit/night glow XB2/XB4c; puddle/mask + drying + windward/leeward XB4d; conflict HSV và token-nearest aliases cho DESIGN; copy sRGB r186 cho X0a; mip accounting cho X0b. Mọi unmapped.wet và bảng quyết định nằm trong catalogue/báo cáo.

<!-- XB3 generated residency -->

## Capacity snapshot của lượt XB3

Các capacity dưới đây là output chẩn đoán; xem FAIL/overflow và whatFits trong báo cáo, chưa phải cấu hình toàn thành phố đã đạt ngân sách.

| Profile | Pool | Demand | Cap | Mips | Desktop format | Phone format | Desktop bytes | Phone bytes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | `albedo:1024x1024` | 252 | 252 | 11 | BC7 | ETC2_RGB | 352,367,040 | 176,202,912 |
| T3 | `albedo:1024x576` | 7 | 8 | 11 | BC7 | ETC2_RGB | 6,300,160 | 3,153,856 |
| T3 | `albedo:2048x1152` | 1 | 4 | 12 | BC7 | ETC2_RGB | 12,590,528 | 6,298,784 |
| T3 | `albedo:2048x2048` | 53 | 56 | 12 | BC7 | ETC2_RGB | 313,189,888 | 156,601,792 |
| T3 | `albedoA:1024x1024` | 252 | 252 | 11 | BC7 | ETC2_RGBA | 352,367,040 | 352,367,040 |
| T3 | `albedoA:2048x2048` | 53 | 56 | 12 | BC7 | ETC2_RGBA | 313,189,888 | 313,189,888 |
| T3 | `decal:1024x1024` | 38 | 40 | 11 | BC7 | ETC2_RGBA | 55,936,768 | 55,936,768 |
| T3 | `decal:1024x576` | 10 | 12 | 11 | BC7 | ETC2_RGBA | 9,446,976 | 9,446,976 |
| T3 | `decal:576x1024` | 26 | 28 | 11 | BC7 | ETC2_RGBA | 22,034,240 | 22,034,240 |
| T3 | `mask:512x288` | 2 | 4 | 10 | BC7 | ETC2_RGB | 787,008 | 393,504 |
| T3 | `mask:512x512` | 15 | 16 | 10 | BC7 | ETC2_RGB | 5,592,832 | 2,796,416 |
| T3 | `nrao:1024x1024` | 252 | 252 | 11 | BC7 | ASTC_4x4 | 352,328,256 | 352,328,256 |
| T3 | `nrao:1024x576` | 7 | 8 | 11 | BC7 | ASTC_4x4 | 6,292,608 | 6,292,608 |
| T3 | `nrao:2048x1152` | 1 | 4 | 12 | BC7 | ASTC_4x4 | 12,583,488 | 12,583,488 |
| T3 | `nrao:2048x2048` | 53 | 56 | 12 | BC7 | ASTC_4x4 | 313,176,192 | 313,176,192 |
| T2 | `albedo:1024x1024` | 284 | 256 | 11 | BC7 | ETC2_RGB | 357,960,064 | 178,999,680 |
| T2 | `albedo:1024x576` | 8 | 8 | 11 | BC7 | ETC2_RGB | 6,300,160 | 3,153,856 |
| T2 | `albedoA:1024x1024` | 284 | 256 | 11 | BC7 | ETC2_RGBA | 357,960,064 | 357,960,064 |
| T2 | `decal:1024x1024` | 38 | 40 | 11 | BC7 | ETC2_RGBA | 55,936,768 | 55,936,768 |
| T2 | `decal:1024x576` | 10 | 12 | 11 | BC7 | ETC2_RGBA | 9,446,976 | 9,446,976 |
| T2 | `decal:576x1024` | 26 | 28 | 11 | BC7 | ETC2_RGBA | 22,034,240 | 22,034,240 |
| T2 | `mask:512x288` | 2 | 4 | 10 | BC7 | ETC2_RGB | 787,008 | 393,504 |
| T2 | `mask:512x512` | 15 | 16 | 10 | BC7 | ETC2_RGB | 5,592,832 | 2,796,416 |
| T2 | `nrao:1024x1024` | 284 | 256 | 11 | BC7 | ASTC_4x4 | 357,920,768 | 357,920,768 |
| T2 | `nrao:1024x576` | 8 | 8 | 11 | BC7 | ASTC_4x4 | 6,292,608 | 6,292,608 |
| T2M | `albedo:1024x1024` | 53 | 56 | 11 | BC7 | ETC2_RGB | 78,308,864 | 39,161,280 |
| T2M | `albedo:1024x576` | 1 | 4 | 11 | BC7 | ETC2_RGB | 3,153,344 | 1,580,192 |
| T2M | `albedo:512x288` | 7 | 8 | 10 | BC7 | ETC2_RGB | 1,581,568 | 794,560 |
| T2M | `albedo:512x512` | 230 | 232 | 10 | BC7 | ETC2_RGB | 81,132,288 | 40,584,256 |
| T2M | `albedoA:1024x1024` | 53 | 56 | 11 | BC7 | ETC2_RGBA | 78,308,864 | 78,308,864 |
| T2M | `albedoA:512x512` | 230 | 232 | 10 | BC7 | ETC2_RGBA | 81,132,288 | 81,132,288 |
| T2M | `decal:288x512` | 26 | 28 | 10 | BC7 | ETC2_RGBA | 5,519,168 | 5,519,168 |
| T2M | `decal:512x288` | 10 | 12 | 10 | BC7 | ETC2_RGBA | 2,369,088 | 2,369,088 |
| T2M | `decal:512x512` | 38 | 40 | 10 | BC7 | ETC2_RGBA | 13,993,728 | 13,993,728 |
| T2M | `mask:256x144` | 2 | 4 | 9 | BC7 | ETC2_RGB | 197,184 | 98,592 |
| T2M | `mask:256x256` | 15 | 16 | 9 | BC7 | ETC2_RGB | 1,398,528 | 699,264 |
| T2M | `nrao:1024x1024` | 53 | 56 | 11 | BC7 | ASTC_4x4 | 78,295,168 | 78,295,168 |
| T2M | `nrao:1024x576` | 1 | 4 | 11 | BC7 | ASTC_4x4 | 3,146,304 | 3,146,304 |
| T2M | `nrao:512x288` | 7 | 8 | 10 | BC7 | ASTC_4x4 | 1,574,016 | 1,574,016 |
| T2M | `nrao:512x512` | 230 | 232 | 10 | BC7 | ASTC_4x4 | 81,096,064 | 81,096,064 |
| T1 | `albedo:256x144` | 8 | 8 | 9 | BC7 | ETC2_RGB | 401,920 | 204,736 |
| T1 | `albedo:256x256` | 98 | 100 | 9 | BC7 | ETC2_RGB | 8,760,128 | 4,389,728 |
| T1 | `albedo:512x512` | 162 | 164 | 10 | BC7 | ETC2_RGB | 57,354,048 | 28,690,784 |
| T1 | `albedoA:256x256` | 98 | 100 | 9 | BC7 | ETC2_RGBA | 8,760,128 | 8,760,128 |
| T1 | `albedoA:512x512` | 162 | 164 | 10 | BC7 | ETC2_RGBA | 57,354,048 | 57,354,048 |
| T1 | `decal:144x256` | 10 | 12 | 9 | BC7 | ETC2_RGBA | 599,616 | 599,616 |
| T1 | `decal:256x144` | 10 | 12 | 9 | BC7 | ETC2_RGBA | 599,616 | 599,616 |
| T1 | `decal:256x256` | 31 | 32 | 9 | BC7 | ETC2_RGBA | 2,807,680 | 2,807,680 |
| T1 | `mask:256x144` | 2 | 4 | 9 | BC7 | ETC2_RGB | 197,184 | 98,592 |
| T1 | `mask:256x256` | 15 | 16 | 9 | BC7 | ETC2_RGB | 1,398,528 | 699,264 |
| T1 | `nrao:256x144` | 8 | 8 | 9 | BC7 | ASTC_4x4 | 394,368 | 394,368 |
| T1 | `nrao:256x256` | 98 | 100 | 9 | BC7 | ASTC_4x4 | 8,740,800 | 8,740,800 |
| T1 | `nrao:512x512` | 162 | 164 | 10 | BC7 | ASTC_4x4 | 57,326,528 | 57,326,528 |
| T0 | `albedo:256x256` | 45 | 60 | 9 | BC7 | ETC2_RGB | 5,258,688 | 2,636,448 |

| Profile | Main keys | Before | After warm | After conditions | New after warm | Delta | programsOverBase |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 | 7 | 0 | 11 | 11 | 0 | 11 | 12 |
| T2 | 7 | 4 | 11 | 11 | 0 | 7 | 12 |
| T2M | 7 | 4 | 11 | 11 | 0 | 7 | 8 |
| T1 | 4 | 4 | 8 | 8 | 0 | 4 | 6 |
| T0 | 3 | 4 | 7 | 7 | 0 | 3 | 4 |
