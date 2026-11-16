# ACTGEAR2FU — tăng tương phản cần câu và phục hồi gói duyệt ảnh

Base ghim: `ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b`. Nhánh: `mac/ACTGEAR2FU`. Commit mã: `ffc9e8e0b92d89986d6c1f19387b3ab841bedc5c` (commit tiếng Việt, chỉ local). Máy native arm64 macOS, GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`.

## Thay đổi trước → sau

| Hạng mục | Trước | Sau |
|---|---|---|
| Sơn đỏ | Dải đỏ 10 px, highlight 1 px | Dải đỏ 18 px, highlight 2 px; còn đọc thành đoạn đỏ ở camera cầm cần |
| Mun | Vòng đồng mảnh 2 px, bần nâu | Vòng vàng `#E3BE5A` rộng 6 px; bần sáng `#E4C997` |
| Sợi đen | Vòng/khoen/máy bạc xám tối | Vòng bạc 4 px, khoen/máy `#E3EEF1`, thanh đỡ sáng hơn |
| Khảm | Đốm nhỏ, thưa trên phần giữa thân | Đốm `#F6EEF8`/`#DDEFF2` dày và dài hơn từ gần đầu đến gần tay cầm; vòng vàng 6 px |
| Beacon | Viền cylinder cứng, rõ nhất ở gần đích ban đêm | Alpha giảm theo góc nhìn ở sườn bằng `pow(facing,3)`; cùng mesh/map và một additive draw |

Thay đổi runtime chỉ ở `js/hobby/rod_looks.js` và `js/map2/route_beacon.js`. Màu giữ các họ C2, texture không chữ. Không đổi API/export/signature, C1–C7, GEAR, ba diều gốc, `life2_rod`, bán kính/thân cần, physics hoặc ASSETS_SHA; không thêm binary asset. Chỉ cập nhật KNOWLEDGE trong ACTGEAR2 ngay sau phần P-APPS1 đầu tiên. `E/scope-check.json` xác nhận byte prefix/suffix ngoài khối ấy, các signature và các module cần/diều/map được bảo vệ giữ nguyên so với BASE.

KNOWLEDGE cũng ghi rõ hành vi đang giữ: `setDestination` phát `map:destination` cho đích `guide:true` kể cả khi route=null; đích thường vẫn chỉ phát khi có route. Coach listeners phải nhận được trường hợp null.

## Đối chiếu D2 và diều

- `assets/v2/d2-icons.svg:183`, `d2-kite-nep-song`: outer path có hai đoạn cubic ở góc cánh. dk04 trong `js/hobby/kite_design.js:20` đã trace đúng các control point, 45 điểm kể cả điểm đóng (44 điểm riêng), polygon đơn (kiểm định `E/d2-outline-check.json`). Không phải viền bốn góc thẳng.
- `assets/v2/d2-icons.svg:185`, `d2-kite-thuyen-giay`: outer path thật là `M12 2l9 9.5-9 9.5-9-9.5z`; hình thuyền nằm ở path bên trong. dk08 giữ 25 điểm kể cả điểm đóng (24 điểm riêng), polygon đơn. Đổi outer thành thân thuyền sẽ sai biểu tượng đang phát hành.
- Đã mở sáu ảnh live flight: dk04 xanh ngọc/góc cánh cong/dải nước; dk05 cánh đa giác đỏ đất/hoa nhỏ; dk06 lá rộng xanh/gân nâu; dk07 mây kem ngang/hai đuôi ngắn; dk08 giấy nhạt/nếp gấp/đuôi xanh; giấy kem/nan tre/đuôi đỏ dài. Không phát hiện lỗi cần sửa painter hoặc silhouette.

## Gói ảnh owner và copy-back

