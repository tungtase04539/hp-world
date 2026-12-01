# E10 — kiểm thử hermetic và baseline xanh trong hộp

Ngày chạy: 2026-11-05. Snapshot root `3faca516a197d58083d3c8f7765c45a272c93ae5`; tag local `noibo` trỏ đúng root này. Host preparation: noibo `44e739d9`. Tất cả contract gate được đối chiếu và khớp; không có item phải dừng do thay đổi của job khác. Node 24.21.0, chỉ dependency server đã cấp, Chromium từ `CHROME_PATH`, không mạng, không asset game, không chạy game/GPU, không cài gói, không gọi tác tử con.

Bằng chứng nằm tại `/work/evidence/e10/`: TAP gốc/cuối nén gzip, metadata rc/thời gian/lệnh, `classification.json`, `comparison.json`, `strict_comparison.json`, diff và hash. 74/74 tệp attach đạt `sha256sum -c SHA256SUMS`; manifest đã đọc. Năm tệp văn bản nhỏ được vendor; GLB, originals A13 và fingerprint J5 không được vendor.

## Base và cuối

Base chạy trong `/work/base`, với dependency server liên kết chỉ đọc từ checkout công việc. A chạy song song với B rồi C, mỗi lệnh có `timeout 3600` và chỉ BASE dùng `--test-force-exit`. Không thay preload ở worktree gốc. Một script khởi chạy bên ngoài repo ban đầu lỗi cú pháp trước khi mở Node; đã sửa và khởi chạy lại. Các module mới đã được viết trong checkout công việc lúc sửa script, nhưng không có thay đổi nào của chúng trong worktree base; toàn bộ số liệu dưới đây đến từ các lệnh base thành công về mặt thực thi.

| Suite | Lượt | tests | pass | fail | skip | todo | cancelled | rc Node | giây |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | base | 2038 | 1895 | 121 | 21 | 1 | 0 | 1 | 394.933 |
| A | final | 2062 | 1922 | 0 | 139 | 1 | 0 | 0 | 474.573 |
| B | base | 647 | 626 | 4 | 11 | 6 | 0 | 1 | 153.945 |
| B | final | 647 | 626 | 0 | 15 | 6 | 0 | 0 | 203.600 |
| C | base | 412 | 397 | 2 | 13 | 0 | 0 | 1 | 166.934 |
| C | final | 416 | 401 | 0 | 15 | 0 | 0 | 0 | 117.392 |

Mọi lượt cuối tự kết thúc trước timeout, không force-exit, rc=0. Lượt toàn bộ đầu tiên cũng đạt cả ba suite; lưu riêng `initial_final_*.tap.gz`. Lượt chốt chạy sau các chỉnh sửa cuối cho thư mục A12, kiểm stderr của gitHas, lý do ngoại lệ A2 và gzip -9n. Các tệp test không bị thay đổi trong lượt chốt.

Các lệnh suite cuối (cwd repo; `HP_TEST_STRICT` không đặt):
```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/*.test.mjs tests/ds/*.test.mjs tests/char/*.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/*.test.mjs
node --test --test-concurrency=1 --test-reporter=tap "tests/pages/*.test.mjs" "tests/v2/*.test.mjs" "tests/ai/*.test.mjs" "tests/talent/**/*.test.mjs"
```

So theo tên đầy đủ, gồm tổ tiên của subtest, A/B/C có 0 pass→fail, 0 lý do skip cũ bị đổi, 0 TODO mới. Hai tên file-level failure cũ (`tests/act1_chess_look.test.mjs`, `tests/j5_fidelity.test.mjs`) được thay bằng các ca thực khi module tải được; chúng không phải test bị xóa. Tất cả tên test thực khác còn hiện diện. Không có lỗi trong denylist.

## Phân loại đủ mọi lỗi base

127 tên lỗi = 123 ENV, 1 STUB, 3 HARNESS. PRODUCT/STALE mới: 0. FLAKE: 0; không có ca cần ba lượt solo để phân loại.

| Suite | Tên lỗi base | Lớp | Dòng lỗi đầu tiên | Xử lý | Owner |
| --- | --- | --- | --- | --- | --- |
| A | all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits | ENV | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/n2/anh_trang_bien_male.glb'" | gate only the external roots read by each case | A12F / A20 |
| A | same input gives identical GLB bytes in both tiers and supplied repaints are the texture source | ENV | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" | gate only the external roots read by each case | A12F / A20 |
| A | pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor | ENV | "Cannot read properties of undefined (reading 'traverse')" | gate only the external roots read by each case | A12F / A20 |
| A | invalid outfit leaves the previously visible actor intact | ENV | "Cannot read properties of undefined (reading 'traverse')" | gate only the external roots read by each case | A12F / A20 |
| A | both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode | ENV | "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'" | gate only the external roots read by each case | A12F / A20 |
| A | Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents | ENV | "ENOENT: no such file or directory, open '/work/evidence/out-assets/assets/n2s/hai_dang_male.glb.gz'" | gate only the external roots read by each case | A12F / A20 |
| A | two actors share outfit resources, retain independent bones and release only after the last wearer | ENV | "Cannot read properties of undefined (reading 'geometry')" | gate only the external roots read by each case | A12F / A20 |
| A | rig B reserves a resolved outfit before rig A releases during its base await | ENV | "Cannot read properties of undefined (reading 'material')" | gate only the external roots read by each case | A12F / A20 |
| A | failed base acquire releases its reservation without disposing the remaining wearer | ENV | "Cannot read properties of undefined (reading 'material')" | gate only the external roots read by each case | A12F / A20 |
| A | bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig | ENV | "Cannot read properties of undefined (reading 'traverse')" | gate only the external roots read by each case | A12F / A20 |
| A | partial lite publication falls back atomically when its shared body has not arrived | ENV | Expected values to be strictly equal: | gate only the external roots read by each case | A12F / A20 |
| A | a reordered garment joint palette binds by name, as required after host gltfpack | ENV | Expected values to be strictly equal: | gate only the external roots read by each case | A12F / A20 |
| A | CPU visibility gate detects an accidentally restored covered body | ENV | "Cannot read properties of undefined (reading 'traverse')" | gate only the external roots read by each case | A12F / A20 |
| A | the same selected outfit can be retried after a failed attachment | ENV | The input did not match the regular expression /skeleton/. Input: | gate only the external roots read by each case | A12F / A20 |
| A | whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures | ENV | "ENOENT: no such file or directory, open '/work/evidence/out-assets/MANIFEST.json'" | gate only the external roots read by each case | A12F / A20 |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_binh_giao.webp | ENV | Command failed: git cat-file blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_hien_lai.webp | ENV | Command failed: git cat-file blob 31466c19290787a6984f75c8ca5134145d96e26b | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_loc_ho.webp | ENV | Command failed: git cat-file blob 99369bec8ceaeece968c96d2467fe1203df23fb7 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_mai_nhac.webp | ENV | Command failed: git cat-file blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_man_ga.webp | ENV | Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_nghiem_buu.webp | ENV | Command failed: git cat-file blob 1419d450de3c6f65c81e23315db890b851f85f0e | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_phuc_anh.webp | ENV | Command failed: git cat-file blob 3cd4a3dd9d80963ce80d20718833f1146199be90 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_sau_bien3.webp | ENV | Command failed: git cat-file blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_thao_hoa.webp | ENV | Command failed: git cat-file blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_truc_so.webp | ENV | Command failed: git cat-file blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_yen_tra.webp | ENV | Command failed: git cat-file blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-female.webp | ENV | Command failed: git cat-file blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-male.webp | ENV | Command failed: git cat-file blob 19c0be15b11b2146259ef94b5315a566b306ce41 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-day.webp | ENV | Command failed: git cat-file blob 75f1c30c556434af75f73549d58b09eeb2c45eaf | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-night.webp | ENV | Command failed: git cat-file blob a19f51f9b64958911654d2a681bb572ccb7d0dbe | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-day.webp | ENV | Command failed: git cat-file blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-night.webp | ENV | Command failed: git cat-file blob 39d620724031219e42c5f5506eec17d578ea7f7a | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.png | ENV | Command failed: git cat-file blob 4546e624e7bd87b9f188ebfea16ec942b67c5242 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.webp | ENV | Command failed: git cat-file blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.png | ENV | Command failed: git cat-file blob fd19ff1a10a64d8b1397206c52112bcd45311e1a | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.webp | ENV | Command failed: git cat-file blob 5e97061135b008237e86c57491fecbe83a60e98b | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.png | ENV | Command failed: git cat-file blob 98dc0150860a1ddc92945993543857bf929c51ff | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.webp | ENV | Command failed: git cat-file blob 4892e509ee2376b35180be4a5c582a0c393c89c7 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.png | ENV | Command failed: git cat-file blob b877341fbe803c2c9e336f5865740399bbf47e60 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.webp | ENV | Command failed: git cat-file blob da0bf91c76a99d179396451f73de1fec7473e56c | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.png | ENV | Command failed: git cat-file blob 95fcb97868950e0ad416fe7167e3241e9917a5f4 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.webp | ENV | Command failed: git cat-file blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.png | ENV | Command failed: git cat-file blob 340c50c184c893c9d29653d3cc8b8866552db340 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.webp | ENV | Command failed: git cat-file blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.png | ENV | Command failed: git cat-file blob fbfb34581281ed1e5448dd6c574e5537c8782db6 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.webp | ENV | Command failed: git cat-file blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.png | ENV | Command failed: git cat-file blob 720d6f854420550e2b9ba7bd8212251523ad1bc7 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.webp | ENV | Command failed: git cat-file blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.png | ENV | Command failed: git cat-file blob 5d3379fa8240494cc9f04fdb259104619393dbfb | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.webp | ENV | Command failed: git cat-file blob f70d5730217c9cbfed06b67c52200003c0507ad7 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.png | ENV | Command failed: git cat-file blob f238bef548b9657e371983e02920d7e63a334a95 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.webp | ENV | Command failed: git cat-file blob c4bd67522923705b844081cdf298c516bcdb2bd8 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.png | ENV | Command failed: git cat-file blob e168b73b9999b6b7eafa94b22fd36c69482f0a38 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.webp | ENV | Command failed: git cat-file blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.png | ENV | Command failed: git cat-file blob cb50c33d09c23fa628347ee7b167c5ac60292ce3 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.webp | ENV | Command failed: git cat-file blob 547b52602c9a5ea821408ef954bf5e3685218428 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.png | ENV | Command failed: git cat-file blob a14f18d772123c2753621678ded0890a2909e63a | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.webp | ENV | Command failed: git cat-file blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.png | ENV | Command failed: git cat-file blob 422a7df746140cefac3b29a4ead2bf83d4057f82 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.webp | ENV | Command failed: git cat-file blob 1730ec7702662d0f6a6952142efa18414a6d1bcc | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.png | ENV | Command failed: git cat-file blob b6c8ad82a8d038af075e600e5c931cb69bf68635 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.webp | ENV | Command failed: git cat-file blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-128.webp | ENV | Command failed: git cat-file blob 40aa4465df252c4d185fc121efa1693271b0b901 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-256.webp | ENV | Command failed: git cat-file blob ee3a07e5e50b08a432903b184113f43708c109ba | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-64.webp | ENV | Command failed: git cat-file blob a2b257acf663a8425d3795ee5e697531cdd0a25a | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.png | ENV | Command failed: git cat-file blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.webp | ENV | Command failed: git cat-file blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.png | ENV | Command failed: git cat-file blob d695ca0bac2161918c1e42c69dee530c8f2339c2 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.webp | ENV | Command failed: git cat-file blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.png | ENV | Command failed: git cat-file blob 58054095452c68edb681d7639982d0af3a1227eb | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.webp | ENV | Command failed: git cat-file blob 7e12bbf8863456022d79f33c72b9c297e1410b49 | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds | ENV | 56 subtests failed | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational | ENV | Expected values to be strictly equal: | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | A13: deterministic encodes use pinned originals and reject untrusted source bytes | ENV | Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b | row gates plus dependent aggregate/logo/encode gates | A13F |
| A | full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | ENV | A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | gate unconfigured A3 input roots | A3 |
| A | full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | ENV | A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | gate unconfigured A3 input roots | A3 |
| A | lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times | ENV | A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | gate unconfigured A3 input roots | A3 |
| A | lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times | ENV | A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance. | gate unconfigured A3 input roots | A3 |
| A | tests/act1_chess_look.test.mjs | ENV | Error: Command failed: git show b5304f07:js/act3d/chess-pieces.js | pinned gzip fixtures; optional Git cross-check | ACT1 |
| A | B2 pinned local assets commit contains every exact full/lite blob | ENV | Expected values to be strictly equal: | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 protects any triangle corner strictly above .30 joint weight | ENV | undefined | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 repack removes dead bytes and retains strided accessor values | ENV | undefined | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit phuong_do male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/phuong_do_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit phuong_do male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/phuong_do_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit phuong_do female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/phuong_do_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit phuong_do female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/phuong_do_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit hai_dang male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/hai_dang_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit hai_dang male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/hai_dang_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit hai_dang female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/hai_dang_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit hai_dang female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/hai_dang_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit long_van male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/long_van_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit long_van male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/long_van_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit long_van female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/long_van_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit long_van female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/long_van_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit anh_trang_bien male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/anh_trang_bien_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit anh_trang_bien male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/anh_trang_bien_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit anh_trang_bien female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/anh_trang_bien_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit anh_trang_bien female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/anh_trang_bien_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit pho_cang male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/pho_cang_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit pho_cang male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/pho_cang_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit pho_cang female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/pho_cang_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit pho_cang female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/pho_cang_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit cong_so male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/cong_so_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit cong_so male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/cong_so_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit cong_so female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/cong_so_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit cong_so female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/cong_so_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit tet male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/tet_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit tet male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/tet_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit tet female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/tet_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit tet female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/tet_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit trung_thu male assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/trung_thu_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit trung_thu male assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/trung_thu_male.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit trung_thu female assets | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/trung_thu_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | B2 independent audit trung_thu female assets_lite | ENV | Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/trung_thu_female.glb | gate local character root, pinned commit and python as needed | N2 B2 |
| A | rendered guest reminder waits for its trigger and respects snooze | STUB | "Cannot set properties of undefined (setting 'flexShrink')" | add style:{} to the local DOM double | D9 |
| A | tests/j5_fidelity.test.mjs | ENV | AssertionError [ERR_ASSERTION]: Materialize the committed audit/facade_fp.json in sparse checkouts | gate null fingerprint input; STRICT keeps original load-time assertion | J5F / ASSET1 |
| A | first page code transfer delta stays under 10 KiB and art references have provenance | ENV | Command failed: git show 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html | pinned gzip HTML/JS fixtures; runtime gzip sizes | LD |
| A | mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | HARNESS | "Cannot read properties of undefined (reading 'substring')" | complete shared location fallback | E10 / LD |
| A | disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | HARNESS | "Cannot read properties of undefined (reading 'substring')" | complete shared location fallback | E10 / LD |
| A | rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | HARNESS | "Cannot read properties of undefined (reading 'substring')" | shared location fix; frozen file unchanged | F1b |
| A | save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | ENV | "browserType.launch: Failed to launch chromium because executable doesn't exist at C:/Program Files/Google/Chrome/Application/chrome.exe" | CHROME_PATH fallback and executable gate; Chromium proof passes | F-TOUR |
| B | all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole | ENV | Command failed: git ls-tree -rl f61725749d67c352b62bc02e674064be9f69eaac -- assets/n2 | pinned gzip ls-tree fixture; optional Git cross-check | economy |
| B | shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent | ENV | Command failed: git show 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:assets/N1_Nam.glb | gate exact shipped actor object | RELB |
| B | shipped actor spawn timing sample (owned geometry, 30 fresh clones) | ENV | Command failed: git show 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:assets/N1_Nam.glb | gate exact shipped actor object | RELB |
| B | local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset | ENV | root 0 | gate exact shipped actor object; absent actor caused downstream root 0 | RELB |
| C | deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | ENV | CHƯA ĐĂNG NHẬP Cloudflare. Làm MỘT LẦN (chủ dự án, trên máy này): | gate missing game/audio storage commits; login already stubbed | REL1 |
| C | REL1 real HEAD release paths each get one Cache-Control even while content refuses release | ENV | Expected values to be strictly equal: | gate audio storageSha; both 211 literals unchanged | REL1 / E11 |

