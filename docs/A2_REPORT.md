# A2 — Texture NPC4 và tám màu áo Phố Cảng

Nền được giao: tonghop `3df64070`, asset pin `6fc748d0`. Hộp cung cấp snapshot Git một commit `24abcc7` (không có object `3df64070`). Kiểm diff dùng `git diff 24abcc7`; host kiểm lại với `3df64070`. Không sửa ASSETS_SHA, budgets, world/main, server, CLAUDE.md; không push/deploy.

**Kết quả: chưa đạt chất lượng hình ảnh để phát hành.** Pipeline texture/màu, URL alias và test đã có; các lỗ hình học lite cũ vẫn hiện rõ ở tóc, mặt và áo. Không thể khẳng định “hết speckle/hết seam” bằng sửa ảnh. Đầu ra là ứng viên để review, không phải pin đã được chứng nhận.

## Phát hiện làm thay đổi cách thực hiện

1. 48 GLB full và 48 lite ở pin này **khác geometry**. Phần không phải ảnh của full đã là **50,965,126 B**, lớn hơn toàn bộ 48 lite **37,977,448 B**. Dùng geometry full cho lite như cách đọc literal acceptance #1 sẽ vi phạm cả trần byte lẫn điều kiện không đổi tam giác lite. Công cụ dùng ảnh full làm donor, nhưng giữ nguyên geometry/animation của **từng tier**. Test đối chiếu full→full và lite→lite; acceptance literal “lite giống geometry nguồn full” **không đạt** vì mâu thuẫn các ràng buộc trên. CLI cần cả hai bộ nguồn từ cùng pin.
2. Cả 48 source dùng **một vật liệu opaque chung da/áo/tóc**, không có alpha hay vật liệu tóc độc lập. Chỉ áp dụng alphaTest 0.5 cho vật liệu được đặt tên hair/tóc; alphaToCoverage dựa trên TIER và MSAA thật ở render target hiện hành/canvas. Trên blob hiện tại nhánh này không tác động. Áp alphaTest lên toàn thân không vá được lỗ mesh và trái yêu cầu không đổi vật liệu khác.
3. Các dấu trắng audit gọi là speckle có thành phần **khe hình học thật**. Sau weld vị trí với lượng tử 1e-5 m, lite l2/f0 có hàng nghìn cạnh chỉ thuộc một tam giác; full có ít hơn nhiều. Kiểm này chỉ chẩn đoán, không sửa một byte geometry. Ảnh studio dùng đúng GLB và animation Idle; không dùng nhân vật thay thế.

| Base | Tam giác full / lite | Cạnh hở full / lite |
|---|---:|---:|
| P1 | 6746 / 1850 | 17 / 3050 |
| P2 | 6606 / 1849 | 72 / 3145 |
| P3 | 6778 / 1849 | 4 / 3011 |
| P4 | 6700 / 1850 | 8 / 3090 |
| P5 | 6750 / 1850 | 11 / 2768 |
| P6 | 6742 / 1850 | 12 / 3132 |
| P7 | 6629 / 1850 | 92 / 3052 |
| P8 | 6496 / 1850 | 160 / 2772 |

Bằng chứng: `a2/input-inventory.json`, `a2/topology.json`, `quality/lite-day-head-200pct-before-after.png`. Cần một việc riêng được phép sửa geometry/re-export lite để vượt chặn hình ảnh. Không nâng số tam giác, đổi UV, vá mesh hay sửa shader che lỗi trong A2.

## Pipeline tái lập

`tools/npc4_lite_rebuild.mjs <src-root> <out-root> [--lite-source DIR] [--gzip-dir DIR]` đọc 48 biến thể theo thứ tự cố định. src-root chứa assets + assets_lite; cũng chấp nhận thư mục full trực tiếp với --lite-source. Thiếu nguồn nào thì preflight dừng trước khi ghi output. Dùng sharp 0.35.5, libvips 8.18.7; không cài dependency hay vendor thư viện. sharp được resolve từ dependency hiện có ở gốc hoặc server.

