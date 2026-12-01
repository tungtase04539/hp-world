# X0eF — đường ống KTX2 (2026-11-06)

Đây là lượt triển khai thực đầu tiên của X0e. Bộ công cụ, runtime độc lập và kiểm thử đã được xây dựng; chưa nối vào game. Các giới hạn nghiệm thu được ghi dưới đây và trong `/work/evidence/x0e/self_review.md`.

Base của hộp là root archive `c8d570dcaca1d238a675fbc35e8051ebd1102e78`, được gắn tag local `noibo`. Không có lịch sử/remote assets-storage. Chỉ hai module JS mới được thêm; không sửa module game hiện có, thư viện, service worker, pin asset hoặc công cụ phát hành. Chỉ trang QA và kiểm thử nhập runtime mới. Bằng chứng nằm dưới `/work/evidence/x0e/`; `summarise.py` đọc số đo thô để sinh `summary.json` và các bảng bên dưới.

## Đầu vào, vendor và stop rules

Three revision 186; các loader/worker/ktx/zstd/Basis và hợp đồng X0b đều có. Encoder chính thức `v1_50_0_2`, commit `b76a431c6a39c07fe8bb2edf1cbf44781150ed6b`; 8/8 hàng của manifest khớp bytes, SHA-256 và Git blob trước khi dùng. Toàn bộ attachment: 48 tệp, 0 sai hash. Xem `input_checks.json`, `attach_checks.json`, `vendor_git_blobs.txt`.

| Tệp encoder | bytes | sha256 | git blob |
|---|---|---|---|
| basis_encoder.js | 112986 | `2c0aa2a648b6fc6006e116074a1dd075d6aaf1adb34d4bfd9818acd79e96537e` | `df876395cb1faeed85385189e43c20128dfc78b4` |
| basis_encoder.wasm | 1735264 | `dea2778b6d1705b4fdf12053e94cda0ac1cc4340a7e06911778a003ba785808a` | `8a0dd64d86655756fd3431a77eddd09dbfb777c9` |
| LICENSE | 11357 | `c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4` | `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64` |
| LICENSES/Apache-2.0.txt | 10343 | `44b0a56e80b41a1b0a6bd1292515e806539fd97b30be54c2719e6c763190ab57` | `4ed90b952240cb872426e64da9e41252cc61ae3e` |
| LICENSES/BSD-3-clause.txt | 4978 | `849b4babf98a7400533c3e359ebd372b3d29b252eb2e466abfff80940b480188` | `6faf24350453de6d563462bcaae55a15f2fd84f6` |
| LICENSES/MIT.txt | 2253 | `e6dab01bed712a1c5c9a627b0d21b86445092c95a15b7f0779d5a471c187c480` | `9eaec2f4d8fe9d59751de85dd77c02dba9b5581a` |
| LICENSES/Zlib.txt | 882 | `2259b985e96b3fec86eae5afc92e05691d9540073b3fb91cc06c120c507be9a0` | `508a9b5b969ac70b57601f6962b2bc8b40129af3` |
| REUSE_dep5.txt | 909 | `9802f1ecb25135f1349f9f1d80c11e2626cf451c54d01866f9cc95938c9919f2` | `cdba7ccf449694dfbf10317303d49c82362314bc` |

Runtime transcoder WASM: `bc64682561438128604ac550da774f8cc6617460`; JS: `6f02a4ac8504ea07512bd1106e7fe98012aecd6a`. Giữ nguyên encoder, giấy phép Apache-2.0 và toàn bộ `LICENSES/`/`REUSE_dep5.txt`; upstream không có NOTICE. `VENDOR.json` ghi zstd/tinyexr BSD-3-Clause, qoi/tinydds MIT. `tools/vendor/**` không được Pages xuất. `base_contracts.json` xác nhận JS được xuất, nhưng chưa có hàng WASM/texture; `sw.js` đã nhận `.ktx2`, nên không bump cache.

Factory Node dùng `createRequire`, `BASIS({wasmBinary: readFileSync(...)})`, rồi `initializeBasis()`, không fetch. Test chạy cả Node và worker thread. Tên setter không hiện dạng literal trong glue Embind; không in/sửa glue, dùng phản chiếu prototype để xác nhận API (`encoder_api.json`). Các setter thực dùng được ghi trong `VENDOR.json`: nguồn slice, KTX2/sRGB/Zstd, ETC1S quality/compression/codebook, UASTC level/RDO/lambda/dictionary, mip generation/filter/wrapping, alpha/swizzle và loại array. Decode dùng KTX2File của **runtime transcoder**; không fallback sang encoder. Không gọi HDR, normal-map hay renormalise. `first_nrao.json` xác nhận supercompressionScheme=2 ngay lần UASTC đầu.

## Tái hiện trước khi triển khai

Lệnh `node --import ./tests/net/register.mjs --test tests/gfx_ktx2*.test.mjs` đã đỏ trước commit triển khai; `tests_red.txt` ghi:

```text

node:internal/modules/run_main:107
    triggerUncaughtException(
    ^
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/tex_formats.js' imported from /work/repo/tests/gfx_ktx2.test.mjs
```

## Quy tắc và hợp đồng tiêu thụ

`tex_rules.json` có 31 lớp, 35 token override XD1. XD1 thắng cùng key sau cả override của row. Không parse prose `derive`. Các lớp XD2 được ánh xạ tường minh. Hero gồm prefix `wall_stucco_ochre, roof_clay_interlock, road_asphalt, paver_square_40_pattern, ke_cut_granite` và ánh xạ XD1:

| XD1 | lớp XD5/XD2 |
|---|---|
| wall.stucco_french | wall.stucco |
| ground.stone_paving | ground.stone |
| wall.mould_trim | trim.sheet |

Ánh xạ theo lớp cũng nâng các stucco/đá lát/trim tương ứng thành hero, không chỉ những prefix trên. XB3/XB2 cần giữ thống nhất danh sách này.

Texproc chạy Float32 linear: half-offset theo trục tiling, feather + hai octave patch/histogram, reject theo seam p95; Gaussian xấp xỉ ba box có phương sai khớp, bỏ plane trên ground top view, giữ một phần low-pass, exposure/clamp theo lớp; height high-pass có đảo lớp joint, Sobel normal OpenGL (+X phải, +Y hướng hàng ảnh 0); horizon tám hướng sinh AO và roughness. Mask rust/paint làm giảm metal lớp. Các bán kính, hệ số, ngưỡng và inset đọc từ rules. Có kiểm/sửa seam sau de-light để plane không mở lại mép. Designed decal/mask/poster/cut/card giữ ánh sáng, chỉ báo clamp. Void tối được giữ để clamp không lấp cutout.

Albedo ETC1S/BasisLZ sRGB, alpha = `cutout|metalMask|coverage|none`; `nrao` UASTC/RDO/Zstd linear = normal XY / roughness / AO. Reconstruct normal Z bằng căn dương. Cutout có metal mask giữ metal hằng của lớp và ghi cảnh báo. Decal premultiply RGB trong linear, không có nrao; DFD được đánh dấu premultiplied vì encoder thiếu setter metadata. Mask R sao sang RGB, linear, không nrao. Không dùng normal-map mode vì nó phá B/A. Resizer tách AO khỏi RGB để thư viện ảnh không dùng AO làm alpha coverage.

FULL/LITE resize độc lập từ ảnh xử lý, không từ KTX2 FULL. Mip đủ tới 1×1. Encoder chỉ có wrapping chung; trim U-only dùng mip clamp sau sửa seam U, bảo vệ mép V. Separator trim được đo, inset theo rules; fallback có cảnh báo. Bốn trim F10–12 thiếu số strip tác giả, không tự bịa bounds.

Ngưỡng nguyên trạng:

```json
{
  "albedo": {
    "lumaPsnr": 32
  },
  "decal": {
    "lumaPsnr": 30,
    "coverageMismatch": 0.01
  },
  "cut": {
    "lumaPsnr": 32,
    "coverageMismatch": 0.01
  },
  "mask": {
    "lumaPsnr": 34
  },
  "nrao": {
    "normalMean": 3,
    "normalP99": 12,
    "roughPsnr": 36,
    "aoPsnr": 36
  }
}
```

Encoder cuối:

```json
{
  "tag": "v1_50_0_2",
  "etc1s": {
    "quality": 255,
    "compression": 1,
    "maxEndpointClusters": 16128,
    "maxSelectorClusters": 16128,
    "selectorRdo": false,
    "endpointRdo": false,
    "alphaCompression": 4,
    "maskCompression": 2
  },
  "uastc": {
    "level": 2,
    "rdo": true,
    "lambda": 0.05,
    "dictSize": 4096
  },
  "mipFilter": "lanczos3",
  "smallestDimension": 1
}
```

`tex_formats.js` thuần, dự đoán đúng thứ tự KTX2Loader, có RGBA32 fallback được đánh dấu. Test toàn bộ tập con capability và đối chiếu block/mip bytes từng target với `textureBytes()` của X0b; không sửa stats. API `residentBytes`/`fitsBudget` nhận trọn tập row để XB3 kiểm một cell bằng một lời gọi.

Runtime nhận `budget: {profiles: BUDGET, rules: policy}`. Dùng một KTX2Loader, URL transcoder tương đối theo module/Pages base, detectSupport và worker giới hạn theo profile; dữ liệu đọc qua Three FileLoader, transcode trong workers. `load` chọn variant/mip trước upload, đặt colour space/wrap/filter/aniso; `loadArray` kiểm kind/enum/kích thước/mip/wrap, ghép mỗi mip theo layer. Đếm bytes thật đối chiếu công thức, dispose/cache/cancel có dọn tài nguyên. Chẩn đoán chỉ chạm `__hp.gfx.tex`. Import không tạo loader/request/DOM. Policy được XB3 cung cấp; browser không nhập tools hay profile.js.

## Kích thước theo budget gốc

| Profile | tilingTexRes | heroTexRes | gfx2TexMiB | worker limit | anisotropy |
|---|---|---|---|---|---|
| T3 | 1024 | 2048 | 384 | 2 | 8 |
| T2 | 1024 | 1024 | 256 | 2 | 4 |
| T2M | 512 | 1024 | 96 | 1 | 2 |
| T1 | 512 | none | 48 | 1 | 1 |
| T0 | 256 | none | 16 | 1 | 1 |

T3 FULL; T2 FULL, hero bỏ mip đầu; T2M LITE; T1 LITE theo `lite` tác giả, hero như thường; T0 LITE bỏ tới budget. Mask nhỏ hơn một bậc, giữ aspect, không upscale. Các số kích thước đến từ budget/rules lúc chạy.

## Chạy mẫu và chất lượng

