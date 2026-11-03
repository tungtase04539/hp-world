# A6 — Atlas chữ biển theo ô phố

A6 thay ba atlas giữ suốt phiên bằng một atlas tái sử dụng. Đối chứng TIER 2 giảm **229,899 MiB** tổng texture ước tính; atlas biển còn **21,333 MiB**, một lượt vẽ màu. Bộ A6 đạt **8/8**. Cổng toàn bộ test chưa đạt: D4-03 yêu cầu giữ chính regex `_BRAND` mà đề A6 yêu cầu thay bằng nguồn chung. Test đó nằm ngoài danh sách tệp được sửa; không thêm mã giả để chiều assertion.

Bản hộp bắt đầu ở `4f742637e140baead0aaa7ddc3f2043a64c681e1`, chỉ có nhánh `main`, không có ref `noibo` hoặc lịch sử host. Mọi so sánh trước/sau dưới đây dùng snapshot thực này. Catalogue hiện có 1.154 hàng, 1.046 biển được neo và 90 loại chữ hiển thị; con số 1.256 trong đề thuộc mốc trước.

## Thiết kế và hành vi giữ lại

- `js/shopsign_atlas.js`: một atlas RGBA, 336 ô ở mọi tier. TIER 2–3 dùng 2048², ô 256×48; TIER 0–1 dùng 1024², ô 128×24. Phần chữ giữ tỷ lệ biển 512×77, có đệm nền để tránh lẫn ô ở mip. Chất lượng chỉ phụ thuộc TIER.
- Lưới 64 m lấy tọa độ **đã neo**. Tập cần hiển thị đúng bán kính 250 m quanh camera đang render; tải trước thêm 32 m. LRU không đè ô đang cần hoặc đang đợi worker; tải trước không đẩy ô tải trước hữu ích khác ra để vẽ lại liên tục. Dữ liệu vị trí, UV, ma trận, công việc và cờ được cấp phát một lần.
- Worker OffscreenCanvas vẽ từng biển và mip độc lập, giảm mẫu RGB trong không gian tuyến tính. Main chỉ cập nhật dirty rect bằng `renderer.copyTextureToTexture` của three r160, không tái tải cả atlas hay gọi generateMipmap mỗi lần đi đường. Bản CPU của mip luôn cập nhật để khôi phục context. Fallback không có worker dùng các tác vụ timer riêng.
- Chuỗi `scene.onBeforeRender` cập nhật trước khi project/upload. Tối đa hai công việc mỗi cập nhật, dừng cấp việc khi hết ngân sách 2 ms. Một lệnh GL đang chạy không thể ngắt giữa chừng; các số đo cold upload bên dưới giữ nguyên. Có 5 mức mip ở TIER 2–3, 4 mức ở TIER 0–1; anisotropy 8/4. Chỉ atlas gần có mip, không còn atlas toàn thành phố.
- Một InstancedMesh cả ngày lẫn đêm. Alpha chứa mặt nạ hộp đèn; shader giữ RGB của bảng và lấy `NIGHT_U × LIGHT.signGlow`, có bù phơi sáng `HP_UNLIT_K`. Không thêm texture/lượt vẽ đêm. Instance chưa sẵn bị clip bằng tọa độ hữu hạn; không dùng ma trận toàn số 0. Fade xuất hiện 350 ms, fade theo khoảng cách 230–250 m; biển đã tải trước sẵn khi đi vào vùng nhìn.
- Khối neo/vân tay/luật `none`/ngoại lệ tia ảnh/`?sgd4=strict` giữ nguyên từng byte. Màu ảnh, tương phản chữ, dấu tiếng Việt, cỡ chữ co theo chiều dài và lớp phai ở đáy biển giữ nguyên. Chỉ số palette vẫn là chỉ số catalogue modulo 424 **trước khi lọc**. Các điều kiện FABRIC proc giữ nguyên.
- `isBrand()` và `brandWatchHit()` nhập từ `js/brands.js` là nguồn lọc duy nhất. Test so checksum toàn bộ chỉ số được nhận với bộ lọc base; không sao chép regex/tên thương hiệu vào module mới. `a6/filter-proof.mjs` trích regex trực tiếp từ source base bất biến; `filter-proof.json` xác nhận cả hai bộ lọc nhận cùng 1.154 hàng hiện tại.

## Texture và lượt vẽ

