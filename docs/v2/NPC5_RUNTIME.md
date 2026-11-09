# NPC5 runtime (NK1l)

Thư viện `js/npc5/` chỉ hoạt động khi caller tạo instance. Import không fetch, đọc storage, mở worker, cài prototype hay nối vào game. Đây là consumer của D4/NK1a/NK1b/NK1c; việc bật named NPC, nhận diện và nghiệm thu trên thiết bị thật thuộc các lượt sau. Xem [NPC5_CONTRACT.md](NPC5_CONTRACT.md) và [NK1l_REPORT.md](../NK1l_REPORT.md) cho giới hạn bằng chứng.

## Tạo assets và renderer

```js
import { createNpc5Assets } from '../../js/npc5/assets.js';
import { createNpc5Renderer } from '../../js/npc5/renderer.js';

// Caller đã đọc/kiểm manifest, contract và D4 JSON.
const assets = createNpc5Assets({
  manifest: { ...bundle, sourceContract, d4Looks, kit },
  resolveURL(path, { variant }) {
    // Hai hàm URL trung tâm do caller truyền vào; bỏ đúng prefix một lần.
    const logical = path.replace(/^assets(?:_lite)?\//, '');
    return variant === 'lite' ? assetLiteURL(logical) : assetURL(logical);
  },
  fetch: (url, options) => fetch(url, options),
  signal: lifetime.signal,
});
const npc5 = createNpc5Renderer({
  assets, tier, scene, renderer, kit, contract: sourceContract,
  helmetGeometry, // helper hiện hữu, caller truyền; không import module xe ở đây
  onError(error, slot) { diagnostics.record(slot, error.message); },
});
const actor = npc5.bind('named-slot', 'npc.n01_linh'); // dùng canonicalId thực tế
actor.root.position.set(x, y, z);
await actor.ready;
await npc5.update({
  dt: 1 / 60, night: .8,
  actors: new Map([['named-slot', {
    distance: 6, dialogue: true, clip: 'Idle', stateKey: 'WORK',
    riding: false, hold: null,
  }]]),
});
npc5.release('named-slot');
npc5.dispose();
assets.dispose();
```

Canonical ID trong ví dụ phải được lấy từ `sourceContract.bindings`; không suy từ tên hiển thị. `resolveLook()` nhận canonical ID, D4 ID, hoặc một look object đã ghép đủ dữ liệu D4 và `states`. `d4Looks.npcs` bổ sung identity/palette/height cho các hàng runtime `{id,d4Id,states}` của bundle. Không import `js/assets.js` trong thư viện; caller giữ pin, central URL và lifetime của chính mình.

`createNpc5Assets({manifest,resolveURL,fetch,signal,tier=0,...})` clone/freeze manifest. Factory yêu cầu `npc5-bundle/1`, không tự tải JSON. Caller kiểm coverage/source-contract hash bằng producer validator; runtime kiểm byte length/SHA-256 của mọi file được đọc và metadata của texture/GLB. Các mức hạ trần phục vụ kiểm thử là `residentLimit`, `heroLimit`, `payloadLimit`; chúng không thể nâng trần D4. `maxPendingBytes=32 MiB` chặn tổng file đang tải, `maxGeometryBytes=64 MiB` chặn geometry nguồn + geometry đã ghép. Một pool dùng cố định một tier và một WebGLRenderer để tránh đếm thiếu texture giữa các context.

`createNpc5Renderer({assets,tier=0,scene,renderer,kit,contract,holdFactory,helmetGeometry,neutralFactory,ownsAssets=false,onError})` tạo placeholder trung tính, không gọi `renderer.render()`. `holdFactory` mặc định là `createPlayerHold` hiện hữu; chỉ inject khi kiểm thử. `neutralFactory`, nếu dùng, trả object riêng cho mỗi slot; caller chịu lifetime của geometry/material tùy biến đó. `ownsAssets:true` cho phép renderer dispose pool; mặc định caller có thể dùng chung pool giữa các renderer trên cùng context.

## API và vòng đời

| Hàm | Hành vi |
|---|---|
| `bind(slot, look)` | Trả `{root,ready,info}`; `ready` là Promise của lần bind đó, `info` là getter. Lần bind mới trên cùng slot giữ root/transform, hủy thế hệ trước và thay identity. |
| `update(frame)` | Trả Promise chờ các yêu cầu hiện tại. Có thể gọi mỗi frame mà không await; nguồn chỉ đổi khi LOD/state đổi. `frame.actors` là Map hoặc object theo slot; thiếu `distance` thì có thể dùng `frame.camera.position`. |
| `release(slot)` | Hủy load, gỡ mesh/socket/root, nhả ref; gọi lại an toàn. Reacquire slot tạo root mới. |
| `info()` | Snapshot actors, requested/live LOD, generation, lỗi, số call/tam giác, rig, Hero cap, allocations/payload/cache và renderer counters nếu được inject. |
| `dispose()` | Idempotent; hủy mọi actor và vật liệu owned. `update()` sau dispose trả Promise rỗng; `bind()` sau dispose báo `NPC5_DISPOSED`. |