`encode.txt`/`samples_table.json`: 11/11 mẫu được nhận với 2 workers; 40 file FULL/LITE, 29,644,712 bytes; 40/40 re-encode trùng byte. Reject: `[]`. `verify_all.mjs` dựng lại reference từ nguồn và gọi verify của runtime cho tất cả file, kiểm hash/bytes và mip 0/2 (`verify_all.json`). `headers_sizes.json` kiểm độc lập kích thước theo budget/rules, chain/layers/DFD/scheme và alpha flag của toàn bộ file.

Kiểm hash sau lượt cuối: 40 file trùng byte và toàn bộ manifest trùng chính xác với bộ đầu vào của probe (`probe_input_identity.json`). Chạy lại cùng lệnh ingest: 11 cache skips, 0 encode mới, manifest unchanged=True (`resume_final.txt/json`).

Contact preview đã được sửa để alpha metal không làm tối RGB; coverage/premultiplied decal được composite trong linear. Test hồi quy và metal_preview_check.png ghi nhận lỗi ảnh kiểm màu này; không thay dữ liệu KTX2. Giữ `encode_initial.txt`/`samples_initial.json` và các tuning JSON để thấy các lần trượt: grille vượt mismatch alpha, mask LITE mip 2 thiếu PSNR. Đã tăng compression riêng cho alpha/mask và dùng Lanczos3; không hạ ngưỡng. Thời gian encode gồm cả lúc có công việc CPU khác trong hộp; các ước lượng không phải đo hiệu năng GPU.

## Sample sizes and stored bytes

| Sample | kind | class | hero | FULL / LITE px | map bytes FULL / LITE | alphaMeaning |
|---|---|---|---|---|---|---|
| xd2_fs_doors | cut | door.glass | no | 1024×1024 / 512×512 | albedo: 216,355 / 73,298<br>nrao: 627,336 / 130,063 | cutout |
| dec_streak_dark | decal | fabric.canvas | no | 576×1024 / 288×512 | albedo: 104,073 / 32,556 | coverage |
| door_grille_folding_a | mat | door.shutter | no | 1024×1024 / 512×512 | albedo: 259,394 / 101,244<br>nrao: 750,039 / 213,448 | cutout |
| mask_puddle_round | mask | fabric.canvas | no | 512×512 / 256×256 | mask: 16,948 / 5,009 | none |
| metal_rust_light | mat | metal.rust | no | 1024×1024 / 512×512 | albedo: 401,047 / 135,013<br>nrao: 925,561 / 216,896 | metalMask |
| paver_square_40_pattern_a | mat | ground.paver | yes | 2048×2048 / 1024×1024 | albedo: 893,583 / 254,491<br>nrao: 3,997,259 / 1,013,935 | none |
| road_asphalt_a | mat | ground.asphalt | yes | 2048×2048 / 1024×1024 | albedo: 778,498 / 223,671<br>nrao: 2,533,251 / 634,225 | none |
| roof_clay_interlock_a | mat | roof.clay | yes | 2048×2048 / 1024×1024 | albedo: 628,823 / 192,015<br>nrao: 2,841,602 / 745,518 | none |
| trim_civic | trim | trim.sheet | yes | 2048×2048 / 1024×1024 | albedo: 575,593 / 208,027<br>nrao: 2,509,698 / 732,166 | cutout |
| wall_plaster_white_a | mat | wall.plaster | no | 1024×1024 / 512×512 | albedo: 208,769 / 67,734<br>nrao: 865,513 / 180,032 | none |
| wall_stucco_ochre_a | mat | wall.stucco | yes | 2048×2048 / 1024×1024 | albedo: 812,276 / 220,359<br>nrao: 3,452,497 / 866,897 | none |


## Sample processing QC

| Sample | seam ratio before → final | luma plane gradient before → after | clamp % | alpha coverage % | CPU s process / encode / verify | strips |
|---|---|---|---|---|---|---|
| xd2_fs_doors | 0.0000 → 0.0000 | 0.067185 → 0.067185 | 63.64 | 42.29 | 8.61 / 71.90 / 0.56 | 0 |
| dec_streak_dark | 0.0000 → 0.0000 | 0.051294 → 0.051294 | 99.94 | 11.58 | 1.31 / 3.98 / 0.04 | 0 |
| door_grille_folding_a | 1.2861 → 0.0003 | 0.006396 → 0.008319 | 66.17 | 97.02 | 11.39 / 69.55 / 0.66 | 0 |
| mask_puddle_round | 0.0000 → 0.0000 | 0.022396 → 0.022396 | 96.88 | 100.00 | 1.52 / 0.35 / 0.09 | 0 |
| metal_rust_light | 1.2229 → 0.0281 | 0.007864 → 0.003288 | 38.08 | 0.00 | 11.18 / 67.69 / 0.96 | 0 |
| paver_square_40_pattern_a | 2.4717 → 0.0709 | 0.005773 → 0.000512 | 8.87 | 100.00 | 11.38 / 209.56 / 2.49 | 0 |
| road_asphalt_a | 1.3637 → 0.0476 | 0.002370 → 0.000104 | 37.80 | 100.00 | 10.28 / 224.89 / 3.19 | 0 |
| roof_clay_interlock_a | 8.4195 → 0.0021 | 0.003004 → 0.000623 | 44.06 | 100.00 | 10.20 / 206.52 / 3.02 | 0 |
| trim_civic | 1.1954 → 0.0002 | 0.396249 → 0.116460 | 78.51 | 90.59 | 10.48 / 240.11 / 2.35 | 5 |
| wall_plaster_white_a | 1.1445 → 0.0001 | 0.001841 → 0.003283 | 24.78 | 100.00 | 10.19 / 58.53 / 0.88 | 0 |
| wall_stucco_ochre_a | 1.3133 → 0.0002 | 0.008664 → 0.005256 | 0.17 | 100.00 | 10.18 / 216.05 / 2.88 | 0 |


