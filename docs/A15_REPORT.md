# A15 — phản chiếu nước đêm và mép cỏ

Bản gốc trong hộp là `ced85a0`, snapshot nhánh `noibo` do điều phối cung cấp. Hộp chỉ có ref `main`: lệnh `git diff --stat noibo` thất bại vì thiếu ref, bằng chứng ở `a15/logs/noibo-ref.log`. So phạm vi với `ced85a0` chỉ có năm tệp được phép. Commit mốc 45 phút: `7a1adff`.

## Nước

`js/water.js` nướng một dải đèn RGBA tuyến tính 256×16 (16 KiB), dùng sodium `#ffd59a` của daynight và trắng dịu `#bddfed` của night_parks. Phân bố tất định, blur ngang 1–2–3–2–1, quấn azimuth liền và tắt mềm theo độ cao phản xạ. Normal PBR hiện có bẻ dải sáng thành vệt; không thêm lần đọc normal, đồng hồ hay noise theo khung. Gain 0,18 ở TIER 1–3, 0,14 ở TIER 0; cộng trước chunk emissive để nhận bù phơi sáng `HP_UNLIT_K` chung của đèn phố. Không có PMREM đêm thứ hai, render target hoặc pass mới.

`NIGHT_U` là uniform dùng chung thực sự. Nhánh `uNight > 0` bỏ toàn bộ tính toán/mẫu đèn ban ngày. Vật liệu vẫn đục, màu phù sa và roughness 0,2 giữ nguyên. So ảnh chỉ đổi shader trên cùng hình học tại hồ và góc sông thoáng: **mọi pixel nước ROI bằng nhau ban ngày, cả TIER 1 và 3**; đêm xuất hiện vệt vàng/trắng dịu, không trắng cháy. Góc HVT nguyên bản bị trụ che, vì vậy thêm góc nhìn qua sông không có trụ.

Có một sửa độ chính xác hình học cần thiết: horizon mở plane nước tới **214.900×191.600 m nhưng chỉ có hai tam giác**. Trong Chromium/SwiftShader của hộp, nội suy vị trí/fog sai thành màu phẳng và có thể che nền vườn. Bằng chứng chẩn đoán trong `a15/shots/live-inspect/`: `native.png`, `fogdepth.png`, `subdiv.png`, `stable-fresh.png`. Lưới mới chỉ thêm đường chia tại x/z = −2048, −1024, 0, 1024, 2048 m; tối đa **72 tam giác / 49 đỉnh**, cùng mặt phẳng, cao độ, diện tích và affine UV. Không thêm mesh/draw. Thay geometry qua microtask sau render: không trộn VAO cũ với attribute mới; nhận diện lại khi horizon thay plane. Đây là sửa hình ảnh, không tối ưu theo thời gian CPU. Shader/màu ban ngày không đổi; hình ảnh ban ngày trong hộp được khôi phục từ lỗi plane này.

## Cỏ và bó vỉa

Base thực tế có raster landuse cùng các slab `garden_lawn` cao 12 cm và `garden_paths` phía trên. Chỉ đổi shader raster sẽ bị các slab che. Hook trong `makeGroundSystem.material().onBeforeRender` chạy một lần sau freezeStatic, tìm vật liệu cỏ chu kỳ UV 4 m / lát 2,4 m tại cao độ có sẵn. Không thay quy tắc đặt vườn, dữ liệu hoặc `luCompose` của J5.

Biên lấy từ các tam giác cap thực. Hàn chỗ quad đường lát chồng 2 cm, bỏ cạnh chung/cạnh trong giao lối đi, nối đoạn thẳng. Ba thuộc tính đoạn biên gần tam giác cung cấp khoảng cách phía trong polygon; chỉ chia cạnh dài nhất ở nơi ba đoạn chưa đủ. Shader lấy min khoảng cách bình phương rồi một sqrt; `fwidth` giữ viền ổn định khi xa. Cỏ chuyển mềm **0,75 m**, dải đá **0,18 m** dùng cùng geometry/Lambert; cao độ slab giữ nguyên. Cỏ bớt bão hòa 12%, palette công viên nền đổi nhẹ `[92,118,58] → [94,115,66]`. Không có transparent pass hoặc shader discard mới.

