# A9 — tán cây Hải Phòng và atlas lá

Bản sửa làm dày tán phượng, bàng, sấu và các cây bóng mát, giữ nguyên toàn bộ quyết định vị trí/loài của J5. Atlas lá giảm còn một phần ba số pixel; canvas CPU được thu hồi sau upload và tái dựng khi khôi phục WebGL. **Chưa nghiệm thu đầy đủ:** cau và cây thế nhiều tầng chưa đạt sàn 70% theo phép đo bao lồi toàn tán; mức giảm JS heap 25 MB chưa được chứng minh. Bản này cần A22 xem hình trên host trước khi gộp.

## Phạm vi và thay đổi

- Base trong hộp là snapshot `4f7f7be` (đã chứa J5), chỉ có một commit gốc. Không có object `3df64070` hay ref `noibo`; alias local `noibo` trỏ đúng snapshot đầu để chạy lệnh diff được giao. Ảnh audit 31/10 từ `3df64070` là đối chiếu hình, không phải đối chứng code duy nhất.
- Lá tự vẽ bằng canvas, có nhiều lớp lá chét sáng/tối và đường bao thùy. Phượng giữ vòm dù/lá kép, bàng giữ tầng ngang và hoa thị lá, sấu giữ vòm cao. Tán cắt cụt/lopped có chồi hồi phục dày hơn. Các cụm TIER 1 được gộp lên thẻ lớn hơn; pháp tuyến liên tục giảm các miếng sáng/tối rời.
- Sàn giữ cụm theo loài 0,96–0,97 được áp dụng sau khi tạo bản ghi vị trí/loài. Đây là tỷ lệ giữ cụm, không phải phần trăm độ phủ pixel. TIER 0–1 dùng ngân sách cụm 0,61; chất lượng không phụ thuộc cảm ứng.
- 24 ô atlas đóng kín 8×4 đơn vị: tám ô lá rộng hai đơn vị, 16 ô vuông; BARK/WASH vẫn liền nhau. Vẽ ô 512² rồi thu xuống, giải phóng ô và tem tạm ngay sau dùng.
- Alpha-to-coverage theo MSAA thực của framebuffer đang vẽ. Đích không MSAA dùng alphaTest với Bayer 4×4 cố định, mip bias +0,35 và bù độ phủ. Shadow có ngưỡng riêng chốt trong shader. Reduced-motion giữ pha gió đứng yên.
- Lá nhận một phần ánh sáng từ mặt khuất của PointLight hiện có (0,55), theo màu và suy giảm cự ly của đèn. Không thêm đèn hay emissive cho tán.
- `texture.onUpdate` đặt `image=null` và thu canvas về 1×1. `webglcontextrestored` vẽ lại atlas bằng seed cố định và nướng lại impostor. Giữ API `trunkNear`, LOD và lịch hoa.

Các commit code: `9e3fb48` (checkpoint trước phút 60), `439430f`, `4adbb2d`; mỗi commit có mục KNOWLEDGE đi kèm. Chỉ sửa `js/trees.js`, `tests/a9_trees.test.mjs`, `KNOWLEDGE.md`, báo cáo này.

## Độ phủ tán ở 20 m

Script ngoài repo: `/work/evidence/a9/canopy.mjs` và `canopy.html`. Render hình học/shader/atlas thật bằng Chromium, camera ngang cách gốc 20 m, ngắm tâm tán, FOV 85°, ảnh 512²; ba phương vị 0°/60°/120° của mọi kit (21 kit × hai tier × ba góc = 126 mẫu mỗi bản). Tắt hoa và gió; tử số chỉ pixel lá, không tính thân/cành/nền. Mẫu số là bao lồi các ô pixel lá nhìn thấy, có biên ±0,5 pixel; không dùng hình vuông trong suốt của thẻ làm đường bao. Không mẫu nào bị cắt khung. Base dùng retention 0,96 thống nhất để so kit; bản A9 dùng sàn theo loài. Bảng là **giá trị nhỏ nhất**, không phải góc đẹp nhất hay trung bình. Dữ liệu gốc: `canopy-{base,current}/coverage.json`, tổng hợp `coverage-summary.json`.