- Parse GLB JSON + BIN, đọc POSITION/UV/indices/skin weights để raster mask UV ở kích thước ảnh full. Decoder meshopt có sẵn chỉ dùng đọc mask khi cần; không có encoder và không encode geometry. Dữ liệu pin NPC4 đang dùng accessor thường.
- Áo l2: giao giữa vùng thân/tay áo của mesh (loại head/hand/foot theo skin weights), cụm màu cam của texture và giới hạn chiều cao. Đổi trong CIELAB D65: dịch L*, giữ chênh lệch độ sáng của từng nếp vải, giữ 15% dao động chroma gốc. Da ngoài mask không đổi trước encode; JPEG có sai số nén nhỏ nên không hứa RGB nguyên byte sau decode. Test kiểm nguyên byte ngoài mask trước encode và đo màu sau encode.
- Dilation đa nguồn 8 hướng, tie theo thứ tự hàng, chỉ thay RGB ngoài island; không nới alpha coverage. Bán kính ceil(cạnh ảnh/64): 16 px ở 1024, tương đương 8 px ở 512 và 4 px ở 256. Làm **trước** downscale, không kéo đè island lân cận. Gutter quá hẹp giữa hai island không thể đồng thời chứa đủ padding của cả hai phía.
- sharp/libvips resize với alpha premultiplied, rồi unpremultiply; regression dùng nền magenta trong vùng alpha=0 để phát hiện halo. Opaque màu dùng JPEG q90, chroma 4:4:4, không progressive/mozjpeg; alpha dùng PNG lossless. Full tối đa 2048, lite tối đa 1024 **và không lớn hơn lite cũ**. Nguồn thực tế chỉ có màu 1024 và lite 512 nên không upscale. Normal/ORM giữ nguyên bytes/độ phân giải; không biến JPEG normal legacy thành PNG rồi tuyên bố chất lượng tăng.
- GLB I/O chỉ thay image bufferView và mimeType, căn 4 byte, dời offset các span theo kích thước ảnh. Copy nguyên mọi geometry/animation span và payload meshopt. Giữ nguyên nodes/meshes/accessors/skins/animations/materials/textures/samplers. Fail nếu image bufferView alias geometry, buffer ngoài, chunk lạ, sparse/UV-transform chưa hỗ trợ.
- Ghi 96 GLB vào out-root, gzip -9 riêng từng file vào out-assets, manifest SHA-256 của bytes chưa nén. Manifest có hash donor full và hash nguồn geometry đúng tier. Không ghi thời gian vào GLB/gzip; kiểm rebuild hai lần byte-identical cùng platform/toolchain.

Quyết định chủ dự án 31/10/2026 đã ghi ở KNOWLEDGE §1, §5.4, §5.7 và §10: A2/A3/A8/A12 được resize 4096→2048 full/TIER 2–3, tối đa 1024 lite và nén lossy map màu opaque; alpha PNG, normal lossless/chất lượng cao; geometry chỉ meshopt. **Claude cập nhật CLAUDE.md ở host**.

## Byte và bộ nhớ

| Tập | Trước (B) | Sau (B) | Giảm |
|---|---:|---:|---:|
| 48 full | 92,487,912 | 80,150,120 | 13.34% |
| 16 full l0 | 50,637,360 | 33,434,096 | 33.97% |
| 48 lite | 37,977,448 | 34,671,432 | 8.71% |

Full/lite l1/l2 có một số file lớn hơn do JPEG q90 4:4:4 và padding sạch; tổng lite vẫn giảm. Không giấu các file tăng trong bảng dưới. Root alias loại 8 full **25,318,680 B** và 8 lite **9,240,400 B** khỏi pin kế tiếp; cả 16 root kiểm byte-identical với l0_f0 cũ. Chỉ loại tham chiếu trong code/catalog, không xoá file tại pin cũ. `tools/asset_urls.mjs` thu đúng 48 URL npc4 full, không root; tất cả tồn tại ở nguồn 6fc748d0.

Bộ nhớ texture = tổng w×h×4×1.33 của **48 biến thể**, trước/sau như nhau; không gồm atlas far (ngoài scope), không phải peak residency đo trong game. Bộ nhớ runtime còn phụ thuộc cache/budget không đổi.

