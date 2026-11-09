# NX05 — cổng geometry/material cho G15

BASE: `5d9d16b0eb71b39715564d277b8f945ad47f00f5` (snapshot noibo trong hộp).
Đã đọc primer, CLAUDE.md, phần G15c/G15cF/XB3/I1h của KNOWLEDGE.md,
`docs/gfx/XB3_MATERIALS.md`, exports G15c/D7 và mẫu fading clone trong kit.js.
Không có NX05 attachment. Toàn bộ bằng chứng ở `/work/evidence/nx05/`.

## API và phạm vi

`startWorldMeshes(ctx, gameCtx, {document, materialPort} = {})` nhận port đã sẵn
sàng; constructor/update/rebuild vẫn đồng bộ. Thiếu port giữ nguyên đường D7.
Module mới xuất `WORLD_MATERIAL_PORT_VERSION = 1` và
`async createWorldMaterialPort({library,profile,materialIds,signal})`.
Hợp đồng producer `NX05_WORLD_MATERIAL_V1` ở
[docs/v2/NX05_WORLD_MATERIAL.md](v2/NX05_WORLD_MATERIAL.md).

Chỉ sửa `js/v2/world_meshes.js`; tạo module adapter, hợp đồng, báo cáo, test NX05
và 11 fixture/probe thường trong `tests/v2/fixtures/nx05/` (16 tệp tổng cộng).
Không sửa library/catalog/global shader, street XB5b, props/world, transit, I1,
KNOWLEDGE.md, test cũ, manifest, dependency hay asset. Placement/model prefix D7
khớp BASE; giữ 174 placement, 8 sellerOnly đã có, không thêm điểm tương tác.
Audit cuối: `allowlist-audit.json`, `diff-stat.txt`, `requires-provides.json`,
`brand-scan.json`: 11 REQUIRES + 4 Provides đạt, không brand hit.

Descriptor đóng băng gồm owner/cell/class/profile/tier, paint sRGB nguyên gốc cho
mỗi vertex, surface Float32, final UV/aSurface, atlas/rect/source IDs, fixedState,
feature và legacyMaterial mượn. Mỗi mesh final được bind trước khi gắn vào root.
Bind trả `{material,route,update,release}` đồng bộ; kiểm thenable, route và field.
Update giờ chạy cả khi người chơi đứng yên. Release idempotent.

## Mapping và shader

Runtime không có material ID hay layer mặc định. Caller truyền đúng sáu canonical
UID của catalog và profile trùng library (T0/T1/T2/T2M/T3); adapter kiểm state/pool,
acquire các ID duy nhất trước khi trả port. Mapping fixture sau chỉ là ví dụ để
NX19 chọn cùng capacity plan:

| Class D7 | Canonical row hiện có | Route |
|---|---|---|
| concrete | `XD5/wall_concrete_smooth_a` | converted |
| metal | `XD5/metal_painted_grey` | converted |
| soft | `XD5/fabric_canvas_blue_a` | converted |
| glass | `XD5/door_glass_alu` | local |
| sign | `XD5/wall_plaster_white_a` | local |
| emit | `XD5/wall_plaster_white_a` | local |

Converted dùng clone XB3 thật, `place`, `prepare` và `setInstance` từng vertex;
không dùng instance attribute cho merged Mesh. Giữ `userData.gfx`, defines, hook
và uniform wetness; chain `source.onBeforeCompile.call(clone,...)` và cache key
nguồn + feature cố định. Có một key converted và ba key local mỗi profile;
không key theo cell, texture UUID hay giờ. Shared source material không bị sửa.

D7 color tuyến tính được giữ nguyên trong `nx05Paint`; color RGB chuẩn hóa trắng
là AO. `paintHex` nhận chuỗi sRGB authored, tránh nhân tint/AO hoặc chuyển sRGB hai
lần. Hook scoped phục hồi dry paint sau chọn albedo/tint XB3, trước wetness. Row
có tint phục hồi từ gfxTint và typical color (bao gồm manifest noTex=2); row không
tint dùng nx05Paint. Neutral numeric normal/AO giữ normal D7; rough/metal lấy từ
aSurface. T0 giữ chính sách wet darken-only vốn có của XB3.

Glass/sign/emit là local clone riêng: giữ kính T1 opaque, T3 opacity .35 và
không depthWrite; atlas/sign alphaTest .2, polygon offset, forceSinglePass,
emissiveMap và modulation theo màu D7; đêm >=18 hoặc <6 bật intensity 1.
Local tuyệt đối không tính vào conversion.

