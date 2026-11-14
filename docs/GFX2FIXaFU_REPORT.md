# GFX2FIXaFU — Mac native lane

## Tóm tắt

Đã gộp draw cây gần tại owner, giữ nguyên kit, dữ liệu mùa và bán kính LOD; cap riêng roster bóng packed-depth. Census native cuối đạt cả bốn allocation vegetation không đổi. ID diagnostic của tán khớp từng byte ở 16 khung PC và hai khung phone T1 C2. Packed shadow theo geometry mới khi restore; lỗi T1 toàn cảnh thuộc kits được tái hiện trên cả base và nhánh, có test đỏ bàn giao GFX2FIXd theo mục 3 của task.

Đã truy đúng chênh lệch OFF 380.000 B về buffer instance props_people, chứng minh một cặp final OFF A/A khớp cả tám frame và giữ đầy đủ các đối chứng bổ sung có biến thiên boot. Gate của deliverable đạt; selector có 26 ca khớp base và năm ca đã giải quyết bằng oracle/rerun, không có lỗi mới chưa xử lý. GO cho đầu ra job, kèm bàn giao T1 restore và giới hạn parity/art được nêu dưới đây.

Base ghim: `543575cd42376640ff2a4e1f3ffad3c11b5cb80b`. Nhánh làm việc: `mac/GFX2FIXaFU`. Bằng chứng ngoài Git nằm tại `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXaFU` (gọi tắt là `E`). Điều kiện đầu vào được kiểm bằng nội dung `gfx4b_SUN_INDEX` trong leaf_light và sự hiện diện của `tests/gfx_gfx2fixa_draw.test.mjs`; không dùng ancestry để quyết định điều kiện đầu vào.

## Thay đổi

- `js/gfx/veg/tree_batch.js`: một BatchedMesh chứa nguyên geometry của các kit gần; bốn texel mỗi record giữ aInst, aShape, aSeason và RGB. Source InstancedMesh tiếp tục giữ dữ liệu LOD/mùa. Sphere culling bao biến dạng tán, pivot, lift, squeeze và wind; không rút LOD radius hoặc bỏ cây trong camera. Driver thiếu `WEBGL_multi_draw` dùng lại đường instanced cũ.
- Packed proxy giữ visibility/indirect metadata độc lập. Mỗi cascade chọn tối đa 24/12/8 instance cây gần camera chính ở T3/T2/T2M; không cap canopy main pass. Revision roster, kể cả group count về 0, invalidates static shadow.
- `js/gfx/veg/install.js`, `js/trees.js`: nối submission sau owner LOD update, teardown idempotent. Constructor batch dùng RNG riêng đồng bộ và khôi phục `Math.random` trong finally, giữ RNG world builder.
- `js/gfx/shadow/cache.js`: proxy mượn geometry hiện tại của source; khi owner thay geometry, cập nhật pointer và invalidate static map. Teardown không dispose geometry mượn. Giữ cache key cho các capacity bằng `textureSize` trong shader.

Không sửa BUDGET/SHARES, leaf transmission sampler, profile mặc định, UI hay dữ liệu content. Bản sửa chỉ opt-in theo guard vegetation hiện có.

## Census native và hình ảnh

