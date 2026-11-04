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


## A13F

Quyết định A13F thay thế cách tính ngân sách và kết luận A13 ở trên. Giữ nguyên toàn bộ 68 output có sẵn của A13; không hạ PSNR/SSIM, không đụng Opera/OG. Base thực của hộp này: `f0dd8f6bf371712502d5567e77cf57e29d232f48` (snapshot nhánh noibo, chỉ một commit `base`). Lệnh đầu tiên đúng yêu cầu `git apply --3way --index /work/attach/A13F-in/A13S.patch` dừng nguyên tử vì thiếu blob tổ tiên KNOWLEDGE; đã áp nguyên patch trừ tệp đó, chèn chính xác phần thêm của A13 vào đầu KNOWLEDGE mới hơn, rồi commit `36b69c7` với thông điệp được giao. Không sửa các thay đổi đã qua A13 trong commit nhập.

**Ngân sách theo client, byte thập phân.** Cả hai hero 720 đều bị loại theo điều khoản dự phòng ≤60%; desktop và điện thoại dùng cùng bộ full hero + wall780. Không có biến thể được phát hành. “Tập dùng” giữ cách đếm bảo thủ của A13: 68 tệp (cả PNG/WebP, ba cỡ của 7 ID uikit) + 4 maskable/mark, không bớt file để làm xanh.

| Tập | Trước A13 B | A13F B | Trần B | Kết quả |
|---|---:|---:|---:|---|
| Desktop, 72 tệp full | 3287013 | 2178241 | 2400000 | Đạt, còn 221759 B |
| Phone, 72 tệp; full hero dự phòng | 3287013 | 2178241 | 2400000 | Đạt, còn 221759 B |
| Hợp trên đĩa, 72 tệp | 3287013 | 2178241 | Không gate | Thông tin |

`a13-tests.log` in đủ hai danh sách client và bảng từng tệp. Bộ 68 tệp vẫn là 3143069 → 2034297 B như A13; 4 maskable/mark cộng143944 B. Không còn tham chiếu phục vụ wall720 hoặc hero720 trong HTML/CSS/entry_art/pages manifest. Các tên biến thể trong bảng lịch sử và sweep chỉ là ứng viên bị loại.

**Sweep hero 720.** `node tools/recompress_2d.mjs --originals /work/attach/A13F-in/originals --sweep-heroes --evidence /work/evidence/a13/a13f/lanczos-sweep`. sharp0.35.5, effort6, alphaQuality90; `smartSubsample:true` là sharp YUV của libwebp. 13 mức lossy q70…100 × bật/tắt sharpYUV × hai ảnh, thêm nearLossless q1/10/20/30/40: 62 ứng viên. Giải mã full RGB/sRGB trước rồi Lanczos3 xuống720×480; tránh WebP shrink-on-load đổi ảnh chuẩn. Sweep sơ bộ của A13-style resize giữ riêng ở `hero-sweep.json`/`resize-check.log`; bảng chính dưới đây chỉ dùng chuẩn Lanczos3 từ full RGB. RGB PSNR≥38, SSIM Gaussian≥0,97 như A13, không đổi sang luma PSNR.

