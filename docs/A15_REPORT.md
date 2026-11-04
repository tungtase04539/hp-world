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
