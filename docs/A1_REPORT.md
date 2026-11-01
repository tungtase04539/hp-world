# A1 — dọn bản phát hành và guard bản quyền

Ngày 01/11/2026. Base được cấp: `ef3aa82649504b9a79b825d0d1e04abff175ae41` (snapshot tonghop `3df64070`). Hộp không có object `3df64070` hoặc `ASSETS_SHA 6fc748d0`; checkout đối chứng riêng ở `/work/a1-base`, không thay code game. Không push/deploy.

## Thay đổi

- `tools/release_ban.json`, `tools/asset_urls.mjs`: 13 ID cấm lưu bền + IP_REMOVED + 6 LM_REPLACES, parser văn bản, pending không cấm `flowerbed_a`.
- `tools/build_pages.mjs`: chỉ lấy `releaseGlbUrls`, kiểm lại toàn bộ kế hoạch kể cả GLB do manifest chèn; các literal LM cũ được miễn kiểm thiếu asset theo đúng danh sách cấm. Metadata build ghi `skippedRelease`.
- `tools/check_assets.mjs --release [--out <dist>]`: quét cây dist thực, cấm cả lite/partN trước khi kiểm kho. Chế độ thường vẫn kiểm tất cả GLB full/lite tại pin, in lý do không phát hành.
- `tests/a1_release_guard.test.mjs`: fixture read thuần, lỗi parser/policy, pending, chèn GLB không có loader, kế hoạch build và CLI từ chối.
- `tools/pages_manifest.json`, `docs/brand/provenance.json`, `docs/SOURCES_PRE_C2C.md`, `KNOWLEDGE.md`: gỡ entry đã xóa, chuyển pointer nguồn ra ngoài repo. Không thay `assets/nhahat_portrait.jpg` hoặc module Nhà hát.

## Kích thước

MB thập phân = 1.000.000 byte; `js/assetsizes.js` dùng MiB = 1.048.576 byte và làm tròn số nguyên.

| Nhóm | Trước (MB) | Sau (MB) | Giảm (MB) | Bằng chứng |
|---|---:|---:|---:|---|
| GLB full | ≈981,47 (936 MiB) | ≈889,77 | ≈91,70 | Tổng làm tròn từ assetsizes; giảm theo audit chủ dự án, không phải đo full trong hộp |
| GLB lite | 269,551760 | 251,648012 | 17,903748 | 82 → 76 URL; stat đầy đủ tệp lite, không thiếu tệp |
| 2D xóa khỏi repo | 4,074191 | 0 | 4,074191 | 53 tệp bên dưới |
| 2D xóa khỏi release | 3,583296 | 0 | 3,583296 | 52 entry; img_bacho chưa từng thuộc manifest |

Không khẳng định đo được byte full: chỉ có tổng 936 MiB làm tròn và ước tính giảm 91,7 MB từ audit. Claude cần build trên host để có tổng chính xác. Số liệu thô: `a1/sizes.json`, script tái lập `a1/sizes.mjs`.

| GLB bỏ khỏi release | Lite byte |
|---|---:|
| `assets/buudien.glb` | 4580752 |
| `assets/chuahang.glb` | 1052460 |
| `assets/ga.glb` | 991468 |
| `assets/nhahat.glb` | 2657972 |
| `assets/nhatho.glb` | 4432656 |
| `assets/nhnn.glb` | 4188440 |

## Tệp xóa và nguồn lưu

Mọi byte đã xóa đều có bản gzip, kiểm giải nén khớp SHA256 trước khi xóa. `/work/evidence/art-source/A1_INDEX.json` ghi 56 tệp, 5.764.203 byte gzip; gồm mark PNG lossless 1024, bộ logo-1 dark/light/mono SVG + PNG 1520, toàn bộ art-N derivative và img_bacho. Host giải nén từng `.gz` vào `hp-world-work/phaseD/art-source/<file>`. Ba master `d7-art-{1,2,3}.png` vốn ngoài repo và không được cấp vào hộp; không gọi WebP/AVIF là master và không tái mã hóa. Pointer master có trong provenance, cần giữ các bản gốc sẵn trên host.