GPU **G** trong các bảng trình duyệt là giá trị nguyên văn `__hp.gpu`:
`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`.
Mỗi JSON số đo lưu cả `__hp.tier` và chuỗi GPU đầy đủ. Công thức ước tính là `w × h × 4 × 4/3`, MiB = 2²⁰ byte; đây không phải VRAM GPU thật.

| __hp.tier | __hp.gpu / loại số | Atlas trước (MiB) | Atlas sau (MiB) | Giảm (MiB) | Trần A6 (MiB) |
| --- | --- | ---: | ---: | ---: | ---: |
| 0 | Không đo trình duyệt; tính layout như TIER 1 | 15,953 | 5,333 | 10,620 | 12 |
| 1 | G; kích thước texture thực | 15,953 | 5,333 | 10,620 | 12 |
| 2 | G; kích thước texture thực | 255,063 | 21,333 | 233,729 | 48 |
| 3 | G; kích thước texture thực | 255,063 | 21,333 | 233,729 | 48 |

Mip thực giữ 5.570.560 byte ở TIER 0–1 và 22.347.776 byte ở TIER 2–3, thấp hơn ước tính chuỗi mip đầy đủ. Không có atlas emissive thứ hai.

| Phép đo tại góc central close | __hp.tier | __hp.gpu | Trước | Sau | Giảm |
| --- | ---: | --- | ---: | ---: | ---: |
| Tổng ước tính texture từ lệnh GL (MiB) | 2 | G | 690,600 | 460,702 | **229,899** |
| Texture đã cấp phát, tìm từ scene (MiB) | 2 | G | 629,142 | 399,247 | 229,896 |
| `renderer.info.memory.textures` (số texture) | 2 | G | 142 | 139 | 3 |
| Texture có kích thước trong inventory GL | 2 | G | 141 | 138 | 3 |

`renderer.info.memory` chỉ có số lượng, không có byte; bảng byte ghép thông tin kích thước/mip của texture với hook cấp phát GL. Có một texture ngoài tập hook 2D/cube nên inventory ít hơn info một texture ở cả hai phía. Dynamic assets có thể khác theo thời điểm; mức giảm riêng atlas 233,729 MiB là xác định từ layout. File `a6/memory-t2.json` và `shots/matched-{base,after}-t2/shots.json` giữ dữ liệu thô. Mốc 854 MiB của audit không được gán cho hộp này: snapshot sau các lượt merge và bộ asset lite khác môi trường audit. A22 đo VRAM/GPU thật sau merge.

Các góc đã chụp sau A6 đều có một lượt vẽ màu biển và không có lượt bóng biển. Trước A6 tạo ba mesh atlas, nhưng `freezeStatic` chia chúng thành nhiều ô: tại TIER 1/G các góc central close/central fwd/DBP lần lượt 49/42/71 lượt màu; TIER 2/G central close là 24. Đây là số submission quan sát, không suy ra tốc độ GPU từ hộp CPU.

## Streaming

`a6/shots/matched-after-t2/streaming.json`: __hp.tier **2**, __hp.gpu **G**. Camera đi từ x=−460 tới 60, z=−459, tốc độ yêu cầu 6 m/s, qua tám ranh ô. PerformanceObserver ghi longtask; hook riêng ghi khoảng bắt đầu/kết thúc phần cập nhật biển. Cửa sổ quanh mỗi ranh là ±2 s, dùng lần camera thực được render qua ranh.

| Ranh X (m) | __hp.tier | __hp.gpu | Longtask main dài nhất (ms) | Cập nhật biển dài nhất (ms) |
| ---: | ---: | --- | ---: | ---: |
| −448 | 2 | G | 7337 | 0,5 |
| −384 | 2 | G | 7337 | 0,2 |
| −320 | 2 | G | 6199 | 0,4 |
| −256 | 2 | G | 118 | 0,3 |
| −192 | 2 | G | 200 | 0,4 |
| −128 | 2 | G | 5811 | 0,3 |
| −64 | 2 | G | 5811 | 0,3 |
| 0 | 2 | G | 11005 | 0,9 |

