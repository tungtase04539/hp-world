# A2 / A2F — Texture NPC4 và tám màu áo Phố Cảng

A2F ngày 03/11/2026, một vòng sửa F1/F2 trên box/A2 `a51dc65c` (nền `3df64070`), pin nguồn `6fc748d0`. Hộp cung cấp snapshot `ee836d1c3d7892a70819a30fd06ad156651e1419`; object `3df64070`/`a51dc65c` không có trong Git của hộp. Diff trong hộp đối chiếu snapshot này; host kiểm lại `git diff --stat 3df64070` sau nhập patch.

**Hoàn tất phần texture padding, giảm dung lượng JPEG và tám màu áo l2; A2F sửa mask còn sót cam và nâng P7.** Geometry/animation của từng tier giữ nguyên bytes. Lỗ hình học lite vẫn còn hở (A2 đếm 2.768–3.145 cạnh hở/base l2/f0); tam giác rách và mảng tóc trắng/đen thuộc việc geometry riêng. Không tuyên bố đã sửa seam hay hair speckle. Không đổi `js/npc4.js` (URL/tóc), catalog, budgets, ASSETS_SHA hoặc GLB I/O trong vòng này.

Mốc **trước = blob A2**, dựng lại bằng code snapshot với nguồn gốc. Manifest khớp chính xác SHA-256 A2 đã báo: `fc994925cfc5f55aaa5157f21ac428348630d5e53d7c1c67874d5b3875558991`. Nguồn full đọc từ attachment; attachment thực tế chỉ có `src/assets`, nên 48 lite nguồn lấy từ bộ `--assets lite` tại repo trước ghi đè, tổng 37.977.448 B, lưu gzip và hash. Xem `a2F/before-MANIFEST.json`, `before-REPORT.json`, `source-lite.json`, `a2/baseline-lite/`. 16 blob A2 f0 dùng chụp được giữ trong `a2F/before-blobs/`.

## Pipeline và phạm vi thay đổi

- CLI giữ nguyên: `node tools/npc4_lite_rebuild.mjs <src-root> <out-root> [--lite-source DIR] [--gzip-dir DIR]`. src-root có hai thư mục `assets/`, `assets_lite/`, hoặc chỉ định lite riêng. Preflight đủ 48 cặp nguồn; không lấy output làm input. sharp 0.35.5/libvips 8.18.7 có sẵn, không cài hay vendor dependency.
- F1: raster toàn UV; bỏ giới hạn chiều cao và phép giao toàn tam giác với vùng thân/tay áo. Nội suy skin weights theo texel. Tìm cụm cam trên mọi island, gồm cổ/gáy, yoke, lớp trong, tay áo, viền tạp dề và đốm cam trên quần. Cho cam bão hòa cao của cổ áo đi qua trọng số xương đầu; giữ guard màu da chặt hơn ở đầu/tay/chân. Mở fringe **3 px tại 1024**, tỷ lệ theo kích thước ảnh; vùng vải nhận cả cam nhạt do antialias/JPEG, vùng mặt/tay/cổ giữ guard riêng. Mở fringe chỉ gần seed, không tô mọi pixel màu da trong atlas.
- Recolour trong Lab D65, giữ chênh lệch L* của nếp vải và 15% biến thiên chroma như A2. Bảy màu đích giữ nguyên; F2 đổi **P7 từ L*=25 lên 34**, a*=0, b*=−2. Ngoài mask, bước recolour giữ nguyên RGBA; nén/resize vẫn có sai số nhỏ được đo trên da sau decode.
- Padding A2 giữ nguyên: flood 8 hướng, bán kính ceil(cạnh ảnh/64), tương đương 8 px/512 và 4 px/256, trước resize; không đè texel đã thuộc island, không nới alpha coverage. Resize premultiplied alpha. Opaque JPEG q90 4:4:4, alpha PNG; normal/ORM giữ nguyên bytes. Nguồn màu thực tế full 1024, lite 512; không upscale, vẫn trong trần 2048/1024.
- Chỉ thay image bufferView, mimeType và offset/căn 4 byte cần thiết; mọi node/mesh/accessor/skin/animation/material/geometry bytes nguyên theo **nguồn cùng tier**. Geometry full và lite nguồn khác nhau; A2F tuân thủ quyết định cùng tier, không đưa geometry full vào lite.
- Hai lần dựng đầy đủ cho **96/96 SHA giống nhau**; so với A2 chỉ 32 blob l2 đổi, **64 l0/l1 byte-identical**. Không đổi geometry, runtime hay chất lượng codec để đạt số đo. `a2F/determinism.json` kiểm gzip/bytes/hash và rebuild.

