# A1 — dọn bản phát hành và guard bản quyền

Lượt đầu 01/11/2026 dùng snapshot `ef3aa82649504b9a79b825d0d1e04abff175ae41` của tonghop `3df64070`. Lượt nối 03/11/2026 được cấp một commit gộp `d1de856dccff0f740b80277c110376911f2a585c`, đã có ba bước A1. Các object `3df64070`, `7c873275`, `6149d14f`, `ef3aa826`, `ASSETS_SHA 6fc748d0`, checkout `/work/a1-base` và toàn bộ evidence lượt trước **không được mang sang**. `git log --stat 3df64070..HEAD` không thể chạy; bằng chứng là `a1/continuation-environment.json`. Không sửa lại cleanup đã hoàn tất; không push/deploy.

## Thay đổi

- `tools/release_ban.json`, `tools/asset_urls.mjs`: 13 ID cấm lưu bền + IP_REMOVED + 6 LM_REPLACES, parser văn bản, pending không cấm `flowerbed_a`.
- `tools/build_pages.mjs`: chỉ lấy `releaseGlbUrls`, kiểm lại toàn bộ kế hoạch kể cả GLB do manifest chèn; các literal LM cũ được miễn kiểm thiếu asset theo đúng danh sách cấm. Metadata build ghi `skippedRelease`.
- Lượt nối bịt nhánh kho tối giản thiếu cả policy lẫn registry: dùng policy/registry từ commit của checkout chứa công cụ, không bỏ guard. Test chèn lite part bị cấm bắt được lỗi trước sửa và đạt sau sửa. CLI in cả ID cấm và LM_REPLACES đã loại.
- `tools/check_assets.mjs --release [--out <dist>]`: quét cây dist thực, cấm cả lite/partN trước khi kiểm kho. Chế độ thường vẫn kiểm tất cả GLB full/lite tại pin, in lý do không phát hành.
- `tests/a1_release_guard.test.mjs`: fixture read thuần, lỗi parser/policy, pending, chèn GLB không có loader, kế hoạch build và CLI từ chối.
- `tools/pages_manifest.json`, `docs/brand/provenance.json`, `docs/SOURCES_PRE_C2C.md`, `KNOWLEDGE.md`: gỡ entry đã xóa, chuyển pointer nguồn ra ngoài repo. Không thay `assets/nhahat_portrait.jpg` hoặc module Nhà hát.

- `css/uikit-hud.css`: nền `.scene` dùng hero-day UI3, `cover`, neo center 55%. `tools/waterbfs.mjs`: ảnh debug vào `HPW_DEBUG_DIR || os.tmpdir()`, tự tạo thư mục; giữ stdout và phép flood.

Cỡ hiện tại của các tệp mã/tài liệu thuộc A1 (bao gồm phần kế thừa, byte UTF-8; không phải chênh lệch với base gốc):

| Tệp | Byte hiện tại |
|---|---:|
| `tools/build_pages.mjs` | 61873 |
| `tools/asset_urls.mjs` | 6658 |
| `tools/check_assets.mjs` | 3658 |
| `tools/pages_manifest.json` | 91121 |
| `tools/release_ban.json` | 310 |
| `tests/a1_release_guard.test.mjs` | 8575 |
| `css/uikit-hud.css` | 7630 |
| `tools/waterbfs.mjs` | 2499 |
| `docs/brand/provenance.json` | 29114 |
| `docs/SOURCES_PRE_C2C.md` | 7369 |
| `KNOWLEDGE.md` | 1721080 |
| `docs/A1_REPORT.md` | 18818 |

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

Lượt đầu ghi nhận đã so byte/SHA256 trước khi xóa và lưu 56 tệp, 5.764.203 byte gzip trong `art-source/A1_INDEX.json`. **Archive đó không có trong hộp nối lượt**, nên không coi đây là bằng chứng đã kiểm lại. Ledger 56 tên/cỡ/SHA256 vẫn nằm trong `docs/brand/provenance.json`.