TIER 1: 17 mesh, 17.844 → 18.465 đỉnh. TIER 3: 11 mesh, 17.850 → 18.471 đỉnh. Cả hai tăng **207 tam giác**, giữ nguyên số mesh/material/draw. Thuộc tính thêm khoảng 866 KiB toàn bộ vườn. Không thêm texture/read cho cỏ. Các mesh cỏ trang trí khác đã bake chung với công trình hoặc bồn cây riêng không bị nhận diện theo màu để sửa nhầm.

## Chi phí và kiểm thử

`a15/cost-proxies.json` ghi proxy từ nguồn và hình học thực. Đây không phải ISA hay số đo mili giây:

| Phần | Texture read thêm/pixel | ALU scalar ước tính | Hình học / draw |
|---|---:|---:|---|
| Nước ban ngày | 0 | nhánh uniform | plane thêm tối đa 70 tam giác, 0 draw |
| Nước ban đêm | 1 | khoảng 100–120; 1 atan, 2 chuẩn hóa vector | atlas 16 KiB, 0 pass |
| Mép cỏ/lát | 0 | khoảng 100–120; 3 phép chiếu đoạn, 1 sqrt, fwidth | thêm 207 tam giác toàn thành phố, 0 draw |

Số draw toàn cảnh trước/sau giữ nguyên ở cả 20 góc chính. Ví dụ TIER 1: hồ ngày 183/183, đêm 187/187; công viên ngày 487/487, đêm 494/494. TIER 3: hồ ngày 189/189, đêm 191/191; công viên ngày 407/407, đêm 418/418. Chênh tam giác snapshot 70–74 gồm 70 của nước và vài tam giác nhãn cập nhật bất đồng bộ; 207 tam giác cỏ tính trực tiếp từ geometry trước/sau, không suy từ tổng cảnh.

**Mục tiêu +0,3 ms TIER 1 chưa phải số đo được chứng nhận. A22 cần đo trên GPU host.** Không dùng FPS/thời gian SwiftShader để suy hiệu năng.

- `node --test tests/a15_water_edges.test.mjs`: **14/14 đạt**. Kiểm ngân sách mẫu/gating, palette; polygon chữ nhật/lõm/đảo chiều/xiên; hàn đường lát; count/idempotence; plane giữ diện tích/UV/winding và thay geometry sau frame.
- `node tools/waterbfs.mjs`: **5/5 đạt**, log `a15/logs/waterbfs-final.log`.
- Lệnh toàn bộ suite yêu cầu: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Chỉ thêm `--test-reporter=tap` để lưu bằng chứng. Base: **1.377 test, 1.349 đạt, 16 lỗi, 12 skip**. Lượt cuối được chạy sau khi Chromium đóng; kết quả bên dưới được chốt từ TAP.
- Lượt giữa có thêm lỗi ngưỡng slice của `j13b_ai` khi chạy đồng thời Chromium CPU; không dùng lượt đó làm kết luận hồi quy. Log giữ ở `after-suite.tap`/`j13b-isolated.log`; lượt cuối cô lập ở `final-suite.tap`.

Các lỗi base có tên và bằng chứng đầy đủ trong `a15/logs/base-suite.tap`, `base-failures.txt`; không skip/sửa cổng để làm xanh:

| Tệp / ca | Số lỗi | Lý do base |
|---|---:|---|
| `a16a_facade`, `a2_npc4_textures` (resize), `a4_cde_art`, `ui3_brand` | 4 | Thiếu `sharp` |
| `a3_n1_shoes`: full/lite × Nam/Nữ | 4 | Thiếu các thư mục fixture A3 được yêu cầu |
| `a7_audio`: serializer byte-identical | 1 | Thiếu Git object `e5a50f2` |
| `act_compact`: state counts/coach keys | 1 | Thiếu Git object `74050a34` |
| `j5_fidelity` | 1 | Snapshot không có blob `audit/facade_fp.json` |
| `ld_invite`: transfer delta/provenance | 1 | Thiếu Git object `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` |
| `ld_queue_frontage`, `ld_queue_server` | 2 | Thiếu `ws` |
| `preship_fixset`: PostgreSQL rollback | 1 | Thiếu `@electric-sql/pglite` |
| `tour_overlay_policy`: reminder after ride | 1 | Test dùng đường Chrome Windows không có trong hộp |