Nguồn bàn giao: **`/Users/macstudio/hp-world-work/jobs-out/ACTGEAR2FU/owner/`**. Giữ nguyên thư mục này trong Mac→host copy-back về **`jobs-out/ACTGEAR2FU/owner/`**, gồm `capture.json`, `visual-self-check.json`, `tong_hop.jpg`, mọi JPEG và các manifest nguồn. Bản archive dự phòng `E/ACTGEAR2FU_owner.tar.gz` (55 JPEG + manifests, SHA256 `e15757594a1df88e55a7f8291c503d1bee539131742d44ac97c48b331b909295`) và `E/COPY_BACK.json` giữ danh sách bắt buộc để tránh thất lạc thư mục con; ảnh không đưa vào Git. Job chuẩn bị dữ liệu trong E cho cơ chế copy-back của Mac lane, không tự truyền mạng sang host.

Gói mở rộng có **55 JPEG**: 20 ảnh cần trước/sau (5 look × 2 trạng thái × 2 tier), 10 ảnh chỉ đường T3/T1, 2 ảnh bố cục phone, 6 ảnh diều, 2 ảnh beacon BASE, 10 ảnh ghép cần trước/sau, 2 bảng năm cần crop 1:1, 2 ảnh ghép beacon và `tong_hop.jpg`. Từng JPEG đã được mở bằng công cụ xem ảnh và ghi nhận xét riêng trong `visual-self-check.json`.

Camera cần: orbit cầm cần thường cách 6 m, pitch .12, FOV 60°. Position/quaternion/FOV và projected rod bounds khớp hoàn toàn giữa trước/sau và năm look trong mỗi tier. T3 là 1600×900; T1 là 390×844 CSS, DPR 2 (JPEG 780×1688). Không scale mesh. Seed 16112026, giờ 15:30, weather clear; traffic và HUD fade có thể khác thời điểm giữa ảnh. BASE painter được phục vụ từ Git object ghim; không thay checkout để chụp trước.

Nhận xét ở kích thước nguồn: tre ấm; sơn đỏ thành đoạn rộng; mun thân sẫm với vòng vàng; sợi thân đen với bạc lạnh; khảm có nhịp đốm trắng sáng/vàng. Năm look phân biệt được ở khoảng cách cầm cần cả T3 và phone T1. Chi tiết vân bần/máy vẫn nhỏ vì giữ nguyên bán kính; nhận diện dựa vào tương phản dọc thân.

Chỉ đường: chip chữ kem trên nền xanh đậm đọc rõ trên trời sáng và nền đêm; chấm vàng thấy trên asphalt xám trong ảnh giữa tuyến. Ảnh gần đích/ngày và đêm chứng minh cạnh beacon mềm hơn BASE. Góc QA dùng native orbit, đồng bộ camera scene/overlay; ảnh giữa tuyến chọn đoạn asphalt thoáng ở routeFraction=.25 (18 m, pitch .65), gần/đêm dùng 25 m, pitch .75; ảnh mép quay ngang để thấy trọn mũi tên và nhãn. Player và route vẫn là trạng thái game thật. Lượt QA đầu đổi camera sau overlay đã bị loại; manifest cuối `capture-routes-3.json`/`capture-routes-1.json` và guard camera/mép thay thế metadata cũ. Không cần sửa `drawGuidance` hoặc CSS.

Phone giữ CSS thật, thao tác touch thật, không dàn lại HUD. `#hud-objective` ẩn như thiết kế khi chỉ đường ở ≤600 px. Bằng chứng `bo_cuc_390x844_T1.jpg`, `bo_cuc_360x740_T1.jpg` và `E/route-bbox-check.json`:

| Viewport CSS | Chip (x,y,w,h) | Joystick (x,y,w,h) | ctxBtn (x,y,w,h) | Chồng lên controls |
|---|---|---|---|---|
| 390×844 | 35,126,320,91 | 44,656,112,112 | 298,716,64,64 | Không |
| 360×740 | 20,126,320,91 | 44,552,112,112 | 268,612,64,64 | Không |

Mọi game capture/composition dùng lease `tools/qa/gpulock.mjs`, headless Chrome/Metal. Chú thích ghép bằng HTML DOM, không SVG text. Capture không có lỗi JS/shader, failed HTTP response hoặc external request. Asset thiếu trong checkout được phục vụ chỉ từ blob đã có cục bộ `9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e`; không tải mạng/cài đặt hay sửa asset.

## Ngân sách D1