| Loài | Base T1 | A9 T1 | Base T3 | A9 T3 |
|---|---:|---:|---:|---:|
| Xà cừ | 53,6% | 73,6% | 64,3% | 74,1% |
| Bàng | 46,5% | 80,6% | 61,2% | 79,6% |
| Phượng | 58,0% | 78,9% | 66,6% | 78,4% |
| Sấu | 57,0% | 81,0% | 69,5% | 81,4% |
| Bằng lăng | 66,6% | 81,8% | 73,7% | 82,9% |
| Cau vua | 20,7% | **38,7%** | 29,9% | **52,6%** |
| Cắt cụt | 30,5% | 75,0% | 27,7% | 72,5% |
| Đa/si | 56,0% | 80,9% | 66,1% | 79,6% |
| Cây non | 56,5% | 81,4% | 65,8% | 81,9% |
| Cây thế/topiary | 42,3% | **61,6%** | 45,3% | **49,4%** |
| Me tây | 68,4% | 80,3% | 70,1% | 83,0% |
| Cắt trụi/lopped | 16,1% | 81,1% | 22,3% | 74,5% |
| Cọ quạt | 48,3% | 75,3% | 56,2% | 79,2% |

11/13 loại vượt 70% ở cả hai tier. Cau còn khoảng trống giữa các tàu; cây thế có các đĩa lá rời. Phép đo bao lồi tính cả những khoảng này. Giữ rõ ngoại lệ, không gọi chúng đạt và không đổi mẫu số sau khi thấy kết quả. Cọ có quạt 270° và đạt sàn. Kiểm toàn bộ biến dạng từng cây/hero GLB ngoài phạm vi mẫu kit này cần A22 trên host.

## Cụm lá và tam giác

Đếm cụm bằng thành phần liên thông của các tam giác lá, không lấy vertex/4 vì một tàu cau có nhiều quad. Mọi kit TIER 1 giữ ≥60% số cụm TIER 3; tổng 21 kit là **1.972/3.215 = 61,34%**. Chi tiết trong `clusters-current.json` và test Node.

| Loài | Cụm T1 / T3 theo biến thể |
|---|---|
| Xà cừ | 125/205; 132/217 |
| Bàng | 193/317; 202/331 |
| Phượng | 115/189; 112/184 |
| Sấu | 133/217 |
| Bằng lăng | 99/162 |
| Cau vua | 17/21 |
| Cắt cụt | 27/41; 52/83; 30/47 |
| Đa/si | 214/351 |
| Cây non | 33/55; 28/46 |
| Topiary | 51/83; 48/77 |
| Me tây | 280/459 |
| Lopped | 33/55; 29/47 |
| Cọ quạt | 19/28 |

Tam giác dưới đây là tổng hình học kit gần gán cho cùng tập vị trí, không phải số draw-call hay tam giác thực vẽ trong một khung. Impostor vẫn sáu tam giác/cây; hero GLB và hố cây giữ nguyên.

| Tập đo | Base | A9 | Chênh |
|---|---:|---:|---:|
| Fixture J5, T1, 7.440 cây | 3.905.718 | 4.085.576 | +4,605% |
| Thế giới thật, T0–1, 8.622 cây | 4.443.786 | 4.646.598 | +4,564% |
| Cùng tập 8.622 cây, T2–3 | 10.023.868 | 10.053.754 | +0,298% |
| Một bộ 21 kit, T1 | 10.720 | 11.232 | +4,776% |

Cả fixture lẫn toàn thế giới TIER 1 nằm dưới trần +5%. Nguồn: `kits-{base,current}.json`, `triangles-world.json`, bản ghi cây trong summary ảnh. Byte guard xác nhận 56.623 byte UTF-8 đoạn hàng đợi/đặt cây và 17.953 byte đoạn tạo records giữ nguyên (`placement-source-guard.json`). Hash 7.474 vị trí và 7.440 bản ghi loài/kit khớp base.

| Hành lang J5, bán kính 40 m | 320 | 062 | 183 | 217 | 218 | 220 | 322 | 547 | 549 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Base = A9 (fixture J5) | 2 | 15 | 6 | 3 | 13 | 23 | 21 | 15 | 15 |
| Base = A9 (runtime thật, T1/T3) | 2 | 28 | 7 | 2 | 14 | 21 | 20 | 17 | 18 |