| TIER | Nguồn | Trước (B) | Sau (B) | MiB |
|---|---|---:|---:|---:|
| 0 | lite | 167,352,729.6 | 167,352,729.6 | 159.6 |
| 1 | lite | 167,352,729.6 | 167,352,729.6 | 159.6 |
| 2 | full | 669,410,918.4 | 669,410,918.4 | 638.4 |
| 3 | full | 669,410,918.4 | 669,410,918.4 | 638.4 |

| Biến thể | Full trước B | Full sau B | Lite trước B | Lite sau B | Tam giác full / lite (trước = sau) |
|---|---:|---:|---:|---:|---:|
| P1_l0_f0 | 2,962,208 | 1,962,540 | 1,033,004 | 734,828 | 6746 / 1850 |
| P1_l0_f1 | 2,962,208 | 1,962,540 | 1,033,140 | 734,964 | 6746 / 1850 |
| P1_l1_f0 | 1,220,664 | 1,345,200 | 513,284 | 557,880 | 6746 / 1850 |
| P1_l1_f1 | 1,220,664 | 1,345,200 | 513,420 | 558,016 | 6746 / 1850 |
| P1_l2_f0 | 1,259,100 | 1,417,752 | 518,164 | 573,696 | 6746 / 1850 |
| P1_l2_f1 | 1,259,100 | 1,417,752 | 518,300 | 573,832 | 6746 / 1850 |
| P2_l0_f0 | 3,531,408 | 2,381,684 | 1,352,216 | 1,024,052 | 6606 / 1849 |
| P2_l0_f1 | 3,531,408 | 2,381,684 | 1,352,216 | 1,024,052 | 6606 / 1849 |
| P2_l1_f0 | 1,480,400 | 1,610,584 | 759,568 | 805,792 | 6606 / 1849 |
| P2_l1_f1 | 1,480,400 | 1,610,584 | 759,568 | 805,792 | 6606 / 1849 |
| P2_l2_f0 | 1,507,012 | 1,667,200 | 765,960 | 818,832 | 6606 / 1849 |
| P2_l2_f1 | 1,507,012 | 1,667,200 | 765,960 | 818,832 | 6606 / 1849 |
| P3_l0_f0 | 3,130,932 | 1,961,112 | 1,129,164 | 797,416 | 6778 / 1849 |
| P3_l0_f1 | 3,130,932 | 1,961,112 | 1,128,212 | 796,464 | 6778 / 1849 |
| P3_l1_f0 | 1,155,416 | 1,276,652 | 558,424 | 603,016 | 6778 / 1849 |
| P3_l1_f1 | 1,155,416 | 1,276,652 | 557,472 | 602,064 | 6778 / 1849 |
| P3_l2_f0 | 1,142,444 | 1,300,548 | 553,300 | 608,952 | 6778 / 1849 |
| P3_l2_f1 | 1,142,444 | 1,300,548 | 552,348 | 608,000 | 6778 / 1849 |
| P4_l0_f0 | 2,958,200 | 1,876,516 | 1,054,676 | 734,752 | 6700 / 1850 |
| P4_l0_f1 | 2,958,200 | 1,876,516 | 1,054,540 | 734,616 | 6700 / 1850 |
| P4_l1_f0 | 1,159,000 | 1,294,640 | 522,296 | 570,432 | 6700 / 1850 |
| P4_l1_f1 | 1,159,000 | 1,294,640 | 522,160 | 570,296 | 6700 / 1850 |
| P4_l2_f0 | 1,204,384 | 1,367,516 | 531,780 | 586,472 | 6700 / 1850 |
| P4_l2_f1 | 1,204,384 | 1,367,516 | 531,644 | 586,336 | 6700 / 1850 |
| P5_l0_f0 | 2,739,392 | 1,869,732 | 1,015,776 | 756,752 | 6750 / 1850 |
| P5_l0_f1 | 2,739,392 | 1,869,732 | 1,015,300 | 756,276 | 6750 / 1850 |
| P5_l1_f0 | 1,167,268 | 1,308,588 | 534,108 | 583,680 | 6750 / 1850 |
| P5_l1_f1 | 1,167,268 | 1,308,588 | 533,628 | 583,204 | 6750 / 1850 |
| P5_l2_f0 | 1,206,896 | 1,380,856 | 542,084 | 602,228 | 6750 / 1850 |
| P5_l2_f1 | 1,206,896 | 1,380,856 | 541,604 | 601,752 | 6750 / 1850 |
| P6_l0_f0 | 3,140,328 | 2,155,552 | 1,171,408 | 877,616 | 6742 / 1850 |
| P6_l0_f1 | 3,140,328 | 2,155,552 | 1,171,272 | 877,480 | 6742 / 1850 |
| P6_l1_f0 | 1,420,804 | 1,605,276 | 652,232 | 714,868 | 6742 / 1850 |
| P6_l1_f1 | 1,420,804 | 1,605,276 | 652,096 | 714,732 | 6742 / 1850 |
| P6_l2_f0 | 1,388,332 | 1,545,388 | 643,484 | 697,248 | 6742 / 1850 |
| P6_l2_f1 | 1,388,332 | 1,545,388 | 643,348 | 697,112 | 6742 / 1850 |
| P7_l0_f0 | 3,553,400 | 2,286,544 | 1,268,064 | 913,604 | 6629 / 1850 |
| P7_l0_f1 | 3,553,400 | 2,286,544 | 1,267,928 | 913,472 | 6629 / 1850 |
| P7_l1_f0 | 1,433,808 | 1,602,480 | 670,944 | 728,256 | 6629 / 1850 |
| P7_l1_f1 | 1,433,808 | 1,602,480 | 670,808 | 728,124 | 6629 / 1850 |
| P7_l2_f0 | 1,445,764 | 1,608,536 | 671,992 | 725,872 | 6629 / 1850 |
| P7_l2_f1 | 1,445,764 | 1,608,536 | 671,856 | 725,740 | 6629 / 1850 |
| P8_l0_f0 | 3,302,812 | 2,223,368 | 1,216,092 | 908,808 | 6496 / 1850 |
| P8_l0_f1 | 3,302,812 | 2,223,368 | 1,217,048 | 909,760 | 6496 / 1850 |
| P8_l1_f0 | 1,393,176 | 1,548,560 | 663,556 | 716,652 | 6496 / 1850 |
| P8_l1_f1 | 1,393,176 | 1,548,560 | 664,508 | 717,604 | 6496 / 1850 |
| P8_l2_f0 | 1,340,808 | 1,478,236 | 648,272 | 695,128 | 6496 / 1850 |
| P8_l2_f1 | 1,340,808 | 1,478,236 | 649,224 | 696,080 | 6496 / 1850 |

