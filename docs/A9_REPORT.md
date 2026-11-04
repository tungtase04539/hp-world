# A9 / A9F — tán cây dày, atlas nhỏ và sửa màu TIER 1

A9F sửa hai loại chưa đạt: **cau vua 73,3% T1 / 77,3% T3**, **topiary/cây thế 82,9% / 79,0%**. Cả **13/13 loại, 21 kit, 126 góc đo** đều vượt 70%; không có ngoại lệ, không loại khoảng trống khỏi bao lồi. Màu bàng/phượng bớt vàng sáng gắt. Tổng tam giác và số cụm bằng A9; atlas, alpha, thu hồi canvas, `trunkNear` và vị trí/loài J5 được giữ.

**Giới hạn đầu vào:** hộp A9F có snapshot `0821cc9` (một commit `base`), không có object `baabfb66`, ref `rv/A9` ban đầu, `phaseD/jobs/A9.md`, hay `canopy.mjs`/`canopy.html` và bằng chứng thô A9. `rv/A9` local được đặt tại đúng snapshot nhận vào để đối chiếu diff; không nhận đó là kiểm chứng object lịch sử. Phạm vi tệp lấy từ yêu cầu A9F. Ảnh và `world_shots.mjs` ở `/work/attach/A9F-in/ref/` chỉ đọc.

**Không thể tuyên bố đã chạy nguyên tệp canopy.mjs lịch sử.** Phép đo dưới đây dùng bản tái dựng từ mô tả A9, cùng quy ước tử/mẫu số, chạy cùng một script cho trước/sau. T1 tái hiện cả 13 giá trị nhỏ nhất của báo cáo A9 tới 0,1 điểm phần trăm; T3 lệch tối đa 1,1 điểm. Không đổi mẫu số để đưa cau/cây thế qua cổng. Báo cáo A9 trước sửa được giữ ở `/work/evidence/a9f/report-before.md` và trong Git base.

## Thay đổi A9F và phần A9 được giữ

- Cau giữ **17/21 tàu**, **4/6 đoạn/tàu** ở T1/T3. Lá chét tự vẽ phủ rộng hơn trong ô FROND; bỏ thuôn kép cả texture lẫn hình học; thẻ rộng thêm 30%. Độ cong tích phân theo chiều dài tàu, độc lập số đoạn: T1 cũ chỉ có bốn lần giảm góc nên dựng tàu quá thẳng, tạo khe lớn. Thân/bẹ và phân bố tàu hướng tâm giữ nguyên.
- Topiary giữ số thẻ, dùng phân bố đều cả mặt bên/dưới khối lá; các cụm chồng nhau. Cây thế dùng thẻ rộng thấp, hạn chế xoay, còn rõ các tầng mây và thân cong. Pháp tuyến biến thiên trên khối lá giảm mảng thẻ sáng/tối rời.
- Palette giảm biến thiên V từng tem ±25% → ±12%; hạ highlight, chỉnh hue xanh hơn cho bàng/phượng. Tint cụm giảm đỏ ±5% → ±2,5%, lam ±8% → ±4%; độ sáng theo cây ±10% → ±6%. Giữ biến thiên nhẹ giữa cây và một ít bàng ngả mùa.
- Giữ **2048×1024 T2–3 / 1024×512 T0–1**, 24 ô, BARK/WASH liền nhau, canvas ô/tem được thu hồi. Alpha vẫn theo MSAA thực của đích: A2C khi có MSAA, Bayer 4×4 + mip bias +0,35 khi không có. Không sửa shader alpha, LOD, lịch hoa, phản ứng đèn, reduced-motion hoặc đường khôi phục atlas/impostor.
- Không sửa `js/treemap.js`; không đổi hàng đợi, tạo records, hành lang J5, asset hay mã world. Bằng chứng nguồn so A9: 57.204 byte khối hàng đợi/placement và 17.953 byte khối tạo records giống hệt (`placement-guard.json`).

## Canopy ở 20 m

Công cụ: `/work/evidence/a9f/canopy.mjs` + `canopy.html`. Dùng `genKit`, atlas và shader thật, seed `1000 + kit*17`; giữ cụm theo `CROWN` của A9, tắt gió/hoa. Camera ngang cách gốc 20 m, ngắm `(base+top)/2`, FOV 85°, ảnh 512²; phương vị 0°/60°/120° ở T1/T3. Render mặt nạ lá vào đích một mẫu với ordered alpha ở cả hai tier để đếm pixel. Ảnh màu T3 riêng dùng MSAA/A2C.