`trunkNear` được kiểm ở mọi gốc giữ lại, tọa độ âm, biên ô và bán kính nghiêm ngặt. Test A9 dùng lại chính tọa độ/hợp đồng fixture trong J5; không import cả test J5 vì nó dừng sớm khi thiếu `audit/facade_fp.json` của hộp.

## Bộ nhớ và alpha

Ước lượng texture **RGBA8 + chuỗi mip đầy đủ**, đơn vị MiB (2²⁰ byte); số canvas là backing store CPU, không phải JS heap. Bảng không tính driver overhead. Impostor giữ nguyên: 5,33 MiB thấp / 21,33 MiB cao.

| TIER | Atlas base → A9 | GPU base → A9 | GPU giảm | Canvas giữ sau upload base → A9 |
|---|---|---:|---:|---:|
| 0–1 | 2048×768 → 1024×512 | 8 → 2,67 MiB | 5,33 MiB | 6 → 0 MiB |
| 2–3 | 4096×1536 → 2048×1024 | 32 → 10,67 MiB | 21,33 MiB | 24 → 0 MiB |

Số pixel/VRAM atlas giảm **66,7%**. TIER 2–3 giảm tổng cộng **45,33 MiB GPU + backing store CPU**. Không thể gọi đây là giảm ≥40 MiB VRAM riêng của một atlas vốn chỉ 32 MiB. Canvas mới tạm lúc dựng là 2/8 MiB rồi về 0; các tem/ô tạm cũng thu hồi. `stats().mem` của game dùng MB thập phân nên hiện 2,8/11,2 và 0.

| TIER | Base used JS heap | A9 used JS heap | Chênh A9 − base | Alpha lúc đo A9 |
|---|---:|---:|---:|---|
| 1 | 404,385,916 byte (404.39 MB) | 406,352,539 byte (406.35 MB) | +1.97 MB | `ordered-alpha-test` |
| 3 | 525,335,875 byte (525.34 MB) | 525,365,753 byte (525.37 MB) | +0.03 MB | `alpha-to-coverage` |

Đây là một cặp boot mỗi tier, cùng điều kiện và cùng 8.622 cây; chưa chứng minh giảm 25 MB JS heap. Backing store canvas nằm ngoài phần lớn phép đo heap này; không đồng nhất nó với heap. Dữ liệu: `memory-summary.json` và `matrix/*-day/summary.json` (JSON lớn được gzip sau khi tổng hợp).

Mọi lượt đều ghi `__hp.tier` đúng 1/3. `__hp.gpu`: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.


Đo heap sau world build và settle, gọi CDP `HeapProfiler.collectGarbage` trước khi đọc `performance.memory.usedJSHeapSize`. Không suy giảm heap từ số byte canvas. CPU SwiftShader không chứng nhận dung lượng GPU vật lý/FPS. Probe WebGL thực (`canopy-current/restore-t{1,3}.json`) chứng minh source atlas được giải phóng, khôi phục context tạo lại nguồn và upload/giải phóng lần nữa; MSAA target bốn mẫu chọn A2C, target đơn mẫu chọn ordered alphaTest.

Probe LOD T1/T3 đi từ 20 đến 205 m: không mất cây; chồng LOD có chuyển tiếp qua dither. Hai lần render đứng yên tại từng cự ly cho **0 pixel khác biệt** (`lod-t*.json`); điều này không thay cho kiểm shimmer khi chạy camera trên GPU thật. Probe đèn điểm bên dưới tán: 40.322/37.299 pixel sáng ở T1/T3; tắt đèn hoặc chuyển đèn ngoài tầm cho 0 pixel sáng (`night-t*.json`).

## Ảnh và điều kiện QA

Đã dùng công cụ hộp `/opt/box/game-shot.mjs` trước (bằng chứng `boot/base-t1-day`). Script bằng chứng `game-both.mjs` phát triển từ helper đó, chọn nhân vật/vào solo, giữ bộ thu lỗi JS/GLB và tái hiện bốn công thức camera của `ref/world_shots.mjs`.