## Tám màu áo l2

Giá trị dưới là mean của pixel áo **sau JPEG lite**, không phải chỉ màu đích đặt trong code. Hai face đều được đo, cả full và lite. Min ΔE2000: full **19.144**, lite **19.085**; lightness spread full **62.873 L***, lite **62.548 L***. Mỗi màu có L* riêng. Các màu muted, không neon; ánh sáng studio ngày/đêm giữ hue riêng.

| Base | Màu | RGB mean Lab→sRGB | L* | a* | b* |
|---|---|---|---:|---:|---:|
| P1 | vàng đất | #ca9756 | 65.90 | 11.97 | 40.92 |
| P2 | xanh két | #488e74 | 54.12 | -28.85 | 7.34 |
| P3 | xanh bạc | #7fb8da | 71.99 | -9.79 | -22.84 |
| P4 | ô liu | #625e2c | 39.08 | -5.88 | 28.99 |
| P5 | kem | #ebdabc | 87.67 | 1.12 | 17.06 |
| P6 | nâu gạch | #a95d4b | 47.98 | 28.94 | 24.04 |
| P7 | xám than | #3b3c3f | 25.12 | 0.35 | -2.16 |
| P8 | hồng phai | #c18192 | 60.99 | 26.85 | 1.17 |

ΔE2000 pairwise (lite f0; f1 bằng nhau ở độ chính xác hiển thị):