Tử số là pixel lá (mặt nạ trắng >127), không có thân/cành/nền. Mẫu số là diện tích bao lồi **toàn bộ các ô pixel lá nhìn thấy, biên ±0,5 pixel**. Khe giữa tàu cau, giữa đĩa cây thế, lỗ trong cụm đều nằm trong mẫu số. Không dùng convex-hull exclusion, không lấy khung thẻ trong suốt làm đường bao. 126/126 mẫu mỗi bản không cắt khung. Bảng lấy **nhỏ nhất qua mọi biến thể và cả ba góc**.

| Loài | A9 đo lại T1 | A9F T1 | A9 đo lại T3 | A9F T3 |
|---|---:|---:|---:|---:|
| Xà cừ | 73,6% | 73,6% | 74,1% | 74,1% |
| Bàng | 80,6% | 80,6% | 79,6% | 79,6% |
| Phượng | 78,9% | 78,9% | 79,2% | 79,2% |
| Sấu | 81,0% | 81,0% | 81,4% | 81,4% |
| Bằng lăng | 81,8% | 81,8% | 82,9% | 82,9% |
| Cau vua | 38,7% | **73,3%** | 52,5% | **77,3%** |
| Cắt cụt | 75,0% | 75,0% | 72,9% | 72,9% |
| Đa/si | 80,9% | 80,9% | 79,8% | 79,8% |
| Cây non | 81,4% | 81,4% | 83,0% | 83,0% |
| Topiary/cây thế | 61,6% | **82,9%** | 49,3% | **79,0%** |
| Me tây | 80,3% | 80,3% | 83,0% | 83,0% |
| Cắt trụi/lopped | 81,1% | 81,1% | 74,8% | 74,8% |
| Cọ quạt | 75,3% | 75,3% | 79,4% | 79,4% |

Báo cáo lịch sử ghi cau T3 52,6%, topiary T3 49,4%; bảng trên ghi số đo lại, không gán số cũ cho lần chạy mới. Riêng topiary tròn kit13 đạt 89,6% / 86,8%; cây thế kit14 là giá trị nhỏ nhất 82,9% / 79,0%. Sàn nhỏ nhất toàn bộ kit sau sửa: T1 **73,3%**, T3 **72,9%**. Đây là kiểm kit chuẩn; không mở rộng kết luận sang mọi biến dạng instance/hero GLB.

Nguồn: `canopy-{before,after}/coverage.json`, các `mask-t*-k*-a*.png`, `coverage-summary.json`. Thử ban đầu có MSAA lưu riêng trong `calibration-msaa/`, không dùng trong bảng. Các thử hình học bị bỏ lưu ở `canopy-candidate*/` và `trials/`.

## Màu lá T1

Đo trực tiếp các ô của atlas 1024×512, trung bình có trọng số alpha; `Y′ = 0,2126 R + 0,7152 G + 0,0722 B` trên sRGB chuẩn hóa 0–1. Đây là luma atlas, không phải độ rọi hay luminance tuyến tính của cảnh. Hue tính từ RGB trung bình.

| Ô | Y′ A9 → A9F | Hue A9 → A9F | Phần pixel lá Y′ >0,65, A9 → A9F |
|---|---:|---:|---:|
| Bàng A | 0,627 → 0,537 | 86,2° → 92,9° | 49,5% → 3,5% |
| Bàng B | 0,630 → 0,538 | 87,2° → 94,4° | 51,3% → 2,1% |
| Phượng A | 0,532 → 0,460 | 85,0° → 94,1° | 9,3% → 0,0% |
| Phượng B | 0,535 → 0,461 | 85,1° → 94,2° | 10,1% → 0,0% |

Hai ô cùng loài còn chênh Y′ <0,002 và hue <1,6°. Test raster chặn mean theo từng loài, hue, phần highlight >0,65 ≤10%, độ lệch giữa ô cùng loài ≤0,025 Y′ / 4°. Kiểm cả hai độ phân giải của chín palette dùng cho 13 loại cây. Test vertex kiểm tỉ lệ đỏ/lam 0,93–1,075 và không tăng sáng quá 1,08 (trừ tàu cau/cọ già có màu nâu riêng).

