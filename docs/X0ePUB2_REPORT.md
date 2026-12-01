# X0ePUB2 — texture công bố đi tới vật liệu đang vẽ

Ngày 07/11/2026. Phạm vi hộp CPU theo BOX LANE NOTE; không push hoặc release. Mã sửa tại `e500b0b`; bằng chứng gốc và các PNG nằm trong `/work/evidence/x0epub2/`.

## Baseline và hợp đồng giữ lại

- Snapshot noibo trong hộp: `879d181`. Hai patch đính kèm được áp theo thứ tự và commit riêng `66eb7b3` — `áp X0ePUB + X0ePUBF`.
- Hai lệnh `git apply --3way` nguyên bản thiếu ancestor blob và không khớp ngữ cảnh KNOWLEDGE. Lần lỗi không áp nửa chừng runtime; retry dùng đúng các section còn lại và đưa nguyên văn ghi chú vào KNOWLEDGE hiện tại. Log: `patch-1.log`, `patch-1-retry.log`, `patch-2.log`.
- Giữ subset **165 row / 470 file**, manifest SHA-256 `8bbb8e013d9255f7c796a26c29129540b6a8488c0697af8f4d0dc4496cd5aef7`, ASSETS_SHA **`50c4ff4912ca9628497000cc06d615891e62acff`**.
- `contracts.json` đối chiếu 11 tệp với `66eb7b3`: manifest, catalogue, residency, budget, format, token/pool/chunk/shader, mapping và pin đều byte-identical. Không đổi capacity, mip policy, format, program key hay cap.
- Đã đọc primer, CLAUDE, KNOWLEDGE, review `X0ePUBF-REJECT.md` đính kèm, X0e/XB3/XB9 docs và báo cáo PUB. Đường Windows của task X0ePUB gốc không có trong hộp; không có báo cáo F độc lập, phần F nằm cuối `docs/X0ePUB_REPORT.md`. Không tự dựng tài liệu còn thiếu.
- Hai cây gfx KTX2 đính kèm chỉ được chép vào thư mục asset bị ignore để QA phục vụ. `asset-bytes.json`: **470/470** khớp byte/SHA-256 manifest. Không commit asset hoặc nội dung thư viện phụ thuộc.

## Sửa receiver và kiểm thử hồi quy

`js/gfx/materials/library.js` dùng normal function và `compile.call(this, shader, ...args)`. Đoạn chèn `fog_vertex` của F giữ nguyên. Accessor XB4 đọc `stateFor(this)` nên hook đã lấy ra từ getter vẫn cần receiver của invocation, cả khi clone warm-up mượn hook.

`tests/gfx_x0epub2_compile.test.mjs` cài **`installMaterialPatches` thật**, T3 và T1 (T1 bật opaque sharing), rồi gọi `material.onBeforeCompile.call(material, shader, renderer)`. Kiểm receiver, renderer được chuyển tiếp, patch XB4 chạy một lần, uniforms/key/đoạn tint và clone mượn hook. `compile-red.tap`: hai ca đều ném lỗi `stateFor(undefined)` trên `66eb7b3`. `compile-green.tap`: **2/2 đạt** sau sửa.

Audit toàn `js/gfx/**` bằng `rg` (lưu `wrapper-audit.txt`): road, ground, water và tree-season chuyển tiếp bằng `prev.call(mat, ...)`; actor look dùng `before.call(this, ...)`; accessor/renderer/composer XB4 dùng call/apply. Các hook tạo shader mới không gọi hook đã tách receiver. Không thấy bare detached invocation khác thuộc cùng lỗi; không sửa các wrapper có owner được bắt giữ có chủ ý.

## Consumer và lý do chọn row

Chỉ `lm/index.js` và `weather/puddles.js` gọi `library.acquire` hiện tại. Trước sửa, mapping của các địa danh được convert chọn duy nhất **`XD5/wall_plaster_white_c`**, tuổi mặc định `{value:0.5, provisional:true}`; row này không thuộc subset công bố. Puddles đòi các UID `XD6/puddle_mask_road/paver/scatter`, đều không được công bố, nên tiếp tục fallback procedural. Công bố file và cấp phát pool chưa tạo ra người tiêu thụ texture.