| | P1 | P2 | P3 | P4 | P5 | P6 | P7 | P8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| P1 | — | 34.54 | 40.56 | 29.83 | 19.69 | 23.80 | 45.74 | 29.63 |
| P2 | 34.54 | — | 28.66 | 24.96 | 34.71 | 44.56 | 33.89 | 47.98 |
| P3 | 40.56 | 28.66 | — | 47.60 | 31.89 | 45.50 | 49.27 | 39.60 |
| P4 | 29.83 | 24.96 | 47.60 | — | 41.69 | 28.48 | 23.64 | 41.37 |
| P5 | 19.69 | 34.71 | 31.89 | 41.69 | — | 37.20 | 59.80 | 32.78 |
| P6 | 23.80 | 44.56 | 45.50 | 28.48 | 37.20 | — | 30.21 | 19.09 |
| P7 | 45.74 | 33.89 | 49.27 | 23.64 | 59.80 | 30.21 | — | 38.95 |
| P8 | 29.63 | 47.98 | 39.60 | 41.37 | 32.78 | 19.09 | 38.95 | — |

## Kiểm định và ảnh

A2 node: **11/11**, không skip ở hộp; 96 GLB được parse và kiểm bytes geometry theo tier, animation JSON/accessors, dimensions, byte budget, hash manifest, palette của hai face/hai tier, test CIEDE2000 bằng cặp chuẩn, padding 4 px/256, alpha-premultiply, URL old pin và hair gating. Regression A2 + catalog + LOD: **22/22**. Raw: `a2/a2-tests.log`, `a2/npc4-tests.log`.

Suite toàn repo: kết quả cuối và bằng chứng lỗi nền ở bảng cuối báo cáo. Lệnh exact được chạy trước và sau sửa; trên base test PGlite `ld_queue_frontage` ném lỗi `Cannot read properties of undefined (reading 'substring')` và giữ live handles nên không tự kết thúc. Đối chiếu đầy đủ dùng cùng command cộng `--test-force-exit --test-timeout=60000`. Base là clone Git local sạch của 24abcc7 với dependency server trusted dùng chung; không dùng kết quả archive thiếu .git làm bằng chứng cuối.

Ảnh nằm ở `/work/evidence/quality/`, script và metadata ở `/work/evidence/a2/`:

- `{lite,full}-{before,after}-{day,night}-{lineup,close}.png`: 16 ảnh GLB thật; camera/ánh sáng/Idle t=.7 cố định, lineage old hoặc output rõ trong URL; 8 áo l2 cạnh nhau, tỷ lệ chiều cao base thực theo runtime. Page tự viết `a2/lineup.html`, runner `a2/visual.mjs`, ghi `a2/visual-summary.json`. Đây là studio QA, không đưa vào sản phẩm.
- `{lite,full}-{day,night}-{lineup,close}-before-after.png`: ghép cặp pixel, cùng camera/pose/light, trái trước/phải sau.
- `{lite,full}-{before,after}-{day,night}-{head,shirt}-200pct.png` và `{lite,full}-{day,night}-{head,shirt}-200pct-before-after.png`: crop nearest 200%, không sharpen/retouch che khuyết điểm.
- `audit-npc-zoom-vs-a2.png`, `audit-full-p1-vs-a2.png`: audit gốc bên trái, ảnh A2 bên phải. Góc camera/khung khác audit; chỉ đối chiếu định tính.
- `a2-{old,new}-close-{day,night}/close-{1,2}.png`: cảnh game cận người đi bộ theo thuật toán chọn/follow của `ref/world_shots.mjs` (vùng -35,79, thứ tự 0 và 3, FOV45, khoảng cách 3m, offset .8m). Script `a2/game-shot-close.mjs` giữ nguyên game-shot của hộp và chèn hook camera `a2/world-capture-hook.mjs` trước thống kê. Nhân vật sống và vị trí/pose có thể khác giữa hai boot; không dùng cảnh này đo pixel-diff. Cặp studio phía trên là đối chiếu chính xác.
- `world-{day,night}-{1,2}-{before-after,audit-vs-a2,200pct-before-after}.png`: cặp game và audit; metadata scene/actor trong summary tương ứng.
- `palette.png`: bảng màu đo; `a2/palette.json` lưu số thô.