Quyết định chủ dự án 31/10/2026 trong KNOWLEDGE vẫn áp dụng A2/A3/A8/A12: resize 4096→2048 full/TIER 2–3, tối đa 1024 lite; được JPEG/WebP lossy cho map màu opaque, alpha PNG, normal lossless/chất lượng cao, geometry chỉ meshopt. **Claude cập nhật CLAUDE.md trên host**; hộp không sửa.

## F1 — cam còn sót và bảo vệ da

Gate mới không lấy mẫu từ `shirtMask`: học band HSV từ cụm cam bão hòa của ảnh nguồn trên UV vải (hue ban đầu 15–40°, S≥0,6), lấy percentile hue 1–99% cộng biên 2° và ngưỡng S từ percentile nguồn. Đo mọi texel UV vải của geometry **đầu ra mỗi tier**, không giới hạn chiều cao. Loại vùng da theo skin weights để không tính da ấm tự nhiên của P2/P8 là áo cam. Band và số texel từng file in đầy đủ trong log. Các cổ áo chịu xương đầu còn được kiểm trực tiếp bằng crop trước/sau; không coi một chỉ số diện tích là thay thế review hình.

Da mặt/tay/cổ dùng vùng xương đầu/tay/cổ cộng guard hue da của ảnh nguồn, gồm vùng tối V≥0,2. Đo **mean ΔE2000 từng texel**, không chỉ ΔE của hai màu trung bình. Control đi qua cùng padding/resize/JPEG nhưng không recolour, để tách thay đổi da khỏi khác biệt codec nguồn/lite. Đối chiếu trực tiếp A2→A2F cũng được ghi riêng. Gate da ≤1 giữ nguyên, không nới ngưỡng.

**32/32 texture l2 đạt** (16 biến thể gồm f0/f1 × hai tier): cam cao nhất **0.0321% ≤0,2%**, mean ΔE da cao nhất **0.9798 ≤1**; so trực tiếp A2→A2F cao nhất **0.8821**. Gate mới chạy trên A2 cũ thất bại cả 32 file (cam 0,82–2,97%); log `a2F/before-new-regression-final.log`. Bản sửa đạt: `a2F/final-a2-tests.log`, số thô `recolour-metrics.json`, `skin-vs-A2.json`.