## Sample quality at mip 0 and 2

Each cell has mip 0 then mip 2. Colour/mask: luma PSNR dB; alpha coverage mismatch %. `nrao`: mean° / p99° / roughness PSNR dB / AO PSNR dB.

| Sample | map | FULL | LITE |
|---|---|---|---|
| xd2_fs_doors | albedo | 37.61; 0.019%<br>38.23; 0.023% | 38.78; 0.027%<br>36.89; 0.134% |
| xd2_fs_doors | nrao | 0.26/1.00/56.24/51.94<br>0.14/1.00/55.25/47.95 | 0.15/1.00/57.03/51.37<br>0.06/0.64/54.87/48.06 |
| dec_streak_dark | albedo | 47.23; 0.255%<br>44.11; 0.545% | 45.44; 0.425%<br>42.67; 0.825% |
| door_grille_folding_a | albedo | 40.14; 0.928%<br>35.55; 0.235% | 38.38; 0.463%<br>33.49; 0.159% |
| door_grille_folding_a | nrao | 0.51/3.42/49.40/44.76<br>0.61/2.01/50.34/41.49 | 0.56/2.62/52.24/46.93<br>0.60/1.62/49.64/42.73 |
| mask_puddle_round | mask | 45.11; 0.000%<br>36.41; 0.000% | 40.63; 0.000%<br>34.14; 0.000% |
| metal_rust_light | albedo | 35.51; 0.000%<br>38.72; 0.000% | 38.67; 0.000%<br>40.93; 0.000% |
| metal_rust_light | nrao | 0.89/2.42/52.49/47.62<br>0.36/1.27/51.07/45.04 | 0.54/1.42/52.32/49.44<br>0.29/1.00/52.08/46.75 |
| paver_square_40_pattern_a | albedo | 35.08; 0.000%<br>35.66; 0.000% | 35.85; 0.000%<br>38.03; 0.000% |
| paver_square_40_pattern_a | nrao | 1.19/4.15/49.31/43.87<br>0.68/2.01/51.14/40.36 | 0.96/3.18/49.48/44.44<br>0.43/1.27/51.99/43.76 |
| road_asphalt_a | albedo | 37.26; 0.000%<br>35.68; 0.000% | 36.48; 0.000%<br>38.01; 0.000% |
| road_asphalt_a | nrao | 0.24/0.64/55.44/51.02<br>0.18/0.64/51.49/50.29 | 0.23/0.64/57.45/51.95<br>0.05/0.45/54.02/51.03 |
| roof_clay_interlock_a | albedo | 44.32; 0.000%<br>41.87; 0.000% | 43.63; 0.000%<br>40.81; 0.000% |
| roof_clay_interlock_a | nrao | 0.29/1.35/55.30/50.46<br>0.27/1.27/53.36/48.22 | 0.27/1.27/55.50/51.08<br>0.26/1.00/53.63/48.55 |
| trim_civic | albedo | 39.30; 0.001%<br>37.67; 0.324% | 40.31; 0.396%<br>38.69; 0.204% |
| trim_civic | nrao | 0.50/3.51/54.46/46.80<br>0.46/1.91/51.43/40.01 | 0.51/2.88/53.39/47.00<br>0.45/1.42/51.86/41.55 |
| wall_plaster_white_a | albedo | 38.99; 0.000%<br>44.09; 0.000% | 43.91; 0.000%<br>46.11; 0.000% |
| wall_plaster_white_a | nrao | 0.60/1.62/53.42/47.42<br>0.09/0.64/52.60/45.62 | 0.21/1.00/52.87/48.25<br>0.01/0.45/53.74/46.98 |
| wall_stucco_ochre_a | albedo | 36.57; 0.000%<br>38.95; 0.000% | 37.88; 0.000%<br>40.02; 0.000% |
| wall_stucco_ochre_a | nrao | 0.74/2.01/50.92/45.93<br>0.32/1.27/51.81/44.40 | 0.54/1.62/52.12/48.75<br>0.14/1.00/52.60/46.95 |


## Encode and verify stages

