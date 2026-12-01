# XB5b7 — API atlas chữ và mặt biển

Hai factory này chỉ tiêu thụ plan tổng hợp theo COMMON. Chúng chưa được nối vào game; XB5b8 sở hữu kích hoạt và suppression theo ID. `facade.js`, atlas biển cũ và XB2 không phải dependency.

```js
import {createStreetSignAtlas} from '../../js/gfx/street/sign_atlas.js';
import {buildStreetSigns, STREET_SIGN_PALETTES} from '../../js/gfx/street/sign_render.js';

const signs = buildStreetSigns(plan, {profile: 'T1'});
// Renderer thật chỉ xuất hiện sau buildProps: truyền qua đường update đã bật.
signs.update(camera, {renderer, night: 0});
await signs.ready;
scene.add(...signs.meshes);
// Mỗi frame: night thuộc [0,1], cùng clock ngày/đêm do caller cung cấp.
signs.update(camera, {night});
const replacementIds = signs.coverage();
// Khi hết quyền sở hữu:
signs.dispose();
```

## Dữ liệu và ABI

`plan.signs` là mảng descriptor chính xác `{id,bayId,groupId,cell,shopType,frame,palette,substrate,age,words:{primary,secondary},blade,size:[w,h],pose:{x,y,z,yaw},lit}`. Các factory chép/deep-freeze snapshot, không sửa hoặc freeze dữ liệu caller. ID phải khác nhau; pose/size phải hữu hạn; primary thuộc words/alt của type; secondary thuộc tập từ toàn cục; palette thuộc type; substrate thuộc frame. Kích thước tính bằng mét, pose là tâm mặt biển. `blade` chỉ đúng cho frame blade. `sap_cho` là type thứ 52 có chính sách không biển, không có từ để tạo descriptor.

Cả hai trả `{meshes,ready,update(camera,view),frameStats(),dispose()}`. Atlas có `meshes: []`; renderer trả các mesh mặt chữ theo page, tạo khi `ready`/`update` chuẩn bị thành công. Mỗi mặt có hai tam giác, hai phía; blade quay mặt thêm π/2 quanh Y, không quay chữ trong canvas. Offset 0,002 m theo pháp tuyến tránh trùng mặt tường. Factory không thêm thân/giá đỡ/collider, không chọn vị trí hoặc kiểm clearance thế giới.

`STREET_SIGN_PALETTES` từ renderer chính là bảng deep-frozen mà painter sử dụng: 15 bộ bg/fg/accent giữ nguyên dữ liệu XD3. Đêm chỉ mặt lightbox/cube hoặc blade acrylic có `lit` mới phát xạ; không sinh light. Palette ngày không được sửa để đạt kiểm thử. Độ tương phản sau ánh sáng/tonemap/emissive còn phải kiểm ở XB5b8/Gate B.

## Tùy chọn

| Tùy chọn | Ý nghĩa / mặc định |
|---|---|
| `profile` | T3, T2, T2M, T1 hoặc T0; renderer lấy `plan.profile` rồi T3 nếu thiếu |
| `renderer` | Renderer thật có `initTexture`; có thể truyền muộn bằng `update(null,{renderer})`; identity cố định |
| `upload(texture,info)` | Adapter upload có thể async; nếu có thì thay đường `renderer.initTexture`. Chỉ resolve sau upload thật; reject khi lỗi. `info` có id/kind/generation/signal/rect/page |
| `createCanvas({width,height,role})` | Tạo canvas 2D mới, quyền sở hữu độc quyền; role `scratch` hoặc `page`. Mặc định OffscreenCanvas, sau đó canvas DOM |
| `createTexture(canvas)` | Texture thuộc factory, có `dispose`; mặc định CanvasTexture RGBA8/sRGB, linear, không mip |
| `FontFace`, `fontSet` | Mặc định FontFace và document.fonts; adapter kiểm thử phải mô phỏng load/add/delete/ready/load/check |
| `clock`, `sliceBudgetMs` | Clock đơn điệu ms; mặc định performance.now, 4 ms; budget >0 và ≤16 ms |
| `autoSchedule`, `schedule`, `cancelSchedule` | Mặc định tự chạy bằng setTimeout/clearTimeout; false để caller điều khiển paintSlice |
| `maxPages` | 1–4, mặc định 4; bị giảm tiếp theo ngân sách profile |
| `maxPending` | Chặn queue, tối đa capacity tính từ diện tích card nhỏ nhất |
| `budgetBytes` | Trần CPU+GPU của instance, mặc định một nửa `BUDGET[profile].gfx2TexMiB` |
| `wholeUsedBytes` | Số byte đã dùng bởi hệ khác; 0 mặc định. Trần thực lấy min(budgetBytes, wholeBudget−wholeUsedBytes) |
| `reservedBufferBytes` | Atlas độc lập: dự trữ byte cho caller. Renderer tự dự trữ cả CPU+GPU của buffer tối đa |
| `contextTarget` | EventTarget WebGL canvas tùy chọn; loss ngăn mặc định và hủy thế hệ cũ, restored tự rebuild |
| `id`, `registerWarm` | Renderer: prefix đăng ký warm và adapter tương thích registerWarm hiện hữu; mặc định prefix riêng / registerWarm thật |

Adapter canvas/texture chỉ phục vụ kiểm thử hoặc môi trường có tài nguyên tương đương; không dùng upload no-op trong game. Khi thiếu renderer, `ready` chờ upload và không cấp coverage. Không có material lease bên ngoài: mặt chữ dùng material Lambert và texture canvas riêng. Warm đăng ký chính mesh/material với thuộc tính `streetGlow`, không tạo chương trình mới khi đổi LOD/đêm. Caller thực hiện warmAll theo lifecycle hiện hữu trước khi chơi.