Theo `docs/gfx/XB9_LANDMARKS.md`, chỉ bucket vữa đã audit UV được chuyển sang XB3; tint của lớp khác chưa được duyệt. Theo X0e, có trong catalogue không đồng nghĩa đã publish. XB3 yêu cầu cùng pool, metre UV, ratio tint và reserve capacity riêng cho consumer ngoài kit. Vì vậy consumer nhỏ nhất ở đây là **đường chuyển vật liệu vữa địa danh đã có**, giữ vertex paint/canyon AO/metre UV của XB9.

`landmarkRows(mapping, catalog, texManifest)` bổ sung lựa chọn publication-aware cho **family có tuổi provisional** khi biến thể tuổi mặc định chưa có art. Chọn biến thể đã công bố gần nhất trong cùng family, đòi đủ albedo/NRAO FULL+LITE và khớp token/kind/renderClass/kích thước/lite/hero/tileM/tiling/alphaMeaning/tint. Với subset hiện hành, `_c` được thay bằng **`XD5/wall_plaster_white_a`**. Đây là dùng art vữa trung tính đã được duyệt cho tuổi còn provisional; chưa có art thời tiết hóa `_c` để hiển thị. Không thay tuổi hay cho vữa đóng vai đá/gỗ/mái.

Tuổi authored, rule chỉ định row, biến thể được yêu cầu đã publish, manifest absent/null/empty hoặc thiếu bất cứ twin nào đều giữ lựa chọn cũ. `lm/index.js` và shared library cùng dùng manifest khi chọn row/reserve; cùng một lease/slot/pool. Test consumer chứng minh capacity và poolPlan không đổi ở **5 profile × 2 capability sets**, cùng các nhánh fallback/authored. Đình Hàng Kênh và các bucket bị XB9 loại vẫn theo mapping cũ.

## Phương pháp capture CPU

Công cụ hộp `/opt/box/game-shot.mjs` được dùng trước; boot và hai GET KTX2 đạt, nhưng lần đầu có hai 404 tiếng chuông xe đạp thiếu trong gói lite. Giữ nguyên log/ảnh ở `shots/candidate-T1-first/`, không tính là lượt 0 console.error.

Loạt golden dùng `capture.mjs`/`capture-matrix.mjs` ngoài repo: Chromium 156, SwiftShader, một Chrome mỗi lần, `--no-sandbox`, service worker block, 640×360 DPR1; ép `qaTier=3` và `qaTier=1`, `?gfx2=1`. Giữ nguyên **8 walk camera C1–C8** từ golden JSON; điều kiện đối chiếu là 10:00/21:00, clear, 2026-10-04, seed 314159, golden virtual clock và settle gate ít nhất sáu frame. Tắt MSAA ở cả before/after; mute bằng saved setting `hp.audio.v1`, không lọc console.error. T3 dùng KTX2 FULL thật; GLB FULL thiếu trong gói hộp được server phục vụ bằng twin lite có sẵn, ghi từng fallback trong manifest.

Boot mặc định CITYX tắt. Lần thử đầu giữ `cityx=1` của golden JSON, có 16/16 ảnh settled, hai GET, 0 pageerror nhưng một shader console.error tại C6: `fabric_mat`, trùng `gfx4h_opaque`. Lưu nguyên `golden/candidate-T1-cityx1/`. `cityx-repro.mjs` dùng chain clone/hook thật, tái hiện **hai khai báo** ở cả `879d181` và candidate (`cityx-repro-base.log`, `cityx-repro-candidate.log`), không cần library XB3. Đường CITYX clone có owner chuyển sang material khác trong `cityx_materials.js`/`cityx_handoff.js` (ngoài phạm vi consumer này). Loạt chính đặt **cityx=0 ở cả hai bản**, không đổi camera hoặc `gfx2=1`; không nhận lượt CITYX lỗi là đạt.

Ảnh **before** phục vụ hai file chọn row từ `66eb7b3`, cùng receiver hotfix cần thiết để boot. Không gọi bản F nguyên gốc là boot được. Candidate dùng code `e500b0b`. QA server bổ sung tap read-only vào `acquire`, lease, table noTex, material `onBeforeRender` của main camera; cùng tap cho hai bản. Mọi source overlay/hash và bản runner được lưu trong manifest/thư mục lượt.

Máy chủ ghi **mọi GET `.ktx2`** khi response kết thúc vào `ktx2-server-get.jsonl`; không dùng Resource Timing để đếm KTX2. UID/map/variant được đối chiếu lại bằng path manifest. GET chỉ xảy ra lúc acquire/boot; các pose sau dùng chung lease/cache nên không đòi GET lặp từng ảnh.

