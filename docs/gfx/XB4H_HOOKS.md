# XB4H — cầu nối XB4 trong game

XB4 chỉ hoạt động khi danh sách `gfx2` chứa `sky`, `light` hoặc `weather`.
Ba tên độc lập, đều kế thừa render core X0d. Không có cờ, `gfx2=0`, hoặc
danh sách chỉ chứa những tên khác thì `installXb4()` trả `null` trước khi đọc
renderer; không cài accessor lên prototype. Cờ và phân bổ shadow là cố định
trong một boot. Release vẫn HOLD.

## Theo cờ và profile

| Cờ | T3 | T2 | T2M | T1 | T0 |
|---|---|---|---|---|---|
| sky | sky2, hai lớp mây, 8 bước, cloud shadow 1024 | hai lớp, self-shadow, 1024 | hai lớp, 512 | một lớp, 256 | một lớp tĩnh, 256 |
| light: bóng | hai cascade live + far tĩnh, dynamic atlas, contacts | hai cascade live, dynamic atlas, contacts | một cascade tĩnh, contacts | contacts | không map/contact; ẩn cả blob cũ |
| light: lưới | static 512 + dynamic 256 | static 512 + dynamic 256 | static 512 + dynamic 128 | static 256 | không có lưới; giữ pool đèn legacy |
| weather | wet/fill, puddle chunks, SSR16, fog pass, 12 wisps, bolt | SSR8, fog pass, 6 wisps, bolt | lamp streak/IBL, fog pass, bolt; SSR4 chỉ QA `ssr=on` | lamp streak/IBL, vertex fog, sky/ambient flash | wet/fill và sky/ambient flash |

Sky nối mặt trời theo lịch, weather-light, fog density, sky2 và môi trường.
Bloom nhận strength/threshold của `lightAt()` trên T3/T2; grade vẫn là cờ riêng.
Khi bật cả `sky,grade`, LUT dùng `keyBlend` và cùng ngày lịch; EV đã nằm trong
LUT, không nhân lại EV vào exposure. `exposureMul` do XB4a công bố bằng một.
Chất lượng theo profile; touch chỉ chọn điều khiển.

## Bộ cài material

`installMaterialPatches(THREE, patches, options)` đặt accessor cho
`onBeforeCompile` và `customProgramCacheKey` trên bốn prototype Lambert,
Phong, Standard và Physical. Hook riêng của chủ vật liệu chạy trước, rồi:

1. XB4b tại `lights_fragment_begin`.
2. Cloud shadow XB4a tại `lights_fragment_end`.
3. Lưới đèn XB4c sau cloud shadow.
4. Vertex fog XB4d T1 khi có.

Các transform a/c cùng chèn ngay sau một include. Bộ cài giữ cả thứ tự gọi
lẫn thứ tự câu lệnh GLSL thực tế, tránh phép chèn thứ hai đảo ngược chúng.
Hook gán sau install và vật liệu tạo sau install đều đi qua accessor. Hook/key
được giữ từ trước rồi gọi tiếp bằng `previous.call(this, ...)` cũng được phủ.
Độ sâu thuộc **vật liệu nhận**, nên sao chép hook/key sang clone warm-up không
vá hai lần hoặc sinh hai hậu tố.

Khóa là **khóa gốc + `|xb4:` + các patch cacheKey đang áp dụng**. Khóa gốc
được đánh giá với accessor che tạm wrapper; default Three đọc được hook gốc.
Không dùng `wrapper.toString()` làm khóa chung cho mọi vật liệu. Các closure
tự tạo GLSL khác nhau nhưng có cùng `toString()` vẫn phải có khóa riêng của
chủ vật liệu, đúng hợp đồng Three hiện hữu. Uniform wrapper được dùng theo
reference; thay giá trị không đổi khóa.

