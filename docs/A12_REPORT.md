# A12 — trang phục n2 dùng chung thân N1

**Cập nhật A12F:** xem mục A12F cuối báo cáo. Mục đó thay thế đánh đổi tăng body lite mặc định, số bộ PNG giữ nguyên tuyệt đối và các số bộ nhớ/bàn giao cũ. Các phần A12 bên dưới giữ làm lịch sử nghiệm thu.

Ngày 04/11/2026. Base `noibo` = `16d48b8eb0ca35890b820c3af2a642a69eb72154` (snapshot hộp, có J12a/A3). Không đổi pin, không push/deploy; blob chỉ bàn giao ngoài Git. Hoàn tất pipeline/runtime, kiểm thử và bằng chứng hình ảnh. GO cho bộ raw A12 bàn giao A20; gltfpack, nhập blob/repin và kiểm GPU thật thuộc bước host kế tiếp.

## Kết quả và phạm vi

Tách 16 actor n2 thành 32 GLB chỉ chứa quần áo (full/lite), thêm 4 profile N1 dùng chung. Đổi bộ cùng giới/LOD giữ nguyên root, skeleton, mixer và phase animation; chỉ gắn mesh trang phục và đổi index mask của thân. Chuyển từ thân đã tải sang một trang phục mới cần **1 GLB**. Khi blob mới trả 404/ENOENT, dùng nguyên actor n2 cũ; pin hiện tại vẫn chạy. Nguồn N1 tùy chỉnh qua registry giữ loader cũ; chỉ hai nguồn canonical mới dùng profile n2s, tránh áp sai rig/metadata lên actor bên gọi tự cung cấp. Lỗi khác giữ nguyên actor đang hiện, không ló thân trống và cho phép thử lại cùng lựa chọn.

Có một đánh đổi cụ thể: N1 lite mặc định tăng từ **14.900 lên 29.900 tam giác** khi profile mới đã được xuất bản. n2 lite cũ vốn **29.900**, nên nhân vật đang mặc n2 giữ nguyên tổng tam giác. Dùng topology full N1 chung cho cả hai LOD để cổ/tay trùng biên quần áo; không simplify, không sửa vị trí đỉnh. Không kết luận FPS/hiệu năng từ SwiftShader.

## Pipeline tái lập

```sh
node tools/n2_split.mjs /work/attach/A12-in/src /work/evidence/out-assets --design /work/attach/A12
```

Hai tham số cũng chạy được nếu đặt thiết kế tại `<src>/design/A12/`. `<src>/assets/` chứa hai N1 A3 đã duyệt và `n2/*.glb`; dùng Sharp từ `server/node_modules`. Không cần mạng, encoder hay thư viện mới. `--raw-dir <dir>` xuất thêm bản GLB thường cho QA/host; `--theme hai_dang` chỉ dùng chẩn đoán.

Mỗi actor có primitive 0/material 1 là quần áo, primitive 1/material 0 là identity. Pipeline giữ nguyên các đỉnh được primitive quần áo tham chiếu, position/normal/UV/tangent/weight, thứ tự tam giác; chỉ đánh lại index và palette xương. Bỏ mesh, texture và clip N1 trùng lặp. Không chứa phần đầu/tóc/thân identity trong file trang phục. Giày vẫn thuộc quần áo.

Rig có 24 tên xương. Kiểm tất cả inverse bind, transform nghỉ, parent hierarchy theo tên; chênh bind = **0**. Không có khác biệt bind cần retarget không gian. Joint indices được remap theo tên, trọng số giữ nguyên. Pipeline từ chối bind/hierarchy khác thay vì gắn thử. Clip chung giống từng sample N1; nữ có thêm `WaveHello`, nên mang clip này trong file quần áo. Runtime hợp nhất tên clip và chấp nhận palette bị gltfpack sắp lại/rút gọn; host phải kiểm lại file packed.

Body profile giữ nguyên toàn bộ accessor geometry/skin/animation N1 A3, chỉ thay ảnh và thêm scene extras. Albedo full N1 A3 được giữ nguyên **byte**. Profile có `n2SharedBody.version=1`; trang phục yêu cầu profile này để tránh biên full/lite khác nhau. Nếu xuất bản thiếu profile, fallback actor cũ nguyên khối.

## Mask và vòng đời

`scene.extras.n2Split.bodyMask`: version 1, `hiddenRegions=63` (torso, upper arms, forearms, hips, legs, feet), threshold 0,3, identity bones `Head/head_end/headfront/neck/LeftHand/RightHand`. Giữ tam giác thân khi ít nhất một đỉnh có tổng weight identity >0,3. Đây là phân vùng topology của chính nguồn; không dùng heuristic theo camera hay shader alpha phụ thuộc ánh sáng. Các mặt cẳng tay sơn da trong thiết kế vẫn thuộc primitive quần áo.

Mask chỉ tạo index buffer; vertex/morph buffers dùng chung. Bỏ bộ trả lại geometry gốc. Cache mask theo immutable geometry. Quần áo dùng skeleton sống của N1, không tạo mixer/bone texture thứ hai. Tài nguyên quần áo có refcount, chỉ dispose khi hết người mặc. Morph nắm tay toàn số 0 trên quần áo được bỏ; bàn tay thân vẫn dùng morph/hold J12a. Sau đổi bộ dựng lại helmet attachment từ mask mới để việc đội mũ không phục hồi các mặt thân đã che. `poseRider`, `setHold`, `palmWorld` và phép giải IK giữ nguyên.