| Biến thể | Full % cam A2 → A2F | Full ΔE da | Lite % cam A2 → A2F | Lite ΔE da |
|---|---:|---:|---:|---:|
| P1_l2_f0 | 1.3062 → 0.0149 | 0.1274 | 1.0378 → 0.0185 | 0.2872 |
| P1_l2_f1 | 1.3062 → 0.0149 | 0.1274 | 1.0396 → 0.0185 | 0.2955 |
| P2_l2_f0 | 2.2379 → 0.0287 | 0.4985 | 2.1415 → 0.0321 | 0.9765 |
| P2_l2_f1 | 2.2379 → 0.0287 | 0.4985 | 2.1419 → 0.0321 | 0.9798 |
| P3_l2_f0 | 1.0159 → 0.0088 | 0.3870 | 0.9405 → 0.0105 | 0.7901 |
| P3_l2_f1 | 1.0159 → 0.0088 | 0.3870 | 0.9376 → 0.0095 | 0.8043 |
| P4_l2_f0 | 2.9697 → 0.0013 | 0.1630 | 2.8229 → 0.0080 | 0.3531 |
| P4_l2_f1 | 2.9697 → 0.0013 | 0.1630 | 2.8230 → 0.0080 | 0.3571 |
| P5_l2_f0 | 1.8212 → 0.0003 | 0.1293 | 1.7434 → 0.0000 | 0.3381 |
| P5_l2_f1 | 1.8212 → 0.0003 | 0.1293 | 1.7458 → 0.0000 | 0.3284 |
| P6_l2_f0 | 2.4803 → 0.0008 | 0.2321 | 2.5293 → 0.0000 | 0.4309 |
| P6_l2_f1 | 2.4803 → 0.0008 | 0.2321 | 2.5316 → 0.0000 | 0.4278 |
| P7_l2_f0 | 0.8227 → 0.0003 | 0.2103 | 0.8502 → 0.0000 | 0.4312 |
| P7_l2_f1 | 0.8227 → 0.0003 | 0.2103 | 0.8507 → 0.0000 | 0.4286 |
| P8_l2_f0 | 1.2793 → 0.0088 | 0.1358 | 1.1343 → 0.0102 | 0.3819 |
| P8_l2_f1 | 1.2793 → 0.0088 | 0.1358 | 1.1348 → 0.0102 | 0.3755 |

Full = `assets/<tên>.glb`; lite = `assets_lite/<tên>.glb`. Số đo trên ảnh JPEG giải mã, cả hai face đều được kiểm.

## Tám màu áo l2

Mean sau JPEG: min ΔE2000 **full 19.098, lite 19.000** (yêu cầu ≥15); spread L* **full 53.640, lite 53.434** (yêu cầu ≥25). P7 lite **L*=34.163**, trong 32–36; đã thêm assert cho cả giá trị đích và ảnh encode. `a2F/palette.json` có full/lite, đích và ma trận.

| Base | Màu | RGB từ mean Lab lite | L* | a* | b* |
|---|---|---|---:|---:|---:|
| P1 | vàng đất | #c99757 | 65.87 | 11.92 | 40.78 |
| P2 | xanh két | #498e74 | 54.09 | -28.59 | 7.34 |
| P3 | xanh bạc | #7eb8d9 | 71.98 | -9.97 | -22.71 |
| P4 | ô liu | #625e2c | 39.13 | -5.76 | 28.76 |
| P5 | kem | #eadabc | 87.60 | 0.95 | 16.91 |
| P6 | nâu gạch | #a95d4b | 48.02 | 28.94 | 23.90 |
| P7 | xám than | #4f5054 | 34.16 | 0.27 | -2.15 |
| P8 | hồng phai | #c18192 | 60.93 | 26.74 | 1.08 |

ΔE2000 pairwise lite f0 (f1 cũng kiểm riêng):

| | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 | — | 34.43 | 40.44 | 29.71 | 19.75 | 23.79 | 39.76 | 29.61 |
| P2 | 34.43 | — | 28.54 | 24.85 | 34.54 | 44.46 | 29.05 | 47.85 |
| P3 | 40.44 | 28.54 | — | 47.38 | 31.73 | 45.57 | 40.18 | 39.73 |
| P4 | 29.71 | 24.85 | 47.38 | — | 41.55 | 28.40 | 21.18 | 41.20 |
| P5 | 19.75 | 34.54 | 31.73 | 41.55 | — | 37.24 | 48.65 | 32.87 |
| P6 | 23.79 | 44.46 | 45.57 | 28.40 | 37.24 | — | 26.48 | 19.00 |
| P7 | 39.76 | 29.05 | 40.18 | 21.18 | 48.65 | 26.48 | — | 33.54 |
| P8 | 29.61 | 47.85 | 39.73 | 41.20 | 32.87 | 19.00 | 33.54 | — |

## Byte, bộ nhớ và tam giác