| Sample | variant | map | encode s | verify s | repeat encode s |
|---|---|---|---|---|---|
| xd2_fs_doors | full | albedo | 18.44 | 0.07 | 16.90 |
| xd2_fs_doors | lite | albedo | 3.89 | 0.02 | 3.95 |
| xd2_fs_doors | full | nrao | 40.58 | 0.38 | 39.48 |
| xd2_fs_doors | lite | nrao | 8.99 | 0.10 | 8.80 |
| dec_streak_dark | full | albedo | 3.08 | 0.03 | 3.14 |
| dec_streak_dark | lite | albedo | 0.91 | 0.01 | 0.91 |
| door_grille_folding_a | full | albedo | 18.60 | 0.13 | 18.86 |
| door_grille_folding_a | lite | albedo | 4.94 | 0.08 | 5.40 |
| door_grille_folding_a | full | nrao | 37.43 | 0.34 | 37.47 |
| door_grille_folding_a | lite | nrao | 8.59 | 0.11 | 9.27 |
| mask_puddle_round | full | mask | 0.28 | 0.07 | 0.27 |
| mask_puddle_round | lite | mask | 0.07 | 0.02 | 0.06 |
| metal_rust_light | full | albedo | 17.99 | 0.28 | 18.19 |
| metal_rust_light | lite | albedo | 4.28 | 0.06 | 4.45 |
| metal_rust_light | full | nrao | 35.92 | 0.42 | 36.61 |
| metal_rust_light | lite | nrao | 9.50 | 0.20 | 9.86 |
| paver_square_40_pattern_a | full | albedo | 13.95 | 0.37 | 14.69 |
| paver_square_40_pattern_a | lite | albedo | 3.37 | 0.10 | 3.64 |
| paver_square_40_pattern_a | full | nrao | 153.08 | 1.61 | 153.96 |
| paver_square_40_pattern_a | lite | nrao | 39.16 | 0.42 | 37.42 |
| road_asphalt_a | full | albedo | 11.71 | 0.90 | 11.11 |
| road_asphalt_a | lite | albedo | 2.93 | 0.10 | 2.95 |
| road_asphalt_a | full | nrao | 169.02 | 1.82 | 167.20 |
| road_asphalt_a | lite | nrao | 41.24 | 0.37 | 40.49 |
| roof_clay_interlock_a | full | albedo | 10.88 | 0.53 | 10.10 |
| roof_clay_interlock_a | lite | albedo | 2.50 | 0.27 | 3.12 |
| roof_clay_interlock_a | full | nrao | 152.68 | 1.82 | 152.31 |
| roof_clay_interlock_a | lite | nrao | 40.46 | 0.40 | 37.19 |
| trim_civic | full | albedo | 64.56 | 0.39 | 68.97 |
| trim_civic | lite | albedo | 20.17 | 0.12 | 20.30 |
| trim_civic | full | nrao | 121.03 | 1.47 | 119.58 |
| trim_civic | lite | nrao | 34.34 | 0.38 | 34.40 |
| wall_plaster_white_a | full | albedo | 4.38 | 0.22 | 2.77 |
| wall_plaster_white_a | lite | albedo | 0.83 | 0.06 | 0.83 |
| wall_plaster_white_a | full | nrao | 41.77 | 0.46 | 41.42 |
| wall_plaster_white_a | lite | nrao | 11.54 | 0.14 | 11.33 |
| wall_stucco_ochre_a | full | albedo | 13.73 | 0.56 | 11.64 |
| wall_stucco_ochre_a | lite | albedo | 2.80 | 0.11 | 2.70 |
| wall_stucco_ochre_a | full | nrao | 159.32 | 1.58 | 154.45 |
| wall_stucco_ochre_a | lite | nrao | 40.19 | 0.64 | 43.43 |


## Resident stress selection

| Profile | caps | worst MiB | budget MiB | over MiB | size fitting after one extra mip |
|---|---|---|---|---|---|
| T3 | desktop | 453.336 | 384 | 69.336 | 1024 px |
| T3 | phone | 368.002 | 384 | 0.000 | fits |
| T2 | desktop | 133.336 | 256 | 0.000 | fits |
| T2 | phone | 133.336 | 256 | 0.000 | fits |
| T2M | desktop | 113.336 | 96 | 17.336 | 512 px |
| T2M | phone | 92.002 | 96 | 0.000 | fits |
| T1 | desktop | 28.336 | 48 | 0.000 | fits |
| T1 | phone | 24.002 | 48 | 0.000 | fits |
| T0 | desktop | 8.336 | 16 | 0.000 | fits |
| T0 | phone | 8.336 | 16 | 0.000 | fits |


## Package coverage

| Package | mat | trim | cut | card | decal | mask | poster | excluded | refused | listed |
|---|---|---|---|---|---|---|---|---|---|---|
| XD5 | 226 | 8 | 0 | 0 | 82 | 17 | 16 | 0 | 0 | 349 |
| XD2-f123 | 44 | 9 | 24 | 12 | 0 | 0 | 0 | 28 | 0 | 117 |
| XD2-f456 | 31 | 0 | 17 | 0 | 5 | 0 | 0 | 7 | 0 | 60 |
| xd2-f789 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 88 | 102 |
| XD2-F10-12 | 53 | 4 | 11 | 0 | 1 | 0 | 0 | 39 | 0 | 108 |

## Trim và cutout metal

trim_civic detected=True; bounds theo ảnh gốc và inset:

| strip | raw px | inset px | normalised inset |
|---|---|---|---|
| 0 | {"v0": 0, "v1": 364} | {"v0": 6, "v1": 358} | 0.002930–0.174805 |
| 1 | {"v0": 364, "v1": 791} | {"v0": 370, "v1": 785} | 0.180664–0.383301 |
| 2 | {"v0": 791, "v1": 1169} | {"v0": 797, "v1": 1163} | 0.389160–0.567871 |
| 3 | {"v0": 1169, "v1": 1565} | {"v0": 1175, "v1": 1559} | 0.573730–0.761230 |
| 4 | {"v0": 1565, "v1": 2048} | {"v0": 1571, "v1": 2042} | 0.767090–0.997070 |

Cutout giữ class metal (có log): `["XD5/door_grille_folding_a"]`.

## Contact sheets

Vị trí panel: source | processed albedo | normal; roughness | AO | decoded KTX2; dưới là repeat 2×2 nếu tiling. Mỗi ảnh không quá 1024 px.

