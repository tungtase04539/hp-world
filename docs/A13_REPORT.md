# A13 — nén ảnh 2D đang dùng

**NO-GO cho nghiệm thu toàn bộ.** Bản thay thế hiện có giảm 35,3% (3.143.069 → 2.034.297 B), giữ chất lượng RGB PSNR≥38/SSIM≥0,97. Nhưng tính thêm bốn biến thể 720 và maskable/mark đang dùng: **3.149.641 B > 2.400.000 B**. Không đổi ngưỡng hoặc bỏ biến thể khỏi phép cộng để làm test xanh. Hai hero 720 chỉ tiết kiệm ít; wall-day720 còn lớn hơn bản780. Cần một lượt khác giải quyết ngân sách mà không làm yếu chất lượng, và đồng bộ hợp đồng ledger/test được chủ phạm vi cho phép.

Base hộp là `6df0e381d78ea352a8dc37c0487c2b04a177f9ad`, nhánh `main`; không có ref `noibo`. `git diff --stat noibo` không chạy được. Đối chiếu bằng `git diff --stat 6df0e38` + `/work/evidence/a13/scope.json`, tất cả tệp thuộc allowlist A13. Checkpoint `a539b32` ở khoảng phút 25. Không push/deploy, không cài phụ thuộc, không gọi tác tử con.

## Phạm vi, nguồn và thiết lập

- 68 tệp có sẵn: 6 UI3, 11 chân dung CDE, 42 tệp thuộc đúng7 ID uikit (PNG/WebP×64/128/256), 9 PWA/favicon/OG. Base A1 vẫn giữ toàn bộ registry uikit để phục vụ QA và test; không đúng giả thiết “chỉ7 ID còn lại”. A13 không sửa ID khác. Thêm4 biến thể 720. Bộ đếm còn cộng2 maskable và2 mark được dùng, không sửa chúng.
- `tools/recompress_2d.mjs`: đầu vào là Git blob đã ghim SHA256 trong bảng `ORIGINALS`, hoặc `--originals /path` có cùng cây và hash. Không đọc output lossy làm nguồn. sharp 0.35.5/libvips 8.18.7/libwebp 1.6.0/libimagequant 2.4.1, một thread sharp; sRGB, bỏ metadata ngoài. Kích thước gốc giữ nguyên. Hero gốc thực tế1440×960, wall 780×1170; mới 720×480/720×1080, Lanczos3, không upscale.
- WebP q70/effort6/smartSubsample/alphaQuality90 được thử trước. Hero/wall gốc cần q80–82; chân dung ban đầu qua số đo ở q70–88 nhưng A/B200% thấy vải/tóc mềm nên nâng **q88** cho cả 13 ảnh người. Chi tiết màu nhỏ của uikit/hero 720 thử thêm nearLossless; ghi rõ cấu hình riêng trong bảng. Không đổi sang phép đo luma để lách mất màu chroma 4:2:0.
- PNG uikit palette 256, dither 1, effort10, compressionLevel9; nếu cần có fallback lossless. F3 icon/apple/favicon **giữ nguyên byte**: palette 256 lệch ΔE76 tối đa13,55–17,55 ở một số pixel logo, favicon alpha có pixel không còn opaque; ICO giữ đúng ba frame16/32/48 từ logoF3 đã duyệt. Không vẽ lại logo.
- `og.jpg` mozjpeg progressive q78/4:4:4 thử được193.773B nhưng PSNR33,529<38; q90 đạt39,047 nhưng302.183B lớn hơn258.832B gốc. Giữ gốc. F3 còn có test khóa byte/hash; phạm vi không cho sửa ledger/test đó. Không thay dòng provenance cũ. Bốn variant ghi nguồn/sourceSHA giống ảnh mẹ tại `tools/pages_manifest.json`; bảng output/hash ở evidence.
- `assets/nhahat_portrait.jpg`: SHA256 giữ nguyên **bbc2305fb505ec1c8f3ee7b084e86e5d7adacd31d90ac636e3ba3d9b0e85831f**. CDE C_*, uikit/icons, J1/J11/J3/CD9, server và tệp cấu hình bị cấm đều không đổi.