| Tập | Nguồn pin (B) | A2F (B) | Giảm |
|---|---:|---:|---:|
| 48 full | 92,487,912 | 80,094,928 | 13.40% |
| 16 full l0 | 50,637,360 | 33,434,096 | 33.97% |
| 48 lite | 37,977,448 | 34,656,720 | 8.74% |

Một số l1/l2 vẫn lớn hơn nguồn pin do q90 4:4:4 và padding; tổng lite dưới trần. So riêng với A2 trước, 64 l0/l1 không đổi.

Bộ nhớ = tổng w×h×4×1,33 của 48 biến thể mỗi tier, không gồm atlas far, không phải residency hay số đo hiệu năng. Trước/sau bằng nhau.

| TIER | Texture trước = sau (B) | MiB |
|---|---:|---:|
| 0 | 167,352,729.6 | 159.6 |
| 1 | 167,352,729.6 | 159.6 |
| 2 | 669,410,918.4 | 638.4 |
| 3 | 669,410,918.4 | 638.4 |

| Biến thể | Full nguồn B | Full A2F B | Lite nguồn B | Lite A2F B | Tam giác full / lite (trước = sau) |
|---|---:|---:|---:|---:|---:|
| P1_l0_f0 | 2,962,208 | 1,962,540 | 1,033,004 | 734,828 | 6746 / 1850 |
| P1_l0_f1 | 2,962,208 | 1,962,540 | 1,033,140 | 734,964 | 6746 / 1850 |
| P1_l1_f0 | 1,220,664 | 1,345,200 | 513,284 | 557,880 | 6746 / 1850 |
| P1_l1_f1 | 1,220,664 | 1,345,200 | 513,420 | 558,016 | 6746 / 1850 |
| P1_l2_f0 | 1,259,100 | 1,418,356 | 518,164 | 573,816 | 6746 / 1850 |
| P1_l2_f1 | 1,259,100 | 1,418,356 | 518,300 | 573,952 | 6746 / 1850 |
| P2_l0_f0 | 3,531,408 | 2,381,684 | 1,352,216 | 1,024,052 | 6606 / 1849 |
| P2_l0_f1 | 3,531,408 | 2,381,684 | 1,352,216 | 1,024,052 | 6606 / 1849 |
| P2_l1_f0 | 1,480,400 | 1,610,584 | 759,568 | 805,792 | 6606 / 1849 |
| P2_l1_f1 | 1,480,400 | 1,610,584 | 759,568 | 805,792 | 6606 / 1849 |
| P2_l2_f0 | 1,507,012 | 1,664,676 | 765,960 | 817,912 | 6606 / 1849 |
| P2_l2_f1 | 1,507,012 | 1,664,676 | 765,960 | 817,912 | 6606 / 1849 |
| P3_l0_f0 | 3,130,932 | 1,961,112 | 1,129,164 | 797,416 | 6778 / 1849 |
| P3_l0_f1 | 3,130,932 | 1,961,112 | 1,128,212 | 796,464 | 6778 / 1849 |
| P3_l1_f0 | 1,155,416 | 1,276,652 | 558,424 | 603,016 | 6778 / 1849 |
| P3_l1_f1 | 1,155,416 | 1,276,652 | 557,472 | 602,064 | 6778 / 1849 |
| P3_l2_f0 | 1,142,444 | 1,298,008 | 553,300 | 608,276 | 6778 / 1849 |
| P3_l2_f1 | 1,142,444 | 1,298,008 | 552,348 | 607,324 | 6778 / 1849 |
| P4_l0_f0 | 2,958,200 | 1,876,516 | 1,054,676 | 734,752 | 6700 / 1850 |
| P4_l0_f1 | 2,958,200 | 1,876,516 | 1,054,540 | 734,616 | 6700 / 1850 |
| P4_l1_f0 | 1,159,000 | 1,294,640 | 522,296 | 570,432 | 6700 / 1850 |
| P4_l1_f1 | 1,159,000 | 1,294,640 | 522,160 | 570,296 | 6700 / 1850 |
| P4_l2_f0 | 1,204,384 | 1,356,656 | 531,780 | 583,332 | 6700 / 1850 |
| P4_l2_f1 | 1,204,384 | 1,356,656 | 531,644 | 583,196 | 6700 / 1850 |
| P5_l0_f0 | 2,739,392 | 1,869,732 | 1,015,776 | 756,752 | 6750 / 1850 |
| P5_l0_f1 | 2,739,392 | 1,869,732 | 1,015,300 | 756,276 | 6750 / 1850 |
| P5_l1_f0 | 1,167,268 | 1,308,588 | 534,108 | 583,680 | 6750 / 1850 |
| P5_l1_f1 | 1,167,268 | 1,308,588 | 533,628 | 583,204 | 6750 / 1850 |
| P5_l2_f0 | 1,206,896 | 1,372,244 | 542,084 | 600,164 | 6750 / 1850 |
| P5_l2_f1 | 1,206,896 | 1,372,244 | 541,604 | 599,688 | 6750 / 1850 |
| P6_l0_f0 | 3,140,328 | 2,155,552 | 1,171,408 | 877,616 | 6742 / 1850 |
| P6_l0_f1 | 3,140,328 | 2,155,552 | 1,171,272 | 877,480 | 6742 / 1850 |
| P6_l1_f0 | 1,420,804 | 1,605,276 | 652,232 | 714,868 | 6742 / 1850 |
| P6_l1_f1 | 1,420,804 | 1,605,276 | 652,096 | 714,732 | 6742 / 1850 |
| P6_l2_f0 | 1,388,332 | 1,549,596 | 643,484 | 699,172 | 6742 / 1850 |
| P6_l2_f1 | 1,388,332 | 1,549,596 | 643,348 | 699,036 | 6742 / 1850 |
| P7_l0_f0 | 3,553,400 | 2,286,544 | 1,268,064 | 913,604 | 6629 / 1850 |
| P7_l0_f1 | 3,553,400 | 2,286,544 | 1,267,928 | 913,472 | 6629 / 1850 |
| P7_l1_f0 | 1,433,808 | 1,602,480 | 670,944 | 728,256 | 6629 / 1850 |
| P7_l1_f1 | 1,433,808 | 1,602,480 | 670,808 | 728,124 | 6629 / 1850 |
| P7_l2_f0 | 1,445,764 | 1,602,056 | 671,992 | 723,568 | 6629 / 1850 |
| P7_l2_f1 | 1,445,764 | 1,602,056 | 671,856 | 723,436 | 6629 / 1850 |
| P8_l0_f0 | 3,302,812 | 2,223,368 | 1,216,092 | 908,808 | 6496 / 1850 |
| P8_l0_f1 | 3,302,812 | 2,223,368 | 1,217,048 | 909,760 | 6496 / 1850 |
| P8_l1_f0 | 1,393,176 | 1,548,560 | 663,556 | 716,652 | 6496 / 1850 |
| P8_l1_f1 | 1,393,176 | 1,548,560 | 664,508 | 717,604 | 6496 / 1850 |
| P8_l2_f0 | 1,340,808 | 1,476,844 | 648,272 | 694,832 | 6496 / 1850 |
| P8_l2_f1 | 1,340,808 | 1,476,844 | 649,224 | 695,784 | 6496 / 1850 |