Phát hiện khi probe: hook roughness/metalness BASE dùng literal trước lúc Three
mở chunk nên chưa áp dụng được các factor aSurface ở r186. No-port được giữ byte
và pixel tương đương BASE. Local clone của port chain hook cũ rồi gán factor tại
include anchor đã kiểm; cả sáu class port thực sự đọc aSurface. Vì vậy ảnh port
có thay đổi shading đúng surface authored, không yêu cầu pixel bằng BASE.

## Ownership và lỗi

Renderer sở hữu atlas, sáu legacy material, primitive cache, merged geometry/root
và việc release binding. Cell clear release riêng binding của cell trước geometry;
final dispose release hết trước atlas. Renderer không gọi supplied port.dispose
hoặc library.dispose. Adapter sở hữu một lease và clone của từng binding; caller
sở hữu port/library. Dispose port sớm chặn bind mới, hoãn release lease đến binding
cuối để owner còn sống vẫn dùng được. Hai owner/hai port và hai owner/một port
được kiểm bằng library thật.

Rebuild dựng staging cho cả cell: bind lỗi dọn phần mới, giữ mesh/signature cũ;
các cell đã commit trước đó vẫn hợp lệ. Position key chỉ commit sau update thành
công, nên retry tại cùng vị trí dựng được cell thất bại. Removal callback lỗi
làm sạch staging và reset signature. Empty selection và cutoff dọn đúng cell.
Constructor lỗi cũng dọn các bind đã thành công, primitive và canvas. Cleanup vẫn
đi tiếp khi observer remove/dispose ném lỗi; dispose lần hai an toàn.

Các attribute đã upload ở bind thành công được giữ trên geometry đến
geometry.dispose để Three xóa GPU buffer; xóa/restoring chúng tại binding.release
sẽ làm rò buffer. Bind bị từ chối khi mesh còn detached khôi phục attribute cũ.
Probe chứng minh mọi buffer được xóa. Abort trước/trong acquire hoàn trả lease;
XB3 không có cancellation argument nên abort đang acquire được báo sau lúc công
việc settle, rồi cleanup. Abort sau port-ready tuân explicit ownership.

Stats renderer thêm route/binding/ownedAdapterClones/adapterAttributeBytes;
geometryBytes tính cả attribute mới, không tính paint hai lần. Stats port tách
current/lifetime routes, clones, lease, bytes và shared pool storage. Pool đã
cache vẫn báo allocated thật sau refs về 0, không đổi nhãn thành 0 byte.

## Kiểm thử và BASE đỏ

Mọi lệnh dài dùng bash pipefail, timeout, `NODE_OPTIONS=--max-old-space-size=1536`.
Chỉ một browser hoặc test runner tại một thời điểm; không full suite/--full.

Trên detached `/work/nx05-base` chưa sửa runtime, test đầu + private fixture đã
chạy trước sửa code, không import adapter mới:

```sh
timeout 480s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx05_world_material.test.mjs
```

`base-red.tap` / `.exit`: exit 1, đúng assertion ignored binding `0 !== 4`,
không phải import failure. Self-review còn thêm test Promise-port reject, đỏ trước
sửa (`port-promise-red.tap`: unready_port), rồi xanh sau khi observe rejection
để không rò unhandled rejection. Candidate cùng lệnh: `final-green.tap` / `.exit`,
exit 0, 10/10 pass, 0 fail/skip/todo. Bao phủ actual constructors + catalog/library,
T0/T1/T2/T2M/T3, đủ sáu class, attributes/layers/shader/fixed states, authored
paint/tint/atlas/night/wetness, streaming và multi-owner, bind/feed lỗi, retry,
abort/reject/thenable/observer teardown. G15c cũ giữ nguyên, 13/13 pass
(`g15c-first.tap`); được chọn lại trong selected run.

`capture_base.mjs` đã chụp SHA signature của 174 anchor ×4 tier từ constructor
BASE thật. No-port và port giữ position/normal/color gốc/UV/aSurface/bounds,
plan/source IDs, surfaceY và water/bank/decal conformity, call/triangle/fixed
state signature tương đương BASE; không thêm object.

Selected test preflight và run:

```sh
timeout 1800s node /work/attach/primer/test_select.mjs --base 5d9d16b0eb71b39715564d277b8f945ad47f00f5 --json
timeout 1800s node /work/attach/primer/test_select.mjs --base 5d9d16b0eb71b39715564d277b8f945ad47f00f5 --run
```