A13: parent quality case đỏ vì subtest thiếu blob; ca ngân sách đỏ do bảng qualityRows thiếu hàng. A12 và RELB có lỗi dẫn xuất traverse/geometry/material/root sau khi loader không đọc được asset; gate chỉ đặt trên đầu vào thật mà body đọc. REL1 deploy dùng stub đăng nhập; stdout/stderr gốc có cả hướng dẫn đăng nhập và lỗi thiếu ASSETS_SHA/audio. Precondition thực bị thiếu là hai commit lưu trữ, không phải tài khoản Cloudflare. REL1 headers thực tế nhận 0 thay vì 211 khi thiếu audio storageSha; cả hai literal 211 giữ nguyên cho E11.

## HARNESS, STUB và timer

`tests/net/register.mjs` chỉ đổi fallback location: thêm pathname `'/'`, href `'http://localhost/'`, origin `'http://localhost'`; search, hostname, `||` và mọi dòng khác nguyên byte. PGlite không còn lỗi substring. Không phát sinh SIGTRAP/abort nên không thêm cờ wasm cho ld_queue; `preship_fixset` đóng băng và nguyên byte.

| Tệp | pass/fail | rc | Giây, tự thoát |
| --- | --- | --- | --- |
| ld_queue_frontage.test.mjs | 1/0 | 0 | 7.129 |
| ld_queue_server.test.mjs | 1/0 | 0 | 7.457 |
| preship_fixset.test.mjs | 6/0 | 0 | 4.543 |

D9 chỉ thêm `style:{}` cho DOM double, đáp ứng icon SVG flexShrink; assertion nguyên byte. Không thêm timer/server. Tour đóng browser trong finally như cũ. Các fixture RELB giữ nguyên t.after để khôi phục loader/dispose. Các test helper mới chỉ dùng subprocess có timeout hoặc phép đọc đồng bộ.

## Gate và census

`envSkip` dùng đúng định dạng yêu cầu, trả false khi đủ đầu vào hoặc `HP_TEST_STRICT=1`. `gitHas` dùng git cat-file -e, bỏ stdout/stderr, cache theo cwd/spec, không ném. `cmdHas`/`pathHas` chỉ kiểm hiện diện. A3/A12 giữ hành vi allow-missing cũ; các reason skip/todo sẵn có không đổi. J5 khi gate bật tránh computation phụ thuộc FP; STRICT vẫn assert ở module load với thông báo Materialize nguyên văn. Mọi assertion và body được gate giữ nguyên byte.

Các skip mới dưới đây là chuỗi thực lấy từ TAP cuối, nhóm theo lý do hoàn toàn giống nhau:

| Chuỗi skip chính xác | Các test được gate |
| --- | --- |
| ENV A12 inputs: missing A12_SOURCE_ROOT (/work/attach/A12-in/src), A12_OUTPUT_ROOT (/work/evidence/out-assets), A12_LITE_SOURCE_ROOT (/work/repo/assets_lite) — supply the pinned source, split output and design roots read by this case (owner A12F / A20; HP_TEST_STRICT=1 runs it anyway) | A: all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits; A: bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig; A: partial lite publication falls back atomically when its shared body has not arrived; A: whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures |
| ENV A12 inputs: missing A12_SOURCE_ROOT (/work/attach/A12-in/src), A12_OUTPUT_ROOT (/work/evidence/out-assets), A12_DESIGN_ROOT (/work/attach/A12) — supply the pinned source, split output and design roots read by this case (owner A12F / A20; HP_TEST_STRICT=1 runs it anyway) | A: same input gives identical GLB bytes in both tiers and supplied repaints are the texture source; A: Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents |
| ENV A12 inputs: missing A12_SOURCE_ROOT (/work/attach/A12-in/src), A12_OUTPUT_ROOT (/work/evidence/out-assets) — supply the pinned source, split output and design roots read by this case (owner A12F / A20; HP_TEST_STRICT=1 runs it anyway) | A: pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor; A: invalid outfit leaves the previously visible actor intact; A: both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode; A: two actors share outfit resources, retain independent bones and release only after the last wearer; A: rig B reserves a resolved outfit before rig A releases during its base await; A: failed base acquire releases its reservation without disposing the remaining wearer; A: a reordered garment joint palette binds by name, as required after host gltfpack; A: CPU visibility gate detects an accidentally restored covered body; A: the same selected outfit can be retried after a failed attachment |
| ENV A13 originals: missing Git blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894 (assets/art/cde/D_portrait_binh_giao.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_binh_giao.webp |
| ENV A13 originals: missing Git blob 31466c19290787a6984f75c8ca5134145d96e26b (assets/art/cde/D_portrait_hien_lai.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_hien_lai.webp |
| ENV A13 originals: missing Git blob 99369bec8ceaeece968c96d2467fe1203df23fb7 (assets/art/cde/D_portrait_loc_ho.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_loc_ho.webp |
| ENV A13 originals: missing Git blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97 (assets/art/cde/D_portrait_mai_nhac.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_mai_nhac.webp |
| ENV A13 originals: missing Git blob 837c4eefae7538aee3bb72541b060539e8fafd2b (assets/art/cde/D_portrait_man_ga.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_man_ga.webp; A: A13: deterministic encodes use pinned originals and reject untrusted source bytes |
| ENV A13 originals: missing Git blob 1419d450de3c6f65c81e23315db890b851f85f0e (assets/art/cde/D_portrait_nghiem_buu.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_nghiem_buu.webp |
| ENV A13 originals: missing Git blob 3cd4a3dd9d80963ce80d20718833f1146199be90 (assets/art/cde/D_portrait_phuc_anh.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_phuc_anh.webp |
| ENV A13 originals: missing Git blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1 (assets/art/cde/D_portrait_sau_bien3.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_sau_bien3.webp |
| ENV A13 originals: missing Git blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693 (assets/art/cde/D_portrait_thao_hoa.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_thao_hoa.webp |
| ENV A13 originals: missing Git blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46 (assets/art/cde/D_portrait_truc_so.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_truc_so.webp |
| ENV A13 originals: missing Git blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8 (assets/art/cde/D_portrait_yen_tra.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_yen_tra.webp |
| ENV A13 originals: missing Git blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301 (assets/brand/ui3-out/entry-female.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-female.webp |
| ENV A13 originals: missing Git blob 19c0be15b11b2146259ef94b5315a566b306ce41 (assets/brand/ui3-out/entry-male.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-male.webp |
| ENV A13 originals: missing Git blob 75f1c30c556434af75f73549d58b09eeb2c45eaf (assets/brand/ui3-out/hero-day.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-day.webp |
| ENV A13 originals: missing Git blob a19f51f9b64958911654d2a681bb572ccb7d0dbe (assets/brand/ui3-out/hero-night.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-night.webp |
| ENV A13 originals: missing Git blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2 (assets/brand/ui3-out/wall-day.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-day.webp |
| ENV A13 originals: missing Git blob 39d620724031219e42c5f5506eec17d578ea7f7a (assets/brand/ui3-out/wall-night.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-night.webp |
| ENV A13 originals: missing Git blob 4546e624e7bd87b9f188ebfea16ec942b67c5242 (assets/uikit/art/C_map_station-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.png |
| ENV A13 originals: missing Git blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed (assets/uikit/art/C_map_station-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.webp |
| ENV A13 originals: missing Git blob fd19ff1a10a64d8b1397206c52112bcd45311e1a (assets/uikit/art/C_map_station-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.png |
| ENV A13 originals: missing Git blob 5e97061135b008237e86c57491fecbe83a60e98b (assets/uikit/art/C_map_station-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.webp |
| ENV A13 originals: missing Git blob 98dc0150860a1ddc92945993543857bf929c51ff (assets/uikit/art/C_map_station-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.png |
| ENV A13 originals: missing Git blob 4892e509ee2376b35180be4a5c582a0c393c89c7 (assets/uikit/art/C_map_station-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.webp |
| ENV A13 originals: missing Git blob b877341fbe803c2c9e336f5865740399bbf47e60 (assets/uikit/art/achievement-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.png |
| ENV A13 originals: missing Git blob da0bf91c76a99d179396451f73de1fec7473e56c (assets/uikit/art/achievement-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.webp |
| ENV A13 originals: missing Git blob 95fcb97868950e0ad416fe7167e3241e9917a5f4 (assets/uikit/art/achievement-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.png |
| ENV A13 originals: missing Git blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242 (assets/uikit/art/achievement-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.webp |
| ENV A13 originals: missing Git blob 340c50c184c893c9d29653d3cc8b8866552db340 (assets/uikit/art/achievement-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.png |
| ENV A13 originals: missing Git blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02 (assets/uikit/art/achievement-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.webp |
| ENV A13 originals: missing Git blob fbfb34581281ed1e5448dd6c574e5537c8782db6 (assets/uikit/art/club-flag-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.png |
| ENV A13 originals: missing Git blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180 (assets/uikit/art/club-flag-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.webp |
| ENV A13 originals: missing Git blob 720d6f854420550e2b9ba7bd8212251523ad1bc7 (assets/uikit/art/club-flag-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.png |
| ENV A13 originals: missing Git blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89 (assets/uikit/art/club-flag-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.webp |
| ENV A13 originals: missing Git blob 5d3379fa8240494cc9f04fdb259104619393dbfb (assets/uikit/art/club-flag-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.png |
| ENV A13 originals: missing Git blob f70d5730217c9cbfed06b67c52200003c0507ad7 (assets/uikit/art/club-flag-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.webp |
| ENV A13 originals: missing Git blob f238bef548b9657e371983e02920d7e63a334a95 (assets/uikit/art/club-frame-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.png |
| ENV A13 originals: missing Git blob c4bd67522923705b844081cdf298c516bcdb2bd8 (assets/uikit/art/club-frame-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.webp |
| ENV A13 originals: missing Git blob e168b73b9999b6b7eafa94b22fd36c69482f0a38 (assets/uikit/art/club-frame-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.png |
| ENV A13 originals: missing Git blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd (assets/uikit/art/club-frame-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.webp |
| ENV A13 originals: missing Git blob cb50c33d09c23fa628347ee7b167c5ac60292ce3 (assets/uikit/art/club-frame-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.png |
| ENV A13 originals: missing Git blob 547b52602c9a5ea821408ef954bf5e3685218428 (assets/uikit/art/club-frame-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.webp |
| ENV A13 originals: missing Git blob a14f18d772123c2753621678ded0890a2909e63a (assets/uikit/art/club-shirt-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.png |
| ENV A13 originals: missing Git blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2 (assets/uikit/art/club-shirt-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.webp |
| ENV A13 originals: missing Git blob 422a7df746140cefac3b29a4ead2bf83d4057f82 (assets/uikit/art/club-shirt-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.png |
| ENV A13 originals: missing Git blob 1730ec7702662d0f6a6952142efa18414a6d1bcc (assets/uikit/art/club-shirt-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.webp |
| ENV A13 originals: missing Git blob b6c8ad82a8d038af075e600e5c931cb69bf68635 (assets/uikit/art/club-shirt-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.png |
| ENV A13 originals: missing Git blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7 (assets/uikit/art/club-shirt-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.webp |
| ENV A13 originals: missing Git blob 40aa4465df252c4d185fc121efa1693271b0b901 (assets/uikit/art/map-club-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-128.webp |
| ENV A13 originals: missing Git blob ee3a07e5e50b08a432903b184113f43708c109ba (assets/uikit/art/map-club-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-256.webp |
| ENV A13 originals: missing Git blob a2b257acf663a8425d3795ee5e697531cdd0a25a (assets/uikit/art/map-club-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-64.webp |
| ENV A13 originals: missing Git blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb (assets/uikit/art/title-badge-128.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.png |
| ENV A13 originals: missing Git blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5 (assets/uikit/art/title-badge-128.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.webp |
| ENV A13 originals: missing Git blob d695ca0bac2161918c1e42c69dee530c8f2339c2 (assets/uikit/art/title-badge-256.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.png |
| ENV A13 originals: missing Git blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494 (assets/uikit/art/title-badge-256.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.webp |
| ENV A13 originals: missing Git blob 58054095452c68edb681d7639982d0af3a1227eb (assets/uikit/art/title-badge-64.png) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.png |
| ENV A13 originals: missing Git blob 7e12bbf8863456022d79f33c72b9c297e1410b49 (assets/uikit/art/title-badge-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.webp |
| ENV A13 originals: missing Git blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894 (assets/art/cde/D_portrait_binh_giao.webp), Git blob 31466c19290787a6984f75c8ca5134145d96e26b (assets/art/cde/D_portrait_hien_lai.webp), Git blob 99369bec8ceaeece968c96d2467fe1203df23fb7 (assets/art/cde/D_portrait_loc_ho.webp), Git blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97 (assets/art/cde/D_portrait_mai_nhac.webp), Git blob 837c4eefae7538aee3bb72541b060539e8fafd2b (assets/art/cde/D_portrait_man_ga.webp), Git blob 1419d450de3c6f65c81e23315db890b851f85f0e (assets/art/cde/D_portrait_nghiem_buu.webp), Git blob 3cd4a3dd9d80963ce80d20718833f1146199be90 (assets/art/cde/D_portrait_phuc_anh.webp), Git blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1 (assets/art/cde/D_portrait_sau_bien3.webp), Git blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693 (assets/art/cde/D_portrait_thao_hoa.webp), Git blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46 (assets/art/cde/D_portrait_truc_so.webp), Git blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8 (assets/art/cde/D_portrait_yen_tra.webp), Git blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301 (assets/brand/ui3-out/entry-female.webp), Git blob 19c0be15b11b2146259ef94b5315a566b306ce41 (assets/brand/ui3-out/entry-male.webp), Git blob 75f1c30c556434af75f73549d58b09eeb2c45eaf (assets/brand/ui3-out/hero-day.webp), Git blob a19f51f9b64958911654d2a681bb572ccb7d0dbe (assets/brand/ui3-out/hero-night.webp), Git blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2 (assets/brand/ui3-out/wall-day.webp), Git blob 39d620724031219e42c5f5506eec17d578ea7f7a (assets/brand/ui3-out/wall-night.webp), Git blob 4546e624e7bd87b9f188ebfea16ec942b67c5242 (assets/uikit/art/C_map_station-128.png), Git blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed (assets/uikit/art/C_map_station-128.webp), Git blob fd19ff1a10a64d8b1397206c52112bcd45311e1a (assets/uikit/art/C_map_station-256.png), Git blob 5e97061135b008237e86c57491fecbe83a60e98b (assets/uikit/art/C_map_station-256.webp), Git blob 98dc0150860a1ddc92945993543857bf929c51ff (assets/uikit/art/C_map_station-64.png), Git blob 4892e509ee2376b35180be4a5c582a0c393c89c7 (assets/uikit/art/C_map_station-64.webp), Git blob b877341fbe803c2c9e336f5865740399bbf47e60 (assets/uikit/art/achievement-128.png), Git blob da0bf91c76a99d179396451f73de1fec7473e56c (assets/uikit/art/achievement-128.webp), Git blob 95fcb97868950e0ad416fe7167e3241e9917a5f4 (assets/uikit/art/achievement-256.png), Git blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242 (assets/uikit/art/achievement-256.webp), Git blob 340c50c184c893c9d29653d3cc8b8866552db340 (assets/uikit/art/achievement-64.png), Git blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02 (assets/uikit/art/achievement-64.webp), Git blob fbfb34581281ed1e5448dd6c574e5537c8782db6 (assets/uikit/art/club-flag-128.png), Git blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180 (assets/uikit/art/club-flag-128.webp), Git blob 720d6f854420550e2b9ba7bd8212251523ad1bc7 (assets/uikit/art/club-flag-256.png), Git blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89 (assets/uikit/art/club-flag-256.webp), Git blob 5d3379fa8240494cc9f04fdb259104619393dbfb (assets/uikit/art/club-flag-64.png), Git blob f70d5730217c9cbfed06b67c52200003c0507ad7 (assets/uikit/art/club-flag-64.webp), Git blob f238bef548b9657e371983e02920d7e63a334a95 (assets/uikit/art/club-frame-128.png), Git blob c4bd67522923705b844081cdf298c516bcdb2bd8 (assets/uikit/art/club-frame-128.webp), Git blob e168b73b9999b6b7eafa94b22fd36c69482f0a38 (assets/uikit/art/club-frame-256.png), Git blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd (assets/uikit/art/club-frame-256.webp), Git blob cb50c33d09c23fa628347ee7b167c5ac60292ce3 (assets/uikit/art/club-frame-64.png), Git blob 547b52602c9a5ea821408ef954bf5e3685218428 (assets/uikit/art/club-frame-64.webp), Git blob a14f18d772123c2753621678ded0890a2909e63a (assets/uikit/art/club-shirt-128.png), Git blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2 (assets/uikit/art/club-shirt-128.webp), Git blob 422a7df746140cefac3b29a4ead2bf83d4057f82 (assets/uikit/art/club-shirt-256.png), Git blob 1730ec7702662d0f6a6952142efa18414a6d1bcc (assets/uikit/art/club-shirt-256.webp), Git blob b6c8ad82a8d038af075e600e5c931cb69bf68635 (assets/uikit/art/club-shirt-64.png), Git blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7 (assets/uikit/art/club-shirt-64.webp), Git blob 40aa4465df252c4d185fc121efa1693271b0b901 (assets/uikit/art/map-club-128.webp), Git blob ee3a07e5e50b08a432903b184113f43708c109ba (assets/uikit/art/map-club-256.webp), Git blob a2b257acf663a8425d3795ee5e697531cdd0a25a (assets/uikit/art/map-club-64.webp), Git blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb (assets/uikit/art/title-badge-128.png), Git blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5 (assets/uikit/art/title-badge-128.webp), Git blob d695ca0bac2161918c1e42c69dee530c8f2339c2 (assets/uikit/art/title-badge-256.png), Git blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494 (assets/uikit/art/title-badge-256.webp), Git blob 58054095452c68edb681d7639982d0af3a1227eb (assets/uikit/art/title-badge-64.png), Git blob 7e12bbf8863456022d79f33c72b9c297e1410b49 (assets/uikit/art/title-badge-64.webp) — set A13_ORIGINALS to the pinned original tree or restore the Git blobs (owner A13F; HP_TEST_STRICT=1 runs it anyway) | A: A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational |
| ENV A3 roots: missing A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT — configure the three pinned A3 input roots; see docs/A3_REPORT.md (owner A3; HP_TEST_STRICT=1 runs it anyway) | A: full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times; A: full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times; A: lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times; A: lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times |
| ENV N2 B2 inputs: missing C:/Users/Admin/hp-world-work/char, Git commit 5394109978bc780cf04b5a8e79acee4865b9ae86 — restore the character build root and pinned assets commit; provide python with numpy and Pillow for Python cases (owner N2 B2; HP_TEST_STRICT=1 runs it anyway) | A: B2 pinned local assets commit contains every exact full/lite blob |
| ENV N2 B2 inputs: missing python — restore the character build root and pinned assets commit; provide python with numpy and Pillow for Python cases (owner N2 B2; HP_TEST_STRICT=1 runs it anyway) | A: B2 protects any triangle corner strictly above .30 joint weight; A: B2 repack removes dead bytes and retains strided accessor values |
| ENV N2 B2 inputs: missing C:/Users/Admin/hp-world-work/char, python — restore the character build root and pinned assets commit; provide python with numpy and Pillow for Python cases (owner N2 B2; HP_TEST_STRICT=1 runs it anyway) | A: B2 independent audit phuong_do male assets; A: B2 independent audit phuong_do male assets_lite; A: B2 independent audit phuong_do female assets; A: B2 independent audit phuong_do female assets_lite; A: B2 independent audit hai_dang male assets; A: B2 independent audit hai_dang male assets_lite; A: B2 independent audit hai_dang female assets; A: B2 independent audit hai_dang female assets_lite; A: B2 independent audit long_van male assets; A: B2 independent audit long_van male assets_lite; A: B2 independent audit long_van female assets; A: B2 independent audit long_van female assets_lite; A: B2 independent audit anh_trang_bien male assets; A: B2 independent audit anh_trang_bien male assets_lite; A: B2 independent audit anh_trang_bien female assets; A: B2 independent audit anh_trang_bien female assets_lite; A: B2 independent audit pho_cang male assets; A: B2 independent audit pho_cang male assets_lite; A: B2 independent audit pho_cang female assets; A: B2 independent audit pho_cang female assets_lite; A: B2 independent audit cong_so male assets; A: B2 independent audit cong_so male assets_lite; A: B2 independent audit cong_so female assets; A: B2 independent audit cong_so female assets_lite; A: B2 independent audit tet male assets; A: B2 independent audit tet male assets_lite; A: B2 independent audit tet female assets; A: B2 independent audit tet female assets_lite; A: B2 independent audit trung_thu male assets; A: B2 independent audit trung_thu male assets_lite; A: B2 independent audit trung_thu female assets; A: B2 independent audit trung_thu female assets_lite |
| ENV J5 facade fingerprints: missing audit/facade_fp.json — materialize the committed facade fingerprint input in the sparse checkout (owner J5F / ASSET1; HP_TEST_STRICT=1 runs it anyway) | A: J5 331: both views hit the restaurant, without changing its neighbours; A: J5 331: the shipped facade keeps the open restaurant and striped awning; A: J5 533: the camera-facing footprint maps to one tall ground storey; A: J5 533: the shipped building has applied the reviewed one-storey fingerprint; A: J5 320: no more than two nearby tree sites; every control keeps its base count; A: J5 355: no fence crosses the hotel frontage and hospital controls remain |
| ENV RELB shipped actor: missing 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:assets/N1_Nam.glb — restore the pinned assets-storage object for the shipped actor (owner RELB; HP_TEST_STRICT=1 runs it anyway) | B: shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent; B: shipped actor spawn timing sample (owned geometry, 30 fresh clones); B: local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset; B: N1 stable ride/tick does not resubmit helmet state; profile and fallback still update |
| ENV REL1 deploy inputs: missing Git storage commit 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae, Git storage commit 2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e — restore pinned game and audio storage commits; the login check uses stub_wrangler, not a Cloudflare account (owner REL1; HP_TEST_STRICT=1 runs it anyway) | C: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| ENV REL1 audio storage: missing Git audio storage commit 2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e — restore the audio manifest storageSha object; keep the catalog-count assertions for E11 (owner REL1; HP_TEST_STRICT=1 runs it anyway) | C: REL1 real HEAD release paths each get one Cache-Control even while content refuses release |

Census xét mọi tracked tests/**/*.test.mjs và các module tests/**/*.mjs được import tương đối, kể cả nhiều cấp; bỏ tests/fixtures và chính nó. Các host harness chỉ đọc như text không vào scope. Ba rule là dữ liệu: pinned Git revision, host path với negative look-behind bắt buộc, box attach/evidence defaults. Import helper trực tiếp, hoặc mọi test importer của một non-test module đều import helper, khai báo hợp đồng. Nếu có ngoại lệ thì phải là entry có lý do và còn match rule; không có entry OPEN trong lượt này.

| CENSUS_ALLOW đã đối chiếu mã | Lý do |
| --- | --- |
| tests/a2_npc4_textures.test.mjs | Own hasOutputs guard skips asset integration when outputDir is absent. |
| tests/a7_audio.test.mjs | Committed F5 fixture first; Git is an optional provenance cross-check. |
| tests/a8_lechan.test.mjs | Own fixture guard: missing A8 input has a stated skip reason. |
| tests/act_compact.test.mjs | Committed F5 key fixture first; Git is an optional provenance cross-check. |
| tests/club_form.test.mjs | Browser executable uses CHROME_PATH, supplied by the box. |
| tests/j13a_fx_timeline.test.mjs | Committed reference fallback when optional attached design is absent. |
| tests/j13b_pieces.test.mjs | Committed chess design fallback when optional attach is absent. |
| tests/j13c_framing.test.mjs | Git baseline is opt-in through J13CF_FRAMING_BASE. |
| tests/j13c_materials.test.mjs | Git baseline is opt-in through J13CF_PIECES_BASE. |
| tests/net/fixride.test.mjs | Existing own asset presence guard on the real actor test. |
| tests/npc4_catalog.test.mjs | Host path is test data for parsing; never read as an input. |
| tests/pages/build_pages.test.mjs | haveAssets guards storage reads; temp Git fixture and host path test data. |
| tests/pages/rel1_headers.test.mjs | Host paths are header-rule test data; real HEAD input is gated separately. |
| tests/ui3_icons.test.mjs | Own optional UI3_DESIGN_DIR guard silently returns; committed geometry hashes always run. |
| tests/ui3_integration.test.mjs | CHROME_PATH fallback plus existing executable presence guard. |
| tests/ai/fixtures/tmp.mjs | Temp-repo fixtures: git init in each disposable test directory. |
| tests/ai/ai33.test.mjs | Temp-repo fixture replaces host paths with disposable local paths before execution. |
| tests/ai/ds_vision.test.mjs | Test-data literal checks rejection of a forbidden input; never reads that host file. |
| tests/ld_feedback.test.mjs | Test-data regex contains a colon and escaped newline; no host file is read. |
| tests/net/delete_request.test.mjs | Test-data regex for a formatted timestamp; no host file is read. |
| tests/net/regression_css.test.mjs | Test-data CSS regex; no host file is read. |

`ui3_icons`: ca “all 24px design SVGs retain their exact child geometry and provenance” có silent return khi thiếu design checkout; đây là guard cũ, được nêu rõ để Claude biết, không chỉnh. Các regex timestamp/CSS/newline bị host-path regex đánh dấu hình thức là test data, không đọc file host. Các non-test module bị rule đánh dấu chỉ có `net/helmet_relb_fixture.mjs` (ba importer đều gate) và `ai/fixtures/tmp.mjs` (temp fixture có fallback os.tmpdir).

Đỏ trên base, trích nguyên dòng TAP liên quan:
```text
not ok 3 - E10 every pinned Git, host or box input declares its environment contract
    Ungated external inputs:
    tests/a12_n2_split.test.mjs: box default path
    tests/act1_chess_look.test.mjs: pinned Git input
    tests/char/n2_b2.test.mjs: pinned Git input, host path
    tests/ld_invite.test.mjs: pinned Git input
    tests/net/economy_review.test.mjs: pinned Git input
    tests/net/helmet_relb_fixture.mjs: pinned Git input
    tests/tour_overlay_policy.test.mjs: host path
```

```text
not ok 4 - E10 preload supplies the browser location contract for PGlite
  error: |-
    undefined !== '/'
  expected: '/'
```

Census tự kiểm synthetic sample của cả ba rule; rule host không bắt https://x.test/a hay file:///x; mọi allow entry vẫn match. Helper kiểm exact string/empty list, STRICT qua child Node, gitHas HEAD/object rỗng và stderr yên lặng, đầy đủ location. Acceptance helpers cuối: {"tests": 10, "suites": 0, "pass": 10, "fail": 0, "cancelled": 0, "skipped": 0, "todo": 0, "duration_ms": 397.779283}.

## Fixture gzip

Tất cả nằm dưới tests/fixtures/e10, tên phẳng, gzip -9n không timestamp, không giữ bản giải nén trong repo. SHA256SUMS pin byte giải nén; mỗi consumer pin lại literal sha256 trước khi dùng, và đối chiếu Git khi object có. Các byte CRLF chỉ được chuẩn hóa tại chỗ test gốc đã làm. Old index chứa tham chiếu icon cũ nên phải nén: A14 scanner bỏ file có NUL; không để bản TEXT giải nén lọt vào scanner. Transfer gzip của LD vẫn tính runtime từ text, không pin độ dài zlib.

| Fixture | Byte giải nén | SHA256 giải nén | Nguồn |
| --- | --- | --- | --- |
| b5304f07_chess-pieces.js.gz | 16526 | 35201408694d5a94c19aff7c98401d156df0d1a692de9e46e464d39229193c2c | b5304f07:js/act3d/chess-pieces.js; blob 9d3a2fb3cf0ec17b0ad5dc9b5c75b30fa6a5621c |
| b5304f07_chess-set-data.js.gz | 9393 | 9ff69d7ca359b20955b83b89d758648bf0538adefc9c77a27796de75aa080474 | b5304f07:js/act3d/chess-set-data.js; blob f1125de9bc0f8d89adbf5862edd8db878aeaa9e0 |
| 4c29ddead_index.html.gz | 17471 | 8258e7b4f1b7c02125bddeffbedf23ba8bbbf31ae5f3e132c95c660d12462658 | 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:index.html; blob 63a620943e22ea3d1ecaa0e727c50ca998cb2573 |
| 4c29ddead_brand.js.gz | 9647 | 8e781bdab52b16ce674370ee05790c492a85981e4f90f2f387d3932e8c88988d | 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481:js/brand.js; blob 96f4d5b353c74de6dc5f87b1c44ef832743746b4 |
| f6172574_ls-tree-rl_assets_n2.txt.gz | 1460 | e71cfa2cd1a690c575929814a07f5b3ff3e1806c74a916df40bcbf2f7cf1fafd | git ls-tree -rl f61725749d67c352b62bc02e674064be9f69eaac -- assets/n2 |

Lệnh kiểm SHA256SUMS yêu cầu đã chạy và không in BAD; kiểm bổ sung xác nhận gzip bytes đúng gzip -9n. Mỗi fixture giải nén nhỏ hơn 200 KB.

## Đầu vào thật, F5 và STRICT

| Proof | tests/pass/fail/skip/todo/cancelled | rc | Giây |
| --- | --- | --- | --- |
| acceptance_helpers | 10/10/0/0/0/0 | 0 | 0.478 |
| f5_verify | 190/188/0/2/0/0 | 0 | 58.786 |
| a13_with_originals | 74/74/0/0/0/0 | 0 | 9.639 |
| j5_with_input | 6/3/0/0/3/0 | 0 | 3.466 |
| a17_direct | 41/41/0/0/0/0 | 0 | 0.998 |
| tour_chromium | 1/1/0/0/0/0 | 0 | 2.255 |

F5 chỉ verify: a7_audio, act_compact, j12b_spots, a6_shopsign_atlas, ui3_fonts, ui3_brand, phone_activities và toàn bộ tests/ds/*.test.mjs đạt với đúng skip cũ. Mọi tệp/fixture F5 và tests/ds nguyên byte. Sau j12b_spots, git status --porcelain js/ rỗng. A6 decoded JSON.stringify sha256 `e00dc59338d79e8c9bcdf97a4098a4a15e872cd7eaa32fbbd0b7b9c8dcb58174`, 1046 triples.

```sh
A13_ORIGINALS=/work/attach/E10-in/a13_originals node --test --test-reporter=tap tests/a13_2d.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap tests/j5_fidelity.test.mjs
CHROME_PATH=/usr/bin/chromium node --test --test-reporter=tap tests/tour_overlay_policy.test.mjs
```

A13 với originals chạy hết, 0 ENV skip. J5 được cấp đúng audit/facade_fp.json từ attach, sau đó xoá toàn bộ audit trong finally; git status --porcelain ngay sau đó rỗng. Ba TODO J5 giữ nguyên lý do:

- J5 331: the shipped facade keeps the open restaurant and striped awning — J5F: source mapping only; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then review 331 and enable this test.
- J5 533: the shipped building has applied the reviewed one-storey fingerprint — J5F: compiled floors have not applied the source fix; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then enable this test.
- J5 355: no fence crosses the hotel frontage and hospital controls remain — J5F: hotel and hospital fence unresolved; owner pipeline must reproduce base byte-for-byte, mask CAMPUS to PLAZA or cut at x=92 keeping the x=98 side, regenerate landuse/buildings/hero together, then enable this test.

Tour chạy riêng một lần với Chromium và nguyên launch args, đạt; do đó giữ CHROME_PATH và chạy thật trong A. Đây là HTML/CSS interaction, không phải game hay phép đo GPU/perf.

STRICT bỏ CHROME_PATH, A13_ORIGINALS, ba root A3, mọi root/allow-missing A12 và allow-missing A3; cwd repo, HP_TEST_STRICT=1. Mỗi file chạy riêng với preload, riêng hai Pages file không preload như suite C. So tên lỗi + dòng lỗi đầu với chính base suite của file; chỉ chuẩn hóa tên checkout /work/base thành /work/repo khi nó xuất hiện trong message.

| File STRICT | Lỗi base | Lỗi STRICT | So tên + dòng lỗi đầu | rc |
| --- | --- | --- | --- | --- |
| tests/a12_n2_split.test.mjs | 15 | 15 | MATCH | 1 |
| tests/a13_2d.test.mjs | 59 | 59 | MATCH | 1 |
| tests/a3_n1_shoes.test.mjs | 4 | 4 | MATCH | 1 |
| tests/j5_fidelity.test.mjs | 1 | 1 | MATCH | 1 |
| tests/tour_overlay_policy.test.mjs | 1 | 1 | MATCH | 1 |
| tests/char/n2_b2.test.mjs | 35 | 35 | MATCH | 1 |
| tests/net/helmet_relb_regression.test.mjs | 2 | 2 | MATCH | 1 |
| tests/net/helmet_remote_relb.test.mjs | 1 | 1 | MATCH | 1 |
| tests/net/helmet_state_relb.test.mjs | 0 | 0 | MATCH | 0 |
| tests/pages/build_pages.test.mjs | 1 | 1 | MATCH | 1 |
| tests/pages/rel1_headers.test.mjs | 1 | 1 | MATCH | 1 |

So sánh đầy đủ, mỗi dòng dưới đây là một tên lỗi và dòng lỗi đầu giống nhau ở hai phía:
**tests/a12_n2_split.test.mjs**

```text
all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits :: "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/n2/anh_trang_bien_male.glb'"
same input gives identical GLB bytes in both tiers and supplied repaints are the texture source :: "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'"
pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor :: "Cannot read properties of undefined (reading 'traverse')"
invalid outfit leaves the previously visible actor intact :: "Cannot read properties of undefined (reading 'traverse')"
both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode :: "ENOENT: no such file or directory, open '/work/attach/A12-in/src/assets/N1_Nam.glb'"
Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents :: "ENOENT: no such file or directory, open '/work/evidence/out-assets/assets/n2s/hai_dang_male.glb.gz'"
two actors share outfit resources, retain independent bones and release only after the last wearer :: "Cannot read properties of undefined (reading 'geometry')"
rig B reserves a resolved outfit before rig A releases during its base await :: "Cannot read properties of undefined (reading 'material')"
failed base acquire releases its reservation without disposing the remaining wearer :: "Cannot read properties of undefined (reading 'material')"
bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig :: "Cannot read properties of undefined (reading 'traverse')"
partial lite publication falls back atomically when its shared body has not arrived :: Expected values to be strictly equal:
a reordered garment joint palette binds by name, as required after host gltfpack :: Expected values to be strictly equal:
CPU visibility gate detects an accidentally restored covered body :: "Cannot read properties of undefined (reading 'traverse')"
the same selected outfit can be retried after a failed attachment :: The input did not match the regular expression /skeleton/. Input:
whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures :: "ENOENT: no such file or directory, open '/work/evidence/out-assets/MANIFEST.json'"
```

**tests/a13_2d.test.mjs**

```text
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_binh_giao.webp :: Command failed: git cat-file blob 2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_hien_lai.webp :: Command failed: git cat-file blob 31466c19290787a6984f75c8ca5134145d96e26b
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_loc_ho.webp :: Command failed: git cat-file blob 99369bec8ceaeece968c96d2467fe1203df23fb7
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_mai_nhac.webp :: Command failed: git cat-file blob 02a6e5f142992020dbaf90dc11b5b92c7fc6af97
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_man_ga.webp :: Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_nghiem_buu.webp :: Command failed: git cat-file blob 1419d450de3c6f65c81e23315db890b851f85f0e
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_phuc_anh.webp :: Command failed: git cat-file blob 3cd4a3dd9d80963ce80d20718833f1146199be90
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_sau_bien3.webp :: Command failed: git cat-file blob 69bd0a84003d224a218e99fc50ea3c79827a2bb1
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_thao_hoa.webp :: Command failed: git cat-file blob d452499db0e4dbbf7e1dbea24f30eda3fc47d693
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_truc_so.webp :: Command failed: git cat-file blob 73b5f97ddd26f856300fb2ebd67754aeee3e8e46
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/art/cde/D_portrait_yen_tra.webp :: Command failed: git cat-file blob f6b390a17d6430b8a67fa22006cd322e1e2e68d8
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-female.webp :: Command failed: git cat-file blob 63ee3e7c63a22e3f9c78fa0292180a91d0268301
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/entry-male.webp :: Command failed: git cat-file blob 19c0be15b11b2146259ef94b5315a566b306ce41
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-day.webp :: Command failed: git cat-file blob 75f1c30c556434af75f73549d58b09eeb2c45eaf
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/hero-night.webp :: Command failed: git cat-file blob a19f51f9b64958911654d2a681bb572ccb7d0dbe
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-day.webp :: Command failed: git cat-file blob 3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/brand/ui3-out/wall-night.webp :: Command failed: git cat-file blob 39d620724031219e42c5f5506eec17d578ea7f7a
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.png :: Command failed: git cat-file blob 4546e624e7bd87b9f188ebfea16ec942b67c5242
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-128.webp :: Command failed: git cat-file blob e2a6bf33bc8d9b8500e240b46660416fd1d98fed
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.png :: Command failed: git cat-file blob fd19ff1a10a64d8b1397206c52112bcd45311e1a
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-256.webp :: Command failed: git cat-file blob 5e97061135b008237e86c57491fecbe83a60e98b
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.png :: Command failed: git cat-file blob 98dc0150860a1ddc92945993543857bf929c51ff
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/C_map_station-64.webp :: Command failed: git cat-file blob 4892e509ee2376b35180be4a5c582a0c393c89c7
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.png :: Command failed: git cat-file blob b877341fbe803c2c9e336f5865740399bbf47e60
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-128.webp :: Command failed: git cat-file blob da0bf91c76a99d179396451f73de1fec7473e56c
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.png :: Command failed: git cat-file blob 95fcb97868950e0ad416fe7167e3241e9917a5f4
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-256.webp :: Command failed: git cat-file blob 89cb2b5a7cd3d1538bec26647f39f3ee0ee19242
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.png :: Command failed: git cat-file blob 340c50c184c893c9d29653d3cc8b8866552db340
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/achievement-64.webp :: Command failed: git cat-file blob 0a5087dd9ef363fc376b7dd4e393cc9d83411a02
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.png :: Command failed: git cat-file blob fbfb34581281ed1e5448dd6c574e5537c8782db6
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-128.webp :: Command failed: git cat-file blob 1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.png :: Command failed: git cat-file blob 720d6f854420550e2b9ba7bd8212251523ad1bc7
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-256.webp :: Command failed: git cat-file blob be3a9723f84756e4d4ddfb0d17efea73a27d1a89
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.png :: Command failed: git cat-file blob 5d3379fa8240494cc9f04fdb259104619393dbfb
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-flag-64.webp :: Command failed: git cat-file blob f70d5730217c9cbfed06b67c52200003c0507ad7
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.png :: Command failed: git cat-file blob f238bef548b9657e371983e02920d7e63a334a95
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-128.webp :: Command failed: git cat-file blob c4bd67522923705b844081cdf298c516bcdb2bd8
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.png :: Command failed: git cat-file blob e168b73b9999b6b7eafa94b22fd36c69482f0a38
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-256.webp :: Command failed: git cat-file blob 2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.png :: Command failed: git cat-file blob cb50c33d09c23fa628347ee7b167c5ac60292ce3
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-frame-64.webp :: Command failed: git cat-file blob 547b52602c9a5ea821408ef954bf5e3685218428
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.png :: Command failed: git cat-file blob a14f18d772123c2753621678ded0890a2909e63a
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-128.webp :: Command failed: git cat-file blob e67637c6dc95ef7bdde7cda71e5642dff422e0b2
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.png :: Command failed: git cat-file blob 422a7df746140cefac3b29a4ead2bf83d4057f82
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-256.webp :: Command failed: git cat-file blob 1730ec7702662d0f6a6952142efa18414a6d1bcc
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.png :: Command failed: git cat-file blob b6c8ad82a8d038af075e600e5c931cb69bf68635
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/club-shirt-64.webp :: Command failed: git cat-file blob 2672d86d4ce7e56b48d406fc2d1120c443cd54a7
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-128.webp :: Command failed: git cat-file blob 40aa4465df252c4d185fc121efa1693271b0b901
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-256.webp :: Command failed: git cat-file blob ee3a07e5e50b08a432903b184113f43708c109ba
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/map-club-64.webp :: Command failed: git cat-file blob a2b257acf663a8425d3795ee5e697531cdd0a25a
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.png :: Command failed: git cat-file blob 7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-128.webp :: Command failed: git cat-file blob baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.png :: Command failed: git cat-file blob d695ca0bac2161918c1e42c69dee530c8f2339c2
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-256.webp :: Command failed: git cat-file blob 5d9d64ffd6c6bf95dce1cd63daccc256e4eea494
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.png :: Command failed: git cat-file blob 58054095452c68edb681d7639982d0af3a1227eb
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds > assets/uikit/art/title-badge-64.webp :: Command failed: git cat-file blob 7e12bbf8863456022d79f33c72b9c297e1410b49
A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds :: 56 subtests failed
A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational :: Expected values to be strictly equal:
A13: deterministic encodes use pinned originals and reject untrusted source bytes :: Command failed: git cat-file blob 837c4eefae7538aee3bb72541b060539e8fafd2b
```

**tests/a3_n1_shoes.test.mjs**

```text
full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times :: A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.
full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times :: A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.
lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times :: A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.
lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times :: A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.
```

**tests/j5_fidelity.test.mjs**

```text
tests/j5_fidelity.test.mjs :: AssertionError [ERR_ASSERTION]: Materialize the committed audit/facade_fp.json in sparse checkouts
```

**tests/tour_overlay_policy.test.mjs**

```text
save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock :: "browserType.launch: Failed to launch chromium because executable doesn't exist at C:/Program Files/Google/Chrome/Application/chrome.exe"
```

**tests/char/n2_b2.test.mjs**

```text
B2 pinned local assets commit contains every exact full/lite blob :: Expected values to be strictly equal:
B2 protects any triangle corner strictly above .30 joint weight :: undefined
B2 repack removes dead bytes and retains strided accessor values :: undefined
B2 independent audit phuong_do male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/phuong_do_male.glb
B2 independent audit phuong_do male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/phuong_do_male.glb
B2 independent audit phuong_do female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/phuong_do_female.glb
B2 independent audit phuong_do female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/phuong_do_female.glb
B2 independent audit hai_dang male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/hai_dang_male.glb
B2 independent audit hai_dang male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/hai_dang_male.glb
B2 independent audit hai_dang female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/hai_dang_female.glb
B2 independent audit hai_dang female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/hai_dang_female.glb
B2 independent audit long_van male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/long_van_male.glb
B2 independent audit long_van male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/long_van_male.glb
B2 independent audit long_van female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/long_van_female.glb
B2 independent audit long_van female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/long_van_female.glb
B2 independent audit anh_trang_bien male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/anh_trang_bien_male.glb
B2 independent audit anh_trang_bien male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/anh_trang_bien_male.glb
B2 independent audit anh_trang_bien female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/anh_trang_bien_female.glb
B2 independent audit anh_trang_bien female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/anh_trang_bien_female.glb
B2 independent audit pho_cang male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/pho_cang_male.glb
B2 independent audit pho_cang male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/pho_cang_male.glb
B2 independent audit pho_cang female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/pho_cang_female.glb
B2 independent audit pho_cang female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/pho_cang_female.glb
B2 independent audit cong_so male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/cong_so_male.glb
B2 independent audit cong_so male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/cong_so_male.glb
B2 independent audit cong_so female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/cong_so_female.glb
B2 independent audit cong_so female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/cong_so_female.glb
B2 independent audit tet male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/tet_male.glb
B2 independent audit tet male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/tet_male.glb
B2 independent audit tet female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/tet_female.glb
B2 independent audit tet female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/tet_female.glb
B2 independent audit trung_thu male assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/trung_thu_male.glb
B2 independent audit trung_thu male assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/trung_thu_male.glb
B2 independent audit trung_thu female assets :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets/n2/trung_thu_female.glb
B2 independent audit trung_thu female assets_lite :: Missing required artifact: C:/Users/Admin/hp-world-work/char/n2_b2/assets_lite/n2/trung_thu_female.glb
```

**tests/net/helmet_relb_regression.test.mjs**

```text
shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent :: Command failed: git show 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:assets/N1_Nam.glb
shipped actor spawn timing sample (owned geometry, 30 fresh clones) :: Command failed: git show 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae:assets/N1_Nam.glb
```

**tests/net/helmet_remote_relb.test.mjs**

```text
local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset :: root 0
```

**tests/net/helmet_state_relb.test.mjs**

```text
(0 lỗi ở cả base và STRICT; test body vẫn chạy)
```

**tests/pages/build_pages.test.mjs**

```text
deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản :: CHƯA ĐĂNG NHẬP Cloudflare. Làm MỘT LẦN (chủ dự án, trên máy này):
```

**tests/pages/rel1_headers.test.mjs**

```text
REL1 real HEAD release paths each get one Cache-Control even while content refuses release :: Expected values to be strictly equal:
```

J5 STRICT là đúng một file-level failure và thông báo Materialize nguyên văn. Helmet state có 0 lỗi cả base/STRICT: body đã chạy fallback khi thiếu GLB, gate vẫn khai báo dependency đã đọc. Không coi gate đó là một lỗi product mới.

## A17

Chỉ thêm import và thay loop bằng helper + một assertion nối message; BASE và mọi pin giữ nguyên. SHA256 toàn slice const BASE (base/cuối): `3f290d79bea5e2a10a29f5d0509c61925200b442fc5f706accc0edcc437d03fd`, 10531 byte. Real a17 chạy trực tiếp đạt. Helper kiểm source synthetic nguyên vẹn, một byte khác trong region 2, và marker biến mất.

```text
js/models_kit.js region 2 ("// second" → "// third"), lines 4–5: expected sha256 b95d82c1a112e5993761b719e720bb15fb7fd5532a57fa7fc09cbcd7a683accf; actual sha256 a1b74a9ff894048655d77cf49228dd3086e6577cf424816ee70b187d80f8760c; intentional change → set `BASE.protected[2][2]` to the actual hash in `tests/a17_vehicles.test.mjs` in the SAME commit as the `js/models_kit.js` edit and say so in the report; split the region if only part of it changed; otherwise revert the edit
```

## Body không đổi và phạm vi diff

Trích git diff -w của toàn bộ gate plumbing (gồm hunk import/khai báo gate; không sửa assertion/body):
```diff
diff --git a/tests/a12_n2_split.test.mjs b/tests/a12_n2_split.test.mjs
index 60cc551..fa5777e 100644
--- a/tests/a12_n2_split.test.mjs
+++ b/tests/a12_n2_split.test.mjs
@@ -2,6 +2,7 @@ import test from 'node:test';
 import assert from 'node:assert/strict';
 import fs from 'node:fs/promises';
 import path from 'node:path';
+import { envSkip, pathHas } from './helpers/env_gate.mjs';
 import { gunzipSync } from 'node:zlib';
 await import('./net/register.mjs');
 const THREE = await import('three');
@@ -13,14 +14,24 @@ const { PAID_OUTFITS } = await import('../js/shared/roleplay.js');
 const { readModel, primitiveData, splitOutfit, sharedBody, paintedAlbedo, rasterUV, THEMES, sha256, sharp } = await import('../tools/n2_split.mjs');
 const { readGlb, writeGlb, imageBytes, replaceImages } = await import('../tools/lib/glb_io.mjs');

-// Asset acceptance is intentionally not a silent skip. Unit-only hosts can set
-// A12_ALLOW_MISSING_FIXTURES=1; that result is explicitly not asset acceptance.
+// Missing external inputs produce a named ENV skip, not a silent pass.
+// HP_TEST_STRICT=1 runs asset acceptance; A12_ALLOW_MISSING_FIXTURES=1 stays unit-only.
 const sourceRoot = process.env.A12_SOURCE_ROOT || '/work/attach/A12-in/src';
 const outputRoot = process.env.A12_OUTPUT_ROOT || '/work/evidence/out-assets';
 const liteRoot = process.env.A12_LITE_SOURCE_ROOT || path.resolve('assets_lite');
 const designRoot = process.env.A12_DESIGN_ROOT || '/work/attach/A12';
 const evidenceRoot = process.env.A12_EVIDENCE_ROOT || '/work/evidence/a12';
 const allowMissing = process.env.A12_ALLOW_MISSING_FIXTURES === '1';
+const inputPaths = {
+  source: ['A12_SOURCE_ROOT', sourceRoot],
+  output: ['A12_OUTPUT_ROOT', outputRoot],
+  lite: ['A12_LITE_SOURCE_ROOT', liteRoot],
+  design: ['A12_DESIGN_ROOT', designRoot],
+};
+const a12Gate = (...inputs) => envSkip('A12 inputs', {
+  missing: inputs.map(key => inputPaths[key]).filter(([, root]) => !pathHas(root)).map(([name, root]) => `${name} (${root})`),
+  owner: 'A12F / A20', hint: 'supply the pinned source, split output and design roots read by this case',
+});
 const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 const baseName = gender => gender === 'male' ? 'N1_Nam.glb' : 'N1_Nu.glb';
 async function output(rel) {
@@ -141,7 +152,7 @@ test('outfit-only URL respects the existing full/lite resolver', () => {
   assert.equal(n2SharedBodyURL('male', false), null, 'custom actors must retain their configured source/rig');
 });

-test('all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits', { skip: allowMissing }, async () => {
+test('all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five poses and 12 CPU depth orbits', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
   const records = [];
   const selectedThemes = process.env.A12_TEST_THEME ? THEMES.filter(k => k === process.env.A12_TEST_THEME) : THEMES;
   assert.ok(selectedThemes.length, 'Unknown A12_TEST_THEME');
@@ -222,7 +233,7 @@ test('all 32 clothing GLBs: budgets, no identity meshes/maps, all clips, five po
   await fs.writeFile(path.join(evidenceRoot, 'raster-cache.json'), JSON.stringify({ requests: depthRequests, uniqueRenders: depthCache.size, reuse: 'SHA256 of exact skinned positions, indices, region weights, labels, camera angle and dimensions' }, null, 2));
 });

-test('same input gives identical GLB bytes in both tiers and supplied repaints are the texture source', { skip: allowMissing }, async () => {
+test('same input gives identical GLB bytes in both tiers and supplied repaints are the texture source', { skip: allowMissing || a12Gate('source', 'output', 'design') }, async () => {
   for (const gender of ['male', 'female']) {
     const base = await readModel(path.join(sourceRoot, 'assets', baseName(gender))), actor = await readModel(path.join(sourceRoot, `assets/n2/hai_dang_${gender}.glb`));
     let painted;
@@ -235,7 +246,7 @@ test('same input gives identical GLB bytes in both tiers and supplied repaints a
   }
 });

-test('pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor', { skip: allowMissing }, async () => {
+test('pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 uses old actor', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   let resolve; const pending = { promise: new Promise(r => { resolve = r; }) };
   fixture({ pending }); const rig = makeN1Player(); await rig.ready;
   const root = rig.group.getObjectByName('N1_male'), original = meshes(root)[0].geometry;
@@ -254,7 +265,7 @@ test('pending outfit keeps body/mixer/hold, rapid selection is atomic, and 404 u
   assert.equal(meshes(old.group.getObjectByName('N1_male')).length, 2); old.disposeN1();
 });

-test('invalid outfit leaves the previously visible actor intact', { skip: allowMissing }, async () => {
+test('invalid outfit leaves the previously visible actor intact', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   fixture({ invalid: g => { g.json.scenes[0].extras.n2Split.boneNames[0] = 'UnknownBone'; } });
   const rig = makeN1Player(); await rig.ready; const root = rig.group.getObjectByName('N1_male'), geometry = meshes(root)[0].geometry;
   rig.setOutfit(outfit('hai_dang')); await rig.ready;
@@ -262,7 +273,7 @@ test('invalid outfit leaves the previously visible actor intact', { skip: allowM
   assert.equal(root.visible, true); assert.equal(meshes(root)[0].geometry, geometry); rig.disposeN1();
 });

-test('both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode', { skip: allowMissing }, async () => {
+test('both shared body profiles preserve every N1 geometry/skin/clip accessor and adds no second lossy image encode', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   for (const gender of ['male', 'female']) for (const lite of [false, true]) {
     const base = await readModel(path.join(sourceRoot, 'assets', baseName(gender))), bytes = await output(`${lite ? 'assets_lite' : 'assets'}/n2s/N1_body_${gender}.glb`), body = await readModel(bytes);
     const material = base.json.materials[0], albedo = base.json.textures[material.pbrMetallicRoughness.baseColorTexture.index].source, normal = base.json.textures[material.normalTexture.index].source;
@@ -278,7 +289,7 @@ test('both shared body profiles preserve every N1 geometry/skin/clip accessor an
   }
 });

-test('Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents', { skip: allowMissing }, async () => {
+test('Design repaints encode once; A12F trung_thu changes only forearms and preserves all hem accents', { skip: allowMissing || a12Gate('source', 'output', 'design') }, async () => {
   for (const key of ['hai_dang', 'phuong_do', 'trung_thu']) {
     let input = path.join(designRoot, `${key}_male/${key}_male_albedo_fixed.png`), options;
     if (key === 'trung_thu') {
@@ -304,7 +315,7 @@ test('Design repaints encode once; A12F trung_thu changes only forearms and pres
   }
 });

-test('two actors share outfit resources, retain independent bones and release only after the last wearer', { skip: allowMissing }, async () => {
+test('two actors share outfit resources, retain independent bones and release only after the last wearer', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   const requests = fixture(), a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
   a.setOutfit(outfit('hai_dang')); b.setOutfit(outfit('hai_dang')); await Promise.all([a.ready, b.ready]);
   const am = meshes(a.group).find(m => m.userData.n2Garment), bm = meshes(b.group).find(m => m.userData.n2Garment);
@@ -315,7 +326,7 @@ test('two actors share outfit resources, retain independent bones and release on
   b.disposeN1(); assert.equal(disposed, 1);
 });

-test('rig B reserves a resolved outfit before rig A releases during its base await', { skip: allowMissing }, async () => {
+test('rig B reserves a resolved outfit before rig A releases during its base await', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   fixture(); const a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
   a.setOutfit(outfit('hai_dang')); await a.ready;
   const garment = meshes(a.group).find(m => m.userData.n2Garment);
@@ -330,7 +341,7 @@ test('rig B reserves a resolved outfit before rig A releases during its base awa
   assert.equal(disposed, 0); b.disposeN1(); assert.equal(disposed, 1);
 });

-test('failed base acquire releases its reservation without disposing the remaining wearer', { skip: allowMissing }, async () => {
+test('failed base acquire releases its reservation without disposing the remaining wearer', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   const requests = fixture(), a = makeN1Player(), b = makeN1Player(); await Promise.all([a.ready, b.ready]);
   a.setOutfit(outfit('hai_dang')); await a.ready;
   const garment = meshes(a.group).find(m => m.userData.n2Garment), root = b.group.getObjectByName('N1_male');
@@ -344,7 +355,7 @@ test('failed base acquire releases its reservation without disposing the remaini
   assert.equal(disposed, 0); b.disposeN1(); assert.equal(disposed, 0); a.disposeN1(); assert.equal(disposed, 1);
 });

-test('bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig', { skip: allowMissing }, async () => {
+test('bare lite keeps legacy body; wearing and removing clothes swaps surfaces on the live rig', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
   const records = [];
   for (const gender of ['male', 'female']) {
     const requests = fixture(), rig = makeN1Player({ gender }); await rig.ready;
@@ -376,14 +387,14 @@ test('bare lite keeps legacy body; wearing and removing clothes swaps surfaces o
   await fs.mkdir(evidenceRoot, { recursive: true }); await fs.writeFile(path.join(evidenceRoot, 'lite-body-policy.json'), JSON.stringify(records, null, 2));
 });

-test('partial lite publication falls back atomically when its shared body has not arrived', { skip: allowMissing }, async () => {
+test('partial lite publication falls back atomically when its shared body has not arrived', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
   const requests = fixture({ missingBody: true }), rig = makeN1Player(); await rig.ready;
   rig.tickN1(.05, 40); await rig.ready; rig.setOutfit(outfit('hai_dang')); await rig.ready;
   assert.equal(rig.n1Status().error, null); assert.ok(requests.some(u => u.includes('assets_lite/n2/hai_dang')));
   assert.equal(meshes(rig.group).filter(m => m.userData.n2Garment).length, 0); rig.disposeN1();
 });

-test('a reordered garment joint palette binds by name, as required after host gltfpack', { skip: allowMissing }, async () => {
+test('a reordered garment joint palette binds by name, as required after host gltfpack', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   fixture({ invalid: g => {
     const j = g.json, skin = j.skins[0], n = skin.joints.length;
     skin.joints.reverse();
@@ -399,7 +410,7 @@ test('a reordered garment joint palette binds by name, as required after host gl
   assert.deepEqual([...cloth.geometry.attributes.skinIndex.array], [...primitiveData(source).attributes.JOINTS_0]); rig.disposeN1();
 });

-test('CPU visibility gate detects an accidentally restored covered body', { skip: allowMissing }, async () => {
+test('CPU visibility gate detects an accidentally restored covered body', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   fixture(); const rig = makeN1Player(); await rig.ready; rig.setOutfit(outfit('hai_dang')); await rig.ready;
   const root = rig.group.getObjectByName('N1_male'), cloth = meshes(root).find(m => m.userData.n2Garment), body = meshes(root).find(m => !m.userData.n2Garment);
   const correct = depthRender(drawItems(root, m => m === cloth), 0), masked = body.geometry;
@@ -409,7 +420,7 @@ test('CPU visibility gate detects an accidentally restored covered body', { skip
   body.geometry = masked; rig.disposeN1();
 });

-test('the same selected outfit can be retried after a failed attachment', { skip: allowMissing }, async () => {
+test('the same selected outfit can be retried after a failed attachment', { skip: allowMissing || a12Gate('source', 'output') }, async () => {
   let fail = true; fixture({ invalid: g => { if (fail) g.json.scenes[0].extras.n2Split.boneNames[0] = 'UnknownBone'; fail = false; } });
   const rig = makeN1Player(); await rig.ready; const root = rig.group.getObjectByName('N1_male');
   rig.setOutfit(outfit('hai_dang')); await rig.ready; assert.match(rig.n1Status().error, /skeleton/);
@@ -417,7 +428,7 @@ test('the same selected outfit can be retried after a failed attachment', { skip
   assert.equal(rig.group.getObjectByName('N1_male'), root); assert.equal(meshes(root).filter(m => m.userData.n2Garment).length, 1); rig.disposeN1();
 });

-test('whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures', { skip: allowMissing }, async () => {
+test('whole worn actor stays below 64 MiB at TIER 2, including retained base buffers and grip textures', { skip: allowMissing || a12Gate('source', 'output', 'lite') }, async () => {
   const manifest = JSON.parse(await fs.readFile(path.join(outputRoot, 'MANIFEST.json'))), records = [];
   for (const gender of ['male', 'female']) for (const lite of [false, true]) {
     fixture(); const rig = makeN1Player({ gender }); await rig.ready;
diff --git a/tests/a13_2d.test.mjs b/tests/a13_2d.test.mjs
index fb9bc82..3c939e6 100644
--- a/tests/a13_2d.test.mjs
+++ b/tests/a13_2d.test.mjs
@@ -3,11 +3,16 @@ import assert from 'node:assert/strict';
 import fs from 'node:fs';
 import path from 'node:path';
 import vm from 'node:vm';
+import { envSkip, gitHas } from './helpers/env_gate.mjs';
 import { ORIGINALS, VARIANTS, FIXED_FILES, OPERA_SHA256, ROOT, original, sharp, compare, psnr, ssim, lab, paletteDelta, hash, pwaCheck, encode, downscaleOriginal } from '../tools/recompress_2d.mjs';

 const read = file => fs.readFileSync(path.join(ROOT, file));
 const qualityRows = [];
 const finite = n => Number.isFinite(n) ? n.toFixed(5) : '∞';
+const originalsGate = rows => envSkip('A13 originals', {
+  missing: rows.filter(row => !process.env.A13_ORIGINALS && !gitHas(row.blob)).map(row => `Git blob ${row.blob} (${row.source || row.file})`),
+  owner: 'A13F', hint: 'set A13_ORIGINALS to the pinned original tree or restore the Git blobs',
+});

 test('A13: metric sanity: identity, known MSE, local structure, CIELAB reference colours', () => {
   const a=Buffer.alloc(16*16*3,100),b=Buffer.alloc(a.length,102);
@@ -22,7 +27,7 @@ test('A13: metric sanity: identity, known MSE, local structure, CIELAB reference
 test('A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night backgrounds', async t => {
   for(const row of [...ORIGINALS,...VARIANTS]) {
     if(row.file.endsWith('.ico'))continue;
-    await t.test(row.file,async()=>{
+    await t.test(row.file,{skip:originalsGate([row])},async()=>{
       let before=original(row);
       if(row.source)before=await downscaleOriginal(row);
       const after=read(row.file),meta=await sharp(after).metadata();
@@ -35,7 +40,7 @@ test('A13: dimensions, sRGB, RGB PSNR >=38 and Gaussian SSIM >=.97 on day/night
   }
 });

-test('A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational', () => {
+test('A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informational', {skip:originalsGate([...ORIGINALS,...VARIANTS].filter(row=>!row.file.endsWith('.ico')))}, () => {
   const rows=[...qualityRows];const ico=ORIGINALS.find(r=>r.file.endsWith('.ico'));
   rows.push({file:ico.file,before:ico.bytes,after:read(ico.file).length,psnr:'n/a',ssim:'n/a'});
   for(const file of FIXED_FILES)rows.push({file,before:read(file).length,after:read(file).length,psnr:'∞ (unchanged)',ssim:'1'});
@@ -56,7 +61,7 @@ test('A13F: desktop and phone each fit 2,400,000 bytes; on-disk total is informa
   assert.equal(qualityRows.length,ORIGINALS.length+VARIANTS.length-1);
 });

-test('A13: logo colours remain within delta E 2; ICO frames match PNGs; Opera is byte-identical', async()=>{
+test('A13: logo colours remain within delta E 2; ICO frames match PNGs; Opera is byte-identical', {skip:originalsGate(ORIGINALS.filter(row=>row.file.startsWith('assets/brand/')&&row.file.endsWith('.png')))}, async()=>{
   for(const row of ORIGINALS.filter(r=>r.file.startsWith('assets/brand/')&&r.file.endsWith('.png'))){
     const delta=await paletteDelta(original(row),read(row.file));assert.ok(delta.pixels>0);assert.ok(delta.max<2,`${row.file}: delta E ${delta.max}`);
   }
@@ -69,7 +74,7 @@ test('A13: manifest icons decode with declared sizes and opaque maskable safe ci
   const rows=await pwaCheck();assert.equal(rows.length,4);assert.equal(rows.filter(r=>r.purpose==='maskable').length,2);console.table(rows);
 });

-test('A13: deterministic encodes use pinned originals and reject untrusted source bytes',async()=>{
+test('A13: deterministic encodes use pinned originals and reject untrusted source bytes',{skip:originalsGate(ORIGINALS.filter(row=>row.file.includes('D_portrait_man_ga')))},async()=>{
   const row=ORIGINALS.find(r=>r.file.includes('D_portrait_man_ga'));
   const a=await encode(row,original(row)),b=await encode(row,original(row));assert.deepEqual(a.buffer,b.buffer);assert.deepEqual(a.buffer,read(row.file));
   assert.throws(()=>original({...row,sha256:'0'.repeat(64)}),/SHA-256 mismatch/);
diff --git a/tests/a3_n1_shoes.test.mjs b/tests/a3_n1_shoes.test.mjs
index 09bc030..f372b34 100644
--- a/tests/a3_n1_shoes.test.mjs
+++ b/tests/a3_n1_shoes.test.mjs
@@ -4,6 +4,7 @@ import fs from 'node:fs';
 import path from 'node:path';
 import { register } from 'node:module';
 import { createHash } from 'node:crypto';
+import { envSkip } from './helpers/env_gate.mjs';
 import { readGLB, writeGLB, replaceImages, imageBytes, viewBytes, footUV, stripeEvidence } from '../tools/lib/glb_io_a3.mjs';

 const repo = path.resolve(import.meta.dirname, '..');
@@ -144,7 +145,10 @@ async function animationScene(glb) {
 for (const tier of ['full','lite']) for (const gender of ['Nam','Nu']) {
   const name = `N1_${gender}`, assetDir = tier === 'full' ? 'assets' : 'assets_lite';
   test(`${tier}/${name}: design, bytes, masks, normals, size, deterministic export and 5 animation times`,
-    { skip: allowMissing && !configured ? 'Unit-only run, NOT A3 acceptance; configure all A3_*_ROOT variables' : false }, async t => {
+    { skip: (allowMissing && !configured ? 'Unit-only run, NOT A3 acceptance; configure all A3_*_ROOT variables' : false) || envSkip('A3 roots', {
+      missing: ['A3_DESIGN_ROOT', 'A3_SOURCE_ROOT', 'A3_LITE_SOURCE_ROOT'].filter(name => !process.env[name]),
+      owner: 'A3', hint: 'configure the three pinned A3 input roots; see docs/A3_REPORT.md',
+    }) }, async t => {
     assert.ok(configured, 'A3 acceptance requires A3_DESIGN_ROOT, A3_SOURCE_ROOT, A3_LITE_SOURCE_ROOT; see docs/A3_REPORT.md. A3_ALLOW_MISSING_FIXTURES=1 is unit-only, not acceptance.');
     assert.ok(fs.existsSync(path.join(designRoot,'MANIFEST.md')), 'A3_DESIGN_ROOT must contain MANIFEST.md');
     // Keep the geometry/omitted-mask regressions runnable without Sharp. The
diff --git a/tests/char/n2_b2.test.mjs b/tests/char/n2_b2.test.mjs
index 07aaa34..40d0aa3 100644
--- a/tests/char/n2_b2.test.mjs
+++ b/tests/char/n2_b2.test.mjs
@@ -3,10 +3,15 @@ import assert from 'node:assert/strict';
 import { spawnSync } from 'node:child_process';
 import { existsSync, readFileSync } from 'node:fs';
 import { fileURLToPath } from 'node:url';
+import { envSkip, gitHas, cmdHas } from '../helpers/env_gate.mjs';

 const script = fileURLToPath(new URL('../../tools/char/n2/b2_build.py', import.meta.url));
 const root = 'C:/Users/Admin/hp-world-work/char';
 const catalog = JSON.parse(readFileSync(new URL('../../tools/char/n2/wardrobe.json', import.meta.url)));
+const b2Gate = ({ local = false, python = false, git = false } = {}) => envSkip('N2 B2 inputs', {
+  missing: [...(local && !existsSync(root) ? [root] : []), ...(python && !cmdHas('python') ? ['python'] : []), ...(git && !gitHas(catalog.asset_commit) ? [`Git commit ${catalog.asset_commit}`] : [])],
+  owner: 'N2 B2', hint: 'restore the character build root and pinned assets commit; provide python with numpy and Pillow for Python cases',
+});
 test('B2 catalog keeps stable cosmetic IDs and leaves N3 economy unassigned', () => {
   assert.equal(catalog.method, 'B');
   assert.equal(catalog.production_enabled, false);
@@ -29,7 +34,7 @@ test('B2 catalog keeps stable cosmetic IDs and leaves N3 economy unassigned', ()
     }
   }
 });
-test('B2 pinned local assets commit contains every exact full/lite blob', () => {
+test('B2 pinned local assets commit contains every exact full/lite blob', { skip: b2Gate({ local: true, git: true }) }, () => {
   assert.match(catalog.asset_commit, /^[0-9a-f]{40}$/);
   for (const item of catalog.outfits) for (const variant of Object.values(item.variants)) for (const name of Object.values(variant)) {
     const expected = spawnSync('git', ['hash-object', `${root}/n2_b2/${name}`], {encoding:'utf8'});
@@ -45,7 +50,7 @@ function python(args) {
   return r.stdout;
 }

-test('B2 protects any triangle corner strictly above .30 joint weight', () => {
+test('B2 protects any triangle corner strictly above .30 joint weight', { skip: b2Gate({ python: true }) }, () => {
   python(['-c', `
 import sys
 sys.path.insert(0, ${JSON.stringify(script.replace(/\\/g, '/').replace(/\/b2_build.py$/, ''))})
@@ -57,7 +62,7 @@ assert mask.tolist()==[False,True,True], mask
 `]);
 });

-test('B2 repack removes dead bytes and retains strided accessor values', () => {
+test('B2 repack removes dead bytes and retains strided accessor values', { skip: b2Gate({ python: true }) }, () => {
   python(['-c', `
 import sys
 sys.path.insert(0, ${JSON.stringify(script.replace(/\\/g, '/').replace(/\/b2_build.py$/, ''))})
@@ -81,7 +86,7 @@ for (const outfit of ['phuong_do', 'hai_dang', 'long_van', 'anh_trang_bien', 'ph
   for (const sex of ['male', 'female']) {
     for (const [tier, lite] of [['assets', false], ['assets_lite', true]]) {
       const output = `${root}/n2_b2/${tier}/n2/${outfit}_${sex}.glb`;
-      test(`B2 independent audit ${outfit} ${sex} ${tier}`, () => {
+      test(`B2 independent audit ${outfit} ${sex} ${tier}`, { skip: b2Gate({ local: true, python: true }) }, () => {
         assert.ok(existsSync(output), `Missing required artifact: ${output}`);
         const result = JSON.parse(python([script, '--audit', `${root}/n2/${sex}_N1.glb`, output, ...(lite ? ['--lite'] : [])]));
         assert.equal(result.clips.length, 10);
diff --git a/tests/j5_fidelity.test.mjs b/tests/j5_fidelity.test.mjs
index 005e7ba..badab53 100644
--- a/tests/j5_fidelity.test.mjs
+++ b/tests/j5_fidelity.test.mjs
@@ -6,17 +6,19 @@ import { loadFacadeFP, mapFacadeFP, makeCaster } from '../tools/gen_facade_fp.mj
 import { plantStreetTrees } from '../js/trees.js';
 import { ROADS_DT } from '../js/mapdata.js';
 import * as parcels from '../js/parcels.js';
+import { envSkip } from './helpers/env_gate.mjs';

 const FP = loadFacadeFP();
-assert.ok(FP, 'Materialize the committed audit/facade_fp.json in sparse checkouts');
-const C = Object.fromEntries(FP.cols.map((k, i) => [k, i]));
+const missingFP = envSkip('J5 facade fingerprints', { missing: FP === null ? ['audit/facade_fp.json'] : [], owner: 'J5F / ASSET1', hint: 'materialize the committed facade fingerprint input in the sparse checkout' });
+if (!missingFP) assert.ok(FP, 'Materialize the committed audit/facade_fp.json in sparse checkouts');
+const C = missingFP ? null : Object.fromEntries(FP.cols.map((k, i) => [k, i]));
 const D = decodeRB(RB_B64), polys = [];
 for (let b = 0; b < D.nB; b++) {
   const p = [];
   for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) p.push([D.x[v], D.z[v]]);
   polys.push(p);
 }
-const mapped = mapFacadeFP(polys, FP).fp, caster = makeCaster(polys);
+const mapped = missingFP ? null : mapFacadeFP(polys, FP).fp, caster = missingFP ? null : makeCaster(polys);
 function inView(pano, heading, screenX) {
   const [, x, z] = FP.panos.find(p => p[0] === pano);
   const a = heading * Math.PI / 180 + Math.atan((screenX - 0.5) * 2 * Math.tan(FP.halfFov * Math.PI / 180));
@@ -25,7 +27,7 @@ function inView(pano, heading, screenX) {
   return { bi: hit.bi, fp: mapped.get(hit.bi), distance: hit.t };
 }

-test('J5 331: both views hit the restaurant, without changing its neighbours', () => {
+test('J5 331: both views hit the restaurant, without changing its neighbours', { skip: missingFP }, () => {
   const east = inView('pano_331', 90, 0.83), south = inView('pano_331', 180, 0.17);
   assert.equal(east.bi, south.bi, 'two views of the same corner restaurant');
   assert.ok(east.distance < 8 && south.distance < 8, 'test the foreground building');
@@ -42,6 +44,7 @@ test('J5 331: both views hit the restaurant, without changing its neighbours', (
 });

 test('J5 331: the shipped facade keeps the open restaurant and striped awning', {
+  skip: missingFP,
   todo: 'J5F: source mapping only; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then review 331 and enable this test.',
 }, () => {
   const { bi } = inView('pano_331', 90, 0.83), i = D.fpE[bi];
@@ -50,7 +53,7 @@ test('J5 331: the shipped facade keeps the open restaurant and striped awning',
   assert.equal(D.fp.awning[i], FP.enums.awning.indexOf('tarp_stripe'));
 });

-test('J5 533: the camera-facing footprint maps to one tall ground storey', () => {
+test('J5 533: the camera-facing footprint maps to one tall ground storey', { skip: missingFP }, () => {
   const view = inView('pano_533', 180, 0.7);
   assert.ok(view.distance < 20, 'test the near wall, not the distant apartment');
   assert.equal(view.fp.floors, 1);
@@ -69,6 +72,7 @@ test('J5 533: the camera-facing footprint maps to one tall ground storey', () =>
 });

 test('J5 533: the shipped building has applied the reviewed one-storey fingerprint', {
+  skip: missingFP,
   todo: 'J5F: compiled floors have not applied the source fix; owner pipeline must reproduce base byte-for-byte, regenerate buildings + hero together, then enable this test.',
 }, () => {
   const view = inView('pano_533', 180, 0.7);
@@ -76,7 +80,7 @@ test('J5 533: the shipped building has applied the reviewed one-storey fingerpri
   assert.equal(heightOf(D.floors[view.bi]), heightOf(view.fp.floors));
 });

-test('J5 320: no more than two nearby tree sites; every control keeps its base count', () => {
+test('J5 320: no more than two nearby tree sites; every control keeps its base count', { skip: missingFP }, () => {
   const planted = [];
   plantStreetTrees({
     ROADS_DT, R: 1600, landH: 2,
@@ -99,6 +103,7 @@ test('J5 320: no more than two nearby tree sites; every control keeps its base c
 });

 test('J5 355: no fence crosses the hotel frontage and hospital controls remain', {
+  skip: missingFP,
   todo: 'J5F: hotel and hospital fence unresolved; owner pipeline must reproduce base byte-for-byte, mask CAMPUS to PLAZA or cut at x=92 keeping the x=98 side, regenerate landuse/buildings/hero together, then enable this test.',
 }, () => {
   const hotel = { x0: 45, x1: 92, z0: -286, z1: -249 };
diff --git a/tests/net/helmet_relb_regression.test.mjs b/tests/net/helmet_relb_regression.test.mjs
index bbce54c..2f7a2c7 100644
--- a/tests/net/helmet_relb_regression.test.mjs
+++ b/tests/net/helmet_relb_regression.test.mjs
@@ -1,11 +1,13 @@
 import test from 'node:test';
 import assert from 'node:assert/strict';
 import * as THREE from 'three';
-import {shippedActor} from './helmet_relb_fixture.mjs';
+import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
+import {envSkip,gitHas} from '../helpers/env_gate.mjs';
 import {attachHelmet} from '../../js/helmet.js';
 import {makeHumanoid} from '../../js/character.js';

-test('shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent',async t=>{
+const missingActor=envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'});
+test('shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent',{skip:missingActor},async t=>{
   const {actor,head}=await shippedActor(),meshes=[];actor.traverse(m=>{if(m.isSkinnedMesh)meshes.push({m,g:m.geometry});});
   const h=attachHelmet(actor,head);h.syncAttributes();h.set({mounted:true,type:'bike'});let moved=0,vertices=0;
   for(const {m,g} of meshes){
@@ -55,7 +57,7 @@ test('in-game reduced motion immediately presents helmet at scale 1',t=>{
   assert.equal(h.mesh.scale.x,1);h.mesh.onBeforeRender();assert.equal(h.mesh.scale.x,1);h.dispose();
 });

-test('shipped actor spawn timing sample (owned geometry, 30 fresh clones)',async t=>{
+test('shipped actor spawn timing sample (owned geometry, 30 fresh clones)',{skip:missingActor},async t=>{
   const times=[];
   for(let i=0;i<30;i++){
     const {actor,head}=await shippedActor();actor.traverse(m=>{if(m.isSkinnedMesh)m.geometry=m.geometry.clone();});
diff --git a/tests/net/helmet_remote_relb.test.mjs b/tests/net/helmet_remote_relb.test.mjs
index c7ea5e1..21ac40f 100644
--- a/tests/net/helmet_remote_relb.test.mjs
+++ b/tests/net/helmet_remote_relb.test.mjs
@@ -2,13 +2,14 @@ import test from 'node:test';
 import assert from 'node:assert/strict';
 import * as THREE from 'three';
 import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
-import {shippedActor} from './helmet_relb_fixture.mjs';
+import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
+import {envSkip,gitHas} from '../helpers/env_gate.mjs';
 import {configureN1Assets} from '../../js/n1_assets.js';
 import {createRemoteAvatars} from '../../js/net/remote_avatars.js';
 import {MODE} from '../../js/shared/constants.js';
 import {SEAT_POS} from '../../js/vehseats.js';

-test('local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset',async t=>{
+test('local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset',{skip:envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'})},async t=>{
   const original=GLTFLoader.prototype.loadAsync;
   GLTFLoader.prototype.loadAsync=async()=>({scene:(await shippedActor()).actor,animations:[]});t.after(()=>GLTFLoader.prototype.loadAsync=original);
   configureN1Assets({male:'relb-remote',female:'relb-remote-f'},s=>s,s=>s);
diff --git a/tests/net/helmet_state_relb.test.mjs b/tests/net/helmet_state_relb.test.mjs
index a19c941..dae8a10 100644
--- a/tests/net/helmet_state_relb.test.mjs
+++ b/tests/net/helmet_state_relb.test.mjs
@@ -2,7 +2,8 @@ import test from 'node:test';
 import assert from 'node:assert/strict';
 import * as THREE from 'three';
 import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
-import {shippedActor} from './helmet_relb_fixture.mjs';
+import {shippedActor,shippedActorSpec} from './helmet_relb_fixture.mjs';
+import {envSkip,gitHas} from '../helpers/env_gate.mjs';
 import {makeHumanoid} from '../../js/character.js';
 import {makeN1Player} from '../../js/n1_character.js';
 import {configureN1Assets} from '../../js/n1_assets.js';
@@ -16,7 +17,7 @@ test('procedural ride reuses one helmet state and only dispatches semantic chang
   assert.equal(states.length,4);assert.ok(states.every(s=>s===state));rig.disposeHelmet();
 });

-test('N1 stable ride/tick does not resubmit helmet state; profile and fallback still update',async t=>{
+test('N1 stable ride/tick does not resubmit helmet state; profile and fallback still update',{skip:envSkip('RELB shipped actor',{missing:gitHas(shippedActorSpec)?[]:[shippedActorSpec],owner:'RELB',hint:'restore the pinned assets-storage object for the shipped actor'})},async t=>{
   const original=GLTFLoader.prototype.loadAsync;
   GLTFLoader.prototype.loadAsync=async()=>({scene:(await shippedActor()).actor,animations:[]});
   t.after(()=>GLTFLoader.prototype.loadAsync=original);
diff --git a/tests/pages/build_pages.test.mjs b/tests/pages/build_pages.test.mjs
index 0f194a3..7a663f7 100644
--- a/tests/pages/build_pages.test.mjs
+++ b/tests/pages/build_pages.test.mjs
@@ -11,6 +11,7 @@ import { fileURLToPath } from 'node:url';
 import { createHash } from 'node:crypto';
 import { globToRegExp, compileRules, denyReason, selectFiles, checkOutput, checkRefs, planBuild, buildPages, makeHeaders } from '../../tools/build_pages.mjs';
 import { parseIpRemoved, parseAssetsSha } from '../../tools/asset_urls.mjs';
+import { envSkip, gitHas } from '../helpers/env_gate.mjs';

 const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
 const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pages_manifest.json'), 'utf8'));
@@ -445,7 +446,10 @@ test('kế hoạch dựng với manifest cho phép audit/** → có lỗi, build
   assert.ok(p.errors.some((e) => /^audit\/.*bị CẤM/.test(e)));
 });

-test('deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản', (t) => {
+test('deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản', { skip: envSkip('REL1 deploy inputs', {
+  missing: [parseAssetsSha(assetsJs), JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8')).storageSha].filter(sha => !gitHas(sha + '^{commit}')).map(sha => `Git storage commit ${sha}`),
+  owner: 'REL1', hint: 'restore pinned game and audio storage commits; the login check uses stub_wrangler, not a Cloudflare account',
+}) }, (t) => {
   // Parallel worktrees must not build into the shared production-default pages/dist.tmp.
   const tmpRoot = path.resolve(os.tmpdir());
   const dir = fs.mkdtempSync(path.join(tmpRoot, 'hp-deploy-test-'));
diff --git a/tests/pages/rel1_headers.test.mjs b/tests/pages/rel1_headers.test.mjs
index b9500c0..171981f 100644
--- a/tests/pages/rel1_headers.test.mjs
+++ b/tests/pages/rel1_headers.test.mjs
@@ -7,6 +7,7 @@ import { execFileSync } from 'node:child_process';
 import { createHash } from 'node:crypto';
 import { fileURLToPath } from 'node:url';
 import { makeHeaders, effectiveHeaders, releaseHeaderErrors, planBuild, buildPages } from '../../tools/build_pages.mjs';
+import { envSkip, gitHas } from '../helpers/env_gate.mjs';

 const ROOT = fileURLToPath(new URL('../..', import.meta.url));
 const REVALIDATE = 'public, max-age=0, must-revalidate';
@@ -35,7 +36,10 @@ test('REL1 file-derived headers cover the fixture once and preserve all non-asse
   assert.doesNotMatch(makeHeaders(), /immutable/);
 });

-test('REL1 real HEAD release paths each get one Cache-Control even while content refuses release', () => {
+test('REL1 real HEAD release paths each get one Cache-Control even while content refuses release', { skip: envSkip('REL1 audio storage', {
+  missing: [JSON.parse(fs.readFileSync(path.join(ROOT, 'content/audio/manifest.json'), 'utf8')).storageSha].filter(sha => !gitHas(sha + '^{commit}')).map(sha => `Git audio storage commit ${sha}`),
+  owner: 'REL1', hint: 'restore the audio manifest storageSha object; keep the catalog-count assertions for E11',
+}) }, () => {
   const p = planBuild({ repo: ROOT });
   const text = p.plan.find(e => e.path === '_headers').content;
   const audio = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${p.sha}:content/audio/manifest.json`], { encoding: 'utf8' }));
diff --git a/tests/tour_overlay_policy.test.mjs b/tests/tour_overlay_policy.test.mjs
index 6017578..a360c4d 100644
--- a/tests/tour_overlay_policy.test.mjs
+++ b/tests/tour_overlay_policy.test.mjs
@@ -2,10 +2,12 @@ import {test} from 'node:test';
 import assert from 'node:assert/strict';
 import {PW_URL} from '../tools/qa/pw.mjs';
 import {SAVE_REMINDER_SELECTOR} from '../tools/qa/tour_overlay_policy.mjs';
-test('save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock',async()=>{
+import {envSkip,pathHas} from './helpers/env_gate.mjs';
+const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
+test('save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock',{skip:envSkip('F-TOUR browser',{missing:pathHas(chrome)?[]:[chrome],owner:'F-TOUR',hint:'node tools/qa/gpulock.mjs run -- node --test --test-concurrency=1 tests/tour_overlay_policy.test.mjs'})},async()=>{
  const {chromium}=await import(PW_URL);
  // Pure HTML/CSS interaction regression: GPU and WebGL explicitly disabled.
- const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-webgl','--disable-software-rasterizer']});
+ const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-webgl','--disable-software-rasterizer']});
  try{
   const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
   await p.setContent(`<style>.pc-save{position:fixed;inset:0;z-index:2;background:white}[data-tutorial-ride]{position:fixed;inset:0;z-index:9;background:cyan}</style><button id="continue">Continue</button><div class="pc-save"><button id="later" onclick="this.parentElement.hidden=true">Later</button></div><section data-tutorial-ride="active"><button id="endRide" onclick="this.parentElement.remove()">End ride</button></section>`);
```

Riêng A17:
```diff
diff --git a/tests/a17_vehicles.test.mjs b/tests/a17_vehicles.test.mjs
index 4a0d730..55063b5 100644
--- a/tests/a17_vehicles.test.mjs
+++ b/tests/a17_vehicles.test.mjs
@@ -5,6 +5,7 @@ import assert from 'node:assert/strict';
 import { register } from 'node:module';
 import { readFileSync } from 'node:fs';
 import { createHash } from 'node:crypto';
+import { checkPinnedRegions } from './helpers/pin_regions.mjs';
 register('./net/loader.mjs', import.meta.url);
 const M = await import('../js/models_kit.js');
 const THREE = await import('../lib/three.module.js');
@@ -174,11 +175,8 @@ test('A17 all rider contacts preserve base outputs through steering and passenge
 });
 test('A17 shared kit, poses, far LODs and material/shader code are untouched', () => {
   const src = readFileSync(new URL('../js/models_kit.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
-  for (const [from, to, expected] of BASE.protected) {
-    const a = from ? src.indexOf(from) : 0, b = to ? src.indexOf(to, a) : src.length;
-    assert.ok(a >= 0 && b > a);
-    assert.equal(createHash('sha256').update(src.slice(a, b)).digest('hex'), expected, from || 'shared kit');
-  }
+  const failures = checkPinnedRegions(src, BASE.protected, { file: 'js/models_kit.js' });
+  assert.equal(failures.length, 0, failures.map(failure => failure.message).join('\n'));
   assert.ok(M.kitMaterial({ std: true }).isMeshStandardMaterial);
   assert.ok(M.kitMaterial({ std: false }).isMeshLambertMaterial);
 });
```

Thay đổi chỉ trong tests/**, docs/E10_REPORT.md và một phần append KNOWLEDGE.md. Không đổi denylist, source game, generator, asset, .git configuration/hook hay symlink trong patch. `scope_check.json`, `frozen_hashes.json`, `a17_base_hash.json` và `fixture_verification.json` giữ chứng cứ. Các commit đều tiếng Việt, có đúng Co-Authored-By được giao; không amend/rewrite/push.

## Lệnh host cho Claude

Trước tiên bỏ HP_TEST_STRICT và các allow-missing unit-only A3/A12, chạy ba suite ở trên (quoted globs cho Node 24/Windows). PowerShell:
```powershell
Remove-Item Env:HP_TEST_STRICT,Env:A3_ALLOW_MISSING_FIXTURES,Env:A12_ALLOW_MISSING_FIXTURES -ErrorAction SilentlyContinue
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap "tests/*.test.mjs" "tests/ds/*.test.mjs" "tests/char/*.test.mjs"
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap "tests/net/*.test.mjs"
node --test --test-concurrency=1 --test-reporter=tap "tests/pages/*.test.mjs" "tests/v2/*.test.mjs" "tests/ai/*.test.mjs" "tests/talent/**/*.test.mjs"
```

Sau đó cấp đầu vào thật, không tạo thư mục rỗng để qua gate: E10-in/a13_originals đã kiểm 68 hash; E10-in/audit/facade_fp.json (hoặc blob audit đã commit); A3 roots theo docs/A3_REPORT.md; A12 source/design/lite và raw split output có MANIFEST theo docs/A12_REPORT.md/A20. E10_INPUTS, A12_INPUTS, A12_RAW_OUTPUT và A12_LITE_SOURCE dưới đây là đường dẫn thật do Claude ánh xạ từ gói/job tương ứng, không phải giá trị mặc định giả. Dùng đủ bộ A12, không đặt A12_TEST_THEME. Host phải có python + numpy/Pillow cho B2 và character root cố định trong test; restore các storage commit game/audio và catalog.asset_commit trước khi chạy STRICT.
```powershell
$env:HP_TEST_STRICT = '1'
$env:A13_ORIGINALS = Join-Path $E10_INPUTS 'a13_originals'
$env:A3_DESIGN_ROOT = 'C:/Users/Admin/hp-world-work/design/asset-fix/A3'
$env:A3_SOURCE_ROOT = 'C:/Users/Admin/hp-world-work/design/asset-fix/A3-source-6fc748d0'
$env:A3_LITE_SOURCE_ROOT = $env:A3_SOURCE_ROOT
$env:A3_OUTPUT_ROOT = (Get-Location).Path
$env:A12_SOURCE_ROOT = Join-Path $A12_INPUTS 'src'
$env:A12_DESIGN_ROOT = $A12_DESIGN_INPUT
$env:A12_OUTPUT_ROOT = $A12_RAW_OUTPUT
$env:A12_LITE_SOURCE_ROOT = $A12_LITE_SOURCE
New-Item -ItemType Directory -Force audit | Out-Null
Copy-Item (Join-Path $E10_INPUTS 'audit/facade_fp.json') audit/facade_fp.json
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/a13_2d.test.mjs tests/a12_n2_split.test.mjs tests/a3_n1_shoes.test.mjs tests/j5_fidelity.test.mjs tests/char/n2_b2.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/net/helmet_relb_regression.test.mjs tests/net/helmet_remote_relb.test.mjs tests/net/helmet_state_relb.test.mjs
node --test --test-concurrency=1 --test-reporter=tap tests/pages/build_pages.test.mjs tests/pages/rel1_headers.test.mjs
node tools/qa/gpulock.mjs run -- node --test --test-concurrency=1 tests/tour_overlay_policy.test.mjs
Remove-Item Env:HP_TEST_STRICT -ErrorAction SilentlyContinue
```

Host fixtures optional Git cross-check: b5304f07, 4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481, f61725749d67c352b62bc02e674064be9f69eaac. RELB/game storage cần 6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae; audio storage cần 2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e. Claude kiểm nửa xanh với đầu vào A3/A12/RELB/B2 trên host khi nhập; hộp chỉ chứng minh có-input A13/J5 và STRICT không-input trở lại đúng lỗi gốc.

## Còn mở

Không còn lỗi Node, cancelled, FLAKE hay PRODUCT TODO mới trong phạm vi E10. Những bất đồng có sẵn vẫn nguyên trạng:

- Suite A: facade texture memory acceptance: actual runtime TIER 2-3 must fit 22 MiB — A16a2: cần js/citygen.js (ngoài allowlist A16a); xem phaseD/jobs/A16a-FOLLOWUP.md
- Suite B: E3 b7: non-adjacent two-way bodies clear outside control discs — 555cd3d/c4fc8df reverted: max 581.95 -> 715.75 s
- Suite B: E3 b9: non-adjacent two-way bodies clear outside control discs — ad451f3 reverted: episodes 300 -> 353
- Suite B: E3 b9: no sub-5 m connector between parallel two-way roads — ad451f3 reverted: episodes 300 -> 353
- Suite B: E3 b7: the two eastern corridor mouths share one junction node — 555cd3d/c4fc8df reverted: 492 changed primitives beyond radius 1550 m
- Suite B: E3 ref 42: authored local stop is 140.21 m — 3051ad8 reverted after the E3 floor probe
- Suite B: E3 ref 42: one painted four-vertex stripe agrees with the authored stop — 3051ad8 reverted after the E3 floor probe
- Skip PRODUCT cũ, tệp F5 đóng băng: cleanQuanName: homoglyph brands and profanity bypass the filter — disagrees with code: Unicode homoglyph names bypass the rejection filters — owner: owner decision
- Skip PRODUCT cũ, tệp F5 đóng băng: play: a non-finite timestamp must not poison a timed clock — disagrees with code: NaN move time poisons clock and at, preventing timeout — owner: owner decision
- Ba TODO J5 khi fingerprint có mặt đã liệt kê ở trên; owner J5F / ASSET1.
- ui3_icons optional design silent return giữ như base; nguồn thật thuộc UI3/design.
- REL1: stderr base deploy còn có release-content refusal cho một khóa v2; sau khi cấp đủ storage, host phải phân biệt blocker product với input thiếu. E10 không đổi code v2 hay ngưỡng/assertion REL1; E11 sở hữu thay đổi số 211 khi catalog đổi.
- Claude chạy STRICT với đầu vào thật A3/A12/RELB/B2 và storage history trên host; đây là nửa nghiệm thu host đã giao, không được suy từ các ENV skip ở hộp.

STATUS: GO