Frame hỗ trợ `dt` (giây), `night` [0,1], `camera`, và mỗi actor có `distance`, `dialogue`, `stateKey`, `clip`, `hold`, `riding`, `morphs`. `hold` dùng đúng target local mét của `createPlayerHold`, không có API `setHold` tự đặt. Rig gọi `before()`, sample clip với gait multiplier, thêm offset tuổi, đặt morph mặt/build, rồi gọi `apply(hold)`. BH đặt right-hold trước, rồi đo empty `grip_L` trong GLB để dẫn IK tay trái; lần apply cuối tháo overlay trước nên không cộng dồn. Mọi socket D4 được đổi từ mét sang hệ xương bằng ma trận nguồn; giữ thứ tự palette 24 joint gốc và inverse bind tương ứng.

Root, skeleton, mixer và clip hiện tại tồn tại xuyên đổi LOD. Geometry/texture share theo ref, pose và uniform thuộc actor. Merge chỉ nối thuộc tính/index, remap joint theo tên; không weld UV, morph hoặc skin boundary. Tên morph ngoài bộ 14 D4 được giữ, kể cả normal morph; `frame.morphs` có thể đặt chúng mà không tạo program mới. Rigid parts ở L0/L1 được đổi sang bind space, gắn trọng số 1 vào joint socket và ghép vào mesh chung. Hero giữ rigid part trên socket, bake đủ ma trận scene/node nguồn vào geometry và grip trước khi gắn; không clone lặp mesh con. `helmetGeometry(tier)` được clone/adapt/share; không sửa hoặc dispose geometry cache gốc. Hair compression dùng delta có thể đảo, mũ W01 có thể treo ra sau; trạng thái riding xuất bản có thể cung cấp helmet part trực tiếp.

Mỗi lần yêu cầu có AbortController và generation token. Response đến muộn sau bind/release/dispose chỉ được nhả, không gắn lại. Thiếu file, descriptor sai hoặc hết budget giữ placeholder nếu chưa có visual; nếu đang đổi LOD thì giữ visual hợp lệ trước đó. Mọi reservation của lần thất bại được nhả. Lỗi được giữ qua thay đổi khoảng cách và hide/show; chỉ `update({retry:true})` hoặc bind mới cho phép thử lại. Không có timer/backoff hoặc retry nền. Hero mất cap nhả visual và reservation đang chờ đồng bộ trước khi roster mới acquire, độc lập thứ tự slot. Lease đã gắn vẫn giữ ref trong lúc LOD mới stream.

## Dữ liệu runtime

Giữ các trường bundle công bố: `parts`, `textures`, `looks[].states[].parts.{full,lite}.{l0,l1}`, `file:{path,bytes,sha256}`, `textureIds`, `allocationId`, `mips`, `sockets`, `skin`, `morphNames`. Runtime còn cần `hero` và `proxy` trong các state tương ứng; không đoán URL/LOD nếu producer chưa công bố. Zero-triangle part có `integratedInto` hoặc `representation:"dropped"` không tạo mesh. Producer phải bake signature vào phần còn lại/proxy trước khi bỏ một part.

Các trường binding sau là metadata runtime tùy chọn, không phải chứng nhận asset hoàn chỉnh:

| Trường | Ý nghĩa |
|---|---|
| Part `tint:{format,mask,luma,pattern,opacity}` | ID texture trong cùng `textureIds`; mặc định garment dùng GarmentTint, phần khác PartTint, mask/luma tìm qua role. GarmentTint cần luma. |
| Part `page`, `uvTransform:[sx,sy,ox,oy]` | Page A/B cho hai group L0; UV atlas được producer chốt. L1/proxy một group. |
| Part `slots:[r,g,b,remainder]` | `aSlot` hằng theo part; có thể chọn slot 12 cho pattern đã packed. Mặc định theo D4; overlay sau dùng slot 6, prop2 dùng triplet thứ hai. |
| Part `material`, `surface:[roughness,metalness,reflectiveBand,emissiveOnly]`, `roughness:[top,bottom,trim,skin]` | Tham số bề mặt theo part; `roughness` tùy chọn cấp bốn channel GarmentTint, không sửa material-global lúc update. Trumpet roughness .25/metalness .8; G13 suy ra silk .5, T3 sheen .3. Cone flashlight đánh dấu riêng, không tạo light nguồn. |
| Part `socket`, `twoHanded`, `propIndex` | Có thể ghi rõ; mặc định lấy socket đầu và BH binding từ contract, `propIndex=1` khi designId là prop2. |
| Texture `bufferView` | Đọc bytes image trực tiếp từ GLB envelope. `contentSha256` là hash image, `file.sha256` hash GLB; `encodedSha256`/`decodedSha256` tùy chọn kiểm thêm. |
| Texture `page`, `samplerMaxLevel` | Chặn A/B ở tier nhỏ và clamp mip trước khi mất gutter. Mips đủ tới 1×1 vẫn được đếm trong resident bytes. |