- [XD2-f123/xd2_fs_doors](/work/evidence/x0e/out/contacts/xd2-f123_xd2_fs_doors.png)
- [XD5/dec_streak_dark](/work/evidence/x0e/out/contacts/xd5_dec_streak_dark.png)
- [XD5/door_grille_folding_a](/work/evidence/x0e/out/contacts/xd5_door_grille_folding_a.png)
- [XD5/mask_puddle_round](/work/evidence/x0e/out/contacts/xd5_mask_puddle_round.png)
- [XD5/metal_rust_light](/work/evidence/x0e/out/contacts/xd5_metal_rust_light.png)
- [XD5/paver_square_40_pattern_a](/work/evidence/x0e/out/contacts/xd5_paver_square_40_pattern_a.png)
- [XD5/road_asphalt_a](/work/evidence/x0e/out/contacts/xd5_road_asphalt_a.png)
- [XD5/roof_clay_interlock_a](/work/evidence/x0e/out/contacts/xd5_roof_clay_interlock_a.png)
- [XD5/trim_civic](/work/evidence/x0e/out/contacts/xd5_trim_civic.png)
- [XD5/wall_plaster_white_a](/work/evidence/x0e/out/contacts/xd5_wall_plaster_white_a.png)
- [XD5/wall_stucco_ochre_a](/work/evidence/x0e/out/contacts/xd5_wall_stucco_ochre_a.png)

## T2 hero download waste

| Hero sample | FULL download bytes | top mip payload bỏ bytes |
|---|---|---|
| XD5/paver_square_40_pattern_a | 4890842 | 3635666 |
| XD5/road_asphalt_a | 3311749 | 2494951 |
| XD5/roof_clay_interlock_a | 3470425 | 2544682 |
| XD5/trim_civic | 3085291 | 2167034 |
| XD5/wall_stucco_ochre_a | 4264773 | 3190690 |

Toàn bộ danh sách hero được nhận: 62 rows, FULL tải ước lượng 235,890,334 bytes, payload mip đầu bị bỏ ước lượng 171,861,042 bytes. `plan.json:t2HeroDownload` ghi từng uid. ETC1S dùng dữ liệu/codebook chung nên payload mip không phải toàn bộ số byte có thể tiết kiệm nếu tạo thêm file. T2 vẫn lấy FULL theo hợp đồng; chưa tạo variant riêng.

## SwiftShader probe

`node tools/qa/gfx/ktx2_probe.mjs --out /work/evidence/x0e/out --evidence /work/evidence/x0e`; một Chromium WebGL2, 256² canvas, MSAA tắt, service workers block. Kết quả `False`, 100 cases, phủ 40 file, 0 page errors, 5 request failures. Capability hiệu dụng `{"astc": false, "bptc": true, "s3tc": true, "etc2": false, "etc1": false}` sau lọc Linux của loader; extension được quảng cáo ghi nguyên trong probe.json. RGB tối thiểu 46.29 dB; RGBA tối thiểu 42.15 dB. Gate 45 dB dùng **RGBA**, không bỏ alpha khỏi phép chấm.

| Profile | cases | format/size/mips/bytes đúng | min RGBA dB |
|---|---|---|---|
| T3 | 20 | True | 44.18 |
| T2 | 20 | True | 44.18 |
| T2M | 20 | True | 44.65 |
| T1 | 20 | True | 43.80 |
| T0 | 20 | True | 42.15 |

Worker evidence `{"wasmMain": 0, "workers": 5, "transcodes": 103}`; off-main-thread `True`. Hai ảnh sinh QA khác nhau cùng lớp wall.plaster kiểm thứ tự layer, không thêm vào content manifest. Array: `[{"uid": "probe/layer_0", "class": "wall.plaster", "bytes": 10976, "expectedBytes": 10976, "pass": true}, {"uid": "probe/layer_1", "class": "wall.plaster", "bytes": 10976, "expectedBytes": 10976, "pass": true}]`. Không thay gfx peers; từ chối array không tương thích.

Các case **FAIL**, không được coi là nghiệm thu đạt:

| uid | profile | RGB dB | alpha dB | RGBA dB | coverage mismatch % |
|---|---|---|---|---|---|
| XD5/door_grille_folding_a | T3 | 51.91 | 38.75 | 44.18 | 0.3170 |
| XD5/door_grille_folding_a | T2 | 51.91 | 38.75 | 44.18 | 0.3170 |
| XD5/door_grille_folding_a | T2M | 50.83 | 39.49 | 44.65 | 0.1305 |
| XD5/door_grille_folding_a | T1 | 49.08 | 39.53 | 44.30 | 0.0580 |
| XD5/trim_civic | T1 | 51.68 | 38.34 | 43.80 | 0.1690 |
| XD5/door_grille_folding_a | T0 | 49.08 | 39.53 | 44.30 | 0.0580 |
| XD5/trim_civic | T0 | 50.39 | 36.65 | 42.15 | 0.1190 |

ETC1S → BC7 có bước xấp xỉ bổ sung, đặc biệt alpha mềm của mip nhỏ; RGBA32 trực tiếp không phải decoder của cùng BC7 blocks. Đây là giới hạn phép so sánh cần xử lý ở gói tiếp, không phải chênh phiên bản encoder/transcoder. Không thay cap, ngưỡng hay bỏ kênh để làm probe xanh.

## Plan, provenance và ước lượng host