Máy native arm64, Chrome `157.0.8103.51`, renderer thực `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. T1/T2M có tier thực 1, T2 tier 2, T3 tier 3; các readback lưu trong từng report. Mọi browser dùng gpulock và cổng ephemeral.

Cùng probe `E/probe.mjs` chạy trên archive base và source cuối đã đóng băng. Đếm delta calls/triangles qua `renderBufferDirect`, phân loại bằng `tools/qa/gfx/diet_classify.mjs`, gộp mọi draw vegetation main + shadow theo hook rendered. Sáu view census của repo: C7_eye/high/far, C4_clear/rain và C5_rain, ít nhất 45 rendered frames/view. Probe kiểm thêm draw đồng bộ khi teleport/time/weather; các view cuối không có submission ngoài frame tại các seam này. Bảng là maxima độc lập của calls và triangles qua toàn bộ view/frame, không phải một frame được chọn.

| Profile | Base calls | Final calls / limit | Base triangles | Final triangles / limit |
| --- | ---: | ---: | ---: | ---: |
| T1 | 26 | 12 / 18 | 105.606 | 65.290 / 100.000 |
| T2M | 41 | 16 / 26 | 174.306 | 70.432 / 180.000 |
| T2 | 74 | 31 / 50 | 1.174.327 | 235.097 / 400.000 |
| T3 | 101 | 42 / 65 | 1.585.581 | 321.216 / 600.000 |

Nguồn chính: `E/evidence/base-native3/report.json`, `E/evidence/final-native3/report.json`, `E/final-gates.json`, `E/frozen-source.json`. Hai census hoàn tất, không pageerror hoặc console error. `E/source-consistency.json` xác nhận 16 report cuối (look4, phone, census, restore, OFF/default a/p/r) đều dùng cùng runtime source đóng băng. Native executable lịch sử của GFX2FIXa không được đính kèm MAC_ATTACH; lượt này dùng cùng owner/phép đếm native của repo và baseline mới chạy cùng protocol, không nhận đã chạy executable thiếu đó. Census này chứng minh allocation vegetation ở các view nêu trên; không chứng nhận tổng scene, FPS hay GPU timer. Số budget áp dụng cho đường multi-draw đã đo trên máy này; fallback driver thiếu extension giữ chi phí instanced cũ.

ID diagnostic giữ geometry, alpha test, LOD và depth thật, chỉ ghi đỏ fragment lá sống sau fog. Ảnh màu production được chụp trước diagnostic. Kết quả cuối `base-look4` so `final-look4`: **16/16 mask byte-identical, 0 pixel khác**, mọi khung có canopy, `idErrors=[]`, **0 pageerror/console error/compiler error** (T1/T3 × C1,C2,C6,C7 × main/variant). SHA và số pixel từng khung nằm trong `E/analysis.json`; receipt `E/look4-controls.json`, harness `E/probe-look4.mjs`. Vì cap shadow thay đổi look bóng, không nhận ON colour parity: ảnh màu T1 khác 0–6 px; T3 khác 29–474.394 px. Đã xem trực tiếp ảnh T3 C1/C7 cuối, tán có mặt.

Lượt look3 cũ vẫn lưu nhưng không dùng làm bằng chứng ID cuối: harness tô đen mọi material bằng gl_FragColor khiến RawShaderMaterial GLSL3 của fog wisp không compile, cả base và final. gl.getError không bắt lỗi compiler nên hai mask vẫn có thể cùng khớp khi cùng thiếu shader. Harness look4 dùng output có tên (gfx4d_wispOut), bắt thêm renderer.debug.onShaderError và khôi phục render target/clear state; chạy lại đủ hai phía 16 khung trên cùng runtime frozen, không sửa mã sản phẩm để làm gate xanh.

Phone: viewport 390×844, DPR 3, touch/mobile emulation trên Mac Metal; chọn rõ T1 thay vì preset T2M. Đã click rotateDismiss rồi ẩn overlay/HUD trong harness. Hai mask T1 C2 main/variant của `base-phone` và `final-phone` khớp từng byte, **119.515 canopy pixels mỗi khung**, ảnh màu khác lần lượt 43/7 px. Đã xem ảnh cuối: tán thấy được, không còn rotate overlay. Đây là phone emulation, không phải thiết bị điện thoại vật lý.

## OFF và default

Các lượt warm thông thường `base/final-off-a1/a2`, `base/final-default-a1/a2` được giữ nguyên. Ngay base A/A đã khác tài nguyên; T3 A/A có sai khác màu. Warmup thông thường có deadline 1.500 ms, nên lượng geometry đã upload/cache tùy lịch boot. Sáu frame settle ở camera cuối không xóa lịch sử warmup.

Đã tái hiện đúng năm ARRAY_BUFFER 15.200 × 2, 60.800, 243.200, 45.600 B, tổng **380.000 B**. Đó là 3.800 instance × (iVar 4 + aOpt 4 + aPath 16 + matrix 64 + RGB 12 B), thuộc `props_people`/`props_people_far`. Attribution ghi trực tiếp owner của aOpt/aPath/matrix/RGB từ trước warmup; iVar được đối chiếu với constructor `js/props.js:1954/2171`. Đây là lịch upload của owner props hiện có, không phải allocation cây mới. Factory batch nằm sau guard `gfx2On('veg')`; OFF/default không tạo BatchedMesh hoặc instance texture.

Protocol a dùng warm thông thường, protocol p dùng `parityClockInit` có sẵn và kiểm `parityWarmup.stage=complete`. Protocol r thêm appearance male trước boot, đợi player.ready hiện tại, render prewarm geometry đang visible với cờ frustum tạm tắt rồi khôi phục, sau đó preflight C1/C7 main/variant với 30 frames/20 stable. Observation hook chỉ ghi owner, không cấp GL resource; không sửa runtime repo để ép parity. Đây là ba protocol khác nhau, không gộp digest giữa chúng.

| Cặp cùng mã | Allocation digest khớp | Program keys khớp | Pixel khớp |
| --- | ---: | ---: | ---: |
| final-off-a1/a2, T1/T3 × C1/C7 × main/variant | **8/8** | **8/8** | **8/8** |
| final-off-p1/p2, cùng tám view | 4/8 (T1) | 8/8 | 8/8 |
| final-off-r1/r2, T1/T3 C7-main | 1/2 (T1) | 2/2 | 2/2 |
| base-off-p1/p2, tám view | 2/8 | 8/8 | 4/8 |
| base-off-r1/r2, T1/T3 C7-main | 1/2 (T1) | 2/2 | 1/2 |

Hai lần final A/A protocol a chứng minh byte-identical OFF allocation digest theo yêu cầu, bao cả pixel/program key. Các đối chứng p/r cho thấy đây không phải chứng nhận repeatability của mọi lần boot: exhaustive warmup vẫn có biến thiên trên base và final. Với r, cả hai cặp **base-off-r1/final-off-r1** và **base-off-r2/final-off-r2** đều khớp allocation và program keys ở T1/T3 (4/4); đây là cặp base/final, không gọi là A/A. T1 có cùng digest ở cả bốn boots. T3 có cùng mọi buffer descriptor, lệch A/A đúng ba texture 512²/10 mip (hai RGBA8, một SRGB8_ALPHA8). Không bỏ texture hay loại owner khỏi digest để làm xanh. Pixel T3 base/final r1 khớp; r2 khác 227 px, cùng mức base A/A r1/r2. Attribution bổ sung default r thấy texture cùng dạng thuộc map/normal/metalness/roughness của `char1`; chưa quy mọi texture dư của các protocol cũ về một owner.

Default T3 C7-main: bốn so sánh protocol a (hai A/A và hai base/final) đều **0 pixel khác**, không tái hiện đúng lỗi 15 px lịch sử. Protocol p: base A/A 0 px, final A/A 227 px; hai cặp base/final khác 227/0 px. Protocol r: base A/A 1.589 px, final A/A 1.816 px; hai cặp base/final khác 227/0 px. Program keys p/r đều khớp. Allocation default r vẫn biến thiên, kể cả số geometry buffer đã warm; không nhận strict default parity phổ quát hoặc giải thích riêng từng pixel của capture lịch sử không có executable kèm theo. Mã default không bật veg, baseline cũng có biến thiên độc lập; không sửa owner props/actor ngoài phạm vi để che nhiễu capture.

Mọi lượt a/p/r được giữ nguyên trong `E/evidence`, tổng hợp tại `E/analysis.json`, `E/parity-summary.json`, cùng runner/log tương ứng. Lượt q đầu tiên thử bỏ appearance click không hợp lệ vì titleScreen chưa hidden; timeout, không có dữ liệu render được dùng. Lượt r sửa harness bằng appearance storage rồi vẫn dùng Start thật (`canonical-controls.json`, `canonical-ready-controls.json`). Không chọn lại cùng protocol cho đến khi xanh.

Resource digest ở đây là SHA-256 của danh sách descriptor allocation còn sống đã sort (kind/target/bytes/texture levels+storage/renderbuffer storage), bỏ ID/stack/owner. Nó kiểm count/kích thước allocation và byte-identical JSON canonical, không phải hash payload GPU buffer. Program key và pixel được so riêng.

## Context restore và bàn giao GFX2FIXd

T3 full-look: base trả restore ok nhưng có một asynchronous pageerror qua packed shadow/cache khi Three nhận attribute.array=null. Nhánh cuối restore ok, **0 pageerror**. Test mới thay source.geometry sau khi geometry cũ đã release array, yêu cầu proxy dùng CPU buffer mới và static cascade refresh mà không cần teleport; cũng kiểm cache không dispose source geometry. Test này đỏ đúng assertion trên base ghim (`E/red-pinned-base.log`), xanh sau sửa.

T1 full-look: base và nhánh đều restore fail với hai pageerror cùng stack. First owner fault ở `js/gfx/kits/runtime.js:73`: `s?.legacyBuffers.get(buffer)` khi session OFF có object s nhưng không có legacyBuffers. Listener `citygen.js:933/2266` dừng trước khi thay CPU geometry; lỗi kế tiếp tại Three createBuffer đọc byteLength của null. Probe ghi 357 null source attributes trên 51 fab_main meshes. Layout T1 dùng contact, không có mapped packed cascade; không quy lỗi đầu tiên này cho sampler lá.

Task mục 3 cho phép sửa **hoặc bàn giao GFX2FIXd với failing test**. Đã sửa owner packed-depth trong phạm vi này và để lỗi kits ở bàn giao cụ thể:

```sh
timeout 60s node --test E/GFX2FIXd_restore_handoff.repro.mjs
timeout 60s node --import ./tests/net/register.mjs --test E/GFX2FIXd_restore_handoff.repro.mjs
timeout 3600s node E/probe.mjs mode=look profiles=T1 scenes=C2 conds=main restore=1 out=E/evidence/fresh-t1-restore
```

Trong lệnh trên thay `E` bằng đường dẫn bằng chứng đầy đủ. Test tối thiểu tự nạp register ở statement đầu, prepareKits với flag OFF rồi đòi kitsLegacyGeometry không throw; đỏ cùng lỗi trên base/current/plain/preload (`restore-handoff-{base,current,preload}.log`). Giữ test expected-red bên ngoài cây CI, không commit một test cố ý fail. Report GPU `early-base-restore`, `base-restore`, `final-restore` chứa stack và snapshot. Restore cây riêng không được dùng làm chứng nhận restore toàn scene.

## Sky 17:20

Flecks vàng/trắng đã có trên base, source `js/gfx/sky/sky2.js` không đổi. Native C1 17:20 đọc thật `uNight=0`, `uSunUp=1`, cloudEnabled=1, cloudShape=[.25,.6,.05,0], cloudProjection=[1400,6000,0,0]. Shader star chỉ chạy khi uNight>.02. Tắt cloudEnabled trong diagnostic làm flecks biến mất; đã xem cặp PNG trong `E/evidence/sky-diagnostic`. Đây là cloud/sun-rim được tác giả dựng, không phải sao rơi vào ban ngày. `docs/XB4a_SKY.md` mô tả cloud coverage/softness/silver rim/high veil; chưa tìm thấy phê duyệt owner cho mật độ flecks cụ thể. Ảnh normal dùng composer, cloud-off render trực tiếp, nên cặp này chỉ chứng minh cơ chế sky, không phải strict colour comparison. Không sửa look sky; việc chốt art density thuộc GFX2FIXc/d.

## Kiểm thử

- Hai test mới plain Node: **2/2 đạt** (`focused-final-plain.log`). Cả hai tự nạp register đầu tiên và chỉ import module repo sau đó.
- Gate focused có preload: **36/36 đạt**; bao batch, restore, vegetation cũ, shadow cache, GBFX late và XB6 identity (`focused-final-preload.log`).
- Ba test thêm do selection plan cuối: **24/24 đạt** (`selector-delta.log`).
- Regression real-tree GPU trên source frozen: **1/1 đạt, đủ bốn native cases** (packed T3/T2, native-shadow T3, contact T1), gồm draw colour, canopy ID, LOD transitions và restore (`draw-final.log`, `E/gates-final/`).
- Brand gate exit 0, 0 content hits (`brand-final.log`); water BFS cả năm điểm reachable với output riêng `E/diag` (`waterbfs-scoped.log`). `git diff --check` sạch.

Selector bắt buộc:

```sh
timeout 10800s node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 543575cd42376640ff2a4e1f3ffad3c11b5cb80b --run --concurrency 1
```

Footer nguyên văn (`E/test-select.log`, exit 1):

```text
TEST_SELECT pass=7182 fail=31 files=615 ms=6362868 skip=31
```

Selection ban đầu 616/1818, `full=no`; kế hoạch cuối **619/1818, full=false** (`selection-at-final.json`), ba tệp bổ sung đã chạy 24/24 như trên. Raw run chạy 615 tệp sau một Darwin skip; cộng ba tệp bổ sung bao phủ 618 tệp thực chạy của kế hoạch cuối, còn watchdog được skip theo host. Không chạy full suite. Đã chấp nhận Mac-wide slot wait 986.653 ms; `TEST_SELECT_DARWIN_SKIP` watchdog là base/env, CI Linux chạy lại. Hai browser test NXJc/NXJcc được chạy headless theo selector; lượt đầu timeout gpulock trước launch khi trùng capture. Rerun serial headless **current 2/2, base 2/2 đạt** (`nxjc-{current,base}.log`, `browser-controls.json`). Không coi slot wait là lỗi deliverable.

Raw selector có hai assertion XB6 cũ đã sửa theo ngoại lệ được giao và focused rerun xanh; vẫn giữ nguyên failure count lịch sử. **26 ca khớp base** được đối chiếu cùng assertion/root cause; `E/failure-comparison.json` và log base/current giữ chi tiết. Đã xác nhận E10 ungated inputs có sẵn, XB5bSL có cùng digest actual/expected, NX86 thiếu Linux prctl, I1e thiếu /proc, NX07/NX75 supervisor chỉ hỗ trợ Linux và NX76 thiếu `/opt/box/game-shot.mjs`. Server `i1a_economy.test.js:50` fail mkdtemp `/work/i1a-restart-XXXXXX`, `i1e_internal.test.js:24` fail đọc `/proc/self/task/<PID>/children`; cả hai khớp base (`i1-server-base.log`). Ba ca Pages tái hiện trên base: 44 dòng nguyên nhân của source-context/signage và missing docs/gfx/sampler_budget.json giống nhau; dry-run deploy dùng stub và fail trước login vì cùng plan errors (`pages-base-comparison.json`). Chỉ nhận những ca selector thực sự đỏ đã tái hiện trên base, không nhận toàn bộ tệp identical khi có ca base khác kết quả.

Ca còn lại `server/test/nx93_boot.test.js` là native V8 fatal **Check failed: end > addr.**, stack ThreadIsolation/UnregisterWasmAllocation khi PGlite giải phóng WASM; bốn assertion đầu đã đạt trước crash. Rerun riêng **current 5/5, base 5/5 đạt** (`nx93-current.log`, `nx93-base-provisioned.log`), nên ghi là runtime crash đã qua rerun, **không** nhận đã tái hiện giống trên base. Lượt baseline đầu thiếu jose không được dùng làm đối chứng; chỉ nối bản archive với cùng server/node_modules đã cài sẵn của worktree rồi chạy lại, không download/install. Raw 31 lỗi = 26 base/base-env + 2 oracle đã sửa + 2 lịch chờ GPU đã qua headless rerun + 1 V8 crash đã qua standalone rerun. Không còn ca chưa phân loại hoặc lỗi deliverable chưa xử lý. `E/final-audit.json` kiểm lại source frozen, 48 tệp được bảo vệ, mask 18/18, cả bốn census, OFF A/A và mọi resolution của selector: đạt.

## Test oracles updated

Ngoại lệ user ngày 14/11 cho phép cập nhật tối thiểu oracle pin đúng hành vi cũ mà task bắt đổi. Quyết định được viện dẫn: task mục 1 yêu cầu **“batch/merge draws, cap shadow-pass instances”**, đồng thời không giấu cây/không cắt radius. Tệp duy nhất: `tests/gfx_veg_trees.test.mjs`:

| Dòng cuối | Trước | Sau | Lý do |
| --- | --- | --- | --- |
| 8 | mọi tên trees_ | tên trees_ và isInstancedMesh | So đầy đủ source kit cũ, không nhầm batch submission mới với source có attribute riêng. |
| 10 | delta mesh và gfxSys=veg đều 2 | đều 3 | Hai owner understory cũ cộng một batch root; không bớt kiểm source. |
| 11 | chưa có batch | đòi đúng một trees_near_batch | Pin rõ owner submission mới. |
| 54 | season loop qua mọi tên trees_ | loop qua source isInstancedMesh | Giữ mọi kiểm aSeason/aInst và WebGL2 attribute limit của source; data texture/roster batch được test mới kiểm riêng. |

Không xóa test, không đổi assertion của tính năng khác, không nới budget/shader identity. Hai ca XB6 liên quan đạt lại trong gate 36/36.

## Incidental

Không có census/registry/snapshot fixture incidental ngoài phạm vi. Các oracle nêu trên là thay đổi có chủ đích và được liệt kê riêng.

## Tự kiểm phạm vi và giới hạn

- `E/protected-final.json`: 48 tệp BUDGET, leaf_light, Activities, Board và fishing/kite trùng SHA-256 với base. Giữ nguyên ba tab “Đời sống phố / Câu cá & diều / Bàn cờ”, Board host API v1 và hold split. Không có sink UI text mới.
- Chỉ làm tại worktree và output riêng; không push/deploy/release, không download/install/API trả phí, không đọc auth home hoặc secrets, không sudo, không child agent. Không sửa tools/source_text_context, pre_c2c_content hay build_pages.
- Có một sai lệch thao tác đã báo: lượt waterbfs tùy chọn đầu tiên dùng debug directory mặc định và ghi water_debug.png vào tmp dùng chung. Đã chạy lại với HPW_DEBUG_DIR=E/diag. Không xóa/touch tệp tmp chung vì không biết trước đó có thuộc job khác hay không; không có thay đổi source do sai lệch này.
- Fixture I1e của selector/base được dọn chỉ bằng exact PID sau khi xác minh live ancestry về launcher riêng và cwd trong worktree/E; không kill theo tên/cổng. Bằng chứng `selector-process-audit.json`, `selector-fixture-cleanup.json`, `i1e-base-fixture-cleanup.json`. Không chạy helper NX34b có thao tác theo command matching.
- T1 whole-scene restore vẫn là bàn giao owner với test đỏ; art approval mật độ flecks sky vẫn mở. Không nhận branch toàn bộ xanh hoặc GPU performance tổng scene.

STATUS: GO