## Atlas và lease

`atlas.request(descriptor,{kind:'near'|'card'})` trả `{ready,entry,release()}`. T0 chỉ nhận card. `entry` là null cho tới khi load font, đo, vẽ, bake và upload thành công; sau đó chứa id/kind/page/texture/rect/uv/layout. UV có inset nửa texel. Lease giữ vùng atlas được pin, không bị LRU đè. `release()` idempotent, entry của lease trả null; entry đã hoàn tất có thể giữ cache để tái dùng. LRU chỉ đuổi bản đã release. Queue/page/capacity đầy thì reject rõ ràng, không giấu biển bắt buộc. Admission failure làm atlas.ready reject cho đến restore hoặc dispose; lỗi per-ID không nhận coverage.

`get(id,kind)`, `paintSlice()`, `fontsReady`, `contextLost()`, `restore()` và `inspectGlyphs(sample,opts)` là API hỗ trợ. `inspectGlyphs` chỉ đo (tối đa 18 ký tự), không vẽ từ mới; dùng cùng đường fit để chủ lượt XB5b xuất glyph-bounds cho Ể/Ộ/Ỗ/Ữ. Ể/Ỗ không có trong tập từ đóng băng nên không tự thêm từ chứa chúng.

Đo actualBoundingBoxLeft/Right/Ascent/Descent cho từng glyph, tính cả jitter/bleed; thiếu metric thì reject. Dòng ≤18 ký tự, squash thực trong thế giới ≥0,88. `layout.aspectScaleX`/`glyph.canvasScaleX` bù tỷ lệ ô atlas với size vật lý; `scaleX` ghi mức squash chữ thực. Blade xếp từng tiếng từ trên xuống. Fallback bỏ secondary, thử variant nguồn ngắn hơn, sau đó giảm cỡ; không sửa nội dung một từ. Card lấy bản raster canonical qua drawImage nên giữ cùng từ/fallback với near.

Chín FontFace lấy ba subset VI/latin-ext/latin đã đóng gói cho Be Vietnam Pro700, Baloo2 800, Saira Condensed700. Be Vietnam Pro800 được trình duyệt tổng hợp từ700; không có tệp800 mới. Readiness đợi face.load, FontFaceSet.ready và load/check các weight cần dùng; dispose chỉ xóa face do instance thêm.

## Giới hạn, LOD và vòng đời

| Profile | Band near | Page | Page tối đa mặc định* | Trần instance mặc định |
|---|---:|---:|---:|---:|
| T3 | 1024×256 | 2048² | 4 | 192 MiB |
| T2 | 1024×256 | 2048² | 3 | 128 MiB |
| T2M | 512×128 | 2048² | 1 | 48 MiB |
| T1 | 512×128 | 512² | 4 | 24 MiB |
| T0 | 256×64 card | 512² | 3 | 8 MiB |

*Có thể giảm nữa bởi wholeUsedBytes, buffer reserve hoặc budgetBytes. Portrait/square suy từ band; card bằng nửa near trừ T0. Một scratch tái sử dụng, không canvas riêng cho từng biển. Budget dự trữ scratch vuông lớn nhất, occupancy Uint32, mỗi page CPU+GPU và buffer renderer CPU+GPU. `frameStats()` báo cpuBytes/textureBytes riêng, bufferBytes là một bản buffer, cpuBackingBytes/gpuBytes/residentBytes là tổng đúng hai phía; không gồm overhead đối tượng JS/font decoder/driver. Metadata/cache/queue vẫn có giới hạn số lượng. Các số GPU là byte phân bổ suy từ kiểu dữ liệu, không đo VRAM thực.

Queue nhường sau từng measureText/strokeText/fillText, có giới hạn128 bước/slice. Một lệnh Canvas, vẽ frame/pictogram hoặc copy/upload là nguyên tử và không thể bị ngắt giữa chừng; overBudgetSlices ghi nhận vượt. Fake clock chứng minh slicing, thời gian CPU SwiftShader không phải gate hiệu năng.

Renderer dùng radii gốc `STREET_RULES.caps.lod_radius_m`: gần dùng near, xa dùng card, quá cull thì không vẽ; T0 chỉ card. `setVisible` điều khiển vẽ. `coverage()`/`isReady(id)` chỉ báo replacement đã sẵn sàng, độc lập culling/visibility; mất context hoặc dispose xóa eligibility ngay. Consumer legacy phải dùng coverage và quyền hiển thị chung để tránh trùng, không suppress toàn atlas cũ. `visibility(id)` báo near/card độc quyền; `bounds(id)` trả AABB của bốn góc đã yaw/blade/offset thật.

`contextLost` hủy promise/upload thế hệ cũ, xóa tài nguyên sở hữu và coverage. `restore()` nạp lại font, vẽ lại, bake/upload lại lease sống, tạo lại buffer/material/warm; mesh mới được gắn lại parent cũ theo page. `meshes` giữ identity mảng nhưng phần tử thay sau restore. `ready` là getter cho thế hệ hiện tại; promise cũ không được resolve nhầm cho thế hệ mới. `dispose()` idempotent, hủy timer/listener/lease/async publication và giải phóng canvas/texture/buffer/material/warm. Tài nguyên dùng chung không bị dispose.

Hạn chế kiểm chứng: recording canvas chứng minh layout/ownership/UV/counts, không chứng nhận raster dấu hoặc shader GPU. Lượt cuối XB5b sở hữu JSON glyph thật/crops của chín frame/52 type và bộ dấu; XB5b8 kiểm tương phản đêm và tổng budget thế giới; GPU/Gate B và các gate flag-off/wire cũ còn mở.