`plan.txt`/`plan.json`: mọi PNG listing đều có row hoặc exclusion/refusal. 736 PNG; 560 row nhận; 88 loại thường; 88 từ chối. Reason counts `{"look_reference_not_texture": 32, "original_or_rejected": 56, "NO_VISUAL_CHECK": 88}`; errors `{"NO_VISUAL_CHECK": 88}`; warnings `{"NO_NOMINAL_STRIPS": 4}`. UID/path collisions 0, nhóm trùng source 0.

xd2-f789 thiếu bản ghi kiểm chữ: index chỉ có status ok; SPEC mô tả công việc QA nhưng tệp src/qa.json chưa được đính kèm. Không suy diễn đã duyệt, không tự tạo provenance. Cần Claude cung cấp bản ghi gốc cho các rows NO_VISUAL_CHECK; danh sách UID nằm trong plan_refusals.json và plan.json. Catalogue thực XD5 phân loại torn/blank poster thành decal RGBA, nên giữ kind thực thay vì số tổng prose. Loại concept, raw/rejected và ảnh ngoài index. Không giữ meaning/desc trong manifest.

| map kind | bytes/pixel FULL+LITE (gồm mips) | encode seconds/MP |
|---|---|---|
| albedoA | 0.2125 | 15.82 |
| nrao | 0.7387 | 36.39 |
| mask | 0.0670 | 1.07 |
| albedo | 0.1921 | 3.01 |

Ước lượng chỉ cho rows được nhận: FULL 610,458,506 bytes, LITE 152,614,863 bytes, tổng encode 9.69 giờ nối tiếp theo thời gian encode của mẫu hộp. Host cần đo throughput riêng; với N workers, 9.69/N giờ là cận lý tưởng, chưa gồm processing/verify/I/O và không cam kết thời gian thực. Toàn thư viện gồm rows bị từ chối chưa thể ước lượng/ingest hợp lệ.

## Hook storage và hồi quy

`ktx2_assets.mjs` kiểm manifest version/path/dupe/twin/map references, một git cat-file batch cho bytes/SHA/magic; manifest vắng trả `{files:0}`. Test temp Git phủ pass, absent, missing twin, bad hash/path, dupe và map mismatch. Hook đúng một import và một list entry; gitignore chỉ thêm hai dòng. `check_assets_base.txt` và `check_assets_final.txt` giống byte: archive thiếu Git object của ASSETS_SHA nên dừng trước list checker. Chưa chứng minh dòng storage trên pin thật; host phải chạy sau publish.

| Suite | tests | pass | fail | skip | todo | seconds |
|---|---|---|---|---|---|---|
| base | 2158 | 2042 | 10 | 105 | 1 | 496.97 |
| final | 2171 | 2058 | 10 | 102 | 1 | 527.97 |
| final_targeted | 13 | 13 | 0 | 0 | 0 | 7.85 |

Lệnh suite: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Untouched base chạy từ `/work/base`, final chạy khi encoder/Chromium đã đóng. Lượt final đầu (`tests_final_first.txt`) phát hiện kiểm X0b literal-network và hai bài chess nhạy tải; đã chuyển đọc tài nguyên sang FileLoader và chạy lại khi CPU rảnh.

Các ca base skip nhưng final chạy có asset lite: `["H7/H6: female launch and all holds reach within 5 cm, then fishing resumes without stuck overlay", "H7/H6: male launch and all holds reach within 5 cm, then fishing resumes without stuck overlay", "N1 lite male/female hold and release after clip update"]`; xem suite_skip_diff.json.

Fail names cuối mới so với base: `[]`. Fail names gốc:

- `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract`
- `all shipped VI/EN keys and text are complete and intact`
- `E10 every pinned Git, host or box input declares its environment contract`
- `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
- `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`
- `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
- `X0a all static shader targets exist`
- `XB6 flag-off shader and uniform identity against archived base`
- `every J11 CSS rule excludes the desktop HUD`
- `two generator runs produce byte-identical checked-in outputs`

waterbfs base/final: 5/5 điểm tới được, ảnh/log giữ trong evidence. Diag base/final đều exit 1, cùng lỗi audit herokit thiếu; không lỗi JS, mọi bộ đếm bất biến giao thông được kiểm bằng 0. Base server dùng code worktree untouched và route asset sẵn có từ cùng bộ lite; so sánh trong diag_comparison.json. Không suy luận FPS/GPU từ SwiftShader.

Brand CLI base/final cùng 1 hit kế thừa ở profile.js; không sửa ngoài phạm vi. Changed-code scan sạch (brand_changed_code.json); audit cuối quét cả changed text, giữ nguyên giấy phép/vendor attribution bắt buộc.

## Provides và phạm vi diff

```text
OK js/gfx/textures.js :: export[^\n]*\bcreateTextureSystem\b
OK js/gfx/textures.js :: \bloadArray\b
OK js/gfx/tex_formats.js :: export[^\n]*\bpredictFormat\b
OK js/gfx/tex_formats.js :: export[^\n]*\bpickVariant\b
OK js/gfx/tex_formats.js :: export[^\n]*\bchainBytes\b
OK js/gfx/tex_formats.js :: export[^\n]*\bresidentBytes\b
OK tools/gfx/ktx2_pack.mjs :: --array
OK tools/gfx/ktx2_verify.mjs :: \S
OK tools/gfx/ingest.mjs :: --run
OK tools/gfx/ingest_adapters.mjs :: \S
OK tools/gfx/tex_rules.json :: \S
OK tools/gfx/basis_node.mjs :: \S
OK tools/vendor/basis/VENDOR.json :: "v1_50_0_2"
OK docs/gfx/X0e_PIPELINE.md :: \S
14/14 OK
```