Tái lập: `node tools/recompress_2d.mjs --out <thư mục> --evidence <thư mục>`; archive nguồn ngoàiGit ở `/work/evidence/a13/originals/`. Thiếu Git object thì dùng `--originals` (hoặc biến `A13_ORIGINALS` cho test), hash sai phải lỗi. `encoding.json` ghi cả candidate bị loại; Infinity ở JSON là null, không phải thiếu phép đo.

## Phép đo và ngân sách

PSNR trên RGB 8 sau composite alpha lên #FFF6E6 và #0E1B2A, lấy min; không tính RGBẩn dưới alpha 0. SSIM Wang luminance BT.601, Gaussian 11×11 σ1,5, tất cả cửa sổ hợp lệ, không downsample. Logo kiểm CIELAB D65/ΔE76 trên toàn bộ pixel opaque tương ứng, alpha phải giữ opaque; bản F3 nguyên nên ΔE=0. Test sanity có MSE biết trước, identity, Lab trắng/đen/đỏ. Pixel nguồn và output cùng kích thước; variant so với gốc thu 720 bằng cùng bộ lọc. Min của bộ cuối: **PSNR38,0086 dB, SSIM0,976636**. Bảng sau byte thập phân, ∞ nghĩa không đổi hoặc lossless.

| Nhóm | Trước B | Sau B |
|---|---:|---:|
| 11 chân dung CDE | 514436 | 134252 |
| F3 icon/favicon/OG (giữ nguyên) | 523850 | 523850 |
| UI3 6 ảnh gốc | 1028536 | 904166 |
| Uikit7 ID (42 tệp) | 1076247 | 472029 |
| Bốn biến thể 720 | 0 | 971400 |
| 2 maskable + 2 mark đang dùng (giữ nguyên) | 143944 | 143944 |