Scene sweep nhận các own data property có trước install hoặc do nội dung mới
bỏ qua setter. `info().materialPatches.bypasses` liệt kê tên, type và property
đã nhận. Property không configurable bị từ chối với lỗi rõ tên. WeakMap và
WeakRef tránh giữ sống mọi vật liệu đã được streaming rồi dispose.

Trước mọi thay đổi, bridge chụp `renderer.info.programs`; có program thuộc
lambert/phong/physical thì boot dừng bằng lỗi `XB4H must install before the
first lit program`. Kết quả nằm ở `__hp.gfx.xb4.info().firstCompile`.

Base thực có `compileAsync` của tour camera/asset trước `_gfx.install`.
`deferXb4Compiles` được arm tại `resize` sớm của X0d, chỉ khi có cờ XB4.
Nó giữ từng yêu cầu và render target, rồi khôi phục descriptor renderer và
nhả yêu cầu sau khi accessor đã cài. `warm()` chờ mọi yêu cầu hoàn tất.
Không sửa main hoặc nới assert; snapshot `firstCompile.deferred` là lịch sử
thời điểm install. Owner lưu khóa đã ghép thành chuỗi rồi nối hậu tố cũng được
phủ: bộ cài bỏ đúng token XB4 cũ, giữ hậu tố riêng và chỉ ghép một family mới.

## XB3, XB7 và XB10

XB3 được nhận bằng tiền tố khóa gốc `gfx2:xb3:`. Accessor chỉ thêm cascade
XB4b cho XB3; a/c/d phải được đăng ký qua thư viện trước `warm()`:

```js
import { xb4Xb3Chunks } from './xb4_install.js';
for (const { slot, ...definition } of xb4Xb3Chunks(systems)) {
  library.registerChunk(slot, definition);
}
await library.warm(renderer, camera, scene);
```

ID có tiền tố 10/20/30 để thứ tự còn đúng khi registry XB3 tự sort theo ID.
Uniform giữ nguyên reference. Trên base này chưa có thư viện XB3 chung trong
game; bridge nhận `options.library` hoặc `hp.gfx.materialLibrary` nếu chủ sau
đó cung cấp. XB2/XB7 tạo thư viện riêng phải gọi helper trên thư viện của mình.

XB4d T1 chưa công bố `xb3Chunks`. Bridge lấy declarations và vertex work từ
transform gốc rồi đưa vào `vertex_pars`, `vertex_end`, `frag_pars`, `fog`.
Khe `fog` duy nhất của XB3 nằm sau chuyển đổi output; bridge tint ở khe đó và
giữ `fog_fragment` legacy. Đây là khác biệt về vị trí xử lý cần XB10 review
trên XB3 T1; không thay số màu/mật độ hoặc sao chép một phiên bản toán học mới.

XB7 vắng trên archive. Bộ cài đã nhận adapter `isActorMaterial` và
`registerActorPatch`; test stand-in xác nhận actor chỉ nhận mỗi patch một lần
qua chủ actor. Khi XB7 được gộp, truyền adapter đó trước compile và truyền
`headlampClassFor` làm `classFor` cho XB4c; chưa tự đoán chữ ký của tệp vắng.

## Clock, camera và render

Ngày thật lấy từ `dayNight.clockNow()` của G1, đổi UTC+7. Chỉ khi `qaAllowed()`
và có `date` hoặc `hp.golden`, dùng `world.trees.getDate().doy`. `date()` và
`info().date` công bố nguồn. Trưa/rising lấy từ dữ liệu solar XB4a.

`weatherfx.update()` bổ sung `now` từ đúng clock của rendered sample; wet chỉ
nhận sample ở đó. `installXb4.update()` xây frame và tiến wet, light, weather
một lần. XB6 `wet_input` đọc cùng instance, không tích phân lần thứ hai.
Flash nhân intensity bán cầu và gọi API `sky2.setFlash` với biên độ chuẩn hóa;
weather độc lập dùng cùng dữ liệu góc/biên độ cho hai material HPSky legacy.