Đo trực tiếp prop riêng bằng WebGL renderer, tắt shadow update; không dùng counter bị reset bởi postprocessing. `E/metrics-T1.json`, `E/metrics-T3.json` ghi tier/GPU/camera. Guard mới so từng vertex/normal/UV/index fittings và beacon với BASE ở T0–T3; test ACTGEAR2 hiện hữu giữ nguyên hình học thân cần/bán kính.

| Look | T1 calls / tris | T3 calls / tris | Map RGBA8 level 0 |
|---|---|---|---|
| Mặc định | 1 / 96 | 1 / 192 | 65.536 bytes |
| Sơn đỏ | 2 / 144 | 2 / 264 | 65.536 bytes |
| Mun | 2 / 288 | 2 / 480 | 65.536 bytes |
| Sợi đen | 2 / 484 | 2 / 732 | 65.536 bytes |
| Khảm | 2 / 288 | 2 / 480 | 65.536 bytes |

Các số giữ nguyên so với topology BASE; nằm trong T0≤400/T1≤900/T2–3≤2000 tris, ≤2 calls. T0 texture-only được test. Remote vẫn một instanced draw, atlas T1 81.920/T3 327.680 bytes. Beacon hiện thêm đúng 1 call, T1 16/T3 32 tris, alpha map 256 bytes; chấm/edge thêm 0 WebGL calls. Không khẳng định FPS trên shared host.

## Kiểm thử riêng và gate

- `tests/actgear2*.test.mjs`: **23/23 pass plain**, **23/23 pass với `--import ./tests/net/register.mjs`**; log `focused-plain-final.log`, `focused-preload-final.log`.
- Regression mới `tests/actgear2fu_contrast.test.mjs`: 5/5 trên bản sửa; đưa painter/beacon BASE vào bằng `ACTGEAR2FU_SOURCE_REF=<base>` thì **4 fail / 1 pass** ở cả hai chế độ, do tương phản/metal/beacon cũ; guard default vẫn pass. Log `fails-on-base-*-final.log`.
- `node tools/diag.mjs --port <ephemeral>`: sạch, **TẤT CẢ THỰC THỂ OK — 0 lỗi JS**, T3 Metal; log `diag.log`.
- `node tools/waterbfs.mjs`: pass; brand content 0 hits; source TEXT/i18n errors=[]; planBuild default và phocang errors=[], 4478 entries (`source-gates-final.log`, kiểm lại HEAD đã commit trong `source-gates-committed.log`). Không dựng/phát hành Pages.
- `git diff --check`: sạch. Không sửa expected canvas-op hash hoặc assertion của test hiện hữu.

## Selector bắt buộc

Lệnh gốc dùng `timeout 5400s node --import E/force_test_exit.mjs /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b --run`. Preload chỉ thêm `--test-force-exit` vào tiến trình Node test con để fixture Linux không giữ handle sau khi xong; không đổi selector/runner trong repo. Lượt bổ sung chạy danh sách phụ thuộc beacon được thêm sau khi lượt gốc đã khởi động. Mỗi lệnh selector có timeout 90 phút, chấp nhận chờ test slot. Không chạy full suite. Các test browser hiện hữu do selector chọn chạy headless như được chọn.

Lượt chính theo base ghim:

```text
TEST_SELECT_INFO base=ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b changed=3 selected=470/1926 full=no graph_ms=599 parsed=5476 reparsed=1
TEST_SELECT pass=4435 fail=20 files=469 ms=2939121 skip=20
```

Lượt bổ sung (đủ phụ thuộc beacon):

```text
TEST_SELECT_INFO base=files changed=169 selected=277/1926 full=no graph_ms=895 parsed=5476 reparsed=2
TEST_SELECT pass=4028 fail=31 files=276 ms=1410070 skip=14
```

Lượt bổ sung có 11 file lỗi, gồm 29 fail + 2 cancelled = 31; tất cả đã tái hiện trên BASE. Nhóm server bổ sung 94/94 pass. Watchdog `fix2fu_watchdog` được selector ghi `TEST_SELECT_DARWIN_SKIP` là base/env, laptop CI chạy lại trên Linux; 276/277 file thực chạy. Lượt chính có 10 file lỗi, tổng 20 fail/cancelled; 469/470 file thực chạy. Tổng hai lượt có 14 file lỗi riêng biệt, đều đối chiếu BASE; `selector-classification.json` ghi ownedFailures=0, unclassified=[], uncovered=[]. Hai lượt trả exit 1 vì lỗi base/env, không quy thành pass tuyệt đối.