Lượt nối chép lại và xác minh được ba nguồn còn trong repo: `mark-1024.png` lossless, `logo-1-light.svg`, `logo-1-light-1520.png`; tổng gzip 2.039.283 byte. `art-source/A1_CONTINUATION_INDEX.json` ghi rõ 3 tệp có bản gzip và **53 tệp không có byte để khôi phục**. Cần ghép archive lượt đầu hoặc lấy đúng blob từ lịch sử host trước khi nhập việc xóa nguồn. Không sinh lại ảnh để thay nguồn bị thiếu. Host giải nén từng `.gz` vào `hp-world-work/phaseD/art-source/<file>` và kiểm SHA256 theo ledger. Ba master `d7-art-{1,2,3}.png` vốn ngoài repo và chưa được cấp cho cả hai lượt; cần giữ bản gốc sẵn trên host, không gọi WebP/AVIF là master.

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

Lượt nối rà lại 220 ứng viên bằng rg trên toàn cây (bỏ audit, .git, node_modules và kho GLB lite), tên có/không extension và suffix kích thước; 4.610 dòng hit tại `a1/reference-hits.jsonl.gz`, chỉ mục tại `a1/references.json.gz`, script `a1/archive-and-references.py`. Tên tệp đã xóa chỉ còn trong báo cáo, lịch sử, provenance hoặc các ngoại lệ `img_bacho` đã được yêu cầu giữ: chú thích module Nhà hát, luật cấm của test Pages, mô tả nguồn chân dung trong manifest. Manifest và ledger D7 đã được cập nhật ở lượt đầu. Hit họ tên (ví dụ mark-2 trong mark-256) không được suy là tham chiếu đúng một tệp.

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

## Kiểm thử

| Lệnh/đối chứng | Kết quả | Bằng chứng mới |
|---|---|---|
| `node --test tests/a1_release_guard.test.mjs` | 8/8 đạt, exit 0 | `a1/guard-final.log` |
| Fixture kho cũ thiếu cả policy/registry, chèn `assets_lite/moto.glb.part0` | Test mở rộng thất bại trước sửa; đạt sau sửa | `a1/guard-legacy-before.log`, `a1/guard-final.log` |
| Test mới trên `3df64070` | Không tái lập được: thiếu object base. Báo cáo lượt đầu ghi lỗi thiếu export, nhưng log cũ không được cấp | `a1/continuation-environment.json` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | Trước/sau đều 750 test: 733 đạt, 15 lỗi cùng tên, 2 bỏ qua; exit 1 | `a1/root-inherited.log`, `a1/root-final.log`, `a1/root-comparison.json` |
| `node --test --test-concurrency=1 tests/pages/*.test.mjs` | 40 đạt, 1 lỗi thiếu pin trong dry-run, 4 bỏ qua | `a1/pages-final-glob.log` |
| Lỗi Pages nói trên trên checkout riêng `d1de856` | Cùng lỗi/exit 1; không deploy, test dùng stub | `a1/inherited-checkout.log`, `a1/pages-inherited-failure.log` |
| `node --test tests/uikit.test.mjs tests/hud.test.mjs` | 11/11 đạt | `a1/uikit-hud.log` |
| `node tools/waterbfs.mjs` | Exit 0, cả năm bến tới được; ghi `/tmp/water_debug.png` 1373×790; không có ảnh ở gốc repo | `a1/waterbfs.log`, `a1/waterbfs-summary.json`, `a1/water_debug.png` |

15 lỗi dưới đây đã có trên snapshot đầu lượt `d1de856`; mỗi lỗi đều lặp lại sau sửa. Không có bằng chứng đủ để gọi chúng là lỗi của **base gốc `3df64070`**. Không sửa các phần ngoài phạm vi hoặc cài dependency trong hộp.

