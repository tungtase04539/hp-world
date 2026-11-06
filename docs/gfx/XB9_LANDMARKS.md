# XB9 — vật liệu cho địa danh thủ tục

XB9 giữ nguyên builder và hình học của 14 địa danh. Chỉ `materials` trong parser X0d bật đường chuyển đổi: `?gfx2=materials` hoặc `?gfx2=1`. Không có cờ, `gfx2=0`, hay danh sách không chứa `materials` không nhập entry XB9, không tải mapping/catalogue, không bật converter trong worker và không gửi descriptor.

## Dữ liệu và màu

`content/gfx/lm_materials.json` có schema `hp.gfx.lm_materials/1`. Khóa là khóa material của worker (`kit:<mk>` hoặc `<module>:<mk>`), sau alias và sau custom shadowing của builder. `rows` là mặc định; `modules.<name>.rows` ghi đè. `excluded` là quyết định mặc định cho khóa chưa có override. Mọi tuổi là `{value:0.5, provisional:true}`; chọn biến thể bằng `createTokens(catalog).variantForAge(...)` thực tế của XB3.

XB3 hiện bỏ qua tint ở hàng `tint:false`. Vì vậy chỉ các bucket vữa đạt audit UV được chuyển sang family `wall_plaster_white`, biến thể `c` ở tuổi 0,5. Không đổi màu các lớp đá/gạch/gỗ/mái bằng cách tráo token hoặc dùng vữa thay lớp. Đình Hàng Kênh giữ vữa gốc vì mật độ UV vượt ngưỡng; Lê Chân và Quán Hoa không có bucket đủ điều kiện. Các lớp gỗ/đá/mái cần DESIGN và owner XB3 giải quyết tint trước khi mở rộng.

Converter thuần `js/gfx/lm/convert.js` dùng chung cho worker và fallback. Mỗi đỉnh giữ `position`, `normal`, winding/index; `gfxTint = c_linear / typ_linear`, chứa cả AO/moss cũ. `color` được `prepare()` cấp Uint8 RGB trắng. `uv` nhân lại tile của kit/custom thành mét; shader mode 2 tự chia tileM của hàng mới. `gfxAux=(0,2,0,0)` ghi tường minh. Không đưa tuổi vào shader.

Nhóm ghép theo pool, kind và band. Band `near` còn tách theo `(frame.ox,frame.oz,nearR)`. Tên giữ tiền tố `lmp_`; `castShadow`/`receiveShadow` như cũ; nhóm gần giữ `noMerge`/`farHide`. Chỉ vật liệu legacy được clone khi fade. Converted group xuất hiện ngay sau khi compile, không tạo program bằng fade clone.

## Gói worker v2 và cache

`CACHE_VERSION=2` cũng nâng schema IndexedDB `hp3d-lmcache`. Gói legacy không có trường `gfx` vẫn hợp lệ. Gói bật có thêm `gfx[]`, và `buffers[]` có thể rỗng nếu toàn bộ bucket chuyển đổi. Mỗi nhóm chứa:

| Trường | Kiểu / ý nghĩa |
| --- | --- |
| `p`, `n` | Float32 XYZ thế giới / normal |
| `u` | Float32 UV mét |
| `t` | Float32 tint RGB tuyến tính |
| `l` | Uint8 slot, không normalized |
| `a` | Uint8 vec4 aux, không normalized |
| `i` | Uint16 hoặc Uint32 theo số đỉnh nhóm |
| `bk`, `frame`, `nearR` | band và miền far-hide |
| `pool`, `kind` | pool XB3; hiện chỉ opaque |
| `sphere` | `[x,y,z,r]` hữu hạn |

`tris` cộng cả hai danh sách. Không serialize vật liệu XB3 hay canvas của bucket đã chuyển. `hydrateGeometry(..., gfx=null)` giữ nhánh legacy; với thư viện thì BufferAttribute dùng view của typed array và gọi `gfx.prepare()`. White RGB cấp thêm ở hydrate; tổng tăng thông thường 8 byte/đỉnh so với p/n/c/u cũ, cộng nâng index khi một nhóm vượt 65.535 đỉnh.

Main gửi `{v:1,profile,rows:{key:{row,pool,kind,layer,typLin,tile}},catalogSha}`. Khóa build = plan key + SHA-256 descriptor. Bật cờ bỏ qua packet mà `plan()` preload dưới khóa legacy; tắt cờ bỏ packet có `gfxKey/gfx`. `enableGfx()` chỉ chạy khi bật: fetch/hash và nhập converter, mở lại cache với signature đã bao gồm source converter. Đường tắt không fetch converter. Phải gọi `worker.enableGfx()` trước build có descriptor.