Game-shot gốc cũng chạy riêng trước/sau, ngày/đêm, quality=lite: log `a2/{before,after}-{day,night}.log`, summary/ảnh ở `shots/a2-{before,after}-{day,night}/`. Chromium SwiftShader chỉ xác nhận tải/chức năng, **không dùng FPS/frame time/draw-call để kết luận perf**.

Tự phê bình: màu áo full đa dạng hơn audit và giữ được nếp, nhưng vài vùng atlas rất sát nhau vẫn có cạnh tối ở crop. Tóc bạc/đen và bàn tay lite còn mảnh vỡ, cạnh răng cưa, silhouette kém bản full; không đẹp hơn đủ để chấp nhận. Ở đêm lite vẫn lộ khe; tăng sáng không sửa topology. Studio dùng đúng PBR material/normal gốc, vì vậy normal/low-poly shading cũ cũng còn thấy. Không khẳng định hair alphaTest đã chữa vấn đề trên asset opaque chung.

## Manifest và bàn giao host

`out-assets/MANIFEST.json`: **96 entries** (48 `assets/`, 48 `assets_lite/`), tổng **114,821,552 B** chưa nén; mỗi entry có path/bytes/sha256/source_path/source_sha256/tool/notes. `source_path` là donor ảnh full; `notes.geometry_source` + `geometry_sha256` phân biệt nguồn tier. Không có root GLB hay texture rời trong delivery. File gzip -9: `out-assets/<path>.gz`. `a2/remove-roots.json` nêu 16 blob trùng để A20 loại. Các GLB mới chỉ copy vào assets_lite **untracked** để thử, không có trong patch.

Sau khi xử lý chặn NO-GO và art review, Claude thực hiện trên host (không chạy push/deploy trong A2):

1. Mở evidence bằng **`node tools/ai/box_codex.mjs --open-evidence <thư-mục-lượt>`**, không tar -x. Giữ bộ nguồn pin 6fc748d0 gồm cả assets và assets_lite ở thư mục riêng. Đừng chạy tool lấy nguồn từ output đã ghi đè.
2. Dùng dependency sharp có sẵn tương thích 0.35.5/libvips 8.18.7; chạy lại:

   `node tools/npc4_lite_rebuild.mjs <nguồn-6fc748d0> <A2-rebuilt> --gzip-dir <A2-rebuilt-gzip>`

   So sánh SHA-256 từng entry với manifest giao (cùng platform/libvips); đối chiếu số byte và ảnh nếu đổi platform/codec. Test integration:

   `A2_SOURCE_DIR=<nguồn-6fc748d0>/assets A2_LITE_SOURCE_DIR=<nguồn-6fc748d0>/assets_lite A2_OUTPUT_DIR=<A2-rebuilt-gzip> node --test tests/a2_npc4_textures.test.mjs`

3. Dùng worktree **assets-storage** riêng. Gunzip từng file `out-assets/<path>.gz` vào đúng `<worktree>/<path>`, kiểm byte/hash với MANIFEST **trước** git add; không gunzip vào nhánh code. Loại đúng 16 tên `assets/npc4_P{1..8}.glb` / `assets_lite/npc4_P{1..8}.glb` theo remove-roots, giữ đủ 48 biến thể mỗi tier. Commit blob tại nhánh đó bằng thông điệp tiếng Việt và trailer đồng tác giả theo quy tắc dự án.
   Lệnh cụ thể (đặt `A2_EVIDENCE`, `A2_ASSET_TREE`, `A2_SOURCE`, `A2_REBUILD` theo đường dẫn host; không đổi HOME/CODEX_HOME):

   ```sh
   node "$A2_EVIDENCE/a2/import-assets.mjs" "$A2_EVIDENCE/out-assets" "$A2_ASSET_TREE" --check
   node "$A2_EVIDENCE/a2/import-assets.mjs" "$A2_EVIDENCE/out-assets" "$A2_ASSET_TREE" --write
   git -C "$A2_ASSET_TREE" add -u -- assets assets_lite
   git -C "$A2_ASSET_TREE" diff --cached --stat
   git -C "$A2_ASSET_TREE" commit -m "A2: texture NPC4 và tám màu áo l2" -m "Co-Authored-By: gpt-6-astra <noreply@openai.com>"
   git -C "$A2_ASSET_TREE" rev-parse HEAD
   ```

   Helper evidence kiểm branch `assets-storage`, đủ 96 path cho phép, hash/bytes mọi gzip và hash nguồn/đầu ra của target, hash 16 root trước khi ghi; chạy `--check` chỉ đọc. **Chỉ dùng `--write` sau khi giải quyết NO-GO**, không tự nhập bản ứng viên này vào pin phát hành.