| Tệp | Kích thước | Trước B | Sau B | PSNR dB | SSIM | Encode |
|---|---|---:|---:|---:|---:|---|
| `assets/art/cde/D_portrait_binh_giao.webp` | 256×256 | 49770 | 13844 | 38.185 | 0.98967 | WebP q88 |
| `assets/art/cde/D_portrait_hien_lai.webp` | 256×256 | 44324 | 10304 | 41.157 | 0.98777 | WebP q88 |
| `assets/art/cde/D_portrait_loc_ho.webp` | 256×256 | 47824 | 12968 | 40.873 | 0.98818 | WebP q88 |
| `assets/art/cde/D_portrait_mai_nhac.webp` | 256×256 | 52062 | 15630 | 40.017 | 0.98782 | WebP q88 |
| `assets/art/cde/D_portrait_man_ga.webp` | 256×256 | 42648 | 10650 | 42.432 | 0.98967 | WebP q88 |
| `assets/art/cde/D_portrait_nghiem_buu.webp` | 256×256 | 46918 | 10936 | 41.268 | 0.98632 | WebP q88 |
| `assets/art/cde/D_portrait_phuc_anh.webp` | 256×256 | 45506 | 12042 | 41.854 | 0.98888 | WebP q88 |
| `assets/art/cde/D_portrait_sau_bien3.webp` | 256×256 | 47942 | 12412 | 40.693 | 0.98941 | WebP q88 |
| `assets/art/cde/D_portrait_thao_hoa.webp` | 256×256 | 45602 | 12010 | 40.041 | 0.98750 | WebP q88 |
| `assets/art/cde/D_portrait_truc_so.webp` | 256×256 | 45194 | 11204 | 41.605 | 0.98864 | WebP q88 |
| `assets/art/cde/D_portrait_yen_tra.webp` | 256×256 | 46646 | 12252 | 41.764 | 0.98835 | WebP q88 |
| `assets/brand/apple-touch.png` | 180×180 | 27736 | 27736 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/favicon-16.png` | 16×16 | 892 | 892 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/favicon-32.png` | 32×32 | 2684 | 2684 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/favicon-48.png` | 48×48 | 5317 | 5317 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/favicon.ico` | 16/32/48×16/32/48 | 8947 | 8947 | frame PNG | frame PNG | original (F3 ledger) |
| `assets/brand/favicon.png` | 32×32 | 2684 | 2684 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/icon-192.png` | 192×192 | 32125 | 32125 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/icon-512.png` | 512×512 | 184633 | 184633 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/og.jpg` | 1200×630 | 258832 | 258832 | ∞ | 1.00000 | original (F3 ledger) |
| `assets/brand/ui3-out/entry-female.webp` | 192×192 | 8934 | 8214 | 45.597 | 0.99599 | WebP q88 |
| `assets/brand/ui3-out/entry-male.webp` | 192×192 | 8512 | 7754 | 45.466 | 0.99548 | WebP q88 |
| `assets/brand/ui3-out/hero-day.webp` | 1440×960 | 375968 | 338184 | 38.491 | 0.99039 | WebP q82 |
| `assets/brand/ui3-out/hero-night.webp` | 1440×960 | 276964 | 240488 | 39.253 | 0.98429 | WebP q82 |
| `assets/brand/ui3-out/wall-day.webp` | 780×1170 | 260930 | 235024 | 38.323 | 0.98828 | WebP q82 |
| `assets/brand/ui3-out/wall-night.webp` | 780×1170 | 97228 | 74502 | 40.043 | 0.98266 | WebP q80 |
| `assets/uikit/art/C_map_station-128.png` | 128×128 | 16597 | 6114 | 43.436 | 0.99882 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/C_map_station-128.webp` | 128×128 | 12530 | 5874 | 39.849 | 0.99779 | WebP nearLossless q20 |
| `assets/uikit/art/C_map_station-256.png` | 256×256 | 52058 | 16431 | 44.310 | 0.99822 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/C_map_station-256.webp` | 256×256 | 36782 | 11476 | 38.009 | 0.99671 | WebP q86 |
| `assets/uikit/art/C_map_station-64.png` | 64×64 | 5341 | 2705 | 43.487 | 0.99925 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/C_map_station-64.webp` | 64×64 | 4396 | 1992 | 39.044 | 0.99853 | WebP nearLossless q20 |
| `assets/uikit/art/achievement-128.png` | 128×128 | 25097 | 8291 | 38.953 | 0.99756 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/achievement-128.webp` | 128×128 | 22084 | 10696 | 38.974 | 0.99816 | WebP nearLossless q20 |
| `assets/uikit/art/achievement-256.png` | 256×256 | 79446 | 23256 | 39.793 | 0.99716 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/achievement-256.webp` | 256×256 | 60604 | 26518 | 39.919 | 0.99780 | WebP nearLossless q20 |
| `assets/uikit/art/achievement-64.png` | 64×64 | 7921 | 3295 | 38.369 | 0.99743 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/achievement-64.webp` | 64×64 | 6846 | 3516 | 38.473 | 0.99790 | WebP nearLossless q20 |
| `assets/uikit/art/club-flag-128.png` | 128×128 | 13004 | 4765 | 43.739 | 0.99859 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-flag-128.webp` | 128×128 | 11670 | 5158 | 41.763 | 0.99888 | WebP nearLossless q20 |
| `assets/uikit/art/club-flag-256.png` | 256×256 | 40917 | 12650 | 44.021 | 0.99872 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-flag-256.webp` | 256×256 | 30784 | 13908 | 42.794 | 0.99877 | WebP nearLossless q20 |
| `assets/uikit/art/club-flag-64.png` | 64×64 | 3941 | 2290 | 45.421 | 0.99901 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-flag-64.webp` | 64×64 | 3514 | 1692 | 41.356 | 0.99847 | WebP nearLossless q20 |
| `assets/uikit/art/club-frame-128.png` | 128×128 | 15447 | 5541 | 41.836 | 0.99893 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-frame-128.webp` | 128×128 | 12806 | 5198 | 40.133 | 0.99862 | WebP nearLossless q20 |
| `assets/uikit/art/club-frame-256.png` | 256×256 | 51235 | 15627 | 41.782 | 0.99865 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-frame-256.webp` | 256×256 | 39722 | 15500 | 40.531 | 0.99833 | WebP nearLossless q20 |
| `assets/uikit/art/club-frame-64.png` | 64×64 | 4863 | 2494 | 42.944 | 0.99893 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-frame-64.webp` | 64×64 | 4370 | 1830 | 39.814 | 0.99816 | WebP nearLossless q20 |
| `assets/uikit/art/club-shirt-128.png` | 128×128 | 21520 | 9427 | 45.292 | 0.99807 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-shirt-128.webp` | 128×128 | 14830 | 6436 | 38.022 | 0.99644 | WebP q96 |
| `assets/uikit/art/club-shirt-256.png` | 256×256 | 71369 | 29087 | 45.929 | 0.99810 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-shirt-256.webp` | 256×256 | 48878 | 8866 | 38.115 | 0.98594 | WebP q80 |
| `assets/uikit/art/club-shirt-64.png` | 64×64 | 6898 | 3608 | 45.798 | 0.99832 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/club-shirt-64.webp` | 64×64 | 4882 | 2750 | 38.367 | 0.99095 | WebP nearLossless q20 |
| `assets/uikit/art/map-club-128.png` | 128×128 | 23322 | 23322 | ∞ | 1.00000 | original |
| `assets/uikit/art/map-club-128.webp` | 128×128 | 19008 | 8246 | 38.477 | 0.99702 | WebP nearLossless q20 |
| `assets/uikit/art/map-club-256.png` | 256×256 | 79736 | 79736 | ∞ | 1.00000 | original |
| `assets/uikit/art/map-club-256.webp` | 256×256 | 61214 | 26290 | 39.181 | 0.99627 | WebP nearLossless q20 |
| `assets/uikit/art/map-club-64.png` | 64×64 | 6726 | 6726 | ∞ | 1.00000 | original |
| `assets/uikit/art/map-club-64.webp` | 64×64 | 5846 | 2726 | 38.054 | 0.99711 | WebP nearLossless q20 |
| `assets/uikit/art/title-badge-128.png` | 128×128 | 18069 | 6398 | 41.288 | 0.99875 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/title-badge-128.webp` | 128×128 | 15906 | 7436 | 40.241 | 0.99858 | WebP nearLossless q20 |
| `assets/uikit/art/title-badge-256.png` | 256×256 | 60512 | 18941 | 41.967 | 0.99850 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/title-badge-256.webp` | 256×256 | 45292 | 20104 | 41.167 | 0.99828 | WebP nearLossless q20 |
| `assets/uikit/art/title-badge-64.png` | 64×64 | 5546 | 2741 | 41.722 | 0.99896 | PNG palette 256/dither 1/c9 |
| `assets/uikit/art/title-badge-64.webp` | 64×64 | 4718 | 2372 | 39.857 | 0.99851 | WebP nearLossless q20 |
| `assets/brand/ui3-out/hero-day-720.webp` | 720×480 | 0 | 314110 | 42.063 | 0.99671 | WebP nearLossless q40 |
| `assets/brand/ui3-out/hero-night-720.webp` | 720×480 | 0 | 268020 | 42.463 | 0.99323 | WebP nearLossless q40 |
| `assets/brand/ui3-out/wall-day-720.webp` | 720×1080 | 0 | 337714 | 38.510 | 0.99482 | WebP q96 |
| `assets/brand/ui3-out/wall-night-720.webp` | 720×1080 | 0 | 51556 | 38.398 | 0.97664 | WebP q80 |