## Thiết kế và giày

| Mục MANIFEST thiết kế | Thực hiện |
|---|---|
| `hai_dang_male/*_albedo_fixed.png` | Dùng đúng PNG 4096; vệt tối cẳng tay được thay bằng da đã duyệt. |
| `phuong_do_male/*_albedo_fixed.png` | Dùng đúng PNG, giữ áo đỏ/viền kem. |
| `trung_thu_male/*_albedo_fixed.png` | Dùng đúng PNG: vàng đất, áo trong nâu, 20 điểm vàng đèn lồng ở gấu. |
| Bảng `long_van` | Măng-sét và viền khoá theo màu `#5E8FA8`; giữ sắc sáng tối vải gốc, bám đường khoá bất đối xứng trong 3D. |
| Bảng `cong_so` | Cùng vùng, màu `#9C4A2F`; phân biệt rõ với long_van. |
| Nữ; anh_trang_bien/pho_cang/tet | Giữ màu nguồn; đồng bộ bảng nữ chỉ là tùy chọn trong MANIFEST. |
| Giày trắng sọc, ảnh kiểm toán cột 5 | Đã kiểm cận giày của cả 16 GLB hiện có (8 nam + 8 nữ), không thấy logo/sọc thương hiệu nhận diện được. Không có đôi trắng sọc đỏ của ảnh lịch sử trong các input này; không chuyển nhầm repaint lên đôi trắng trơn hai_dang. Xem `quality/review/shoes-reference-vs-input.png`, `shoes-current-sources.png`, `shoes-male-current-sources.png` và `a12/shoes-audit.json`. Không sửa giày n2; N1 A3 đã duyệt được giữ nguyên. |

Ba PNG supplied được resize/encode trực tiếp một lần; test so SHA của JPEG output với Sharp chạy trực tiếp trên PNG. Không tô thêm lên những PNG đó. Nguồn fixed và source ngoài patch alpha có sai khác pixel bằng 0 (bằng chứng kiểm nguồn). Accent hai bộ còn lại làm đúng phần đặc tả màu; không tạo art mới/brand/logo.

## Dung lượng và bộ nhớ

MB ở bảng dưới là 1.000.000 byte. Raw là GLB trước gltfpack. Ước tính packed = ảnh giữ nguyên + geometry/clip còn 40% raw; **chưa đo** vì hộp không có encoder. Không dùng gzip trên đĩa để gọi là kích thước GLB packed.

| Bộ / giới | Cũ full | Cũ lite | Mới full raw | Full packed ước tính | Mới lite raw | Lite packed ước tính |
|---|---:|---:|---:|---:|---:|---:|
| anh_trang_bien / male | 42.093 | 11.087 | 3.599 | 2.574 | 2.815 | 1.791 |
| cong_so / male | 42.892 | 10.841 | 3.577 | 2.552 | 2.738 | 1.713 |
| hai_dang / male | 40.647 | 10.856 | 3.468 | 2.443 | 2.773 | 1.749 |
| long_van / male | 43.791 | 11.189 | 3.777 | 2.753 | 2.862 | 1.837 |
| pho_cang / male | 40.527 | 10.737 | 3.386 | 2.362 | 2.670 | 1.646 |
| phuong_do / male | 39.470 | 10.728 | 3.310 | 2.285 | 2.648 | 1.623 |
| tet / male | 40.425 | 11.045 | 3.512 | 2.488 | 2.825 | 1.800 |
| trung_thu / male | 42.439 | 11.103 | 3.729 | 2.704 | 2.870 | 1.846 |
| anh_trang_bien / female | 48.437 | 13.010 | 4.450 | 3.123 | 3.526 | 2.200 |
| cong_so / female | 46.272 | 12.557 | 4.120 | 2.794 | 3.337 | 2.011 |
| hai_dang / female | 46.829 | 12.781 | 4.279 | 2.953 | 3.461 | 2.135 |
| long_van / female | 47.409 | 12.969 | 4.344 | 3.018 | 3.514 | 2.188 |
| pho_cang / female | 45.172 | 12.538 | 4.011 | 2.685 | 3.305 | 1.979 |
| phuong_do / female | 45.130 | 12.517 | 4.064 | 2.738 | 3.288 | 1.962 |
| tet / female | 44.122 | 12.437 | 4.028 | 2.702 | 3.316 | 1.990 |
| trung_thu / female | 48.018 | 12.900 | 4.444 | 3.118 | 3.519 | 2.193 |