Plan cuối có cả báo cáo: `TEST_SELECT_INFO base=ec3cf4affbf05ece67a052cf1dc2d4ed6929ba0b changed=5 selected=636/1926 full=no graph_ms=561 parsed=5476 reparsed=0`. Union lượt gốc + bổ sung phủ đủ 636 file, missing=[] (`selector-coverage.json`). Selector không chọn FULL; không có trường hợp SELECTOR_FULL_SKIPPED.

## Base/env

Đối chiếu ở detached checkout riêng `E/base`, đúng base ghim, dùng các node_modules đã cài sẵn. Sau đối chiếu đã dọn riêng checkout do phiên này tạo để giảm dung lượng copy-back; giữ log và `base-provenance.json`. Không chỉnh assertion để làm xanh lỗi nền.

| File / ca | Lỗi nền và log tái hiện |
|---|---|
| `e10_hermetic_census:97`, `nx20_hermetic_inputs:42` | Hai pinned Git input ACTGEAR2 cũ chưa khai báo env contract; danh sách giống hệt BASE. Test FU mới có env gate, không thêm finding (`base-root-env.log`, `base-extra-root-env.log`, `current-census-final.log`) |
| `nx20_hermetic_inputs` ca g5b | Golden geometry lệch vài bit cuối float trên native arm64, cùng diff BASE (`base-extra-root-env.log`) |
| `net/nx77_traffic_fixture_isolation:99` | Probe RSS đôi lúc lấy mẫu trước khi child hiện trên ps; tái hiện cùng assertion ở BASE, rerun riêng bản sửa pass (`base-nx188-repeat.log`, `current-nx188-rerun.log`) |
| `nx86_mackit_negative_fixture` | 4 ca cần Linux prctl/subreaper; macOS thiếu symbol (`base-root-env.log`) |
| `v2/i1e_activation:153` | ENOENT scandir `/proc` (`base-v2-env-final.log`) |
| `v2/nx07_migration_scope`, `v2/nx75_migration_fixture_lifetime` | 2 ca migration và 4 ca lifetime cần supervisor Linux/startup hold (`base-v2-env-final.log`) |
| `v2/nx08_phone_contract`, `v2/nx76_phone_fixture_ownership` | 12 ca thiếu fixture owner `/opt/box/game-shot.mjs` trên Mac (`base-phone-env.log`) |
| `pages/build_pages:175` | Asset checkout `D_portrait_man_ga.webp` 10.650 thay vì 42.648 bytes, giống BASE (`base-pages-env.log`) |
| `pages/rgclean3g_slice:193,243` | 2 cancelled: Promise pending khi event loop kết thúc, giống BASE (`base-pages-env.log`) |
| `server/test/i1a_economy:50` | ENOENT mkdtemp `/work/i1a-restart-*`, giống BASE (`base-server-env.log`) |
| `server/test/i1e_internal:24` | ENOENT đọc `/proc/self/task/<pid>/children`, giống BASE (`base-server-env.log`) |
| `server/test/nx140_gateway_seq_fuzz:18,33,44` | Hai `minimizedReplay.verified=false` và seeded `child-rss-ceiling` ở `resource-baseline`, tái hiện cùng assertion/mã lỗi trên BASE native arm64 (`base-nx140-env.log`) |

## Test oracles updated

Không có. Không đổi test cũ hoặc hash của các painter gốc.

## Incidental

Không có chỉnh sửa ngoài phạm vi. Fixture jobs-out tạm do selector tạo đã tự dọn. `artifact-verification.json` xác nhận 55 JPEG trong thư mục và archive, checksum từng ảnh/nguồn khớp; hai nhãn mép hiện và hai viewport không đè controls. Không push, deploy, release, cài dependency, gọi mạng ngoài hoặc dùng child agent.

STATUS: GO