Preflight cuối `test-select-final-preflight.json`: full=false, 165/1207 tệp.
Lượt đầu: `TEST_SELECT pass=1147 fail=51 files=155 ms=634452 skip=17`.
Lượt trước sửa Promise-port: `TEST_SELECT pass=1178 fail=51 files=165 ms=862398 skip=17`
(`test-select-before-port-promise.log/.exit`). Lượt trên runtime cuối:
`TEST_SELECT pass=1177 fail=52 files=165 ms=825436 skip=17`; exit 1, không có tên lỗi mới so với BASE.
Bốn tệp lỗi kế thừa: `tests/e10_hermetic_census.test.mjs`,
`tests/gfx_xb2a_provides.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`,
`tests/net/nametags.test.mjs`.
Ba tệp đầu tái hiện cùng lệnh Node/register trên BASE: 50 pass/51 fail; thêm
nametags tái hiện đúng assertion trên BASE ở lượt 3 (6 pass/1 fail), tên lỗi
kết hợp giống candidate,
không lỗi mới (`base-inherited-failures.tap`,
`inherited-failure-comparison-final.json`).
Đó là input environment chưa khai báo, isolation ao_geometry/dialects đã có,
và DOM width/contrast G17. Nametags có kết quả dao động: BASE lần 1/2 pass
(29.7/31.2 B/frame), lần 3 fail 328.1 B/frame tại markRange; candidate selected
fail 335.1 B/frame, chạy riêng lại pass 28.6 B/frame. Các lượt đều được giữ ở
`base-nametags-{1,2,3}.tap/.exit`, `candidate-nametags-1.tap/.exit`; lượt 2/3
dùng chính runTests/loadSerial của dispatcher với cùng flags. Source/test/helper
nametags và remote_avatars không thay đổi; không suy ra hiệu năng GPU hoặc sửa
ngoài phạm vi theo phép đo này. Không sửa hoặc skip test kế thừa.

## Số liệu Node theo profile

Một lượt functional, ms, không threshold; không phải số đo GPU/frame/performance.
Rebuild mean trên 174 vị trí thực; constructor không tính library acquire.
`node-build-metrics.json` trích từ focused final-green.

| Tier / library profile | D7 geometry | No-port build / rebuild mean ms | Port build / rebuild mean ms | Peak cells / calls / tris | Tổng route converted / local | Vertex feed |
|---|---|---:|---:|---:|---:|---:|
| T0 / T0 | T1 | 7.434 / 1.229 | 26.320 / 4.309 | 3 / 12 / 450 | 335 / 381 | 52776 |
| T1 / T1 | T1 | 6.333 / 0.843 | 14.873 / 4.471 | 3 / 12 / 450 | 335 / 381 | 52776 |
| T2 / T2 | T3 | 6.977 / 1.504 | 62.108 / 11.327 | 4 / 15 / 1590 | 534 / 587 | 203856 |
| T2 / T2M | T3 | 6.977 / 1.504 | 43.512 / 10.432 | 4 / 15 / 1590 | 534 / 587 | 203856 |
| T3 / T3 | T3 | 33.841 / 1.493 | 16.520 / 9.087 | 4 / 15 / 1590 | 534 / 587 | 203856 |

Route là tổng lifetime binding trong traversal, không phải object mới; current
counters về 0 sau dispose. Peak adapter attributes 39270 byte low / 130200 high.
Shared pool allocated tương ứng T0/T1/T2/T2M/T3 là
5376/17664/14592/21504/21504 byte trong fixture fallback capacity=8; còn allocated
sau release là library cache, không phải lease leak. Mỗi profile 4 adapter custom
program keys, không tăng theo cell/rebuild.

## Chromium và comparative diag

```sh
timeout 600s node tests/v2/fixtures/nx05/probe.mjs
```

`probe.log`/`.exit`: exit 0. Một Chromium 156 SwiftShader, viewport 640×360,
service worker block, camera/light cố định, constructor BASE thật được phục vụ
riêng và SHA kiểm với root commit. 72 PNG tại `probe/`: T1/T3 × ngày10/đêm21 ×
ward_board, vending, tea_stall, fuel_station, bench_stone, ferry_pontoon ×
BASE/no-port/portA. Đã xem bốn contact sheet `contact-T{1,3}-{10,21}.png` (cột
BASE/no-port/portA), bảng biển và máy bán hàng đầy đủ: atlas, kính, chai, soft,
metal, mặt rough/metal và phát sáng đêm đúng. Không pageerror/console/request/
shader error. gfxLayer/gfxTint/aSurface/nx05Paint là attribute GPU active thật.