**Bốn nhóm đối chứng đều đạt kiểm tra chức năng của helper**: 32 ảnh nguyên trạng, viewport 640×360. A9 T1/T3 và base T1 mỗi nhóm có một boot tám ảnh; base T3 dùng hai boot đã hoàn tất trước đó (mỗi boot bốn ảnh ngày hoặc đêm). Lượt base T3 chụp lặp được dừng để hoàn tất kiểm thử trong giới hạn thời gian; summary dở giữ ở `base-t3-repeat-stopped/`. Bộ phụ ẩn nền có đủ 16 ảnh A9, tám ảnh base T1 và một phần base T3; không dùng phần base T3 dở làm đối chứng chính. Không pageerror, console error, request JS/GLB cùng origin lỗi hay GLB có lần tải cuối thất bại. Mỗi ảnh có thống kê pixel không trống. `capture-summary.json` ghi đủ kết quả.

Bản ghi runtime base/A9 ở cả T1 và T3 khớp toàn bộ `(x,z,loài,kit)` của 8.622 cây; `placement-world.json` lưu hash và số cây thật quanh chín hành lang J5.


`quality=lite&qaTier=1|3&aq=0&weather=clear&seed=314159`; thời gian được ghim qua API; tắt gió cây khi đối chiếu. TIER 3 dùng atlas/hình học TIER 3 nhưng máy chủ bằng chứng dùng file `assets_lite/` tương ứng khi URL `assets/` không có file, do hộp chỉ nhận `--assets lite`. Không chỉnh file asset hay game để làm việc này. Summary ghi `__hp.tier`, `__hp.gpu`, camera pose, request lỗi, cây và heap.

| Camera / tên PNG | Vị trí và hướng theo audit |
|---|---|
| `park_nvt_hb` | (132,70), heading 2,2 rad, mắt +1,7 m, ngắm xa 40 m ở +3 m, FOV 62° |
| `park_anbien_hb` | (-127,142), cùng hướng/độ cao/FOV |
| `tree_close_anbien` | Cây trong `TREES` gần (-127,142) nhất; mắt lệch (+7,+7) ở +2,5 m, ngắm cây +4 m, FOV 55° |
| `street_caudat_fwd` | Node giao thông gần (326,606); mắt lùi 2 m theo cạnh đầu tiên, ngắm xa 60 m, FOV 62° |

Ảnh nguyên trạng: `/work/evidence/a9/matrix/{base,current}-t{1,3}-{day,night}/<camera>.png`. Lớp nền nước che đường/cỏ tại các góc audit xuất hiện trên **cả base và A9**; raycast vẫn tìm thấy đường/đất đúng cao độ. Manual render và tắt frustum culling không giải quyết. A9 không sửa world/water/horizon ngoài phạm vi. Bộ phụ `matrix-clear/` chỉ ẩn các object `water` và `horizon_ground` lúc chụp, để thấy tán trong bối cảnh công viên. Không dùng bộ phụ làm chứng minh game nguyên trạng đã đạt. Ảnh ghép trước/sau dùng ảnh nguyên trạng ở cả hai phía; ảnh cạnh audit dùng A9 ẩn nền và ghi nhãn can thiệp. Bằng chứng chẩn đoán giữ tại `ground-diagnostic/`, ảnh cũ ở `matrix-raw/`.

Ảnh ghép `/work/evidence/quality/`: `a9-before-after-t{1,3}-{day,night}-<camera>.png` (16), `a9-reference-t{1,3}-{day,night}-<camera>.png` (16), `a9-species-<loài>-t{1,3}.png` (26), `a9-point-light-t{1,3}.png` (2), `a9-night-before-after-t{1,3}.png` (2). Ảnh audit gốc chỉ đọc; trong ảnh ghép được thu nhỏ đúng tỷ lệ. `manifest.json` ghi hash nguồn và các điều kiện.

Tự nhận xét: tán bóng mát không còn nhìn như bộ xương ở T1; lớp lá có chi tiết sáng/tối và phượng/bàng/sấu phân biệt được qua hình. Ở gần, vài cụm vẫn thành miếng lá lớn và có thể giao nhau; T3 ở góc công viên còn lộ các mảng phẳng quanh đầu cành, bóng phía trong hơi phẳng. Tán đêm ngoài tầm đèn còn tối, còn dưới đèn có phản ứng vật liệu. Cau/cây thế chưa đạt số đo nghiêm ngặt nêu trên. Góc `tree_close_anbien` trên snapshot hiện tại bị tường công trình che phần dưới, nên phải xem thêm mẫu cây đơn 20 m. Ảnh công viên của audit có bồn hoa/hạ tầng khác các job đã gộp; chỉ lấy tán làm tiêu chí A9.