| Tệp xóa | Byte |
|---|---:|
| `assets/brand/art-1-mobile.avif` | 96600 |
| `assets/brand/art-1-mobile.webp` | 174530 |
| `assets/brand/art-1-square.avif` | 112619 |
| `assets/brand/art-1-square.webp` | 204020 |
| `assets/brand/art-1-wide.avif` | 98127 |
| `assets/brand/art-1-wide.webp` | 176316 |
| `assets/brand/art-2-mobile.avif` | 85091 |
| `assets/brand/art-2-mobile.webp` | 150212 |
| `assets/brand/art-2-square.avif` | 99369 |
| `assets/brand/art-2-square.webp` | 170544 |
| `assets/brand/art-2-wide.avif` | 87277 |
| `assets/brand/art-2-wide.webp` | 150742 |
| `assets/brand/art-3-mobile.avif` | 87119 |
| `assets/brand/art-3-mobile.webp` | 155016 |
| `assets/brand/art-3-square.avif` | 116470 |
| `assets/brand/art-3-square.webp` | 209216 |
| `assets/brand/art-3-wide.avif` | 97275 |
| `assets/brand/art-3-wide.webp` | 177976 |
| `assets/brand/logo-1-dark-1520.png` | 77924 |
| `assets/brand/logo-1-dark-380.png` | 15147 |
| `assets/brand/logo-1-dark-760.png` | 34662 |
| `assets/brand/logo-1-dark.svg` | 97074 |
| `assets/brand/logo-1-mono-1520.png` | 39264 |
| `assets/brand/logo-1-mono-380.png` | 7684 |
| `assets/brand/logo-1-mono-760.png` | 17234 |
| `assets/brand/logo-1-mono.svg` | 97062 |
| `assets/brand/logo-2-dark-1520.png` | 44339 |
| `assets/brand/logo-2-dark-380.png` | 8923 |
| `assets/brand/logo-2-dark-760.png` | 19783 |
| `assets/brand/logo-2-dark.svg` | 42832 |
| `assets/brand/logo-2-light-1520.png` | 43909 |
| `assets/brand/logo-2-light-380.png` | 8763 |
| `assets/brand/logo-2-light-760.png` | 19421 |
| `assets/brand/logo-2-light.svg` | 42832 |
| `assets/brand/logo-2-mono-1520.png` | 30200 |
| `assets/brand/logo-2-mono-380.png` | 5963 |
| `assets/brand/logo-2-mono-760.png` | 13382 |
| `assets/brand/logo-2-mono.svg` | 42832 |
| `assets/brand/logo-3-dark-1520.png` | 44710 |
| `assets/brand/logo-3-dark-380.png` | 9013 |
| `assets/brand/logo-3-dark-760.png` | 20109 |
| `assets/brand/logo-3-dark.svg` | 63181 |
| `assets/brand/logo-3-light-1520.png` | 44051 |
| `assets/brand/logo-3-light-380.png` | 8855 |
| `assets/brand/logo-3-light-760.png` | 19735 |
| `assets/brand/logo-3-light.svg` | 63181 |
| `assets/brand/logo-3-mono-1520.png` | 28267 |
| `assets/brand/logo-3-mono-380.png` | 5502 |
| `assets/brand/logo-3-mono-760.png` | 12414 |
| `assets/brand/logo-3-mono.svg` | 63175 |
| `assets/brand/mark-2.webp` | 24848 |
| `assets/brand/mark-3.webp` | 18506 |
| `assets/img_bacho.jpg` | 490895 |

## Giữ vì còn tham chiếu

Rà toàn cây bằng rg (bỏ audit, .git và node_modules), tên có/không extension và suffix kích thước; lưu tất cả hit tại `a1/reference-hits.jsonl.gz`, chỉ mục từng ứng viên tại `a1/references.json.gz`. Manifest và ledger D7 được cập nhật khi chuyển nguồn; tên trong log lịch sử, pointer nguồn đã chuyển hoặc generator chỉ ghi output không được coi là loader. Các hit họ tên (ví dụ mark-2 trong mark-256) được kiểm thủ công, không suy là một tệp.

| Nhóm giữ | Tham chiếu/phụ thuộc |
|---|---|
| mark-128/64/256.webp | index, trang pháp lý/cẩm nang, phone Home, queue, tour stamps, docs/brand/og.html, QA |
| Toàn bộ mark F3 PNG/WebP 1024/512/256/128/64/32 | docs/brand/ui3-f3-provenance.json; tests/ui3_brand và tests/pages kiểm từng cỡ/hash |
| mark-1.webp và logo-1-light SVG + PNG 380/760/1520 | tools/gen_brand đọc mark-1.webp + logo-1-light.svg; giữ họ logo-1-light khi grep không-size còn hit, test UI3 có literal cấm logo cũ |
| fullbleed-{wide,ultra,mobile}.{avif,webp} | docs/brand/d7b-provenance.json và tests/pages bắt buộc có file/manifest; tools/gen_fullbleed vẫn sinh chúng. Các tệp phụ thuộc này ngoài phạm vi sửa |
| Toàn bộ assets/uikit/art và art.json | QA uikit đọc mọi webp128; tests/uikit yêu cầu mọi PNG/WebP 64/128/256; docs/uikit/provenance và tests/pages kiểm hash; runtime station128, achievement64, club128 còn dùng |
| assets/icons/** | PWA/manifest/sw, favicon trang HTML, tests/net/icons và công cụ tạo icon; bảo toàn cả họ theo tra cứu không-size |
| nhahat_portrait.jpg, flowerbed_a.glb | Runtime còn tải; quyết định giữ chân dung và A5 chưa gộp |

Vì các phụ thuộc trên, không xóa đủ 13,6 MB ước tính. Không sửa test/catalog ngoài phạm vi để ép đạt dung lượng.

## Kiểm thử và hình ảnh (đang cập nhật)

Guard: 8/8 đạt; chép test mới sang base thì lỗi thiếu export parseLmReplaces, exit 1 (`a1/guard-base.log`). Cleanup: guard + uikit 12/12 đạt. Bộ root đang được chạy trên checkout base riêng rồi chạy sau sửa; bằng chứng từng lỗi nền và ảnh ngày/đêm sẽ ghi tại đây trước commit cuối.

Host chạy sau khi nhập cả ba commit và giữ pin assets-storage đã có:

```sh
node --test tests/a1_release_guard.test.mjs
node tools/build_pages.mjs
node tools/check_assets.mjs --release
```

`--release` mặc định đọc đúng DEFAULT_OUT của build_pages. Nếu chọn thư mục khác, truyền cùng `--out` cho cả hai lệnh. Hộp không chạy build thật vì thiếu git object kho asset.

STATUS: NO-GO: đang hoàn tất kiểm thử và đối chứng hình ảnh