TIER 1 chính: **16/16 ảnh settled, 0 pageerror, 0 console.error, 0 HTTP error**, 2 GET KTX2 LITE 200: albedo **67.734 byte**, NRAO **180.032 byte**, cùng UID `XD5/wall_plaster_white_a`. `golden/candidate-T1/manifest.json` ghi acquire duy nhất từ lm, layer 0 `albedo:256x256`, `noTex=0`, hai CompressedArrayTexture 256×256×73, đủ 9 mip và không còn pending upload. Before T1: 16/16 settled, 0 lỗi, acquire `_c`/`noTex=2`/0 GET.

Kiểm chứng cùng phiên C1: `C1_texture_actual.png` so với `C1_texture_token_control.png` (chỉ tạm chuyển table noTex=2) khác **8.737 pixel, max delta 52**, bbox x298/y89/w171/h95 trên mặt Nhà hát. Phục hồi cờ gốc tạo `C1_texture_restored.png` **pixel-identical** với actual. Đây là bằng chứng sampling tác động tới framebuffer, ngoài GET và slot binding; không coi số cache source `tex.count` là tiêu chí vì source đã dispose sau upload. TIER 3 chính: **16/16 ảnh settled, 0 pageerror, 0 console.error, 0 HTTP error, 0 requestfailed**, 2 GET KTX2 FULL 200: albedo **208.769 byte**, NRAO **865.513 byte**, cùng UID `_a`; layer 0 `albedo:512x512`, `noTex=0`, hai CompressedArrayTexture 512×512×65, 10 mip, pending upload 0. C1 cùng phiên actual→token khác **7.292 pixel, max delta 27**, bbox x299/y90/w169/h93; restore **0 pixel khác**. Before T3: **16/16 settled, 0 pageerror/console.error, 0 GET**, một lease `_c`/`noTex=2` trong cùng pool. Hai lượt before mỗi lượt có một `ERR_ABORTED` GLB (T1 Lê Chân; T3 N1_body_male), được giữ trong manifest; không có HTTP error. Candidate T1 cũng có 0 requestfailed.

Danh sách GET phía server (chỉ một row được acquire ở cả hai TIER):

| TIER | UID | GET albedo | GET NRAO | Trạng thái |
|---|---|---|---|---|
| 1 | `XD5/wall_plaster_white_a` | `assets_lite/gfx/tex/xd5/wall_plaster_white_a.albedo.ktx2` | `assets_lite/gfx/tex/xd5/wall_plaster_white_a.nrao.ktx2` | 200 / 200 |
| 3 | `XD5/wall_plaster_white_a` | `assets/gfx/tex/xd5/wall_plaster_white_a.albedo.ktx2` | `assets/gfx/tex/xd5/wall_plaster_white_a.nrao.ktx2` | 200 / 200 |

Stack acquire trong manifest trỏ tới `lm/index.js:39`. Cùng một lease phục vụ 11 nhóm địa danh, không có acquire puddle ở clear weather. Bảng sau ghi số material submissions ở main camera và **pixel khác / max delta**, theo before→candidate; submission không chứng minh một fragment còn nhìn thấy sau occlusion.

| Pose | Submissions | T1 10:00 | T1 21:00 | T3 10:00 | T3 21:00 |
|---|---:|---:|---:|---:|---:|
| C1 | 5 | 8735 / 53 | 8839 / 25 | 7292 / 27 | 7292 / 20 |
| C2 | 1 | 0 / 0 | 0 / 0 | 0 / 0 | 1280 / 3 |
| C3 | 8 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| C4 | 9 | 117 / 6 | 119 / 11 | 75 / 5 | 75 / 6 |
| C5 | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| C6 | 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| C7 | 4 | 9035 / 115 | 8901 / 30 | 11092 / 27 | 10930 / 28 |
| C8 | 3 | 0 / 0 | 0 / 0 | 1 / 24 | 1 / 3 |

Camera và condition state của cả **32 cặp** giống nhau. C1 cho bằng chứng texture trực tiếp và có phép thử restore kiểm soát; C7 thấy thay đổi ở dãy vữa. C4 chỉ thay đổi vài pixel trên mặt đứng xa. C5/C6 không submit vữa; các nhóm C2/C3/C8 có thể xa hoặc bị che. Delta C2 T3 ban đêm nằm sát foreground và C8 chỉ một pixel; không gán mọi sai khác ảnh cho texture hay tự đặt tolerance để gọi là identical. `on-summary.json` lưu bbox/raw counts.