| Test (tệp:dòng) | Lý do giống nhau trước/sau |
|---|---|
| `act_compact.test.mjs:49` — authored coach keys | Thiếu object git `74050a34` |
| `audio_review.test.mjs:98` — Esc/forced closure | DOM stub thiếu `dots.append` |
| `en_polish.test.mjs:25` — phone/quest EN labels | Assertion literal `Active tasks · your progress` không khớp |
| `ld_invite.test.mjs:29` — art provenance | Test đọc tiền tố động `assets/brand/ui3-out/hero-` như tên tệp |
| `ld_invite.test.mjs:52` — site mode/boot hooks | Assertion regex `PUBLIC_SOLO` không khớp mã hiện tại |
| `ld_invite.test.mjs:65` — transfer delta | Thiếu object git `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` |
| `ld_queue_frontage.test.mjs` | Thiếu package `ws` |
| `ld_queue_server.test.mjs` | Thiếu package `ws` |
| `npc_talk_runtime.test.mjs:21` — dialogue | DOM stub thiếu `dots.append` |
| `preship_fixset.test.mjs:117` — rollback SQL | Thiếu `@electric-sql/pglite` |
| `preship_fixset.test.mjs:133` — cleanup succeeds | Không có `pwsh`; process status `null` |
| `preship_fixset.test.mjs:133` — cleanup fails | Không có `pwsh`; process status `null` |
| `tour_overlay_policy.test.mjs:5` — save reminder | Test dùng đường dẫn Chrome Windows trong hộp Linux |
| `ui3_brand.test.mjs` | Thiếu package `sharp` |
| `wave7_atlas.test.mjs` | Canvas stub `getImageData()` không trả `data` |

Lần gọi bổ sung `node --test tests/pages/` không tìm được module thư mục trên Node 24 (`a1/pages-final.log`); đã chạy lại bằng glob rõ ràng như bảng trên. Không ghi lần gọi sai này là test sản phẩm thất bại.

## Hình ảnh và phạm vi

Đã xem ảnh của đủ tám cảnh world và hai Phone Home; mỗi lượt `game-shot` exit 0, vào game thật, không ảnh trống. 0 `pageerror`, 0 `console.error`, 0 HTTP lỗi/404 và 0 GLB có lần tải cuối lỗi. Viewport 960×540, `quality=lite&aq=0&labels=0`, giờ đóng băng 10:00/21:00, Nam, spawn theo yêu cầu. Một Chromium mỗi lúc; SwiftShader chỉ kiểm chức năng, không đo hiệu năng.

| Màn | Ban ngày | Ban đêm |
|---|---|---|
| Nhà hát, spawn mặc định | `a1/shots/opera-day/01.png` | `a1/shots/opera-night/01.png` |
| Nhà thờ, `#khu=nhatho` | `a1/shots/nhatho-day/01.png` | `a1/shots/nhatho-night/01.png` |
| Bưu điện, `#khu=buudien` | `a1/shots/buudien-day/01.png` | `a1/shots/buudien-night/01.png` |
| Ga, `#khu=ga` | `a1/shots/ga-day/01.png` | `a1/shots/ga-night/01.png` |
| Phone Home thật, qua `openPhone()` | `a1/shots/phone-day/01.png` | `a1/shots/phone-night/01.png` |
| Title sau boot 100%, trước chọn nhân vật | `a1/shots/opera-day/title.png` | `a1/shots/phone-night/title.png` |

Mỗi thư mục có `summary.json`; `phone-day/title.png` là một bản title ngày bổ sung. Phone dùng bản sao công cụ hộp, chỉ thêm hành động mở Phone Home thật; script nằm ở `a1/phone-shot.mjs`.

**Không đồng nhất “game-shot đạt” với “không hủy request”:** log thô có 10 `net::ERR_ABORTED` (9 GLB: N1_Nam/lechan/npc4_P1_l0_f0; 1 audio music-evening). Công cụ hộp tách các lượt hủy khỏi lỗi cuối; tất cả GLB có trạng thái tải cuối thành công. Không có tệp nào trong 53 tệp đã xóa bị yêu cầu. Chi tiết từng lượt ở `a1/visual-summary.json`. Vì có hủy request và không có đối chứng base gốc, không tuyên bố đạt nguyên văn điều kiện “0 failed request”.