## Hình ảnh và chức năng

Tất cả bằng chứng ảnh ở `/work/evidence/quality/`; metadata và script ở `a2F/`, trang lineup ở `a2/lineup.html`. Trái A2 trước / phải A2F sau, cùng geometry, camera, ánh sáng và pose Idle t=0,7. Viewport tối đa 960×540, một Chromium SwiftShader mỗi lúc. Không đo/kết luận FPS, frame time hay draw-call.

- `a2f-{full,lite}-{before,after}-{day,night}-lineup.png`: 8 áo l2, 8 ảnh. Cặp `a2f-{full,lite}-{day,night}-lineup-before-after.png`.
- `a2f-{full,lite}-{before,after}-{day,night}-close-P{5,7,3}-{front,back}.png`: cổ/yoke/ngực và sau gáy. P1 dùng `close-P1-front.png`, camera thấp để thấy viền tạp dề. Tổng 56 ảnh cận. Cặp crop **nearest 200%**, không retouch/sharpen: `a2f-{full,lite}-{day,night}-close-P{5,7,3}-{front,back}-200pct-before-after.png` và `...close-P1-front-200pct-before-after.png`. 28 cặp crop. Crop tọa độ trong `a2F/composites.json`.
- Studio dùng material/normal thật của GLB, ánh sáng ngày/đêm cố định cho so sánh, không giả là toàn lighting game. `a2F/visual-summary.json`: 64 ảnh, không pageerror/request hỏng.
- `a2f-world-{before,after}-{day,night}-{1,2}.png`: 8 ảnh cận trong game lite. Camera theo `ref/world_shots.mjs` (người đi bộ thứ 0/3, FOV45, trước 3 m, ngang 0,8 m), script `a2F/world-shot.mjs` là bản game-shot của hộp chỉ thêm hook camera. 4 boot **exit 0**, 0 pageerror, 0 request JS/GLB cùng origin hỏng, 0 final GLB failure. `a2F/browser-summary.json` bỏ số thời gian khung khỏi tóm tắt; summary gốc ở `shots/a2f-{before,after}-close-{day,night}/`.
- `a2f-world-{day,night}-{1,2}-before-after.png`, `...-200pct-before-after.png` và `...-audit-after.png`: cặp game, crop và audit. Actor/pose/occlusion giữa các boot có thể khác; không dùng game shot làm pixel-diff. `/opt/box/game-shot.mjs` nguyên bản cũng chạy trước khi viết hook: `shots/a2f-before-{day,night}/` đều exit 0.