L0 dùng cùng format đã packed trên A/B để có đúng hai group và cùng material instance; L1/proxy dùng PartTint đã packed để có một material/call. Producer cần ghi rõ `tint.format:"PartTint"` cho garment đã chuyển từ GarmentTint. Hero có thể dùng hai format và share một instance cho mỗi format trong actor. Pattern PT1–PT5 lấy atlas/mét; PT6 melange được baker đưa vào luma, không trộn lại slot 12. Thư viện không thay bake, decimation hay atlas layout của NK1c/NK1k.

KTX2 hỗ trợ RGBA8 UNORM, một face/layer, scheme 0 hoặc zlib scheme 3 qua native `DecompressionStream('deflate')`. Kiểm header, DFD, bounds/overlap từng mip, decoded size và hash; inflate có trần, không dùng Basis/KTX worker/download. GLB envelope được đọc trước GLTFLoader; images/materials bị tách khỏi geometry parse nên loader không fetch image ngoài. Hero PNG bufferViews hỗ trợ lossless 8-bit grayscale/RGBA, filter 0–4 và mip CPU, có CRC/hash. DataTexture giữ `LinearSRGBColorSpace`, không chạy giải mã sRGB lần hai trên mask/luma. Các encoding/extension khác bị từ chối; meshopt dùng decoder vendored, lazy import, không tải mạng.

## LOD, budgets và số đo

`chooseNpc5LOD(distance,previous,tier,{dialogue,heroRank})` luôn gọi `chooseLOD` NPC4 và giữ hysteresis 4 m. `previous` là kết quả trước hoặc policy string NPC4. Renderer tự xếp Hero theo dialogue, distance rồi thứ tự bind ổn định; wrapper riêng cần caller truyền rank. Hero khi ≤7 m hoặc dialogue, subject to cap. T0 không có Hero; T1 Hero chỉ lite tối đa512. T≤1 near cũng dùng L1/C; A/B không được plan/load. Far dùng dữ liệu proxy bốn tam giác; hidden không acquire.

| Tier | Hero cap | Resident texture tối đa | Hero LRU tối đa | Payload look đầu tối đa |
|---|---:|---:|---:|---:|
| 0 | 0 | 16 MiB | 0 | 2 MiB |
| 1 | 1 | 32 MiB | 4 MiB | 2 MiB |
| 2 | 2 | 64 MiB | 8 MiB | 4 MiB |
| 3 | 4 | 96 MiB | 24 MiB | 4 MiB |

`residentBytes` gồm live + pending texture đầy đủ mips, bone RGBA32F và morph-array texture theo công thức vendor r186. `pendingBytes`, `auxiliaryTextureBytes`, `geometryBytes`, cache refs và peak được báo riêng; không chỉ đếm metadata texture atlas. Reservation kiểm tổng cũ+mới trước fetch/upload; chỉ idle Hero texture được giữ LRU, referenced entry không bị eviction. Geometry không dùng tự nhả; raw file đang tải share theo path/hash và nhả buffer sau parse. Mỗi resource thuộc một context; counter là allocation/reservation của thư viện, không phải phép đo driver/GPU toàn game.

`rawPayloadBytes` cộng byte body thực đọc, kể cả body không qua hash; `transferPayloadBytes` cộng file đã xác minh. Fetch adapter có thể cung cấp header `x-npc5-transfer-bytes` bằng số transfer đo được. Thiếu header thì lấy body size và đặt `transferPayloadEstimated:true`; không được gọi đây là wire/gzip measurement. `firstPayload` ghi lần non-Hero đầu; mỗi plan non-Hero đều deduplicate file và kiểm trần theo byte descriptor trước fetch, kể cả look sau. Counter renderer là lần render thực gần nhất của context; `actors[].calls/triangles` là geometry đang gắn, không phải số đo hiệu năng.

## Patch chain và nghiệm thu tiếp

PackedTint giữ hook `onBeforeCompile` và key hiện hữu rồi ghép `d4-tint-<format>:<family>:T<tier>`. Palette, pattern, night, riding và surface không tạo define theo look. T3 dùng Physical (Standard subclass) cho sheen .3; T2 Standard, T≤1 Lambert. Material NPC5 luôn để ngoài XB7 `applySkinned`/`applyKit`; XB4 installer hiện hữu thấy `isActorMaterial === false` và phủ các lit material bình thường. Cone T≥2 chọn emission thay tổng diffuse/specular; nhánh sửa cuối chưa có browser compile của lượt này. Caller phải cài patch chain trước compile; không gọi `registerActorPatch` khi stream NPC. Không có prototype edit trong thư viện.

Test hermetic: `timeout 600s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/npc5/nk1l.test.mjs`. Fixture JSON và buffer GLB/KTX/PNG tự tạo đủ kiểm chức năng nhưng không chứng nhận catalogue/fit/poke-through hay signature đọc ở 30 m. CPU smoke của lượt này chỉ xác nhận shader/pixel; game vẫn chưa nối thư viện. NK1o nhận kiểm nhận diện, NK1p nhận resident/payload/regression trên bundle thật và GPU thật. Report ghi riêng mọi gate thiếu và các thay đổi sau lần browser duy nhất.