Kết quả suite cuối khi Chromium đã đóng: **1.391 test, 1.363 đạt, 16 lỗi trùng tên base, 12 skip; 0 lỗi mới**. `a15/logs/test-comparison.json` đối chiếu đủ tên và số đếm với base (chỉ chuẩn hóa tiền tố `/work/repo/` của nhãn tệp vì lượt cuối dùng đường tuyệt đối, vẫn giữ tên thô); `final-suite.tap` là log đầy đủ.

## Ảnh, bằng chứng và A22

Công cụ `/opt/box/game-shot.mjs` được dùng trước, sau đó mở rộng **ngoài repo** bằng `a15/capture-matrix.mjs` để giữ quy trình vào game/kiểm lỗi của hộp, đặt camera đúng audit và render A/B cùng scene dừng rAF. 640×360, Chromium 156 / SwiftShader, chỉ một Chrome mỗi lúc. Camera chuẩn lấy từ `ref/world_shots.mjs`:

| View | Mắt `[x,z,gh+]` | Đích `[x,z,gh+]` |
|---|---|---|
| `water_lake` | `[-1022,304,5]` | `[-1022,340,0]` |
| `water_river_hvt` | `[70,-905,5]` | `[45,-1010,0]` |
| `water_river_clear` | `[140,-1110,5]` | `[150,-1400,0]` |
| `park_anbien_hb` | `[-127,142,1.7]` | hướng 2,2 rad, xa 40 m, `gh+3` |
| `grass_edge_close` | `[-155,146,2]` | `[-155,154,0]` |

FOV 62°, `qaTier=1|3`, `time=10|21`, `timefreeze=1`, `aq=0`. J4 đã đổi địa hình hồ nên cùng công thức camera có thể khác cao độ tuyệt đối so ảnh 31/10. JSON đầy đủ cho A22: `a15/a22-views.json`.

- Bộ chính `a15/shots/t{1,3}-{day,night}/`: **4/4 đạt, 20 view**, 0 pageerror, 0 request JS/GLB cùng origin hỏng, 0 GLB lần tải cuối lỗi. TIER 3 giữ shader/hậu kỳ thật nhưng 91 URL asset full thiếu được route tới lite sẵn có; không chứng nhận chất lượng asset full.
- Mỗi view có `*-after.png`, `*-before.png`; nước có thêm `*-base-shader.png` để so nguồn shader base trên **cùng plane đã sửa**. Ảnh native base giữ lỗi plane lớn của hộp, không dùng lỗi ấy để đánh giá riêng màu shader.
- Bộ `t{1,3}-{day,night}-grass/`: **4/4 đạt, 8 view, 0 lỗi JS/GLB**, cô lập mép cỏ: cả trước/sau dùng cùng plane nước đã sửa để nước lỗi không che vườn. Mọi thay đổi SDF/palette cỏ được bật/tắt trong cùng scene; không đổi camera/ánh sáng. Ảnh cận mới nhìn rõ mép đường, thay góc cận xa ban đầu.
- `quality/`: ảnh ghép trước/sau, reference/A15 cho ba camera có reference, crop **200% nearest-neighbour** giữ đúng răng cưa native. Trái là BEFORE/REF, phải A15. `a15/quality-metrics.json` ghi ROI và count; `a15/final-audit.json` xác nhận GO: 5 tệp đúng phạm vi, 0 lỗi mới, 8 lượt chụp đạt, 64 PNG đối chiếu, tổng bằng chứng khoảng 32 MiB / trần 50 MiB.

Tự phê bình: dải đèn là IBL xấp xỉ nên không khớp từng cửa sổ/cột đèn như phản xạ hình học; bờ bắc sông thưa nhà vẫn có vài vệt ánh sáng xa. Mép cỏ mềm rõ nhất ở ảnh cận, còn góc An Biên chuẩn bị bồn hoa tiền cảnh và cây che nhiều. Dải đá là chi tiết trên slab hiện có, không thêm hình khối/collision riêng. Cây/bồn hoa khác ảnh 31/10 thuộc base hiện tại, không tính là cải thiện của A15. Reduced-motion không có chuyển động mới: vệt đèn theo đúng normal nước trôi chậm sẵn có, không nhấp nháy/hash theo frame; TIER 0 giữ cùng dải với gain thấp hơn.