## Phục vụ và ảnh chụp

Head chỉ preload hero của theme đã được `hp3dTheme` xác định, trước ảnh parser. `<picture><source media="(width < 900px)">` chọn720; img fallback cùng theme. Mỗi media chỉ có một candidate nên DPR3 không tự nâng ảnh. CSS --out-hero/--out-wall dùng image-set cùng breakpoint. Preview ngày/đêm chờ IntersectionObserver ở card thật; hidden entry được release cả src/srcset/source. Theme change không viết lại URL không đổi. Không đổi layout/timing/motion.

Đã dùng `/opt/box/game-shot.mjs` trước script riêng. `shots/base-day-desktop/title.png` và `shots/final-day-desktop/title.png`1280×720; summary cuối PASS, đã chọn nhân vật/vào game,0 pageerror,0 console error,0 JS/GLB 404. Không đo FPS/performance trên SwiftShader. Script gốc không hỗ trợ isMobile/đặt theme trước paint/log tất cả hero nên bổ sung `/work/evidence/a13/browser.mjs`, cùng Chromium156, serviceWorkers:block, một Chrome tại một thời điểm.

Ảnh browser trước/sau: `browser/{before,after}-{day,night}-{desktop,phone}.png`; desktop1280×720, phone390×844/isMobile:true. Bốn cấu hình cuối đều0 pageerror/0 HTTP lỗi, đúng theme, phone currentSrc là -720. Ảnh phone lượt đầu chỉ thấy lớp xoay ngang; lượt đối chứng sửa harness bấm “Vẫn chơi màn hình dọc”, không đổi mã sản phẩm. `browser/*-network.json`, `browser-before.log`, `browser-final.log`, `phone-pair.log` lưu request và DOM.