Tự phê bình: cổ áo P5/P3/P7 đã theo màu áo; các đốm cam nhạt ở ngực được đổi màu, P7 sáng hơn và đọc được thân áo dưới ánh sáng đêm. Tuy nhiên lite vẫn rách silhouette, mảnh da/tóc trắng-đen và nhiều lỗ thật; các nếp normal/mesh gốc vẫn góc cạnh. Cảnh đường phố còn có che khuất và model thấp hơn mặt đường ở một góc chụp; không sửa scene/geometry để làm đẹp bằng chứng. Studio là đối chiếu màu chính xác; cảnh game chỉ xác nhận chức năng/ngữ cảnh. Review GPU thật của chủ dự án vẫn là bước đánh giá hình ảnh trên host; A2F không chứng nhận sửa geometry.

**Bàn giao A3 về giày (phát hiện A2 giữ nguyên):** P1_l0 có ba vệt xiên kem trên giày nâu; P5_l0 có vệt xám zigzag ở hông giày trắng. Cần review motif; không khẳng định thương hiệu. A2F không thay 64 blob l0/l1, nên các phát hiện này còn nguyên. Không có ảnh giày mới trong vòng sửa mask; báo cáo A2 cũ lưu tại `a2F/before-A2_REPORT.md`.

## Kiểm thử và lỗi nền

`node --test tests/a2_npc4_textures.test.mjs`: **12/12 đạt, 0 skip**, log `a2F/final-a2-tests.log`. Giữ các kiểm GLB/geometry/animation/dimensions/byte cap/padding/premultiplied alpha/CIEDE2000/palette/determinism/URL/hair; thêm gate cam + da và khoảng L* của P7. Test A2 cũ trên blob A2 dựng lại: **11/11**, `a2F/base-a2-tests.log`.

Đã chạy nguyên lệnh nghiệm thu ở nền và bản sửa:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Cả hai mắc `PGlite TypeError: Cannot read properties of undefined (reading 'substring')` ở `ld_queue_frontage`, giữ live handles; wrapper timeout ngoài 240 s trả 124. Log `a2F/{base,final}-tests-exact.log`. Để chạy qua mọi file, dùng cùng lệnh thêm `--test-force-exit --test-timeout=60000`; không thay assertion hay source ngoài scope.