STATUS: GO

## A15F — vòng sửa duy nhất theo phản biện (04/11/2026)

Base vòng này là `83c9dc3`, snapshot `rv/A15 (= box/A15)` do điều phối cấp; các SHA và kết quả A15 ở trên là lịch sử lượt trước. Phạm vi A15F chỉ gồm `js/landuse.js`, `tests/a15_water_edges.test.mjs`, `KNOWLEDGE.md` và báo cáo này. `js/water.js` giữ nguyên byte.

**Sửa Finding 1:** bỏ hoàn toàn `grassTint` và phép fade 0,18–0,93 m trong nhánh `path`. Mặt lát chỉ nhận bó đá 18 cm với AA tại mép trong; ngoài bó, shader dùng đúng màu/texture gạch đầu vào. Không thêm phép khử bão hoà hoặc màu thay thế trên mặt lát. Nhánh slab cỏ vẫn có fade 0,75 m và mức giảm bão hoà 12% của A15.

Khoảng cách vẫn lấy từ ba `grassSegment2` tại **fragment**. Nửa bề rộng smoothstep bằng `fwidth(grassD)` (xấp xỉ một pixel màn hình); bỏ sàn cố định 0,015 m, chỉ giữ epsilon 0,0001 m tránh hai đầu trùng nhau. Đầu mút đoạn bằng nhau tại cả ba đỉnh của mỗi tam giác, không nội suy giữa các đoạn khác nhau. Trước sửa, tam giác không có đoạn trong `width + 0.25` nhận sentinel 1e6, dù AA khi nhìn xa có thể vượt bán kính này. A15F dùng bán kính ấy chỉ để quyết định chia tam giác và giữ các đoạn gần nhất trong slot còn trống. Không chia thêm tam giác, không thêm thuộc tính hoặc lượt vẽ.

Ảnh A/B được dựng từ hai nguồn A15/A15F trong cùng scene đã dừng rAF, cùng camera/ánh sáng và geometry gốc trước khi gắn thuộc tính. Dùng `/opt/box/game-shot.mjs` trước (`base-smoke` đạt), rồi bản mở rộng ngoài repo `a15/a15f/capture-pairs.mjs`; viewport 640×360, `time=10`, `qaTier=1|3`, `aq=0`, seed 314159. Ảnh `control` chỉ tắt hiệu ứng bó đá trên vật liệu lát, giữ slab cỏ A15F, để kiểm nguyên vân gạch. Camera `grass_edge_close` và `park_anbien_hb` giữ đúng bảng A15 ở trên.

TIER 1 giữ 17 mesh, 18.465 đỉnh; TIER 3 giữ 11 mesh, 18.471 đỉnh. Cả hai vẫn có ba thuộc tính đoạn `vec4`, 278 đoạn biên (36 cỏ + 242 lát), không thêm texture/sample/pass. Nhánh lát bớt một smoothstep và một phép mix RGB; chọn đoạn bổ sung là công việc CPU một lần khi dựng thuộc tính, không ở vòng frame. Mục tiêu GPU +0,3 ms tiếp tục do A22 đo trên host.

Bằng chứng đặt dưới `/work/evidence/a15/a15f/` và `/work/evidence/quality/a15f/`. Crop `t{1,3}_day__{grass_edge_close,park_anbien_hb}-before-after-200.png`: trái A15, phải A15F; phóng đúng 200% nearest-neighbour. Các ảnh `*-reference-after.png` đối chiếu góc An Biên với ảnh audit 31/10; góc cận mới không có reference gốc. `crops.json` ghi ROI và cách phóng.

**6/6 lượt chụp cuối đạt**: `shots/t{1,3}-day-final/` có A15/A15F/control cho hai góc mép cỏ; `shots/t{1,3}-day-water/` có hồ, HVT và góc sông thoáng ban ngày; `shots/t{1,3}-night/` có đủ năm góc lúc 21 h. Tổng 28 PNG native, 0 pageerror, 0 request JS/GLB cùng origin hỏng, 0 GLB lỗi lần tải cuối. Hồ/góc sông thoáng còn vệt đèn đêm của A15; góc HVT vẫn bị trụ che như audit. Mỗi lượt TIER 3 route 2–3 GLB full thiếu sang lite sẵn có; 4/6/8 console error HTTP của ba lượt TIER 3 được giữ nguyên trong summary (horizon/audio full không có trong gói lite), không phải lỗi shader. Không chứng nhận asset full từ hộp này. Camera/pano A22 giữ nguyên bảng phía trên.