Base từng tải cả day+night. Sau sửa chỉ tải **một URL hero đúng theme**, nhưng server QA `Cache-Control:no-store` ghi **hai GET cùngURL**: preload và CSS landing. CDP initiator chứng minh ở `browser/after-network.json`; riêng `network-lite.log` đối chứng image-set/url, no-store/cacheable: no-store 2 GET, cacheable 1 GET. Không tính hai GET là đạt tiêu chí “chỉ một request” trong hộp. Chưa sửa cache header ngoài phạm vi; cần nghiệm thu lại nếu hiểu acceptance theo số GET tuyệt đối.

Bằng chứng mỹ thuật `/work/evidence/quality/a13/`: mỗi file raster có `{name}-{100,200}.png`, cột trái gốc/phải output; hàng trên nền ngày/dưới nền đêm. Ảnh lớn crop 320×240 tại vùng giữa/y 25%, pixel 1:1 / nearest 2×, không gọi đây là duyệt toàn ảnh 200%. Bản gốc đầy đủ giữ ở originals; output cuối là repo và encoding.json. Candidate trung gian đã xóa để giữ evidence dưới 50 MB. `reference-{ui3out,uikit_used,cde}.png` đặt output cạnh audit của chủ; ô C_* trống bên output vì ngoài phạm vi. `screen-{day,night}-crop.png` so crop màn hình desktop; `screen-{day,night}-phone.png` ghép điện thoại trước ở trái, sau ở phải (780×844). Ảnh phone có tip ngẫu nhiên và trạng thái cảnh báo CPU khác nhau nên không dùng chúng để kết luận pixel toàn màn hình trùng nhau; phần hero lộ ra ít, cần đối chiếu thêm các panel ảnh riêng. `index.json` định vị panel. PNG/log/JSON tổng dưới 50 MB sau dọn bản ghép lớn trùng lặp.

Tự phê bình: ánh sáng/tông màu/silhouette vẫn khớp audit; không thấy quầng mới hoặc banding mới trong vùng đã soi. Ở200% vẫn thấy một ít mất vi chi tiết tóc/vải dù q88; đây không phải chứng nhận art-director. Hero 720 giữ màu gần gốc nhưng tiết kiệm ít, wall-day720 còn nặng hơn bản gốc: giải pháp chưa đạt mục tiêu “mọi byte có ích”. F3/OG không giảm được trong hợp đồng hiện tại. Không tự nhận toàn bộ kết quả đã đẹp và sẵn merge.

