# A8 — Lê Chân: đèn đêm và LOD

Kiểm tra 01/11/2026; checkpoint đèn/LOD `9d4f377` lúc18:46UTC (phút39). Repo trong hộp chỉ có nền `42c6173d06b592a4bb6f05280b9aa3e074d3b3bf` (snapshot được giao là tonghop `3df64070`, object này không có trong hộp). Chỉ sửa phạm vi được giao; không sửa world/assets/registry/server, không push/deploy.

Đã làm: một đèn rọi ấm phía bắc/mặt trước theo bảng Cảng Đêm (màu #ffd29a, chủ đích khoảng 2900 K), không bóng; 800 cd, tầm 26 m, góc 0,42 rad, penumbra 0,65, nhắm thân trên tại statueBase + 4,7 m; viền/fill có texture theo NIGHT_U, tắt ban ngày; gộp housing/rim/lens và pool/halo. TIER0 không đèn thật. Bó vỉa gộp stone|core, bỏ mặt khuất; module TIER1 3.984 tam giác.

| Asset | Trước | Sau (chưa meshopt) | Tam giác trước → sau | Texture |
|---|---:|---:|---:|---|
| Full | 30.883.596 B | 7.225.832 B | 329.734 → 58.000 | 2×4096 + 2×2048 → 4×2048 |
| Lite | 554.348 B | 1.526.248 B | 39.568 → 3.000 | 4×1024 |

Albedo JPEG q90/4:4:4, normal JPEG q98/4:4:4, hai map khác PNG. PNG normal vượt trần8MB. PSNR albedo41,36/42,43dB so với ảnh nguồn đã resize; sai số góc normal trung bình0,78°/0,75° (max4,12°/4,31°, so với map nguồn resize cùng cỡ bằng Lanczos3); QEM giữ432 UV chart; hàn180.682 đỉnh nguồn thành164.865 vị trí hình học, giữ797 junction/cực trị. Co cạnh theo tổng bình phương khoảng cách tới mặt phẳng, thử điểm tối ưu trên cạnh rồi endpoint/midpoint hợp lệ; ưu tiên vùng đầu, kiểm link condition, không lật mặt/UV, không tạo biên hở. Bbox sai lệch tương đối tối đa1,85e-8 (0,00000185%), giữ nguyên node transform và skeleton-none như nguồn. Không rebake atlas. Hai lượt dựng độc lập cùng SHA/gzip; xem `a8/determinism.json`. Tổng module + tượng lite6.984 tam giác. Không thêm impostor hay ngưỡng chuyển LOD; bộ nạp hiện có giữ hysteresis250/280m. Bbox/node transform đồng nhất giúp twin không nhảy vị trí; không đụng A20 để thay ngưỡng hoặc chuyển tiếp.

`node --test tests/a8_lechan.test.mjs`: **6/6 đạt**, không skip trong hộp. Kiểm parse/limits/SHA/materials/node transforms, skeleton-none, topology/biên hở/Euler characteristic, bbox, normals, tính tất định/UV seam; builder TIER1 và đèn TIER0/1/3.

`node tools/lm_check.mjs`: **lỗi có sẵn trên base**: không tìm được package `three` (root không có node_modules). Log `a8/{base,final}-lm-check-plain.log`. Kiểm thêm bằng loader repo: `node --import ./tests/net/register.mjs tools/lm_check.mjs`. Cùng bốn lỗi trên base và A8: dinhhk/lechan vượt margin15m, nhnn68.359>60.000 tam giác, nhahat7>6calls. `node --import ./tests/net/register.mjs tools/lm_check.mjs lechan --both --margin 30`: **đạt cả hai tier**, 0 NaN/pháp tuyến lỗi/tam giác suy biến; log `a8/lechan-check.log`. Sân Lê Chân rộng32×36,5m nên margin30 cho khung footprint nhỏ là có chủ đích; không đổi kích thước để làm vừa checker.

Lệnh suite đúng yêu cầu `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` không tự kết thúc sau lỗi PGlite trong `ld_queue_frontage`; base cũng treo hơn10phút. A8 dừng watchdog180s, ghi `final-suite-exact.status.json`; không coi timeout là pass. Để lấy toàn bộ kết quả, thêm `--test-force-exit` cho cả hai cây: base732pass/14fail/2skip, A8 **738pass/14fail/2skip**, không thêm lỗi. Base sạch từ `git archive 42c6173`, dependencies đã cấp sẵn, `GIT_DIR`/`GIT_WORK_TREE` chỉ trỏ đọc kho hiện có cho các bài test git. Bằng chứng: `a8/base-suite-git.log`, `a8/final-suite-confirm.log`, `a8/suite-comparison-final.json`.

Các lỗi nền (tên test đầy đủ, stack và assertion nằm trong hai log trên):

| Tệp | Lỗi nền |
|---|---|
| `act_compact.test.mjs` | 1: thiếu object lịch sử74050a34 |
| `audio_review.test.mjs`, `npc_talk_runtime.test.mjs` | 2: DOM giả thiếu `dots.append` |
| `en_polish.test.mjs` | 1: thiếu chuỗi EN “Active tasks · your progress” |
| `ld_invite.test.mjs` | 3: đường dẫn ảnh `hero-`, regex PUBLIC_SOLO và thiếu object4c29ddead |
| `ld_queue_frontage.test.mjs`, `ld_queue_server.test.mjs`, `preship_fixset.test.mjs` | 3: PGlite `substring` trên undefined trong dependency được cấp |
| `preship_fixset.test.mjs` | 2: không có PowerShell; subprocess rollback trả null thay0 |
| `tour_overlay_policy.test.mjs` | 1: đường dẫn Chrome Windows cố định |
| `wave7_atlas.test.mjs` | 1: canvas giả không có dữ liệu `getImageData().data` |

Một lượt chịu tải CPU đồng thời có thêm lỗi thời gian ở `LD preload/stream/retry: crash, tier1`; input ba tệp liên quan giống hệt base. Năm cặp base/A8 riêng lẻ đều đạt, và suite xác nhận cuối không còn lỗi này (`ld-crash-recheck.json`). Không sửa tests ngoài A8 hay cài gói để che lỗi.

Số lượt vẽ cấu trúc của khu tượng (module + một GLB + fixture, trước `freezeStatic` gộp chung vật liệu giữa các địa danh; không gồm cây xếp hàng của thành phố, nhãn UI, shadow/postprocess):

| TIER | Ngày trước → sau | Đêm khô trước → sau | Sau, có mưa |
|---|---:|---:|---:|
| 1 | 26 → 10 | 34 → 11 | 12 |
| 3 | 26 → 9 | 30 → 10 | 11 |

Tính trực tiếp bằng builder.flush và traverseVisible; `a8/site-{base,final}-t{1,3}.json`, script `a8/site-counts.mjs`. Không dùng renderer.info của TIER3 (chỉ thấy fullscreen pass cuối) làm số lượt vẽ khu tượng, không suy diễn hiệu năng CPU.

Ảnh tại `a8/captures/`, đối chiếu tại `quality/`. So nguồn/medium bằng cùng phép chiếu tâm pixel: silhouette IoU **100%** ở camera normal (422 pixel), **99,86%** ở 8 m (11.831/11.847 pixel). Sai khác RGB tuyệt đối trung bình 3,19/255 và 2,46/255; PSNR 32,25 dB và 29,70 dB. Đây là mô tả ảnh thực, không thay cho đánh giá bằng mắt; ở normal, tượng chỉ cao khoảng 48 pixel nên IoU 100% không có nghĩa hình học giống hệt. Cả hai mặt nạ được raster CPU từ GLB với đúng node transform/placement/camera, cùng quy tắc tâm pixel; không dùng sự khác nhau giữa canvas antialias và mask nhị phân làm sai lệch IoU. Script `a8/{project-mask,photometry-mask,compare-day}.mjs`, phương pháp `a8/source-mask-method.json`, số đo `a8/day-source-medium.json`. Đèn có hình khối rõ ở8m. Ảnh normal TIER3 ban đầu (`base-t3/day-normal`, `final-t3/day-normal`) chụp trước GLB reveal, **không dùng để đánh giá LOD**. Lượt `phot-t3`/`source-t3` chờ root statue visible và layer hợp camera, xác nhận58.000/329.734 tam giác; quality INDEX trỏ đúng các ảnh này.

Photometry từ ảnh640×360, cùng camera normal audit `(-212,582;17;216,658)` nhìn `(-234;10;166)`, FOV56°,21:00/clear. Mặt nạ tượng là hợp các tam giác GLB thực đang hiển thị, chiếu CPU và lấy mọi tâm pixel phủ bởi silhouette; mask mặt lát dùng depth pass chọn mặt phẳng lát xám bên trong sân (y2,10m±0,007), loại trục đỏ, vật che và chữ nổi. Mặt lát chỉ tính pixel mask đặc, loại viền antialias. Tượng dùng mask nhị phân tâm pixel để tránh việc canvas vẽ hàng chục nghìn tam giác rất nhỏ tạo khe alpha nội bộ; đo toàn bộ silhouette, không chỉ vài pixel có alpha gần 1. Bản số đo canvas ban đầu được giữ riêng trong `luminance-canvas-mask.json`, không dùng làm kết luận cuối. Y tuyến tính=0,2126R+0,7152G+0,0722B sau inverse-sRGB; đo thêm cùng trọng số trên sRGB để đọc trực tiếp ảnh.

| TIER | Pixel tượng / sân | Y tượng / sân (tuyến tính) | Tỷ lệ sRGB |
|---|---:|---:|---:|
| 0 | 410 / 971 | **3,80×** (Y 0,13115/0,03451) | **1,90×** |
| 1 | 410 / 971 | **4,73×** (Y 0,16341/0,03455) | **1,91×** |
| 3 | 422 / 447 | **4,66×** (Y 0,14775/0,03169) | **1,93×** |

TIER 1/3 và fallback TIER 0 đều vượt 1,5× ở cả hai cách đo. TIER 0 dùng fill/rim có texture 0,95 + 0,28×rim theo NIGHT_U, không có SpotLight; hình khối phẳng hơn TIER 1/3 nhưng vẫn giữ sắc đồng và dáng tượng. Không chọn vùng tối tuỳ ý: depth mask dùng toàn bộ phần lát xám hợp điều kiện và nhìn thấy. Mask/số thô ở `a8/captures/phot-t{1,3}/*mask.png`, `a8/luminance.json`, script `a8/measure.mjs`. View8m không có mặt lát trong khung nên không báo tỷ lệ nền giả. Ảnh audit được resize chỉ để so hình, không dùng để đo tỷ lệ giữa hai GPU khác nhau. Lượt nguồn đầu bị SIGTERM sau khi lưu ảnh close8, trước khi hoàn tất mask/summary; giữ ảnh đó, không gán pass cho summary dang dở. Lượt nguồn góc normal được chạy lại; log `a8/capture-interruption.txt`, `a8/source-normal-resume.log`. Không dùng số frame time/FPS từ CPU.

Danh sách ảnh nghiệm thu (đường dẫn tương đối từ `/work/evidence/`):

- `a8/captures/final-t1/{day,night}-{normal,close8}.png`: lite3.000, cả ngày/đêm và8m.
- `a8/captures/phot-t3/day-{normal,close8}.png`, `phot-t3/night-normal.png`, `final-t3/night-close8.png`: medium58.000; chờ visible trước ảnh ban ngày.
- `a8/captures/source-t3/day-{normal,close8}.png`: nguồn329.734 cùng vị trí/time10; so medium.
- `a8/captures/phot-t{0,1,3}/night-normal-statue-cpu-mask.png` và `night-normal-paving-mask.png`: photometry cuối.
- `a8/captures/phot-t0/night-{normal,close8}.png`: fallback không SpotLight, fill/rim có texture.
- `a8/official/official-t{1,3}-{10,21}/01.png` và `summary.json`: bốn lượt công cụ hộp nguyên bản ở 480×270 (ảnh audit/8 m ở 640×360), dùng kiểm vào game/lỗi tải. Camera mặc định có cành cây/thông báo hướng dẫn che một phần; không dùng những ảnh này để kết luận chất lượng mỹ thuật. Custom `a8/capture.mjs` dẫn xuất từ game-shot, bổ sung camera audit/điều kiện GLB visible/depth mask; không dùng tool GPU Windows.
- `quality/t{1,3}-{day,night}-{normal,close8}-before-after.png`; `quality/t{1,3}-{day,night}-{proc,legacyglb}-reference.png`; `quality/t3-day-{normal,close8}-statue-crop-source-medium.png`; `quality/tier0-night-fallback.png`, `quality/tier0-night-before-after.png` và `quality/tier0-night-reference.png` (before của TIER 0 là bản fill A8 ban đầu; reference là audit TIER 1, không giả là base TIER 0). `quality/INDEX.json` ghi nguồn trái/phải. Reference legacy dùng bệ cũ cao hơn; không coi khác biệt đó là LOD.


Out-assets chỉ ngoài repo: `out-assets/assets/lechan.glb.gz` (6.725.817B), `out-assets/assets_lite/lechan.glb.gz` (1.463.584B), `MANIFEST.json`, `NEEDS_MESHOPT.txt`. Tổng~7,81MiB, dưới60MB. SHA-256 **giải nén**:

- Full: `fbe467b0489357032d339e64bc1cd9d980a37bf2fc94a41dd7fdcd59c67cf228`.
- Lite: `d4d2b2c393b68317c4ca6417900587993829cefa01cb571e6dbbd581cf0d671e`.

Lệnh dựng lại: `node tools/lechan_lod.mjs --source /work/attach/A8-in/src/assets/lechan.glb --out /work/evidence/out-assets`. Đã chạy hai lần độc lập; manifest/gzip giống từng byte. Tool dùng decoder meshopt có sẵn và sharp0.35.5 đã cấp; không cài/download/vendor dependency. Claude giải gzip ra thư mục staging riêng, chạy `gltfpack -i input.glb -o packed.glb -c -kn -km -noq` trên host (giữ tọa độ float, không thêm `-si`); kiểm lại texture/bbox/triangles sau pack, commit vào assets-storage, chuyển A20 repin ASSETS_SHA và cập nhật sizes/OVERSIZE nếu cần. Không ghi đè nguồn audit. Gzip ở đây chỉ là bao vận chuyển, không thay meshopt. Sau pack: cập nhật manifest cho byte/hash đóng gói, kiểm geometry/texture/bbox/thử game trên host; đưa **hai** blob vào assets-storage, commit kiểu repo; A20 repin và chạy `node tools/check_assets.mjs`, `node tools/gen_assetsizes.mjs` cùng build Pages để xác nhận đường partN/URL sau giảm dung lượng. Không tự sửa A20 trong patch này.

Giới hạn hộp: chỉ được cấp gói assets lite. Để kiểm TIER3, các GLB khác được sao từ bản lite sang các đường full **untracked**, riêng Lê Chân lần lượt dùng đúng nguồn30.883.596B và medium7.225.832B. Vì vậy đây là kiểm thị giác/chức năng của Lê Chân ở shader/postprocess TIER3; không chứng nhận chất lượng full của địa danh khác. Các lỗi audio/horizon404 của gói lite được ghi nguyên trong summary (không phải JS/GLB, cũng có ở base). Không có pageerror hay JS/GLB cùng origin hỏng trong các capture đạt.

Kiểm phạm vi: `git diff --stat 3df64070` không chạy được vì hộp không có object đó (`a8/requested-base-diff.log`). Đối chiếu snapshot thực tế `42c6173` cho đúng8tệp được phép, không GLB; `a8/scope.json`, `a8/snapshot-diff-stat.txt`. Tệp world/assets/index/registry/kit/main/mapdata/CLAUDE nguyên byte (`untouched-files.json`).

Tự phê bình: ở ảnh 640×360, dáng mũ, khoảng hở khuỷu tay, kiếm và nếp áo còn đọc được từ 8 m. Lite mất một ít chi tiết nhỏ ở mặt/áo khi phóng ảnh; bụi và hoa trên TIER 1 thô hơn bản gốc để dành ngân sách cho tượng. Ánh sáng mới tạo khối rõ hơn lớp emissive đồng đều trước đây; góc nhìn xa vẫn bị biển tên lớn có sẵn cạnh tranh thị giác (ngoài phạm vi A8). Medium giữ dáng và chi tiết chính ở cả ảnh cận; không thấy biến dạng mặt hay nếp áo lớn khi đối chiếu nguồn.

Bốn lượt game-shot nguyên bản TIER 1/3 × ngày/đêm đều exit 0, 0 pageerror, 0 request JS/GLB cùng origin lỗi. Đối chứng cuối: `a8/official-run-status.json`, `a8/FINAL_SUMMARY.json`. Tổng a8 + quality khoảng 19,92 MiB; out-assets 7,81 MiB. Hai blob đang kiểm trong working tree khớp manifest, patch đúng tám tệp và không có GLB. GO cho phần mã/LOD/bằng chứng A8; bước host meshopt và A20 repin theo hướng dẫn trên là bước tích hợp tài sản đã giao ngoài hộp.

STATUS: GO

## Sau review (vòng sửa, rev/A8)

- Đèn đêm: spot đặt cao 2,5 m, 520 cd, penumbra 0,85, ngắm giữa thân (bệ + 3,8 m) — dải phù điêu vàng dưới tượng không còn cháy sáng, thân dưới tượng được sáng hơn; thêm chút viền ấm (0,14 + 0,2·rim) cho sườn trái tối.
- TIER 1: hoa đế tượng 5 cạnh, đài hoa phẳng (không còn giống viên ngọc); tùng tầng giữa 3 tầng. Bù ngân sách: bỏ dải chạm nổi chậu đá (lite), bước bụi 6 m. Module = 3.986 tri + tượng lite 3.000 = 6.986 ≤ 7.000.
- Việc ngoài code cho đợt A20 (không sửa được trong patch): (1) mã hoá lại map metallic-roughness lite (PNG 656.899 B) và PNG 2.043.595 B của LOD đầy đủ sang JPEG/WebP hoặc dùng hệ số hằng, mục tiêu blob lite < ~0,9 MB sau gltfpack; (2) test `exported LODs` chỉ chạy khi đặt `A8_ASSET_ROOT` (thư mục out-assets) + `A8_SOURCE` và cần `sharp` Linux của server/ — A20 chạy lại test này trên máy host trước khi repin.