Không có khoảng cập nhật biển >50 ms trong lượt đi này; raster chạy trong worker. Toàn phiên TIER 2/G có cập nhật lạnh tối đa 5,1 ms. Trong lượt ảnh TIER 3/G sau teleport, đỉnh cập nhật tính cả upload GL là 64,6 ms; chưa xác nhận nguyên nhân driver/CPU cụ thể. Đỉnh này nằm ngoài lượt đi TIER 2 và không bị loại khỏi báo cáo. **Không coi đây là chứng nhận không khựng:** SwiftShader chặn main nhiều giây, camera nhảy hàng chục mét giữa các khung và worker không theo kịp; cuối lượt chỉ 10/74 biển cần thiết đã sẵn. Các longtask toàn game được giữ nguyên trong bảng. Test Node mô phỏng 6 m/s với 60 cập nhật/s qua cùng tám ranh không thiếu biển cần thiết ở bất kỳ bước nào. Chứng cứ này kiểm thuật toán tải trước; A22 vẫn phải xác nhận tốc độ raster/upload và độ mượt trên GPU thật.

## Ảnh và tự đánh giá

Bộ chụp dùng `/opt/box/game-shot.mjs` trước. Lượt nguyên bản TIER 3 trượt vì hộp chỉ được cấp lite GLB; log và summary ở `a6/base-game-shot-t3.log`, `a6/shots/base-t3/`. Bộ A/B dùng `a6/game-audit.mjs`, bản dẫn xuất giữ các kiểm vào game, lỗi JS, JS/GLB tải hỏng và ảnh không trống; thêm camera đúng công thức `shotList()` trong `/work/attach/A6-in/ref/world_shots.mjs`. Máy chủ chỉ đọc chuyển URL GLB full sang payload lite sẵn có **giống nhau cho cả hai phía**; không sửa/sao chép asset vào repo. Thiếu âm thanh/horizon ở TIER 2–3 vẫn ghi đầy đủ, không xoá lỗi khỏi log.

Ảnh 640×360, seed 314159, weather clear, timefreeze. Riêng lúc chờ tải DBP TIER 3 đã tạm dùng viewport 320×180, khôi phục 640×360 khi còn 12 biển chưa sẵn, trước ảnh cuối; camera giữ nguyên (`a6/t3-temporary-viewport.json`). Việc này không áp dụng cho lượt đo streaming/bộ nhớ TIER 2. Trong `a6/shots/matched-{base,after}-t{1,3}/`:

| Góc audit | 10 giờ | 21 giờ |
| --- | --- | --- |
| shopsigns_central_close | `t{tier}_day__shopsigns_central_close.png` | `t{tier}_night__shopsigns_central_close.png` |
| street_central_fwd | `t{tier}_day__street_central_fwd.png` | `t{tier}_night__street_central_fwd.png` |
| street_dbp_fwd | `t{tier}_day__street_dbp_fwd.png` | `t{tier}_night__street_dbp_fwd.png` |

Ảnh ghép ở `/work/evidence/quality/`: `before-after__*.png` và `ref-after__*.png`; `index.json` ghi nguồn trái/phải. Reference 1280×720 được giảm mẫu 2× để so cùng kích thước; ảnh gốc người dùng vẫn chỉ đọc. Ảnh cận bổ sung `sign_detail` nhìn biển catalogue 800, cách 10 m, ban ngày/đêm. Riêng ảnh cận base TIER 3 nằm trong `a6/shots/matched-base-t3-extra/`, nguồn được ghi đúng trong index ghép ảnh.

Hai bộ TIER 1 trước/sau và bộ TIER 3 cuối đều đạt kiểm vào game/ảnh không trống, không pageerror, không JS/GLB lỗi ở lần tải cuối. TIER 1 có 8 ảnh mỗi phía, không lỗi request. TIER 3 có 6 góc audit và 2 ảnh cận mỗi phía (ảnh cận base ở lượt bổ sung); lượt chính base ghi 16 request phụ 404, lượt sau ghi 55 request phụ 404, đều là âm thanh/horizon không được cấp. Đếm này gồm các lần thử lại qua thời gian, không phải lỗi JavaScript. Sáu ảnh audit TIER 3 sau đều xác nhận camera đã chọn đúng, số biển sẵn bằng số cần, một lượt màu/không lượt bóng và kích thước 640×360.

Tự đánh giá: các chữ, vị trí và màu nền phai giữ được ở góc phố; bảng “CÀ PHÊ” cách 10 m vẫn rõ ở TIER 3, ánh sáng đêm TIER 1 giữ sắc đỏ dịu, không thành thẻ trắng. Viền chống răng cưa của chữ cận hơi khác base do raster ở nửa kích thước; ảnh ghép không cho thấy mất chữ hay nhầm ô. Điểm yếu rõ nhất so reference là góc DBP TIER 1 có nửa dưới trống ở cả base lẫn A6; chưa quy được nguyên nhân cho thành phần cụ thể. Probe trên source base đã đồng bộ vị trí/hướng camera chính với camera chụp mà hiện tượng vẫn còn (`a6/shots/base-t1-floor-probe/`, ảnh ghép `quality/baseline-t1-camera-probe.png`); canvas đúng kích thước và điểm kiểm vẫn thuộc canvas game. Bộ ảnh hộp dùng lite GLB/640×360 và không chứng minh được shimmer/độ mượt khi di chuyển trên GPU thật; art director/A22 vẫn cần xem ở cấu hình host.