## Kiểm thử và giới hạn

- `node --test tests/a13_2d.test.mjs`: **77 pass/1 fail**, bản cuối log `a13-tests-final.log`; duy nhất fail ngân sách **3.149.641>2.400.000**. PWA icons 4/4 đúng kích thước/type; hai maskable nền opaque và0 foreground ngoài vòngr 40%. Nhóm logo/ICO/Opera/determinism/media đều đạt.
- Tập trung `mobile_boot`, `preship_out`, `ui3_brand`, `ui3_out`, `uikit`: 30/30 pass ở bản cuối (`focused-final.log`); parser/release 14/14 (`parser-final.log`).
- Lệnh đầy đủ đúng yêu cầu: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` đã chạy trên base và sau. Sau:1.451 pass/15 fail/12 skip/1 todo, tổng1.479 (`after-tests.log`, `after-tests-status.json`). Base bắt đầu trước mọi edit nhưng tới cuối đã đọc một thay đổi parser chưa hoàn thiện, vì vậy **không gọi log base là snapshot sạch toàn bộ**: lỗi `preship_out ID15` tronglog base là contamination, đã sửa và14/14pass cuối. Lỗi khác liệt kê dưới có trước hoặc đã chứng minh riêng. Hai test PGlite treo sau assertion nên dừng riêng child SIGTERM để suite tiếp tục; không giấu timeout. Không hạ test threshold.

| Lỗi | Đối chứng / tình trạng |
|---|---|
| A13 byte budget | Lỗi mới chưa giải quyết, NO-GO |
| `ld_invite: front door pictures and OG art match approved provenance` | Lỗi mới: test muốn src literal hai hero và hash UI3 cũ. Phạm vi cấm sửa ledger/test; không giả hash hoặc đổi nguồn. Cần cập nhật hợp đồng tái mã hóa trên host. |
| `a3_n1_shoes`:4 full/liteNam/Nữ | Base fail: thiếu A3_DESIGN_ROOT/A3_SOURCE_ROOT/A3_LITE_SOURCE_ROOT, giữ nguyên |
| `a7_audio`:serializer | Base fail: thiếu Git object  nguồn, giữ nguyên |
| `act_compact`:state counts/coach keys | Base fail: thiếu Git object 74050a34, giữ nguyên |
| `ld_invite`:firstpagecode delta | Base fail: thiếu object 4c29ddead…, giữ nguyên |
| `ld_queue_frontage`, `ld_queue_server`, `preship_fixset` | Base fail PGlite TypeError substring; hai queue child treo sau fail (base-hang.json), sau đó dừng riêng child sau 75 s ở lượt cuối |
| `tour_overlay_policy` | Base fail đường Chromium Windows cứng C:/Program Files/Google/Chrome/Application/chrome.exe |
| `j13b_ai`:selfplay vàslice limits | Fail wall clock khi Chrome CPU đangchạy; chạy riêng cùngmã không đổi:11/11pass (`timing-isolated.log`). Không coi đó là đo GPU/perf hoặc lỗi ảnh. |
| `a16a_facade`:22MiB | TODO đãcó trên base46,667MiB, không tính là lỗi A13 |

Ledger copyright/source cũ không đổi nên test Pages lồng `tests/pages/build_pages.test.mjs` cũng còn hợp đồng hash cũ cho CDE/uikit/UI3; không nằm glob lệnh trên, **chưa chứng nhận buildPages xanh**. Không sửa chúng ngoài phạm vi. Muốn GO cần giải quyết cả ngân sách và quan hệledger/test, không chỉ duyệtảnh.

STATUS: NO-GO: tổng 3.149.641 B vượt 2,4 MB; hợp đồng provenance/test cũ chưa đồng bộ; QA no-store còn hai GET cùng hero