Kết quả đối chứng pixel (`a15/a15f/quality-metrics.json`): trên 7.220 pixel nằm cách silhouette 7–25 hàng ảnh, A15 làm đổi 7.041 pixel TIER 1 / 7.001 pixel TIER 3 so vật liệu lát gốc; **A15F: 0 ở cả hai tier**. ROI lát `[130,250,380,70]` có 26.600 pixel: A15 đổi 1.293 / 1.330, A15F cũng **0 / 0**. Dải khác control ở góc cận giảm từ tối đa 30 pixel xuống 5 pixel, đúng phần bó 18 cm và AA; phần còn lại giữ nguyên cả màu và mạch gạch. Hai ROI này không dùng để suy thời gian khung.

Số draw call toàn chuỗi render giữ nguyên (TIER 3 đếm tất cả pass, tạm tắt `renderer.info.autoReset` trong harness):

| View ban ngày | TIER 1 A15 → A15F | TIER 3 A15 → A15F |
|---|---:|---:|
| `grass_edge_close` | 255 → 255 | 234 → 234 |
| `park_anbien_hb` | 471 → 471 | 389 → 389 |

`geometry-audit.json` dựng lại từ geometry gốc thật đã gzip trong lượt chụp TIER 3: position/UV/normal và số đỉnh trước/sau bằng nhau; các đoạn bằng nhau tại ba đỉnh mỗi tam giác. 19.267 mẫu trong vùng cách biên ≤1 m khớp khoảng cách tới toàn bộ đoạn biên. Sentinel trên cap được loại bỏ cả khi kiểm tới 5 m. Ba slot vẫn là xấp xỉ cho vùng xa ngoài dải tác dụng, không phải SDF toàn cục chính xác ở mọi điểm; số sai số xa hơn cũng lưu đầy đủ trong audit.

Kiểm riêng đạt **16/16** (`logs/final-focused.log`); chạy hai ca hồi quy mới với nguồn base cho **14 đạt / 2 trượt đúng ca mới**, log `regression-on-base.log`. `node tools/waterbfs.mjs` đạt **5/5**, log `final-waterbfs.log`. SHA-256 nước trước/sau bằng nhau trong `water-unchanged.json`.

Lệnh suite đúng spec `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` chạy sau khi Chromium đóng: base **1.391 test / 1.363 đạt / 16 lỗi / 12 skip**; A15F **1.393 / 1.365 / 16 / 12**. **Không lỗi mới**, đủ 16 tên lỗi trùng base được đối chiếu trong `logs/test-comparison.json`; log thô `base-suite.log` và `final-suite.log`, nguyên nhân cùng bảng lỗi A15 phía trên. Không cài npm/pip hoặc bỏ qua assertion để đổi kết quả. `git diff --stat noibo` vẫn thiếu ref trong snapshot, log `noibo-ref.log`; đối chiếu phạm vi bằng `git diff --stat 83c9dc3` chỉ có bốn tệp được phép (`scope.log`).

Tự phê bình: bó đá cùng tông đá lát nên dịu hơn dải sáng A15 cũ; giới hạn hình học ngoài cùng vẫn là silhouette raster. Ở **TIER 1 / SwiftShader, MSAA tắt** (`antialias:false`, `SAMPLES=0`); crop cận còn bậc tối đa **1 pixel gốc**, tương đương 2 pixel trên ảnh phóng 200%, sai lệch so đường thẳng dưới 0,5 pixel. Hai đoạn mép đường không bị che ở An Biên cũng có bậc tối đa 1 pixel; `park-contour.json` ghi ROI và từng mẫu, không đo lẫn thân cây phía trên đường. Không tuyên bố hết mọi răng cưa hình học. TIER 3 dùng hậu kỳ và scene RT cấu hình 4 mẫu; canvas vẫn không MSAA. Góc An Biên bị bồn hoa che tiền cảnh nên có crop riêng tập trung đúng hai mép đường. Không dùng các ảnh CPU để kết luận thời gian khung.

STATUS: GO