## Ảnh đối chiếu và flag-off

`comparison.json` và gallery **`/work/evidence/x0epub2/index.html`** chứa **32 cặp PNG lossless** trong `pairs/T<tier>_C<pose>_<1000|2100>_walk.png`, mỗi ảnh 1280×360: before bên trái, candidate bên phải. PNG riêng 640×360 và SHA-256 nằm trong `golden/<before|candidate>-T<1|3>/manifest.json`. Đã xem trực tiếp đủ C1–C8 (C1/C7 cả ngày/đêm, C2/C6 đêm, C3/C4/C5/C8 ngày); thay đổi C1/C7 ở mặt vữa, không có ảnh trống. Không đưa ảnh CPU nhỏ thành phán quyết chất lượng mỹ thuật/GPU thật.

Flag-off ở cả T1/T3 dùng noibo `879d181` với **duy nhất ASSETS_SHA** chuẩn hóa từ `7e488f9fb56ce25704c1598d50683d8f0e1cac23` sang pin mới; assertion đảm bảo `assets.js` khi chuẩn hóa byte-identical với candidate. Các file shared/lm/library phục vụ từ noibo, các khác không đổi. **549 path text mỗi TIER có cùng SHA-256**, không nhập các module vật liệu đã sửa, không GET `content/gfx/textures.json` hoặc KTX2. Ảnh **C1 10:00 và 21:00 ở cả T1/T3 trùng từng pixel**, camera/condition giống nhau; 0 pageerror/console.error/HTTP error ở cả hai lượt. Cùng **96/96 program key ở T1, 226/226 ở T3** và multiplicity; thứ tự compile bất đồng bộ khác nhau (`programKeysEqual=false`, `programKeyMultisetEqual=true`), không bỏ hoặc chuẩn hóa nội dung key. Candidate-off T3 có một GLB `ERR_ABORTED` được giữ trong manifest, không che nó bằng kết quả source/pixel. Bằng chứng: `golden/<base|candidate>-off-T<1|3>/`, `flagoff-comparison.json` (identity cả hai TIER), `comparison.json`, `flag-off-programs.json`. T1 không có requestfailed ở cả hai lượt. Đây là identity của boot/camera đã chụp; không nhận đã quét mọi trạng thái gameplay.

## Pool và budget: phương pháp đếm

- **Potential usable pair**: một phần tử `library.info().pools` có `capacity>0 && !fallback`, kể cả mask chưa allocate. Đây là nghĩa số `usablePools` 9 ở T3 / 8 ở T1 của F.
- **Live pair**: `allocated:true`; cặp màu có thể đi kèm NRAO, vẫn là một pair. Đếm riêng live nonfallback và tất cả live.
- **Occupied pair**: pair có slot refs dương, không phải mọi pool đã reserve/cấp phát.
- **Physical arrays**: `stats().pools` gồm màu và NRAO riêng; table không phải array pool, token-mask reserve được tính byte trong pool. `maskArray()` khởi tạo mask lazy; warm có thể thêm decal fallback. Vì thế các mẫu số/tử số khác nhau không đo cùng đại lượng.

Runtime sau warm/acquire ghi cùng số trước/sau consumer:

| TIER | Potential usable pairs | Live pairs | Live nonfallback | Physical arrays | Occupied pair | Allocation model MiB / cap |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 8 | 7 | 7 | 11 | 1 | 15.758698 / 48 |
| 3 | 9 | 9 | 8 | 14 | 1 | 162.628998 / 384 |

T3 live có một pair token fallback; mask usable được reserve nhưng chưa allocate. Hai map của một màu được đếm riêng trong physical arrays. Điều này giải thích vì sao usable 9 không bằng live nonfallback 8 hay physical 14. Các số này là byte do API tính từ allocation, không phải đo resident GPU hoặc hiệu năng.

`pool-counts.json` chạy createMaterialLibrary thật với capacity hiện hành và capability mock, không load/đo GPU. Trước/sau lựa chọn row capacity-identical ở cả mười cấu hình; tất cả fit cap. Bảng dưới tính cả mask lazy, chưa có batch table phát sinh trong cảnh:

| Profile | Cap MiB | Desktop model MiB | Phone model MiB |
|---|---:|---:|---:|
| T3 | 384 | 164.297638 | 131.711220 |
| T2 | 256 | 105.628815 | 87.709114 |
| T2M | 96 | 41.110138 | 32.961220 |
| T1 | 48 | 16.177338 | 12.652138 |
| T0 | 16 | 5.700241 | 3.188622 |