Lượt sau TIER 3 đầu tiên được lưu riêng ở `a6/shots/initial-after-t3/`: một góc DBP chụp quá sớm, lượt cuối hết timeout, không dùng làm ảnh nghiệm thu. Log cũ có cập nhật tối đa 59,4 ms; giữ lại để không che biến thiên của hộp CPU.

## Kiểm thử và phạm vi

| Lệnh | Base | Sau A6 |
| --- | --- | --- |
| `node --test tests/a6_shopsign_atlas.test.mjs` | Tệp mới | **8 đạt / 0 lỗi** |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | 834 tổng: 821 đạt, 7 lỗi, 6 skip | 842 tổng: 828 đạt, 8 lỗi, 6 skip |

Bộ A6 kiểm LRU không trùng chủ sở hữu/không đè ô bận, bán kính chính xác tại 10 camera Điện Biên Phủ–Cầu Đất–Lạch Tray, một lượt đi hết 324 ô chứa biển (90 loại chữ), bộ lọc bằng checksum base, nền ảnh/palette/FABRIC, mặt nạ đêm/mip/dirty upload, finite clip và kiểm nguồn tám hàm `// @frame` không có cấp phát theo yêu cầu. Ma trận/UV và texture version không đổi khi đi toàn bộ đường.

Bảy lỗi sau đều có trên base, cùng container; log gốc `a6/base-tests.log`, log cuối `a6/final-tests.log`, tổng hợp `a6/test-summary.json`:

| Tệp test | Lý do có sẵn trên base |
| --- | --- |
| `act_compact.test.mjs` | Thiếu Git object lịch sử được test đọc |
| `ld_invite.test.mjs` | Thiếu Git object lịch sử được test đọc |
| `ld_queue_frontage.test.mjs` | Không có package `ws` |
| `ld_queue_server.test.mjs` | Không có package `ws` |
| `preship_fixset.test.mjs` | Không có PGlite |
| `tour_overlay_policy.test.mjs` | Hardcode Chrome Windows không tồn tại trong Linux |
| `ui3_brand.test.mjs` | Không có package `sharp` |

**Lỗi mới:** `wave7_herokit.test.mjs`, D4-03, dòng 24. Test ép literal `const _BRAND = /\b(`, lời gọi `_BRAND.test(name)` và `_sgBg(an[5])` trong world. A6 yêu cầu bỏ regex và chuyển vẽ sang module nên assertion cần chuyển sang kiểm import/filter nguồn chung cùng callback nền ảnh. Đề xuất chính xác ở `/work/evidence/a6/claude-d4-03.patch`; bản test đề xuất chạy riêng trong evidence đạt 6/6 (`d4-03-proposed.log`). Đây **không** phải kết quả pass của cổng chính thức. Không sửa tệp test ngoài allowlist.

Chỉ sáu tệp được đổi: `js/world.js`, `js/shopsign_atlas.js`, `js/shopsign_atlas_worker.js`, `tests/a6_shopsign_atlas.test.mjs`, `KNOWLEDGE.md`, báo cáo này. Prefix/suffix ngoài khối biển world khớp base từng byte, khối neo khớp checksum và mảng neo trước/sau khớp ở TIER 1–3. `a6/scope.json`, `a6/world.diff` lưu bằng chứng. `git diff --stat noibo` không chạy được vì không có ref, bằng chứng `a6/diff-noibo.log`; dùng `git diff --stat 4f74263` trong `a6/diff-base.log`. Không tạo ref giả, không push/deploy.

Claude khi merge: **bỏ entry `_BRAND` của `world.js` khỏi `tools/data/brand_grep_baseline.json`** do A5 sở hữu, và phối hợp cập nhật D4-03 theo patch chứng cứ trước khi chạy lại cổng toàn bộ test. A6 không sửa hai tệp ngoài phạm vi này.

STATUS: NO-GO: D4-03 yêu cầu giữ regex đã bị A6 thay thế; cần sửa test ngoài phạm vi và chạy lại cổng tích hợp