Bridge thay material của mesh trong `envScene`, dùng lại cubeRT và PMREM RT
của daynight. Không cấp phát môi trường thứ hai hoặc đổi texture object.
Fog pass đứng trước final pass; SSR capture ngay sau scene pass, nhận đúng
scene depth/viewport và chuyển history cho seam nước XB6. Base có sẵn depth
trên T2M nên không sửa `post.js` hoặc `rtpool.js`.

Chuẩn bị ngay trước composer render diễn ra sau các cập nhật matrix/bloom của
main. XB4b giữ hướng key light sun/moon; bỏ fit shadow legacy và periodic
native refresh qua hook daynight, giữ allocation cố định qua Start. Projection,
streaming và teleport làm cache invalidation. Main không bị sửa.

Static instance roster được chụp trước culling và khi `childadded` xảy ra.
Trong shadow update, dùng bộ matrix/count đầy đủ rồi khôi phục trong `finally`.
Actor được tag động, T3/T2 giữ caster khi di chuyển; contact không thành caster.
Warm dùng proxy thật cùng render target của nó, rồi compile lại scene đầy đủ
trước Start. `warmState` và `shadowProgramKeys` hỗ trợ kiểm tra boot/program.

## Hook và kiểm tra

So với tag `noibo`, các hook có `+/-` bảo thủ: daynight 21/2, index 14/2,
weatherfx 11/0, wet_input 4/1. Không đổi `main.js`, `post.js`, `rtpool.js` hay
các implementation XB4a–d. Xem report để lấy hunk và số cuối cùng đã kiểm.

Rain giữ 200/800/2400/5000 particles theo TIER0/1/2/3, trong đó TIER≥2 có128
splash. So với trần5000, T2M dùng2400≤3000 (60%), T1/T0 dùng800/200≤1750
(35%); T2 dùng2400≤5000. Khi cùng bật light+weather và có grid, vertex shader
nhân brightness `1+3*grid`; không đổi particle count.

`tools/qa/gfx/xb4h_check.mjs` chạy một browser mỗi boot, service worker bị
chặn, MSAA0, lite assets. Mỗi capture giữ pose/projection/weather và đo A/A.
RGBA và shader sources được gzip trong evidence; comparator dùng identity và
ΔE2000 đã có của X0d. Các số box chỉ chứng minh chức năng, byte identity và
composition; review màu, chuyển động và GPU timing thuộc XH1.

`--stable-start` chờ landmark/asset, reduced motion; font chờ có hạn 30 giây
và giữ rAF chạy khi đợi. Bộ so sánh nhận boot base độc lập làm đối số thứ tư
để đo A/A; không lấy chính sai khác base/final làm dung sai. Gallery phải
render và đọc canvas trong cùng một evaluate; bộ 18 ảnh cũ đọc sau present
bị đánh dấu INVALID trong evidence. Không coi bộ đó là gallery nghiệm thu.

Kết quả cuối vẫn PARTIAL: shader/prototype off bằng base, pixel ngoài A/A;
ba profile còn bốn sự kiện tạo program XB4 sau Start. Các cacheKey đầy đủ,
snapshot và trần vượt được giữ trong report/evidence. Warm hiện chờ horizon,
chuẩn bị callback landuse và các family landmark, nhưng chưa thay cơ chế
warm actor/hoạt động có deadline của base. Profile đổi bởi bench/governor
sau allocation chưa được tái cấu hình toàn bộ XB4; cần X0d/XB10 phối hợp.

Các test isolation đời trước đang cấm mọi consumer của sky/weather/X0e. Chúng
mâu thuẫn với nhiệm vụ XB4H và không được sửa tại đây; report giữ nguyên tên
và kết quả. Manifest `content/gfx/textures.json` chưa được công bố nên toàn bộ
hệ dùng fallback. SSR nước XB6 hiện chỉ nhận con trỏ, chưa sample history.