| Bản bounded | Tổng | Đạt | Lỗi | Skip |
|---|---:|---:|---:|---:|
| Snapshot A2 sạch | 759 | 743 | 14 | 2 |
| A2F | 760 | 744 | 14 | 2 |

**Không có lỗi mới.** `a2F/test-comparison.json` đối chiếu tên với base. Base bounded cuối dùng `A2_OUTPUT_DIR=/work/a2f-before` để chạy đủ integration trên blob A2, nên chỉ còn hai skip có sẵn giống bản sửa. Đã đối chiếu riêng ld_invite trên base và bản sửa, cùng 3/4 lỗi tại `a2F/{base,final}-ld-invite.log`. Lượt base bounded đầu thiếu kết quả case subprocess Git cuối và skip ba integration vì chưa có out-assets; log cũ giữ ở `base-tests-bounded-initial.log`, không dùng số tổng của lượt đó. Log bounded đầy đủ: `a2F/{base,final}-tests-bounded.log`.

| Test lỗi nền | Nguyên nhân/bằng chứng |
|---|---|
| Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | DOM stub thiếu dots.append. |
| activities retain actual state counts and every authored coach key | Thiếu lịch sử Git 74050a34 trong snapshot. |
| dialogue adds a social line, keeps original story lines, language and completion action | DOM stub thiếu dots.append. |
| disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | PGlite TypeError substring. |
| first page code transfer delta stays under 10 KiB and art references have provenance | Thiếu index.html ở mốc Git 4c29ddead…; base-ld-invite.log tái hiện riêng. |
| front door pictures and OG art match approved provenance | Thiếu asset brand/ui3-out/hero-. |
| invitation uses the site mode and preserves legal, age, identity and boot hooks | Assertion PUBLIC_SOLO cũ không khớp source. |
| mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | PGlite TypeError substring, giữ live handles. |
| phone contact, call and quest labels have EN paths | Thiếu EN “Active tasks · your progress”. |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | PGlite TypeError substring. |
| rollback executes recovery in order when cleanup fails (all production calls stubbed) | Harness cần powershell.exe trên Linux. |
| rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | Harness cần powershell.exe trên Linux. |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Harness hard-code Chrome Windows. |
| tests/wave7_atlas.test.mjs | Canvas stub getImageData trả undefined; facade_atlas đọc .data. |

## Manifest và bàn giao host

`/work/evidence/out-assets/MANIFEST.json`: **96 entries**, 48 `assets/` + 48 `assets_lite/`, **114,751,648 B** chưa nén, **82,608,109 B gzip -9**. SHA manifest **`bcf22fd11f76a88d4db8e9308b3e7d0b1d484b1fe1aad2474b021ccbff14d95e`**. Mỗi entry có path/bytes/sha256/source_path/source_sha256/tool/notes; donor ảnh full và nguồn geometry cùng tier phân biệt trong notes. Không có root GLB mới/texture rời. out-assets kể cả manifest **82.67 MB <200 MB**; `a2/` + `quality/` **46.30 MB <50 MB**. Xem `a2F/evidence-size.json`.

Blob chỉ ở evidence và bản untracked để kiểm game; không nằm trong commit. Hộp không chạy hoặc sửa `import-assets.mjs --write`, không repin/push/deploy.

Các bước host (Claude):