HUD preview `/tools/qa/hud.html` đã render hero 1440×960 ở viewport 960×540 và 390×540, `cover`, neo `50% 55%`, không tràn ngang. Ảnh ghép thường: `quality/hud-wide-before-after.png`, `quality/hud-phone-before-after.png`; ảnh ghép qua nút chụp ảnh có sẵn để xem rõ crop: `quality/hud-wide-art-before-after.png`, `quality/hud-phone-art-before-after.png`. Các PNG riêng trước/sau cũng nằm cùng thư mục. Nhãn **Previous artwork (reconstruction)** nghĩa là thay URL ảnh cũ trong CSS hiện tại để đối chiếu phần nền; đây **không phải** checkout/CSS trước A1.

Preview không có pageerror hoặc lỗi tải hero, nhưng strict check exit 1 do trình duyệt tự yêu cầu `/favicon.ico` không tồn tại ở gốc. Lỗi 404/console đó tái lập trên checkout `d1de856`; HTML preview có cùng SHA256 `a17e3a3ffe971a76326637bfc7632c823e1b7f14f8c64c9d3ca21f1ce19664da`. Bằng chứng: `a1/preview-summary.json`, `a1/preview-inherited-summary.json`. Một lần chụp bổ sung bị timeout khi tab canvas ghép ảnh nằm phía trước (`a1/preview-photo-timeout.json`); đã đưa tab preview ra trước, tăng timeout và chụp xong toàn bộ PNG, không sửa sản phẩm.

Tự nhận xét: nền mới giữ rõ mặt tiền Nhà hát, mái và tán phượng trong cả hai crop; ảnh gốc UI3 không đổi byte và không bị kéo méo. Ở 390×540, HUD mẫu cũ còn chồng chat/nhiệm vụ/nút, che nhiều tranh — thấy ở cả ảnh trước và sau; bản photo preview cho thấy crop nền đầy đủ. Chưa coi toàn bộ bố cục HUD mẫu trên màn ngắn là đạt chuẩn thẩm mỹ. Cảnh world lite ban đêm vẫn có vùng đường tối ít chi tiết; A1 không đổi vật liệu/ánh sáng. Không có base/ảnh cũ để tính pixel diff world với `3df64070`; giá trị trong summary là `null`, không phải 0%.

`a1/scope-and-runtime.json` xác nhận lượt nối chỉ đổi `tools/build_pages.mjs`, `tests/a1_release_guard.test.mjs`, `KNOWLEDGE.md`, báo cáo; không đổi byte nào trong `js/`, `css/`, `assets/`, `index.html`, `sw.js` so với `d1de856`. Toàn bộ diff từ `3df64070` cần host có lịch sử kiểm lại.

## Lệnh host còn cần chạy

Sau khi ghép lại nguồn/evidence lượt trước và nhập commit, tại repo host có sẵn pin assets-storage:

```sh
node --test tests/a1_release_guard.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
node tools/waterbfs.mjs
node tools/build_pages.mjs
node tools/check_assets.mjs --release
git diff --stat 3df64070
git status --short
```

`--release` mặc định đọc đúng DEFAULT_OUT của build_pages. Nếu chọn thư mục khác, truyền cùng `--out` cho cả hai lệnh. Hộp không chạy build thật vì thiếu git object kho asset. Script `a1/host-sizes.mjs` đi kèm evidence đọc byte thật của cả pin cũ/mới và liệt kê mọi tệp 2D bị xóa; chạy `node <thư-mục-evidence-đã-mở>/a1/host-sizes.mjs` tại repo host để thay ước tính full bằng số đo thật.

Cần chạy test mới trên checkout `3df64070` và đối chứng ảnh ngày/đêm trước/sau từ đúng base (ngưỡng world ≤0,5% hoặc giải thích từng sai khác). Bốn điểm là spawn mặc định, `#khu=nhatho`, `#khu=buudien`, `#khu=ga`; thêm title và Phone Home. Bằng chứng hộp nối lượt không thay thế phần này.

STATUS: NO-GO: chưa có đối chứng pixel/test trên base 3df64070 và build thật; cần ghép archive 53 nguồn lượt trước; strict network còn các lượt hủy tải và favicon 404 nền