Ở `street_caudat_fwd` T1 10h, cây bên phải vẫn có mặt nhận sáng hơn phía trái nhưng không còn mảng vàng chanh nổi bật như trước. Đối chứng cùng camera, thời gian và gió đứng: ảnh nguyên trạng ở `quality/{before,after}-street_caudat_fwd-t1-day.png`. Phép đọc phụ trên crop (460,0,180,155), chọn pixel xanh G>1,03R và G>1,18B, cho mean Y′ **0,394 → 0,322**; đây không phải segmentation loài hay mẫu số canopy. Nguồn `street-colour.json`, `canopy-*/cells-t{1,3}.json` và ảnh atlas.

## Cụm, tam giác và J5

A9F không thêm cụm hay tam giác. Cụm tính bằng thành phần liên thông tam giác lá; một tàu nhiều quad vẫn là một cụm. Mỗi kit T1 giữ ≥60% T3; tổng **1.972 / 3.215 = 61,34%**. Cau 17/21; topiary tròn 51/83; cây thế 48/77. `kit-counts.json` lưu đủ 21 kit trước/sau.

| Tập đo | Base trước A9 | A9 = A9F | Chênh so base trước A9 |
|---|---:|---:|---:|
| Fixture J5 T1, 7.440 cây | 3.905.718 | 4.085.576 | +4,605% |
| Thế giới thật T0–1, 8.622 cây | 4.443.786 | 4.646.598 | +4,564% |
| Cùng 8.622 records, hình học T2–3 | 10.023.868 | 10.053.754 | +0,298% |
| Một bộ 21 kit T1 | 10.720 | 11.232 | +4,776% |

Mốc trước A9 là fixture/bảng kiểm đã có của A9, không giả định object lịch sử tồn tại trong hộp A9F. Test nay kiểm cả tổng 21 kit lẫn fixture dưới +5%. So trực tiếp với snapshot đầu vào `rv/A9`, chênh tam giác A9F là **0% ở cả hai tier**.

8.622 records runtime `(x,z,sp,kit)` trước/sau có cùng SHA-256 `87c8a3679457efca6fa929ebbc4b95f1144de26183b8820bbaba2f3fc6870ee5`. Fixture vẫn 7.474 vị trí / 7.440 records và giữ hash gốc. Chín hành lang J5 320/062/183/217/218/220/322/547/549, `trunkNear` tại gốc, tọa độ âm, biên ô và bán kính nghiêm ngặt đều qua test. Nguồn `placement-guard.json`, `kit-counts.json`, `tests-a9f.log`.

## Bộ nhớ: điều đã chứng minh và điều chưa đạt

A9F giữ atlas A9. Ước lượng RGBA8 + chuỗi mip đầy đủ, MiB = 2²⁰ byte; canvas là backing store CPU. Không cộng nó vào JS heap hoặc gọi toàn bộ là VRAM.

| TIER | Atlas trước A9 → A9/A9F | GPU có mip | Canvas giữ sau upload |
|---|---|---:|---:|
| 0–1 | 2048×768 → 1024×512 | 8 → 2,67 MiB | 6 → 0 MiB |
| 2–3 | 4096×1536 → 2048×1024 | 32 → 10,67 MiB | 24 → 0 MiB |

Pixel atlas giảm **66,7%**. Tiết kiệm được chứng minh ở T2–3 là **45,33 MiB tổng texture GPU + backing store CPU**: 21,33 MiB GPU và 24 MiB canvas. Impostor vẫn 5,33 MiB tier thấp / 21,33 MiB tier cao. `texture.onUpdate` vẫn thu nguồn canvas về 1×1 và `image=null`; restore tái vẽ nguồn rồi upload/thu hồi lại. Test vòng đời và chọn MSAA tiếp tục đạt.

**JS heap không giảm 25 MB như kỳ vọng.** Số lịch sử A9 dưới đây là **một cặp boot SwiftShader mỗi tier**, sau world build/settle và CDP collectGarbage; A9F không đo lại hay biến tiết kiệm texture thành tiết kiệm heap:

| TIER | Base used JS heap | A9 used JS heap | A9 − base |
|---|---:|---:|---:|
| 1 | 404.385.916 byte | 406.352.539 byte | **+1,97 MB** |
| 3 | 525.335.875 byte | 525.365.753 byte | **+0,03 MB** |

MB ở bảng heap là thập phân. Backing store canvas không được phản ánh đầy đủ trong `performance.memory`. Số boot đơn không cho phép suy giảm/tăng heap ổn định. Phép đo heap cũ được dẫn từ báo cáo A9 nhận vào; dữ liệu thô cũ không có trong hộp A9F.

## Ảnh và tự nhận xét

Đã chạy `/opt/box/game-shot.mjs` trước khi dùng script riêng; `shots/a9f-before` đạt. `street-shot.mjs` giữ luồng vào game và bộ thu lỗi của helper, dùng công thức camera `world_shots.mjs` chỉ đọc. Hai boot Cầu Đất trước/sau đều T1, 8.622 cây, không pageerror, console error, request JS/GLB lỗi hoặc GLB có lần tải cuối thất bại. Viewport 640×360; `quality=lite&qaTier=1&aq=0&weather=clear&seed=314159`, 10h ghim, gió cây =0. Camera thực: mắt (325,941; 3,7; 602,408), đích (330,081; 4,4; 664,270), FOV 62°.

`/work/evidence/quality/` có **24 PNG cây đơn trước/sau** (cau kit8, topiary tròn kit13, cây thế kit14 × T1/T3 × ngày/đêm), hai PNG Cầu Đất và **13 ảnh ghép trước/sau**. Tên ghép: `a9f-cau-t{1,3}-{day,night}.png`, `a9f-topiary-{balls,clouds}-t{1,3}-{day,night}.png`, `a9f-street_caudat_fwd-t1-day.png`; `manifest.json` ghi hash nguồn.

Ảnh cây đơn là rig cô lập dùng shader/texture thật, không phải boot toàn cảnh. Mỗi cặp có cùng camera ở 20 m, phương vị 0°, viewport 480², cùng đèn và exposure 1,18. Cau: mắt y=8, FOV52°; kit13: y=1,5/FOV10°; kit14: y=1,6/FOV11°. Những FOV cận cảnh này **chỉ cho ảnh chất lượng**, phép đo canopy vẫn FOV85°. Ngày dùng hemi 1, sun 1,32; đêm hemi 0,12, sun 0,035, point light màu `#ffdfb2`, cường độ 360, tầm 28 m ở (3,7,4) với cau và (3,2,4) với topiary. T1 dùng ordered alpha, T3 dùng A2C. Màu đêm vàng hơn dưới đèn ấm là phản ứng ánh sáng của cùng vật liệu, không có emissive mới.

Tự nhận xét: cau giữ thân cao thẳng và tàu hướng tâm/rủ, nhưng tán nay gọn, rộng và nặng lá hơn A9; vài chỗ chồng tàu vẫn đọc thành phiến lớn khi nhìn gần. Topiary đã thành khối lá đặc; cây thế còn khoảng hở để đọc thân cong và tầng mây, song mép thẻ có thể lộ dưới đèn điểm mạnh. Bản thử đầu làm cây thế giống nón, đã giảm bề dày và đổi thẻ rộng thấp trước chốt. Bàng Cầu Đất bớt vàng gắt nhưng ánh sáng giữa các mặt tán vẫn khác nhau tự nhiên. Lớp nền sáng che nửa dưới Cầu Đất tồn tại ở cả trước/sau A9F; không ẩn nền trong ảnh và không sửa world/water ngoài phạm vi. Ảnh audit lịch sử có hình học cảnh khác, không dùng thay đối chứng code A9.