1. Mở evidence bằng `node tools/ai/box_codex.mjs --open-evidence <thư-mục-lượt>`; không dùng tar -x. Đặt `A2_EVIDENCE` tới thư mục đã mở, `A2_SOURCE` tới nguồn **pin 6fc748d0** gồm cả full/lite, `A2_REBUILD` tới thư mục trống, `A2_ASSET_TREE` tới worktree nhánh assets-storage. Không đặt biến HOME/CODEX_HOME.
2. Dựng lại bằng sharp/libvips cùng phiên bản; so SHA với manifest giao rồi chạy integration:

   ```sh
   node tools/npc4_lite_rebuild.mjs "$A2_SOURCE" "$A2_REBUILD" --gzip-dir "$A2_REBUILD/gzip"
   A2_SOURCE_DIR="$A2_SOURCE/assets" A2_LITE_SOURCE_DIR="$A2_SOURCE/assets_lite" A2_OUTPUT_DIR="$A2_REBUILD/gzip" node --test tests/a2_npc4_textures.test.mjs
   ```

   Nếu đổi platform/codec, đối chiếu số đo/ảnh và ghi lại lineage; cam kết byte-identical là cùng platform/codec. Không dựng từ các blob A2/A2F đã encode.

3. Kiểm đủ 96 path/byte/hash rồi giải gzip vào assets-storage (chỉ chạy trên host, sau review). Ví dụ Node không phụ thuộc package:

   ```sh
   node --input-type=module - "$A2_EVIDENCE/out-assets" "$A2_ASSET_TREE" <<'JS'
   import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
   import {gunzipSync} from 'node:zlib'; import {createHash} from 'node:crypto'; import {execFileSync} from 'node:child_process';
   const [src,dst]=process.argv.slice(2);
   assert.equal(execFileSync('git',['-C',dst,'branch','--show-current'],{encoding:'utf8'}).trim(),'assets-storage');
   const manifest=JSON.parse(fs.readFileSync(path.join(src,'MANIFEST.json')));
   assert.equal(manifest.length,96); assert.equal(new Set(manifest.map(m=>m.path)).size,96);
   const checked=manifest.map(m=>{
     assert.match(m.path,/^assets(?:_lite)?\/npc4_P[1-8]_l[0-2]_f[01]\.glb$/);
     const bytes=gunzipSync(fs.readFileSync(path.join(src,m.path+'.gz')));
     assert.equal(bytes.length,m.bytes); assert.equal(createHash('sha256').update(bytes).digest('hex'),m.sha256);
     return {target:path.join(dst,m.path),bytes};
   });
   for(const {target,bytes} of checked){fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);}
   JS
   git -C "$A2_ASSET_TREE" add -u -- assets assets_lite
   git -C "$A2_ASSET_TREE" diff --cached --stat
   git -C "$A2_ASSET_TREE" commit -m "A2F: hoàn thiện mask áo NPC4 và nâng xám than" -m "Co-Authored-By: gpt-6-astra <noreply@openai.com>"
   git -C "$A2_ASSET_TREE" rev-parse HEAD
   ```

4. A20 dùng commit blob mới để repin `js/assets.js` và chạy `node tools/check_assets.mjs`. Root alias/fallback A2 vẫn trỏ `_l0_f0.glb` đã có ở pin cũ, không phụ thuộc A2F để tải được. 16 root trùng có thể bỏ ở pin mới theo `a2F/remove-roots.json` (25.318.680 B full + 9.240.400 B lite); giữ đủ 48 biến thể mỗi tier. A2F không sửa URL/hair hay budgets. Hair code hiện tại vẫn không tác động lên blob opaque một material, chờ export mới.
5. Chạy lại nguyên lệnh suite ở trên, đối chiếu từng lỗi nền nếu còn; review full/lite ngày/đêm trên GPU thật, đặc biệt cổ/yoke P5/P7/P3, viền P1 và P7 ở nền đêm. Geometry lite là việc riêng, không dùng kết quả texture này làm chứng nhận sửa mesh. Claude cập nhật luật lossy trong CLAUDE.md trên host theo quyết định đã duyệt.

Diff A2F chỉ bốn file cho phép: rebuild tool, test, KNOWLEDGE, báo cáo. Không asset/dependency/symlink trong patch; `js/npc4.js`, catalog và GLB I/O giữ nguyên. Trong hộp kiểm với snapshot ee836d1; host kiểm lại nền 3df64070 như yêu cầu.

STATUS: GO