```text
 .gitignore                                   |    2 +
 KNOWLEDGE.md                                 |   12 +
 docs/X0e_REPORT.md                           |  457 +++++++++
 docs/gfx/X0e_PIPELINE.md                     |  180 ++++
 js/gfx/tex_formats.js                        |   85 ++
 js/gfx/textures.js                           |   84 ++
 tests/gfx_ktx2.test.mjs                      |  185 ++++
 tools/check_assets.mjs                       |    2 +
 tools/gfx/basis_node.mjs                     |   17 +
 tools/gfx/ingest.mjs                         |  155 +++
 tools/gfx/ingest_adapters.mjs                |   91 ++
 tools/gfx/ktx2_assets.mjs                    |   32 +
 tools/gfx/ktx2_pack.mjs                      |   50 +
 tools/gfx/ktx2_verify.mjs                    |   64 ++
 tools/gfx/tex_budget.mjs                     |   29 +
 tools/gfx/tex_rules.json                     | 1399 ++++++++++++++++++++++++++
 tools/gfx/texproc.mjs                        |  232 +++++
 tools/qa/gfx/ktx2_probe.html                 |   69 ++
 tools/qa/gfx/ktx2_probe.mjs                  |   65 ++
 tools/vendor/basis/LICENSE                   |  201 ++++
 tools/vendor/basis/LICENSES/Apache-2.0.txt   |  208 ++++
 tools/vendor/basis/LICENSES/BSD-3-clause.txt |   96 ++
 tools/vendor/basis/LICENSES/MIT.txt          |   47 +
 tools/vendor/basis/LICENSES/Zlib.txt         |   20 +
 tools/vendor/basis/REUSE_dep5.txt            |   30 +
 tools/vendor/basis/VENDOR.json               |  116 +++
 tools/vendor/basis/basis_encoder.js          |   19 +
 tools/vendor/basis/basis_encoder.wasm        |  Bin 0 -> 1735264 bytes
 28 files changed, 3947 insertions(+)
```

Allowlist và append-only được kiểm trong scope.json; không thêm PNG/KTX2/GLB hoặc dependency. Bằng chứng tại thời điểm tổng hợp: 126.41 MiB; evidence_size.json ghi lần kiểm cuối dưới trần.

## Tự phê bình

PSNR không đo tính đẹp của vết bẩn, lặp pattern hay chiều cao cảm nhận. ETC1S có thể banding ở sơn phẳng; de-light có thể làm phẳng mảng loang tác giả định giữ hoặc làm sáng trim. Normal ở ảnh nhỏ nhìn rất nhẹ; cần review grazing light trong XB3. Void/cutout ngưỡng luminance có thể ăn vùng sơn tối và alpha mềm ở mip có thể đổi độ phủ. Hero aliases mở rộng tăng tải rõ rệt. Bộ mẫu không đại diện mọi roughness/class/atlas; full ingestion vẫn phải quality-gate từng file và Claude xem contact. Chưa nghiệm thu GPU thật, scene integration hay publish.

## Claude decides

- Không hạ threshold chất lượng hoặc budget trong lượt này.
- Cung cấp bản ghi visual text check gốc của xd2-f789; không miễn yêu cầu provenance.
- Xử lý giới hạn GPU–RGBA32 nếu probe còn FAIL; giữ bằng chứng RGBA, không chỉ RGB. Làm rõ các CDP ERR_ABORTED của FileLoader dù toàn bộ texture vẫn nạp, decode và vẽ được.
- Chốt cell sets/hero policy theo phép đo budget; phần vượt đã có kích thước giảm một mip để vừa.

## Still open — handoff

- XB3/XB2: tiêu thụ alphaMeaning, giữ class metal khi cutout; dùng normal OpenGL XY và strips có inset; thống nhất hero aliases, tránh coi metal alpha là opacity. Cung cấp policy cho runtime, kiểm fitsBudget trên cell thật; T0/T1 bỏ map/decal theo vật liệu consumer của SPEC khi wiring.
- Host: bổ sung provenance thiếu và strip counts F10–12, chạy full ingestion/verify/incremental theo [X0e_PIPELINE.md](gfx/X0e_PIPELINE.md), Claude duyệt toàn bộ contacts. Estimate/hero waste trên đây chỉ là calibration của phần được nhận.
- Publish: một commit assets-storage chứa cả FULL/LITE; sau A20/A22, content/gfx/textures.json + ASSETS_SHA trong serialized repin queue, không hai repin đồng thời; chạy check_assets trên pin thật.
- REL2/XB11: thêm lib/jsm/libs/basis/*.wasm và content manifest, xử lý assets/gfx/** + assets_lite/gfx/** trong build_pages/Pages manifest; JS đã có include, tools/vendor không xuất.
- Giữ giới hạn probe/ngân sách và các lỗi suite/diag/brand kế thừa trong hồ sơ nghiệm thu; không gọi package này là toàn bộ nghiệm thu xanh.


STATUS: PARTIAL: đã có công cụ/runtime, kiểm thử và bằng chứng mẫu; còn provenance xd2-f789, gate RGBA/trace request của probe, kiểm storage trên pin thật và bàn giao tích hợp/publish.