Mọi trang phục đạt **≤12 MB full / ≤4 MB lite** trước meshopt. Tổng xuất gồm 32 quần áo + 4 thân: **140.065.924 byte raw**, **103.059.507 byte gzip** (98,29 MiB), đủ cả bộ dưới trần 420 MB; đã gunzip và kiểm lại toàn bộ 36 SHA. Xem số byte chính xác và SHA-256 trong `out-assets/MANIFEST.json`, `SHA256SUMS`. Các profile thân tải một lần nên không áp ngân sách 4 MB của từng trang phục lên chúng: nam full/lite **5.918.660 / 6.651.052 B**, nữ **7.548.280 / 8.381.456 B**. Lite body còn mang normal/ORM 1024 cho LOD xa của TIER 2–3; TIER 0–1 chỉ upload albedo. So với N1 lite cũ 5.933.100 / 7.114.904 B, profile lite mới tăng 717.952 / 1.266.552 B (12,1% / 17,8%) ở lần tải thân đầu; bù lại không tải lại identity theo mỗi bộ. N1 full nguồn là 9.805.052 / 12.200.652 B, profile full mới nhỏ hơn. Xem `a12/before-body-bytes.json`.

Albedo full 2048², normal 1024² q98, ORM 512²; lite cả ba 1024². Albedo/ORM trang phục JPEG q90 4:4:4, normal q98 4:4:4. Body maps sau resize dùng PNG để không encode lossy lần hai; albedo full A3 giữ nguyên. Theo quyết định 31/10 và KNOWLEDGE, 2048/1024 là trần kích thước; map tần số thấp được nhỏ hơn để đủ ngân sách cả thân + đồ.

| Cấu hình đang mặc | Texture cũ → mới, nam/nữ | Toàn actor mới nam | Toàn actor mới nữ |
|---|---:|---:|---:|
| TIER 2–3, full | 256 → 56 MiB | 61,33 MiB | 63,30 MiB |
| TIER 2–3, LOD xa lite | 32 → 32 MiB | 37,33 MiB | 39,30 MiB |
| TIER 0–1, lite Lambert (albedo) | 10,67 → 10,67 MiB | 15,99 MiB | 17,97 MiB |

Số trên là ngân sách theo RGBA8 có mip, buffer runtime thật, index mask, float morph và bone texture. Có tính geometry/morph của thân gốc còn cache sau lần đầu đổi đồ; không cộng animation CPU vào VRAM, không tính driver overhead, world, mũ/đạo cụ độc lập. Chi tiết `a12/vram.json`. Instrument các lệnh cấp phát texture/buffer WebGL trong Chromium xác nhận full **61,32581 / 63,30053 MiB**, lite TIER1 **15,99248 / 17,96721 MiB**; chênh <1 KiB là sàn studio. Đây là inventory cấp phát, không phải phép đo VRAM driver hay FPS; xem `a12/studio-{full,lite}-memory.json`. Cache của LOD/giới khác và các actor khác được chia sẻ toàn scene, không quy vào actor đang xét. Đo trực tiếp cả 16 input full: mỗi actor có **4 map 2048² + 2 map 4096²**, riêng texture khoảng **256 MiB**; N1 trước đó còn cache riêng. Cả 16 bản lite có 6 map 1024² (`a12/before-texture-memory.json`). Chuyển mới không nạp lại skin/head/hair. TIER 0/1 không upload normal/ORM qua Lambert.

## Kiểm thử và bằng chứng