A22 nên chấm cả bốn góc trên ở T1/T3, ngày 10h/đêm 21h, đặc biệt mép tán bàng và phượng ở góc công viên; bổ sung camera ngang 20 m và di chuyển qua 100–120 m (T1), 165–185 m (T3). Xem quạt cọ/cau và cây thế riêng; kiểm đổi reduced-motion và mất/khôi phục context trên GPU host. Kiểm pano_320 để xác nhận hành lang Hồ Sen vẫn gần trống, rồi các đối chứng pano_062/183/217/218/220/322/547/549. Không dùng hình đã ẩn nền để chấm pass toàn cảnh.

## Kiểm thử

```sh
node --test tests/a9_trees.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
```

| Lệnh | Kết quả cuối | Đối chứng base |
|---|---|---|
| A9 riêng | 8/8 đạt, exit 0 | Test mới |
| Toàn repo (không Chromium chạy cùng) | 1364 test; 1336 đạt, 16 lỗi, 12 skip; exit 1 | 1356 test; 1328 đạt, 16 lỗi, 12 skip |
| waterbfs | exit 0; tới được cả năm đích | exit 0, cùng kết quả |

**Toàn bộ lỗi cuối đều trùng test/vị trí lỗi base; không phát sinh lỗi mới.** Ba lỗi time-budget/retry của lượt có Chromium không còn trong lượt kiểm cuối. Log: `tests-a9.log`, `tests-verified.log`, `water-verified.log`, `verified-exits.txt`; `test-comparison.json` và `verified-failures.txt` đối chiếu với base theo từng tên test/vị trí. Node `v24.21.0`.


16 lỗi đã có trên base, với log đầy đủ `tests-base.log` và trích `base-failures.txt`:

| Test | Lỗi base / điều kiện hộp |
|---|---|
| `a16a_facade`, `a2_npc4_textures`, `a4_cde_art`, `ui3_brand` | Thiếu `sharp` (bốn lỗi) |
| `a3_n1_shoes` | Bốn case full/lite × nam/nữ thiếu bộ fixture A3 và biến đường dẫn |
| `a7_audio` | Thiếu object Git `e5a50f2` |
| `act_compact` | Thiếu object Git `74050a34` |
| `ld_invite` | Thiếu lịch sử chứa `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html` |
| `j5_fidelity` | Thiếu `audit/facade_fp.json`; kiểm riêng cây J5 trong A9 đạt |
| `ld_queue_frontage`, `ld_queue_server` | Thiếu `ws` (hai lỗi) |
| `preship_fixset` | Thiếu `@electric-sql/pglite` |
| `tour_overlay_policy` | Test ghim Chrome Windows, không có executable trong Linux |

Lượt toàn repo đầu tiên khi CPU Chromium đang chạy có thêm hai assertion time-budget ở `j13b_ai` và một retry timeout ở `ld_load`; giữ log `tests-final.log` làm dấu vết. Lượt cuối không chạy cùng Chromium và được đối chiếu riêng ở bảng trên.

Không cài phụ thuộc, không thay asset/placement, không sửa file ngoài danh sách, không push/deploy. Bằng chứng nằm trong `/work/evidence/a9/` và `/work/evidence/quality/`, tổng khoảng 48,94 MB (thập phân), dưới 50 MB. Summary lớn đã gzip; tám bản PNG base T3 trùng từng byte được bỏ bản sao trong `matrix-raw`, ảnh gốc vẫn nằm ở `matrix` (`deduplicated-images.json`). `git diff --stat noibo` chỉ có bốn file được phép; xem `diff-stat.txt`.

STATUS: NO-GO: cau/topiary chưa đạt 70% bao lồi toàn tán; chưa chứng minh giảm JS heap 25 MB; ảnh toàn cảnh cần A22 xác nhận trên host.