Hai địa danh ban đầu được dựng với descriptor hoãn, để chỉ bucket legacy publish trong `buildWorld`. Warm-up factory sau X0d install lấy renderer/profile thật, acquire lease giữ suốt phiên, compile thư viện, yêu cầu worker lại với slot thật rồi chỉ hydrate/publish các nhóm converted. Những địa danh sau boot-ready chờ thư viện rồi dùng descriptor thật trực tiếp. Fallback bỏ các bucket selected trước `Builder.flush`, lưu bộ đệm rồi dùng cùng converter. Converted bucket của fallback không còn A10 wash; worker gốc vốn không có wash.

## Thư viện chung và warm-up

`sharedMaterialLibrary(options)` là hàm không `async` để hai lần gọi nhận đúng cùng Promise. Profile khác ném lỗi đồng bộ. Truyền profile ID hoặc `{id}`, renderer thật; catalogue/residency/manifest có thể inject trong QA. Mặc định tải JSON từ cùng origin. Manifest texture 404 có nghĩa token fallback; lỗi khác không bị che. `WEATHER_WET_U` lấy từ `js/weather.js`; `registerWarm` lấy từ X0d. Các hook tồn tại được truyền theo API XB3.

Residency hiện có maxima theo pool, không có danh sách UID. Reserve thêm tất cả UID landmark, deduplicate trước khi tăng capacity. Mọi consumer acquire cùng UID dùng chung refcounted slot. Lease landmark giữ trên `library.landmarkLease`. Mask pool của XB4 chưa được allocate bởi XB9; audit thống kê cả baseline texture pool đã cấp phát cộng layer landmark. Mask không phải số 0 trong ngân sách tương lai: xem stress trong báo cáo.

X0d hiện gọi factory đồng bộ, không await Promise. XB9 dùng một factory `gfx2:xb9:bootstrap`, chạy `library.warm` trên render target thật trước khi đưa converted mesh vào scene, và cung cấp `world.lmProc.gfxReady` / `warmMaterials()`. Điều này chưa tạo được bảo đảm Start chờ publication/compile trong mọi môi trường. Hook một dòng cần owner X0d/main thêm vào callback warm-up, ngay sau `await _gfx.warm(...)` và trước `return result`:

```js
await world.lmProc.gfxReady;
```

Không sửa `main.js` trong gói này. Đây là giới hạn PARTIAL; số đo SwiftShader không thay thế hợp đồng chờ.

## Consumer notes

- **XB2 / XB2c:** `kitsLibrary()` phải lấy từ `sharedMaterialLibrary`, không tự tạo library thứ hai khi `gfx2=1`. Consumer phải thống nhất profile và capacity trước lần khởi tạo đầu. Registry nhận program XB3 bằng callback của cùng instance.
- **XB4c / XB10:** chỉ thêm `__hp.gfx.lm`, giữ nguyên `__hp.gfx`. State có `on`, `profile`, `rows` theo module/key, `groups`, `converted:{verts,tris}`, `decals`. Giữ nguyên kính/emissive, bronze và các biển/atlas/chân dung/băng rôn. `world.lmProc.built[name].calls` gồm nhóm PBR.
- **REL2 / XB11:** thêm `content/gfx/lm_materials.json` vào `tools/pages_manifest.json` để đường bật cờ chạy trên Pages. File manifest thuộc owner khác và chưa sửa ở đây. Các module JS mới nhập bằng URL động cũng cần được đưa vào artifact release bởi owner đó.
- **Decal:** chưa triển khai. Hàng damp và streak XD5 vào hai pool khác kích thước; API XB3 hiện từ chối ghép hai pool vào một `decalBatch`. Cần quyết định một pool/atlas phù hợp hoặc đổi giới hạn số batch. Không chọn poster cho mặt đứng địa danh.

## Kiểm tra

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb9_*.test.mjs
node --import ./tests/net/register.mjs --test tests/a10_lm_night.test.mjs tests/a11_lm_budget.test.mjs tests/rel1_worker_imports.test.mjs
node tools/qa/gfx/xb9_audit.mjs --out /work/evidence/xb9/audit.json.gz
node tools/qa/gfx/xb9_boot.mjs --matrix --out /work/evidence/xb9/boots_final
```

Audit có census hai tier, bảng màu theo paint thật trước AO, ΔE2000, clamp theo từng vertex, singular values mật độ UV, hash multiset tam giác Float32, byte tăng và allocation theo profile/trạng thái publish giả. Synthetic published manifest chỉ chứng minh composition/capacity, không chứng minh KTX2 host hoặc GPU thật. Boot dùng một Chromium mỗi lần, asset lite dùng chung, chặn service worker, snapshot tại boot-ready/click Start; main-pass probe dùng target thật của composer. Ảnh CPU không dùng để duyệt màu hay kết luận hiệu năng.