24 cặp no-port/BASE có pixel hash giống hệt. Port có shading authored khác hợp
lệ; `pixel-comparison.json` lưu mean channel diff .0227–2.925, max channel 105 tại
một số cạnh; không dùng làm threshold hay kết luận performance. Calls/tris và
geometry/placement không đổi ở mọi cặp. `probe-ledger.json` là ledger rút gọn;
`probe/summary.json.gz` và `programs-T1.json`/`programs-T3.json` lưu raw shader.

| Probe | Material custom keys (BASE + port) | Program gồm floor | Out/back | Refs mỗi row trước / sau A / teardown | GPU buffers sau tier |
|---|---:|---:|---:|---|---|
| T1 | 10 | 11 ổn định | 4 | 2 / 1 / 0 | 516 tạo, 512 xóa, 4 floor |
| T3 | 10 | 11 ổn định | 4 | 2 / 1 / 0 | 1222 tạo, 1218 xóa, 4 floor |

Dispose A không đổi pixel/geometry hoặc khả năng dùng B. Binding/clone/attribute
bytes/leases của A và B cuối đều 0, thư viện không còn row used; sau floor và
renderer teardown: 1222 buffer tạo = 1222 xóa, live 0. Các probe iteration trước
được giữ riêng, chỉ thư mục `probe/` là final. Không city tour hay claim GPU perf.

Diag dùng local server :8177, lần lượt candidate rồi BASE, sau khi probe đã đóng.
Private loader chỉ bọc launcher để no-sandbox/SwiftShader, block service worker,
viewport nhỏ, seed/giờ cố định và chọn nam + Chơi một mình theo game-shot.
Không sửa `tools/diag.mjs` hoặc assertions. Lệnh ở từng cwd:

```sh
CHROME_PATH=/usr/bin/chromium PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs NODE_OPTIONS='--max-old-space-size=1536 --import /work/repo/tests/v2/fixtures/nx05/diag-register.mjs' timeout 600s node tools/diag.mjs --software --quality lite
```

`diag-candidate.log/.exit`, `diag-base.log/.exit`, `diag-comparison.json`:
cả hai exit 1, duy nhất cùng lỗi thiếu committed `audit/herokit_keep_v1.json`.
Problem lists giống hệt, newProblems=[], JS errors=0, traffic invariants=0.
Áp dụng đúng ngoại lệ inherited diag của task; không báo diag exit 0.

## Tự rà soát và bàn giao NX19

`/work/evidence/nx05/self_review.md` đối chiếu từng acceptance và lệnh/bằng chứng.
Audit brand/REQUIRES/Provides/scope chạy bằng
`node /work/evidence/nx05/audit.mjs`, exit 0; `git diff --check` sạch.
Bước chốt sau commit là acceptance helper bắt buộc của primer:
`timeout 2400s node /work/attach/primer/accept_check.mjs --tag NX05 --out /work/evidence/nx05/accept-check.json`.
Kết quả cuối được lưu ở `accept-check.json` và `accept-check.log/.exit`, gồm
selected tests chạy lại và phân loại lỗi trên BASE; xem self_review.md để đối chiếu.

NX19 cần: chọn sáu materialIds canonical và capacity, acquire port tại loading
barrier, drain library uploads/warm, truyền port qua I1 bằng profile đúng, release
renderer trước port và toàn bộ port trước session library. Runtime này không
truy cập session ngầm, không tự tick/warm, không wiring hoặc claim live I1.
Hợp đồng quy định rõ local routes, retry/ownership/abort để NX19 composition test.

## NX05 (2026-11-08)

Ghi chú append-ready cho KNOWLEDGE.md, integrator nối khi merge: G15c producer có
NX05_WORLD_MATERIAL_V1, optional ready materialPort; XB3 adapter acquire trước,
bind final geometry trước insertion, paint sRGB riêng/vertex AO trắng, aSurface và
wetness scoped. Concrete/metal/soft converted, glass/sign/emit local clone có
atlas/day-night riêng. Renderer release binding trước geometry/atlas, không
dispose supplied port/library. Cell staging giữ retry tại cùng vị trí; attribute
GPU giữ đến geometry.dispose. Caller port release lease sau user cuối. NX19 sở
hữu capacity/loading barrier/warm và nối I1. No-port giữ nguyên D7/BASE.

STATUS: GO