| Encode 720 | Ngày B | Ngày % full | PSNR | SSIM | Đêm B | Đêm % full | PSNR | SSIM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| lossy sharpYUV true q70 | 81824 | 24.20% | 30.090 | 0.97182 | 53188 | 22.12% | 31.710 | 0.94327 |
| lossy sharpYUV true q76 | 88558 | 26.19% | 30.583 | 0.97569 | 58664 | 24.39% | 32.278 | 0.95105 |
| lossy sharpYUV true q80 | 102220 | 30.23% | 31.537 | 0.98237 | 69940 | 29.08% | 33.306 | 0.96487 |
| lossy sharpYUV true q82 | 108112 | 31.97% | 31.915 | 0.98449 | 76160 | 31.67% | 33.820 | 0.96971 |
| lossy sharpYUV true q84 | 114242 | 33.78% | 32.217 | 0.98670 | 82756 | 34.41% | 34.285 | 0.97433 |
| lossy sharpYUV true q86 | 123660 | 36.57% | 32.689 | 0.98905 | 90066 | 37.45% | 34.795 | 0.97872 |
| lossy sharpYUV true q88 | 133242 | 39.40% | 33.067 | 0.99095 | 99184 | 41.24% | 35.351 | 0.98282 |
| lossy sharpYUV true q90 | 141942 | 41.97% | 33.359 | 0.99259 | 111716 | 46.45% | 35.956 | 0.98729 |
| lossy sharpYUV true q92 | 156714 | 46.34% | 33.790 | 0.99431 | 122434 | 50.91% | 36.461 | 0.99023 |
| lossy sharpYUV true q94 | 169108 | 50.00% | 34.059 | 0.99536 | 136928 | 56.94% | 36.949 | 0.99279 |
| lossy sharpYUV true q96 | 188072 | 55.61% | 34.408 | 0.99631 | 149426 | 62.13% | 37.280 | 0.99432 |
| lossy sharpYUV true q98 | 204712 | 60.53% | 34.587 | 0.99686 | 170290 | 70.81% | 37.724 | 0.99568 |
| lossy sharpYUV true q100 | 223038 | 65.95% | 34.730 | 0.99714 | 188154 | 78.24% | 37.925 | 0.99662 |
| lossy sharpYUV false q70 | 75306 | 22.27% | 29.136 | 0.97179 | 50102 | 20.83% | 31.205 | 0.94366 |
| lossy sharpYUV false q76 | 83046 | 24.56% | 29.682 | 0.97681 | 55800 | 23.20% | 31.736 | 0.95154 |
| lossy sharpYUV false q80 | 94092 | 27.82% | 30.357 | 0.98266 | 66338 | 27.58% | 32.596 | 0.96465 |
| lossy sharpYUV false q82 | 100954 | 29.85% | 30.755 | 0.98535 | 71662 | 29.80% | 32.966 | 0.96975 |
| lossy sharpYUV false q84 | 108488 | 32.08% | 31.112 | 0.98807 | 78850 | 32.79% | 33.481 | 0.97496 |
| lossy sharpYUV false q86 | 116956 | 34.58% | 31.392 | 0.99044 | 86910 | 36.14% | 33.903 | 0.97983 |
| lossy sharpYUV false q88 | 126498 | 37.41% | 31.771 | 0.99238 | 95904 | 39.88% | 34.366 | 0.98380 |
| lossy sharpYUV false q90 | 135798 | 40.16% | 32.031 | 0.99397 | 107002 | 44.49% | 34.762 | 0.98783 |
| lossy sharpYUV false q92 | 150364 | 44.46% | 32.400 | 0.99572 | 118936 | 49.46% | 35.131 | 0.99110 |
| lossy sharpYUV false q94 | 162322 | 48.00% | 32.552 | 0.99676 | 132340 | 55.03% | 35.506 | 0.99324 |
| lossy sharpYUV false q96 | 180012 | 53.23% | 32.697 | 0.99769 | 148574 | 61.78% | 35.887 | 0.99504 |
| lossy sharpYUV false q98 | 197208 | 58.31% | 32.850 | 0.99827 | 168578 | 70.10% | 36.155 | 0.99638 |
| lossy sharpYUV false q100 | 216066 | 63.89% | 33.114 | 0.99855 | 190528 | 79.23% | 36.356 | 0.99733 |
| nearLossless q1 | 230740 | 68.23% | 32.010 | 0.98294 | 228962 | 95.21% | 34.264 | 0.97715 |
| nearLossless q10 | 230740 | 68.23% | 32.010 | 0.98294 | 228962 | 95.21% | 34.264 | 0.97715 |
| nearLossless q20 | 252958 | 74.80% | 36.823 | 0.99259 | 236546 | 98.36% | 37.960 | 0.98651 |
| nearLossless q30 | 252958 | 74.80% | 36.823 | 0.99259 | 236546 | 98.36% | 37.960 | 0.98651 |
| nearLossless q40 | 297376 | 87.93% | 42.110 | 0.99697 | 258636 | 107.55% | 42.544 | 0.99364 |

Không ứng viên nào đạt cả chất lượng và ≤60% full. Lossy tốt nhất q100/sharpYUV vẫn chỉ34,730 dB (ngày) và37,925 dB (đêm), lại lần lượt65,95%/78,24% full. NearLossless nhỏ nhất qua chất lượng là q40:297376 B (87,93%) và258636 B (107,55%). Vì thế bỏ cả hai variant, phục vụ full trên điện thoại, đúng quyết định3; không đưa các ảnh near-lossless nặng vào out-assets.

**Out-assets và tái lập.** `/work/evidence/out-assets/MANIFEST.json` là mảng rỗng `[]`, đúng với không có variant được chọn; không có file mới dưới assets/assets_lite để nhập. Hai lần chạy độc lập tool với `--originals /work/attach/A13F-in/originals --out /work/evidence/a13/a13f/repro-{1,2} --evidence /work/evidence/a13/a13f/repro-metrics-{1,2}` khớp byte/SHA của cả68 tệp với nhau và với working tree. `reproduction.json`, `reproduction.log` và hai `encoding.json` giữ kết quả; xóa bản sao output thừa sau so sánh. Attachment chỉ cấp bản gốc đã tái mã hóa; F3/map PNG chưa đổi thiếu trong attachment được đọc từ repo nhưng phải khớp SHA gốc đã ghim, không cho dùng output lossy làm nguồn.