4. **A20** ghim commit asset mới trong js/assets.js (A2 không sửa), chạy `node tools/check_assets.mjs` để kiểm cả full/lite và mọi URL thu từ catalog. Mã A2 có thể đi trước pin vì fallback/root alias đều trỏ l0_f0 đã tồn tại tại pin cũ.
5. Chạy `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`; đối chiếu lỗi nền bên dưới nếu vẫn còn. Chụp lại full/lite ngày/đêm, camera audit, review crop200% trên host; không coi bộ test số học là thay thế art review. Claude cập nhật luật lossy mới trong CLAUDE.md trên host.

Không tự repin/ship ứng viên này khi tóc/áo lite vẫn hở. Chỉ cần sửa texture ở pin kế tiếp thì các khe vẫn tồn tại nguyên vẹn; host cần giải quyết phạm vi geometry riêng, không tăng budget lén.


## Kết quả browser, giày và giới hạn bàn giao

Tám lượt game trước/sau, ngày/đêm (4 game-shot gốc + 4 lượt game-shot có hook camera) đều **exit 0**, không pageerror/JS-GLB request hỏng/GLB final failure; 12 ảnh game không trống được kiểm thống kê và nhìn trực tiếp. `a2/browser-summary.json` bỏ số thời gian khung khỏi tóm tắt chức năng. Lineup/cận GLB ngày/đêm và 24 ảnh giày đều không pageerror/requestfailed; `a2/visual-summary.json`, `a2/night-summary.json`, `a2/shoe-summary.json`. Ảnh đêm đã chỉnh chữ nhãn QA sáng đủ đọc, không thay ánh sáng hay vật liệu sản phẩm.

**Bàn giao A3 — có sọc giày:** `npc4_P1_l0_f0/f1` có **ba vệt xiên màu kem** trên mặt ngoài giày nâu. `npc4_P5_l0_f0/f1` có các vệt xám dạng zigzag ở hông giày trắng, cần xem thêm. Texture của hai face giống nhau (hash ở `a2/shoe-texture-check.json`). Không đọc được chữ/logo từ ảnh, không xác nhận thương hiệu; A3 cần review và làm sạch motif nếu cần. A2 không recolour vùng chân/giày. Xem `quality/shoes-contact.png` (8 base × 3 look), `shoes-P1-l0-200pct.png`, `shoes-P5-l0-200pct.png`; 24 ảnh riêng `shoes-P{1..8}-l{0..2}.png` ghi nguồn full cũ. Không thêm motif/logo mới.

Delivery đã kiểm lại gzip và SHA: **82,677,561 B gzip**, **114,821,552 B giải nén**, 96 GLB. Manifest SHA-256: `fc994925cfc5f55aaa5157f21ac428348630d5e53d7c1c67874d5b3875558991`. Thư mục out-assets (kể cả manifest) ~82.74 MB <200 MB. `a2/` + `quality/` <50 MB (số byte cuối ở `a2/evidence-size.json`). File tạm uncompressed ngoài evidence không phải delivery; lấy gzip đã giao hoặc chạy lại pipeline. Không có asset/dependency/symlink trong diff.

## Kết quả toàn suite cuối

| Nền | Tổng | Đạt | Lỗi | Skip |
|---|---:|---:|---:|---:|
| 24abcc7 sạch | 748 | 732 | 14 | 2 |
| A2 cuối | 759 | 743 | 14 | 2 |

**Không có lỗi mới.** Cả 14 tên dưới trùng base; bằng chứng log đầy đủ và stack: `a2/base-git-tests-bounded.log`, `a2/final-tests-bounded.log`, `a2/test-comparison.json`. Hai skip có sẵn trên nền, không thuộc A2. Exact command trước/sau được lưu trong `a2/base-tests.log`, `a2/after-tests-exact.log`; tiến trình được kết thúc sau khi đã tái hiện lỗi PGlite + live handles. Cú pháp bounded dùng để thu đủ mọi file:

`node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-force-exit --test-timeout=60000 tests/*.test.mjs`

| Test lỗi (cả base và A2) | Vị trí | Nguyên nhân |
|---|---|---|
| activities retain actual state counts and every authored coach key | tests/act_compact.test.mjs:49:1 | Thiếu object lịch sử 74050a34 trong snapshot. |
| Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | tests/audio_review.test.mjs:98:1 | DOM stub không có dots.append. |
| phone contact, call and quest labels have EN paths | tests/en_polish.test.mjs:25:1 | Thiếu chuỗi EN “Active tasks · your progress”. |
| front door pictures and OG art match approved provenance | tests/ld_invite.test.mjs:29:1 | Thiếu asset brand/ui3-out/hero-. |
| invitation uses the site mode and preserves legal, age, identity and boot hooks | tests/ld_invite.test.mjs:52:1 | Assertion cũ yêu cầu nhánh PUBLIC_SOLO không khớp source. |
| first page code transfer delta stays under 10 KiB and art references have provenance | tests/ld_invite.test.mjs:65:1 | Thiếu object lịch sử 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481. |
| mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | tests/ld_queue_frontage.test.mjs:9:1 | PGlite TypeError substring; exact suite giữ live handles. |
| disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | tests/ld_queue_server.test.mjs:7:1 | Cùng TypeError substring của PGlite. |
| dialogue adds a social line, keeps original story lines, language and completion action | tests/npc_talk_runtime.test.mjs:21:1 | DOM stub không có dots.append. |
| rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | tests/preship_fixset.test.mjs:117:1 | Cùng TypeError substring của PGlite. |
| rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | tests/preship_fixset.test.mjs:133:43 | Harness gọi powershell.exe không có trong Linux, child status null. |
| rollback executes recovery in order when cleanup fails (all production calls stubbed) | tests/preship_fixset.test.mjs:133:43 | Harness gọi powershell.exe không có trong Linux, child status null. |
| save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | tests/tour_overlay_policy.test.mjs:5:1 | Harness hard-code Chrome Windows, executable không tồn tại. |
| tests/wave7_atlas.test.mjs | tests/wave7_atlas.test.mjs:1:1 | Canvas DOM stub trả undefined từ getImageData; facade_atlas.js:419 đọc .data thất bại. |

## Đối chiếu acceptance

| Điều kiện | Kết quả |
|---|---|
| Geometry/animation nguyên bytes | Đạt theo nguồn **cùng tier**; không đạt cách đọc bắt lite bằng full (mâu thuẫn byte/tam giác). |
| Texture không vượt giới hạn, dilation 4 px/256, alpha premultiply | Đạt kiểm tự động; không hứa hết mọi seam ở UV quá sát nhau. |
| Tám áo ΔE2000 ≥15, spread ≥25 L* | Đạt cả full/lite, f0/f1 (min 19.085, spread 62.548). |
| Hair alphaTest + MSAA chỉ hair | Có code và test; pin hiện tại không có material hair riêng nên không chữa speckle thực. |
| Lite tổng byte/memory không tăng; triangles giữ nguyên | Đạt, lite giảm 8.71%, memory không tăng; từng file và số tam giác ở bảng trên. |
| Cận cảnh/crop200% không seam/speckle, đẹp hơn audit | **Chưa đạt**: khe topology lite vẫn thấy; có bằng chứng trước/sau, không che lỗi. |
| Test exact / lỗi nào cũng có trên base | A2 11/11; exact toàn repo mắc lỗi PGlite cả base/A2; wrapper hoàn tất và xác nhận 14 lỗi trùng, không lỗi mới. |
| Diff chỉ file cho phép, không asset | Đạt với 24abcc7 (snapshot của base được giao); host kiểm lại 3df64070. |

STATUS: NO-GO: geometry lite gốc bị hở, yêu cầu không đổi geometry mâu thuẫn việc dùng nguồn full và trần byte; texture/palette đã có nhưng chưa vượt chuẩn hình ảnh.