- `node --test tests/a12_n2_split.test.mjs`: **13/13 đạt**, không skip. Đủ 16 bộ × 2 LOD; parse, ngân sách, clip, 5 pose (Idle/Walk giữa bước/Run/Sit/ride runtime thật), 12 góc CPU z-buffer/pose. Sai số đỉnh tối đa **4,19865e-8 m**; ngưỡng 0,01 m. Cả 32 trường hợp có **0 pixel leak trong vùng che và 0 thay đổi biên một pixel**; kiểm âm khôi phục toàn thân phát hiện >100 pixel leak. Bỏ qua occlusion hợp lệ của bàn tay/cổ lộ ra, báo riêng pixel biên một pixel; raster 160×200 không thay thế xem ảnh cận. Có 3.840 yêu cầu raster (trước/sau × 32 × 5 × 12), 240 đầu vào khác nhau: chỉ tái dùng khi SHA của toàn bộ vị trí đã skin/index/region weight/nhãn/camera trùng byte; từng variant vẫn parse/pose/so source độc lập (`raster-cache.json`). Fixture Node bỏ payload ảnh không dùng, giữ nguyên các span geometry/clip/meshopt để tránh giữ 40 MB dữ liệu thừa mỗi URL.
- `node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs`: **3/3 đạt**, test không đổi; max palm **2,367179160884249 cm**, hip **0,3987963305700418°**, trùng base.
- `node --import ./tests/net/register.mjs --test tests/j12a_hold.test.mjs`: **4/4 đạt**, test không đổi. Đồng thời test A12 kiểm đổi bộ trong lúc hold/pending/race/404, tài nguyên hai người mặc và palette đảo thứ tự.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`: **1.422 pass / 16 fail / 7 skip / 1 todo** trên 1.446 test, đúng 16 lỗi đã có trên base (1.409 pass / 16 fail / 7 skip / 1 todo, 1.433 test). Không có lỗi mới; `a12/suite-failure-comparison.json` ghép đúng tên và vị trí từng failure. Log đối chứng nguyên trạng: `a12/base-suite.log`.
- Các test preload/rig không sửa: **9/9**; remote **1/1**; nhóm kite/hold/ride **18/18**. Registry custom nguồn được giữ tương thích, sửa hai lỗi fixture kite phát hiện trong lần kiểm tổng trước. Đối chiếu source `poseHold`, `setHold`, `palmWorld`, `poseRider` với noibo trùng nguyên văn (`hold-ride-source-proof.json`).
- Tính lặp bytes full/lite cho hai giới, đúng source PNG của cả ba repaint; profile thân giữ mọi accessor/clip và albedo full.

Fixture mặc định cần attachment và output ở đường dẫn đã nêu; host đặt `A12_SOURCE_ROOT`, `A12_OUTPUT_ROOT`, `A12_DESIGN_ROOT`, `A12_LITE_SOURCE_ROOT`, `A12_EVIDENCE_ROOT`. `A12_ALLOW_MISSING_FIXTURES=1` chỉ unit, không phải nghiệm thu asset. Không đặt `A12_TEST_THEME` khi nghiệm thu cả bộ; biến này chỉ lọc chẩn đoán. Test tự đăng ký `tests/net/register.mjs` nên lệnh plain chạy được.

16 lỗi nền, đều xảy ra trước A12: A2 thiếu fixture (4), A3 thiếu fixture (4), A7 thiếu commit `e5a50f2` (1), act_compact thiếu commit `74050a34` (1), j5_fidelity thiếu module/fixture (1), ld_invite thiếu commit nguồn trang (1), ld_queue_frontage/ld_queue_server/preship_fixset lỗi PGlite `substring` (3), tour_overlay_policy dùng đường dẫn Chrome Windows (1). A16a facade memory là TODO đã có, không tính thành lỗi mới. Các child PGlite lỗi rồi giữ handle phải SIGTERM sau thời gian chờ, có log watchdog riêng; không sửa test để làm xanh. Lượt đầu bị kết thúc trước tổng kết; các log partial được giữ riêng. Lượt cuối chỉ SIGTERM child sau khi đã ghi assertion lỗi nền và giữ handle >30 giây, vẫn tính FAIL; tổng kết đầy đủ nằm trong `suite-final.log` / `suite-result.json`.

Bằng chứng hình ảnh cuối (hướng dẫn tại `quality/README.md`, danh sách từng PNG/SHA tại `a12/visual-inventory.json`):

| Nhóm | Ảnh gốc | Bảng duyệt trong `quality/review/` |
|---|---:|---|
| Năm bộ sửa, trước/sau, full/lite, ngày/đêm — studio | 40 | `compare-{full,lite}-<bộ>-{day,night}.png` (20 bảng, có reference thiết kế) |
| Cùng ma trận năm bộ — world thật | 40 | `world-{full,lite}-<bộ>-{day,night}.png` (20 bảng, có reference thiết kế) |
| Tám bộ × hai giới × full/lite × ngày/đêm | 64 | `lineup-{full,lite}-{male,female}-{day,night}.png` (8 bảng) |
| N1 mặc định, hai giới, full/lite, trước/sau, ngày/đêm | 16 | `body-{full,lite}-{male,female}-{day,night}.png` (8 bảng) |
| TIER0 + reduced-motion, hai giới, ngày/đêm | 4 | `quality/tier0-reduced-lite-trung_thu-*.png` |
| Kiểm giày nguồn, tám bộ × hai giới | 16 | `shoes-current-sources.png`, `shoes-male-current-sources.png`, `shoes-reference-vs-input.png` |

Studio dùng material/loader runtime và đèn trung tính, không gọi là ánh sáng world. Mọi phiên studio cuối có 0 pageerror; ảnh N1 lite trước là blob lite tại pin hiện hành, N1 full trước là nguồn A3 được cung cấp. `game-shot.mjs` lite đạt: vào game, 0 pageerror/console error/request JS hoặc GLB lỗi (`quality/game/a12-final-lite/summary.json`); base lite đối chứng cũng đạt ở `a12-base-lite-retry`.

Cả bốn phiên camera world cuối exit 0, tổng 40 PNG không trống, 0 pageerror. Từng cặp trước/sau có camera, giờ, thời tiết và phơi sáng trùng nhau; dùng QA `weather=clear`, 10:00/21:00. **10/10 lần đổi bộ sau sửa = một GET GLB, cùng root**; cả full/lite đều giữ bộ cũ hiện khi cố ý giữ response của lần đổi thứ hai. `assetFetchLog` xác nhận byte từng GLB mới đúng manifest, error null. Xem `a12/world-verification.json`, `world-verification.log`, `camera-{full,lite}-{before,after}.json` và `world-final-runs.json`. Đây bổ sung cho phép kiểm Node đủ 32 bộ/LOD.

Camera QA trong world dựng một instance thật của `makeN1Player` tại vị trí người chơi, giữ bind pose như ảnh kiểm toán và render bằng camera/composer/đèn thật. Đây là actor kiểm tra ngoại hình trong world, không gọi là clip gameplay điều khiển. Đổi đồ trên người chơi thật đã kiểm riêng trong `a12/history/camera-lite-first-framing.json` và `camera-lite-second-framing.json`; góc hình cũ không dùng cho duyệt mỹ thuật. Công cụ QA giữ framebuffer bằng `preserveDrawingBuffer` và lấy PNG sau RAF/`gl.finish`; không đổi shader, texture hoặc ánh sáng sản phẩm. Các ảnh trống do đường chụp ban đầu được giữ ở history, không tính là ảnh đạt.

Hộp chỉ có world asset lite: audio/horizon full thiếu nên có 404 ngoài phạm vi nhân vật, được liệt kê trong JSON; phiên `quality=full&qaTier=3` phục vụ twin lite cho GLB world full còn thiếu và ghi từng thay thế vào JSON. Mọi GLB nhân vật full trước/sau vẫn đúng nguồn full. Không nhận đây là nghiệm thu toàn bộ thế giới full. Sự kiện CDP `ERR_ABORTED` riêng lẻ được giữ nguyên trong JSON; đối chiếu GET máy chủ và `assetFetchLog` worker xác nhận byte GLB nhân vật đủ, error null, parse và ảnh đạt. Không gọi tất cả phiên tùy chỉnh là không có sự kiện transport. Giao thông nền vẫn chạy nên xe/người phía sau có thể khác giữa các ảnh; không tô/xoá chúng khỏi ảnh.

Tự phê bình: cẳng tay sạch và năm màu đã đọc rõ; không thấy da xuyên/đường hở cổ tay ở các ảnh duyệt. Bản 1024 làm mềm chi tiết hoa văn so PNG thiết kế 4096, rõ nhất khi phóng gần; điểm vàng gấu đọc được nhưng nhỏ ở khung toàn thân. Normal 1024 làm nếp vải tinh nhẹ hơn nguồn. Mép cổ áo sau và lớp lót tay long_van/cong_so vẫn giữ hình vẽ gốc hơi thô vì thiết kế chỉ yêu cầu đổi nhấn màu. World đêm tối hơn đèn studio/reference: áo đỏ và quần tối đọc yếu hơn ở kích thước điện thoại, dù màu nhấn còn phân biệt; A12 giữ hệ đèn world hiện có. Màu chụp có khác do đèn/PBR; texture supplied được chứng minh đúng phép encode, không tuyên bố ảnh dưới đèn khác khớp pixel reference.

## A20 — các việc chính xác trên host

1. Tái sinh đủ 36 file bằng lệnh trên, hoặc gunzip từng file bàn giao rồi kiểm SHA uncompressed trong manifest. Nếu dùng hai tham số: `node tools/n2_split.mjs <src-co-assets-va-design/A12> <out>`. Lệnh đủ để tạo cả raw đầu vào gltfpack: `node tools/n2_split.mjs <A12-in/src> <out-gzip> --design <A12-design> --raw-dir <RAW>`; tạo trước `PACKED/assets/n2s` và `PACKED/assets_lite/n2s`. Không lấy output JPEG làm input cho lần chạy sau.
2. Đóng geometry từng file, giữ tên/extras/material, không simplify/retexture:

   ```sh
   gltfpack -i INPUT/assets/n2s/hai_dang_male.glb -o PACKED/assets/n2s/hai_dang_male.glb -c -kn -km -ke -noq
   ```

   `out-assets/NEEDS_MESHOPT.txt` liệt kê đủ lệnh cho 36 đường dẫn. Chạy suite A12 với `A12_OUTPUT_ROOT=<out-gzip>` sau tái sinh (thư mục chứa MANIFEST và raw GLB.gz); các phép SHA/đỉnh của suite này cố ý kiểm output raw. Sau gltfpack, A20 phải kiểm lại pose/mask/clip/VRAM của `<PACKED>` bằng đối chiếu geometry đã decode và ánh xạ lại thứ tự đỉnh/primitive (gltfpack có thể sắp lại); không lấy strict raw-byte assertions làm phép so file packed. Số packed thực đo phải thay ước tính. `-noq` tránh lượng tử hoá làm lệch phép so 1 cm. Cần bản gltfpack hỗ trợ `-ke` để giữ scene extras.
3. Commit blob vào `assets-storage`: `assets/n2s/{anh_trang_bien,cong_so,hai_dang,long_van,pho_cang,phuong_do,tet,trung_thu}_{male,female}.glb`, hai `assets/n2s/N1_body_{male,female}.glb`, và **18 twin** tương ứng dưới `assets_lite/n2s/`. Xuất bản body + đồ cùng pin; không thay/xóa các đường dẫn N1/n2 cũ trong đợt migration.
4. Trong `js/assets.js` do A20 sở hữu, thêm catalog literal cho 18 đường dẫn full mới (giữ `N2_FILES` legacy để fallback); bảo đảm `tools/asset_urls.mjs`, build_pages/check_assets/service worker thu thập đầy đủ twin. Cập nhật `ASSETS_SHA`, sinh lại asset sizes/catalog/build và chạy `node tools/check_assets.mjs` ở pin mới, kiểm download full/lite 1 request mỗi bộ.
5. Tất cả n2s mới đều nhỏ hơn 24 MiB: **không thêm vào OVERSIZE**, không chia `.partN`, không sửa `GLB_PART_BYTES`. 16 entry legacy `assets/n2/<8 tên>_<male|female>.glb` trong OVERSIZE phải giữ khi còn phục vụ blob cũ/fallback. Chỉ khi A20 chủ động ngừng legacy, xóa đúng 16 entry đó cùng catalog/parts tương ứng; không xóa ba entry baotang/quanhoa/lechan vì A12. Xóa sớm sẽ làm hỏng fallback Pages tại pin cũ.
6. Kiểm thật trên GPU sau import, nhất là N1 lite mặc định tăng tam giác và chuyển bộ khi ride/hold. Hộp chỉ chứng minh chức năng/hình ảnh, không chứng nhận FPS, VRAM driver hay hiệu năng điện thoại.

Bằng chứng `a12/` + `quality/` giữ dưới 50.000.000 B; `out-assets/` khoảng 103,14 MB gồm gzip và chỉ mục, dưới 420 MB. PNG gốc chỉ tối ưu deflate/bỏ alpha hoàn toàn opaque, SHA pixel RGBA trước/sau trùng; bảng world thu về 1200 px để tiết kiệm dung lượng, vẫn giữ PNG gốc 640×480 (`a12/png-storage.json`, `world-panel-layout.json`). Nhật ký thử cũ có thể là `.log.gz`; không xoá kết quả lỗi để thay bằng lượt đạt. Tổng byte cuối và giới hạn tên/path nằm trong `a12/handoff-check.json`.

Không thay `js/assets.js`, `js/character.js`, hold API semantics, roleplay ids, world/main/npc4/mapdata/traffic/server hoặc tệp cấu hình cấm. GLB không nằm trong patch.

STATUS: GO

## A12F — vòng sửa cuối theo review A12

Ngày 04/11/2026; snapshot được cấp `box/A12` có commit gốc `a27c792`. `jobs/A12.md` không có trong repo hoặc hai attachment được cấp; đã đối chiếu báo cáo A12, `/work/attach/A12/MANIFEST.md` và yêu cầu A12F. Không đổi Activities tabs, Board API v1, split hold fishing/kite, `js/mapdata.js` hoặc asset pin. Các số cũ ở trên là lịch sử A12; chính sách lite, ngoại lệ repaint và ngân sách dưới đây là kết quả A12F.

### F1–F3 và quét đủ 16 bộ

Sửa ngay trên nguồn 4096² trong `tools/n2_split.mjs`, sau đó resize/encode một lần như A12. Không dùng JPEG đầu ra làm nguồn cho lần sau. Primitive/position/normal/UV/skin/animation và normal/ORM texture không đổi. Chỉ **6 GLB** đổi byte: full/lite của `long_van_male`, `trung_thu_male`, `trung_thu_female`; **30 GLB còn lại giữ SHA**, gồm cả bốn profile body.

- **F1 long_van nam:** khoanh liner theo cẳng tay trong bind pose, sau cuff (`s > 0,42`). Bake thành ngà hơi xanh RGB **[202,207,203]**, phối với cuff thiết kế **#5E8FA8**. Bỏ biến thiên bẩn tần số thấp, chỉ giữ weave nhỏ ±2 RGB. Cuff/viền khoá và bảng màu áo giữ nguyên. Sửa **270.272 texel bề mặt + 77.017 texel gutter**. Đã xem trước/sau ở full/lite, **390×844 CSS px DPR3** (PNG gốc 1170×2532), cận từng tay và cự ly vừa. Màu liner sạch và nhất quán hai mặt; bóng khối theo đèn/normal vẫn có.
- **F2 trung_thu nam:** phát hiện màu vàng lạc không chỉ là chấm ở cạnh cổ tay mà còn lấm tấm ở mặt sau **cả hai** cẳng tay. Inpaint vùng đó bằng trung vị da sạch ở vòng lân cận cùng vị trí dọc cẳng tay, mở mask thêm 3 px để lấy hết viền chống răng cưa. Sửa **156.298 + 51.323 texel gutter**. Test kiểm toàn bộ pixel ngoài vùng cẳng tay/gutter: **0 pixel thay đổi**, bao gồm đủ điểm vàng có chủ ý trên gấu và thiết kế áo. PNG Design trung_thu vẫn là nguồn, có SHA trong manifest; yêu cầu A12F tạo ngoại lệ sửa cục bộ cho cam kết “không tô thêm” của A12. Hai PNG hai_dang/phuong_do vẫn encode trực tiếp và khớp SHA dự kiến.
- **F3 trung_thu nữ:** làm mềm vệt đen trên hông/túi quần bằng tông beige lân cận **[197,170,146]**, giữ biên túi, nếp khối và chi tiết nhỏ có giới hạn. Quét mặt đối diện tìm thấy vệt tối nhẹ hơn ở hông/túi bên kia; đã xử lý cùng lần. Mask chỉ nằm ở mặt ngoài hông/đùi, y **0,56–0,975 m**, không đi vào áo. Sửa **265.333 + 106.427 texel gutter**. Ảnh cận hai bên không còn mảng đen in từ áo xuống quần.

Đã xem toàn bộ **8 chủ đề × 2 giới**: trước/sau toàn thân full/lite; cận hai cẳng tay từ trước/sau và hai bên hông/đùi ở full. Bảng scan và ảnh nguyên khung được giữ trong `quality/a12f/`; quần dưới gối được xem trong lineup trước/sau. Các nét vải/hoa văn và nút túi có chủ ý được đối chiếu nguồn, không coi là chấm lạc.

| Chủ đề | Nam: cẳng tay / chân | Nữ: cẳng tay / chân |
|---|---|---|
| anh_trang_bien | Đạt; hoa văn liner xanh có chủ ý | Đạt |
| cong_so | Đạt; liner ngà sạch, nút túi có chủ ý | Đạt |
| hai_dang | Đạt; giữ repaint A12 | Đạt; mảng túi navy có chủ ý |
| long_van | F1 đã sửa cả hai tay; chân đạt | Đạt; hoa văn beige túi có chủ ý |
| pho_cang | Đạt; nút túi có chủ ý | Đạt |
| phuong_do | Đạt; giữ repaint A12 | Đạt |
| tet | Đạt; viền/túi đỏ vàng có chủ ý | Đạt; túi đỏ có chủ ý |
| trung_thu | F2 đã sửa chấm + lấm tấm hai tay; chân đạt | Tay đạt; F3 đã sửa hông/túi cả hai bên |

Không phát hiện thêm lỗi cùng loại ở 13 biến thể ngoài ba biến thể review. Lớp mặt da/vải có một số biên tam giác do hình học nguồn; A12F không thay topology để làm tròn chúng. Không đồng nhất đèn studio với ánh sáng world, không dùng SwiftShader để kết luận FPS.

### F4 — body lite chỉ nâng topology khi mặc đồ

`loadTemplate` giữ URL N1 lite cũ cho trạng thái không mặc đồ, kể cả khi n2s đã được xuất bản. Chỉ `loadAppearance` đang lấy trang phục mới yêu cầu shared body. Geometry/material body được đổi trên mesh đang sống sau khi kiểm skeleton, inverse bind, bind matrix và transform; palette khác thứ tự được remap theo tên. Mask được chuẩn bị trên geometry mới trước khi thay. Root, skeleton, mixer, phase và hold được giữ; cởi đồ trả geometry/material cũ. Fallback thiếu body/outfit vẫn atomic như A12.

| Lite | Nam | Nữ |
|---|---:|---:|
| Không mặc đồ: tam giác N1 | **14.900** | **14.900** |
| Không mặc đồ: byte GLB, giữ nguyên blob cũ | **5.933.100** | **7.114.904** |
| Body n2s tải thêm ở lần mặc đầu | **6.651.052 B** | **8.381.456 B** |
| Đang mặc: tổng body mask + quần áo | **29.900 tam giác** | **29.900 tam giác** |
| GET ở lần mặc đầu / lần đổi tiếp | **2 / 1** | **2 / 1** |

Chi phí thêm **717.952 / 1.266.552 B** so kích thước file body lite cũ chỉ thuộc profile cho người mặc; không còn tăng mặc định cho mọi actor TIER≤1. Khi body lite cũ đã được tải, lần mặc đầu thực sự tải thêm toàn bộ profile 6,65/8,38 MB và một GLB trang phục, không chỉ phần chênh lệch. Cache profile dùng chung cho cùng giới/LOD; các lần đổi bộ sau vẫn **1 GET GLB**. Không thay blob N1 lite cũ hoặc pretend đạt biên trang phục bằng topology 14.900.

MANIFEST ghi `loadPolicy: outfit-only` tại notes của hai body lite; `NEEDS_MESHOPT.txt` yêu cầu giữ đường dẫn legacy và phát hành cùng loader A12F. Body profile GLB giữ nguyên byte vì seam geometry/texture của nó đã đúng.

Đã mở rộng phép tính ≤64 MiB để cộng cả **geometry/morph/texture của body lite cũ còn cache sau lần mặc đầu**. Full giữ **61,33 / 63,30 MiB** nam/nữ; lite TIER0–1 là **23,42 / 26,02 MiB**; lite ở TIER2–3 là **55,42 / 58,02 MiB**. Tất cả dưới 64 MiB. Đây là RGBA8+mip và buffer thật/float morph/bone có padding; không gồm driver overhead/world/props/cache LOD khác. Chi tiết mới nhất: `a12f/final-acceptance/vram.json`.

### F5 — reservation không lọt qua await

Tăng `outfitUsers` ngay sau `await loadTemplate(outfit)`, trước bước chờ base; mọi lỗi sau acquisition gọi `releaseOutfit` để trả reservation. Test mới đặt rig B acquire vào microtask trước rig A release, khi B vẫn đang chờ base. Trên A12 test thấy material bị dispose sớm (1 thay vì 0); trên A12F chỉ dispose sau khi B cũng release. Test thứ hai làm base acquire lỗi và kiểm không dispose người còn mặc, đồng thời không giữ ref thừa.

### Kiểm thử A12F

- **A12: 16/16, 0 skip**, gồm 13 kiểm tra A12 được giữ và 3 kiểm tra F4/F5 mới. Sửa kỳ vọng first-wear lite thành body + một trang phục, vẫn kiểm mỗi lần đổi đồ tiếp là một GLB; giữ test bytes/budget/rig/clip/palette/mask/atomic/fallback. Kiểm tất cả 32 GLB, 5 pose × 12 góc: **0 leak nội vùng, 0 thay đổi biên một pixel**, sai số đỉnh tối đa **4,19865e-8 m < 0,01 m**. Cùng **3.840 yêu cầu raster / 240 raster khác nhau**. Log cuối `a12f/a12-acceptance-final.log`; bảng tại `a12f/final-acceptance/`.
- **Fixride 3/3, hold 4/4**, không sửa các test đó. Max palm **2,367179160884249 cm**, hip **0,3987963305700418°**; full/lite rod grip **0,01073624 / 0,01031214 m**, trùng ngưỡng cũ. Preload/rig **9/9**, remote **1/1**; nhóm kite/hold nằm trong suite tổng. Log `hold-ride.log`, `rig-regression.log`.
- Toàn bộ **243 file `tests/*.test.mjs`**, chạy tuần tự từng file với cùng Node loader: base **1.422 pass / 16 fail / 7 skip / 1 todo**, A12F **1.425 pass / 16 fail / 7 skip / 1 todo** (1.449 test). Ghép đúng tên và file của 16 lỗi nền: **0 lỗi mới**. Bảng `a12f/suite-failure-comparison.json`, log base/final đầy đủ. Hai child PGlite giữ handle được SIGTERM sau khi đã ghi lỗi và không có output 35 giây; vẫn tính fail. Lần harness ban đầu không hợp lệ được giữ riêng, lần đối chứng chính thức chạy trên clone độc lập.
- Regression F4 và F5 đều **đỏ trên A12, xanh trên A12F**, log `regression-on-base.log` / `f4-f5.log`. Browser TIER1 dùng material/loader thật cũng kiểm mặc/cởi cả hai giới, byte request, cùng root/skeleton và geometry khôi phục (`browser-lite-policy.json`).
- `game-shot.mjs` cuối **đạt**: vào game lite, **0 pageerror / console error / request JS hoặc GLB hỏng**; log `/work/evidence/shots/a12f-final/summary.json`. Bản game A12 đối chứng có một 404 optional n2s body do blob chưa publish; final không probe body này khi bare lite. Không coi 404 đó là lỗi JS hoặc bỏ khỏi log đối chứng.
- Sáu GLB sửa tái bake lần hai khớp SHA; toàn bộ **36 gzip gunzip và kiểm SHA đạt**. Hai map normal/ORM của sáu bộ sửa giữ byte; 30 GLB khác giữ byte. `a12f/handoff-check.json`, `determinism.json` ghi chi tiết.

### Bàn giao A20 và ảnh

Lệnh tái tạo giữ nguyên:

```sh
node tools/n2_split.mjs /work/attach/A12-in/src /work/evidence/out-assets --design /work/attach/A12
```

`out-assets/` có đủ **36 `.glb.gz` + MANIFEST.json + SHA256SUMS + NEEDS_MESHOPT.txt**. Tổng raw **140.010.468 B**, gzip GLB **103.003.945 B**. Trang phục lớn nhất full **4.449.556 B ≤12 MB**, lite **3.526.008 B ≤4 MB**; tổng dưới trần 420 MB. Chưa có gltfpack trong hộp: mọi packed estimate vẫn là ước tính. A20 dùng đúng lệnh meshopt đã ghi, giữ extras/names/materials và kiểm pose sau pack.

**A20 phải phát hành loader A12F cùng bộ asset/manifest này, giữ nguyên `assets_lite/N1_Nam.glb` và `N1_Nu.glb`.** Không dùng lại quy tắc bare-lite của loader A12. Không repin trong vòng này, không thêm n2s vào OVERSIZE, giữ fallback legacy. Ngân sách GPU thật/perf vẫn thuộc host.

Bằng chứng ảnh nằm tại `/work/evidence/quality/a12f/`:

- `compare-full-long_van-male-forearmL-front.png`: trước/sau F1 cận tay.
- `compare-phone-long_van-male-phone-front.png`, `compare-phone-long_van-male-mid-front.png`, `compare-phone-long_van-forearmL.png`, `compare-phone-long_van-forearmR.png`: trước/sau điện thoại và cự ly vừa. Các PNG gốc 1170×2532 trong `before/` và `after/`; bảng duyệt chỉ thu về CSS 390×844 mỗi nửa.
- `compare-full-trung_thu-male-forearmL-back.png`, `compare-full-trung_thu-male-forearmR-front.png`: chấm/vàng lạc trước/sau.
- `compare-full-trung_thu-female-hip-{left,right}.png`: vệt quần cả hai bên trước/sau.
- `after-scan-{male,female}-{front,back}.png`: lineup đủ tám chủ đề mỗi giới; ảnh full/lite từng bộ ở `after/`.
- `after-scan-{male,female}-{forearmL,forearmR}-{front,back}.png` và `after-scan-{male,female}-hip-{left,right}.png`: lần quét 16 bộ. `a12f/studio-*.json` ghi camera/viewport/tier/request và **0 pageerror** cho các lượt studio.

PNG được tối ưu lossless và kiểm SHA pixel RGBA; frame trùng tuyệt đối chỉ giữ một bản, `quality/a12f/IMAGE_INDEX.json` ánh xạ tên ảnh gốc sang tệp được giữ. Bằng chứng/artifact ngoài Git; không có GLB hoặc file dependency trong commit.

Tổng **389 frame/bảng**, giữ **255 PNG riêng biệt** (134 bản trùng pixel được ánh xạ); PNG khoảng **36,81 MB**. Toàn bộ bằng chứng ngoài out-assets **<50.000.000 B**; toàn gói khoảng **149,1 MB**, dưới trần hộp 300 MB ngay cả trước nén ngoài. `a12f/evidence-check.json` kiểm byte, đường dẫn và danh sách file Git trong phạm vi.

**A12F STATUS: GO cho bản raw bàn giao A20.**