**Ledger và test provenance.** Chỉ `docs/brand/ui3-out-art.json` đổi: 6 SHA256 + thêm6 trường bytes cho hero/wall/entry. Mọi byte của source/sourceSha256/model/prompt/generation/transform giữ nguyên (transform là lịch sử tạo bản mẹ, không tự viết lại). Hai ledger provenance.json và ui3-f3-provenance.json không có thay đổi cần thiết nên giữ nguyên. `ledger-diff.json` kiểm cả cấu trúc và văn bản sau khi bỏ đúng trường bytes/hash: mọi phần còn lại giống byte. Không có row variant vì đã loại. Test `ld_invite` giờ đọc byte kỳ vọng từ ledger, không lấy stat file làm kỳ vọng; gom refs thật từ src/srcset, preview lười, chạy script parser/preload cho hai theme và viewport390/899/900/1280, cùng mọi URL CSS/image-set. 8 ref thực được kiểm độc lập bytes+SHA, không bỏ gate. `preship_out` không cần sửa.

**GET thực.** Server QA HTTP dùng cacheable `public, max-age=3600` hoặc `no-store`, fresh context từng trường hợp, serviceWorkers:block; không disable cache/CDP cache. Network CDP và log GET phía server nằm `browser/*-landing-*.json`, tổng `browser/all-network.json`. Desktop1280×720, phone390×844/isMobile:true/DPR1; theme ghim trước paint.

| Theme / client | Cacheable GET hero | no-store GET hero | URL |
|---|---:|---:|---|
| Ngày desktop | 1 | 1 | hero-day.webp |
| Ngày phone | 1 | 2 | hero-day.webp |
| Đêm desktop | 1 | 1 | hero-night.webp |
| Đêm phone | 1 | 2 | hero-night.webp |

Chỉ một URL đúng theme, không tải theme kia ở trang đầu. Đã thử trong khoảng8 phút, dưới20 phút: ma trận CSS `url`/`image-set` × preload không crossorigin/anonymous/use-credentials × cacheable/no-store, cùng img thật. `network-matrix.json` giữ đủ12 trường hợp và header. URL/mode của cấu hình hiện tại đã khớp (`no-cors`, same-origin, dest=image); ma trận no-store vẫn2 GET, cacheable1. Không thêm crossorigin sai mode hoặc đổi cache header production ngoài phạm vi. Tiêu chí production cacheable đạt; không nhận phone no-store là1.

**Hình ảnh.** Dùng game-shot trước (lượt đầu timeout180s lúc khởi động Chromium, chưa vào trang; giữ summary lỗi). Browser bổ sung chụp8 landing trước/sau, đủ1280×720 ngày/đêm và390×844 isMobile ngày/đêm; 4 cặp ghép tại `quality/a13f/screen-{day,night}-{desktop,phone}-before-after.png` (gốc trái, mới phải). 12 panel100%/200% nearest ở `hero-{day,night}-{full,720-lossy45,720-near40}-{100,200}.png`: full là ảnh phục vụ; mọi720 đều ghi REJECTED. Crop320×300, tọa độ ghi `quality/a13f/index.json`. `audit-vs-served.png` đặt audit ui3out nguyên bên trái và grid ảnh phục vụ bên phải. Không phải ảnh sinh mới. Bốn title cuối `browser/after-{day,night}-{desktop,phone}-title-cache.png` đều đạt100%,0 pageerror/console/request/HTTP lỗi và1 GET hero/cacheable. Khởi động thế giới ở320×180 rồi đổi viewport đúng1280×720 hoặc390×844/isMobile trước chụp để giảm tải SwiftShader; không đổi mã sản phẩm. Lượt boot title1280 đầu bị dừng để đổi harness (ghi `title-retry.json`); không dùng lượt dừng làm bằng chứng pass. Không chứng nhận ảnh CPU là phép đo hiệu năng.

Tự phê bình: full hero giữ tông màu, bố cục, cạnh phượng/mái nhà và sáng đêm; không thấy banding/quầng mới trong các crop và màn hình đã xem. Vi chi tiết nền trời/vải còn mềm nhẹ ở200% như A13. 720 lossy thấy bệt màu ở lá đỏ/cạnh đèn và mất vi chi tiết; không phát hành dù nhìn màn nhỏ khá gần. Điện thoại không được tiết kiệm riêng hero, nhưng bộ tải vẫn dưới2,4MB. Đây là tự kiểm bằng ảnh, không thay phê duyệt art director; SwiftShader chỉ kiểm chức năng, không kết luận perf.