Các số lịch sử trong PUB/F đến từ snapshot khác. Đây là phép tính với catalogue/residency của noibo trong hộp; không thay residency hoặc nhận đã tái sinh full-city used bound. Số byte/frametime thực GPU không được chấm trong lane CPU; host cần Gate B/A22 sau.

## Kiểm thử và giới hạn môi trường

`/work/attach/primer/test_select.mjs` không có. Chạy fallback:

```sh
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx*.test.mjs
```

**768 test: 754 đạt, 3 lỗi, 11 skip, 0 cancelled** (`gfx-suite.tap`). Cả bốn ca X0ePUB2 và mười ca fallback F đạt. Ba lỗi nền được chạy lại trên archive `879d181`: camera fixture của `gfx_capture_gate`, static shader audit của `gfx_patch_audit`, root-Git consumer allowlist của `gfx_xb2a_provides`. Archive không có Git tự skip nhánh consumer; lượt `base-failures-git.log` cung cấp metadata Git read-only để thực hiện đúng nhánh, tái hiện cả ba lỗi (**13 đạt/3 lỗi**). Không sửa/ẩn test nền.

- `node tools/waterbfs.mjs`: exit 0; năm tuyến nước tới được (`waterbfs.log`).
- `node tools/check_assets.mjs`: exit 1 vì pin `50c4ff49…` không có Git object trong hộp (`check-assets.log`). Kiểm hash vật lý 470/470 bổ sung không thay được gate storage Git/full GLB trên host. Không fetch hay dựng lịch sử asset giả.
- `node tools/diag.mjs`: chạy đúng entry tool bằng preload Linux ngoài repo (`diag-linux.mjs`), thêm `--swiftshader`, 640×360, SW block, chọn nhân vật/solo; không sửa launcher hay diagnostic. Cả T1/T3 đều **exit 1 chỉ vì thiếu `audit/herokit_keep_v1.json` trong HEAD**, cùng lỗi môi trường primer đã nêu. Các điều kiện thực thể/độ cao thuyền, giao thông và JS mà diagnostic kiểm đều không báo lỗi: T1 74 xe/10 walkers; T3 132 xe/18 walkers. Raw T3 có `parkHit=1` (ví dụ -141,98); tool không đưa trường này vào gate và log vẫn giữ nguyên. Cả hai lượt 0 pageerror/console.error; runtime diagnostic của main capture cũng có `diag=[]`, NPC invalid rỗng/overCap=false. Command/URL params đầy đủ tại `diag-results.json`, log `diag-T1.log`/`diag-T3.log`. Không dùng thời gian boot hoặc CPU frame để kết luận perf.
- Host GPU thật, chất lượng màu/perf, GLB FULL thật và storage-pin gate chưa được chứng minh bởi CPU box. Không miễn gate X0e RGBA45, alpha/cutout, provenance hoặc release.

## Kết luận bàn giao

Sửa HIGH đã có test đỏ→xanh với accessor XB4 thật. MEDIUM đã có consumer đúng lớp vữa, GET server >0 ở T1/T3 và phép thử pixel cùng phiên, đủ 32 cặp golden camera/ngày/đêm và flag-off C1 identical. Các thay đổi riêng PUB2 chỉ gồm ba file runtime cần thiết, hai test, báo cáo này và ghi chú KNOWLEDGE; pin/subset/pool/cap giữ nguyên. Không có tiến trình Chrome/server QA còn chạy sau capture/diag; không push/release.

Chưa thể nhận toàn bộ gate xanh: `check_assets` thiếu Git object pin; `diag` thiếu keep audit cam kết; ba test nền vẫn đỏ như noibo. Lượt golden với `cityx=1` cũng còn lỗi shader nền đã tái hiện; bộ CPU 0-error dùng CITYX mặc định tắt nên không thay thế được tour CITYX đó. Không dựng dữ liệu audit/asset-history giả hoặc mở rộng sửa CITYX ngoài phạm vi. Host cần bổ sung pin/audit thật, giải quyết các gate nền và chạy Gate B/A22 GPU sau theo lane note. Đây là kết quả hoàn tất phần sửa và kiểm chứng có thể làm trong hộp, không phải phán quyết release.

STATUS: NO-GO: check_assets/diag thiếu Git object pin và audit herokit; golden CITYX=1 còn lỗi shader nền