Tất cả lượt Chromium là `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Chỉ dùng kiểm chức năng/hình ảnh, không dùng FPS, frame time hay draw-call để kết luận hiệu năng GPU thật.

## A22: kiểm GPU thật còn hoãn

Cần đủ **T1 và T3, ngày 10h và đêm 21h**, trên GPU thật, tại đúng bốn camera:

| Camera | Công thức tái hiện |
|---|---|
| `park_nvt_hb` | (132,70), heading 2,2 rad; mắt ground+1,7 m, ngắm xa 40 m ở ground+3 m; FOV62° |
| `park_anbien_hb` | (-127,142), cùng heading/độ cao/cự ly/FOV |
| `tree_close_anbien` | Cây trong `TREES` gần (-127,142) nhất; mắt lệch (+7,+7), ground+2,5 m; ngắm cây ground+4 m; FOV55° |
| `street_caudat_fwd` | Node traffic gần (326,606), hướng cạnh đầu tiên ra khỏi node; mắt lùi 2 m, ground+1,7 m; đích xa 60 m, ground+2,4 m; FOV62° |

Ở cả bốn camera/tier/giờ: quan sát mép lá, bóng tán, cau và cây thế; di chuyển liên tục trong dải **100–185 m**, đặc biệt qua 100–120 m của T1 và 164–185 m của T3. Kiểm shimmer và LOD pop khi tiến/lùi/quay, **đường ordered-dither T1 trên đích không MSAA**, reduced-motion; mất/khôi phục WebGL context, atlas và impostor sau restore. Lặp trên **điện thoại 390×844, DPR3**, T1/T3, ngày/đêm. Chưa coi các mục GPU/motion/context-restore này đã nghiệm thu nhờ test giả hoặc SwiftShader. A22 cũng giữ kiểm hành lang J5, đặc biệt pano_320 Hồ Sen gần trống.

## Kiểm thử A9F

```sh
node --test tests/a9_trees.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

| Lệnh | Snapshot A9 đầu vào | A9F |
|---|---|---|
| A9 riêng | 8/8 đạt | **10/10 đạt**, 0 skip, exit0 |
| Toàn repo | 1.364 test: 1.336 đạt, 16 lỗi, 12 skip | **1.366 test: 1.338 đạt, 16 lỗi, 12 skip**, exit1 |
| waterbfs | Cả năm đích tới được, exit0 | Cùng năm đích, exit0 |

Không có lỗi mới; tên test, vị trí và số lần lỗi khớp hoàn toàn (`test-comparison.json`). Không chạy Chrome chụp game cùng full suite; test raster mở/đóng Chrome của chính nó trong lượt serial. Test raster dùng canvas/WebGL thật qua `CHROME_PATH` + `PW_PATH` có sẵn; host không có hai công cụ sẽ báo skip rõ, không cài phụ thuộc. Hộp A9F đã chạy thật, không skip. Đối chứng âm: test mới với nguồn A9 lỗi ở tint vertex và cau T1 38,67%; nguồn đã sửa hình học nhưng giữ palette cũ lỗi giới hạn highlight (`regression-*.log`).

16 lỗi nền giữ nguyên:

| Test | Nguyên nhân |
|---|---|
| `a16a_facade`, `a2_npc4_textures`, `a4_cde_art`, `ui3_brand` | Thiếu `sharp` (4) |
| `a3_n1_shoes`: full/lite × `N1_Nam`/`N1_Nu` | Thiếu fixture và `A3_DESIGN_ROOT`, `A3_SOURCE_ROOT`, `A3_LITE_SOURCE_ROOT` (4) |
| `a7_audio` | Thiếu object Git `e5a50f2` |
| `act_compact` | Thiếu object Git `74050a34` |
| `ld_invite` | Thiếu `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html` |
| `j5_fidelity` | Thiếu `audit/facade_fp.json`; hợp đồng cây được kiểm riêng trong A9 |
| `ld_queue_frontage`, `ld_queue_server` | Thiếu `ws` (2) |
| `preship_fixset` | Thiếu `@electric-sql/pglite` |
| `tour_overlay_policy` | Test ghim executable Chrome Windows, không có trong Linux |

Log/bảng thô/script ở `/work/evidence/a9f/`, boot ở `/work/evidence/shots/`, PNG ở `/work/evidence/quality/`; toàn bộ dưới 50 MB. Không cài package, không đưa asset/phụ thuộc vào patch, không push. `git diff --stat rv/A9` chỉ có `js/trees.js`, `tests/a9_trees.test.mjs`, `KNOWLEDGE.md`, `docs/A9_REPORT.md`. Trạng thái dưới đây chốt các sửa A9F theo số đo đã công khai; không chứng nhận các mục GPU thật còn giao A22 hoặc nguồn gốc tệp đo lịch sử bị thiếu.

STATUS: GO