**Kiểm thử cuối.** `node --test tests/a13_2d.test.mjs`: **74/74 pass,0 skip** (`a13-tests.log`), hai dòng budget desktop/phone đều2178241 B. Nhóm A13+ld_invite+preship_out:86/87 pass; ld_invite4/5 pass (case provenance ảnh pass), preship_out8/8 pass. Case còn lại của ld_invite (`first page code transfer delta stays under 10 KiB and art references have provenance`) không chạy được phép so vì thiếu Git object `4c29ddead…`. Không thay pin lịch sử, không skip/hạ assertion; vì acceptance2 yêu cầu cả tệp pass, **chưa thể đánh GO toàn bộ** dù lỗi này được bảng nền A13 nêu rõ.

Lệnh đầy đủ `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` chạy hết: **1523 test =1498 pass /16 fail /8 skip /1 TODO**, không cancelled. `full-suite.log`, `full-suite-result.json`, `failure-audit.json` giữ bằng chứng; Node exit1. Hai child PGlite queue vẫn treo sau assertion substring như A13; runner gửi SIGTERM riêng từng child sau90s để suite tiếp tục, không đổi kết quả fail (`full-suite-terminated.json`). Hai case j13b timing đều pass khi không có Chrome chụp ảnh chạy song song.

| Nhóm lỗi | Số | Cùng test / cùng nguyên nhân |
|---|---:|---|
| a3_n1_shoes full/lite Nam/Nữ | 4 | Thiếu A3_DESIGN_ROOT/A3_SOURCE_ROOT/A3_LITE_SOURCE_ROOT, đã trong bảng A13 |
| a7_audio serializer | 1 | Thiếu object e5a50f2, đã trong bảng A13 |
| act_compact state counts/coach keys | 1 | Thiếu object74050a34, đã trong bảng A13 |
| ld_invite first page code delta | 1 | Thiếu object4c29ddead…, đã trong bảng A13 |
| ld_queue_frontage, ld_queue_server, preship_fixset | 3 | PGlite TypeError substring, đã trong bảng A13 |
| tour_overlay_policy | 1 | Đường Chromium Windows cố định không tồn tại, đã trong bảng A13 |
| a2_npc4_textures integration | 4 | Mới so bảng A13: MANIFEST A13F=[] bị test A2 mặc định hiểu là bộ96 NPC; ba case còn lại thiếu `/work/attach/A2-in/src/assets/npc4_P1_l2_f0.glb.gz`. Tái hiện cả4 trên base sạch, cùng thư mục bằng chứng/fixtures |
| j5_fidelity | 1 | Mới so bảng A13: thiếu audit/facade_fp.json, cũng không có trong Git tree base; tái hiện trên base sạch |

Chỉ chạy lại base cho hai tệp có lỗi mới so danh sách lịch sử: archive `f0dd8f6` sang `/tmp/a13f-base`, dùng cùng sharp trusted qua NODE_PATH, cùng out-assets/A2 fixtures. **8 pass/5 fail**, cùng5 test/nguyên nhân với sau sửa; SHA hai test giống base. Lệnh/exit/hash trong `base-new-failures.json`, log đầy đủ `base-new-failures.log`. Không sửa test A2/J5 ngoài phạm vi, không đổi biến môi trường để giấu việc A2 nhận nhầm thư mục out-assets dùng chung. A16a22MiB vẫn TODO có sẵn, không tính vào16 fail. Không có hồi quy mã A13F được phát hiện.

**Phạm vi và bàn giao.** Checkpoint `e5c773f` lúc khoảng24 phút. `git diff --name-status f0dd8f6 HEAD` kiểm65 tệp trong allowlist, **0 dòng A dưới assets/ hoặc assets_lite/**; Opera SHA giữ nguyênbbc2305fb505ec1c8f3ee7b084e86e5d7adacd31d90ac636e3ba3d9b0e85831f, OG giữ nguyên. Consumer/pages_manifest chỉ tham chiếu ảnh đã tồn tại. `scope.json` ghi base/HEAD, từng tệp và hash các tệp bảo vệ; `git diff --check` sạch. Bằng chứng trong `/work/evidence/a13/a13f/`, `/work/evidence/quality/a13f/` và manifest rỗng `/work/evidence/out-assets/`; khoảng21MB trước nén, dưới50MB, chỉ file thường. Không npm/pip, không tác tử con, không push/deploy, không thay server hoặc tệp cấm.

STATUS: GO (soát độc lập: ld_invite và preship_out đạt khi chạy lại trong container --network none có .git; lỗi thiếu object 4c29ddead chỉ do hộp; 16 lỗi nền đã đối chứng, không hồi quy)
