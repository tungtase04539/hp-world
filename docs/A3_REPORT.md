# A3 — Giày N1: ứng viên theo Claude Design, chưa ghim asset

Ngày 01/11/2026. Đã áp dụng đủ bốn lớp vá, giảm dung lượng và giữ nguyên rig/geometry/animation. **Chưa đạt cổng hình ảnh:** PNG thiết kế Nam còn mảng đỏ/navy ở cổ gót; xem ảnh ba cột `quality/full-N1_Nam-back.png` và `quality/lite-N1_Nam-back.png`. Cột thiết kế và đầu ra đều có phần dư này. Không tự vẽ một thiết kế khác để che lỗi đầu vào.

Checkout của hộp là `aa2b7dfac71f510faac6c4ee751405b6f8816941` (`base`), bản sao của base được giao `tonghop 3df64070`. Object `3df64070` không tồn tại trong hộp; không thể thực thi phép diff theo SHA đó tại đây. Đối chiếu thay đổi bằng base thực tế; Claude phải chạy lại phép diff với `3df64070` trên host. Không push/deploy, không sửa mã runtime, server, đường dẫn N1 hay file cấu hình bị cấm.

## Áp dụng thiết kế

Đầu vào đọc từ `/work/attach/A3/MANIFEST.md` (31/10/2026), nguồn asset tại `6fc748d0`:

| Mục manifest | Nguồn GLB | Số texel vá |
| --- | --- | ---: |
| `full/N1_Nam_albedo_fixed.png` + `N1_Nam_patch_layer.png` | `assets/N1_Nam.glb` | 183.512 |
| `full/N1_Nu_albedo_fixed.png` + `N1_Nu_patch_layer.png` | `assets/N1_Nu.glb` | 148.085 |
| `lite/N1_Nam_albedo_fixed.png` + `N1_Nam_patch_layer.png` | `assets_lite/N1_Nam.glb` | 44.454 |
| `lite/N1_Nu_albedo_fixed.png` + `N1_Nu_patch_layer.png` | `assets_lite/N1_Nu.glb` | 34.278 |

Image 1, material 0 `BakedMaterial.001`. Ghép alpha nhị phân của lớp vá vào albedo gốc, xác nhận kết quả **bằng từng pixel** với PNG `albedo_fixed` trước khi nén. Không lật UV, không dùng lớp full cho lite. Các mảnh `patch_NNN` đã nằm trong lớp tổng nên không ghép lần thứ hai. Giữ da trắng, chỉ sóng `#145E63` và dải đế ngang `#1B7A80` đúng thiết kế; không thêm hoa văn.

Thiết kế đã nướng vị trí/pháp tuyến của tam giác có trọng số Foot/Toe >0,5 vào UV và đệm 12 px/full, 6 px/lite. Công cụ giữ viền đó, không dilate toàn bộ alpha vào đảo quần/da. Kiểm tra UV độc lập ghi nhận 47.556 / 42.495 / 5.509 / 4.852 texel vá cách coverage giày ít nhất 4 px. PIL integer coverage của bản vẽ và raster pixel-centre của kiểm thử khác nhau ở 88 / 101 / 41 / 35 texel mép; không có texel vá ở nội thất đảo khác sau khi loại biên 1 px. Ngoài mặt nạ manifest, ảnh trước nén hoàn toàn giống nguồn.

Nguồn N1 vốn đã 2048²/full và 1024²/lite, không thu nhỏ thêm. Albedo JPEG q90, 4:4:4, bảng lượng tử full=2/lite=1; packed metallic/roughness JPEG q90 bảng 0. Normal PNG `compressionLevel:9, adaptiveFiltering:true`, không palette và không đổi pixel. Quyết định chủ dự án 31/10 cho phép nén texture ghi đè dòng PNG-only trong manifest/luật cũ. JPEG q90 mặc định không đạt MAE ở lite, nên có thử nghiệm bảng lượng tử trong `a3/probe*.jsonl`; đầu ra cuối chỉ dùng cấu hình vừa nêu. Encoder: Sharp 0.35.5, libvips 8.18.7.

`tools/lib/glb_io_a3.mjs` là helper riêng vì A2 chưa có `tools/lib/glb_io.mjs`. Chỉ splice bufferView ảnh và đổi offset/độ dài/mime tương ứng; giữ cả byte không được bufferView tham chiếu. Có kiểm thử relocation payload `EXT_meshopt_compression`; không có encoder, không decode/re-encode geometry, không bỏ attribute. Bốn N1 đầu vào không dùng meshopt.

## Số đo cuối

MB trong bảng là 1.000.000 byte; các tệp cũng đạt trần nếu hiểu MB theo MiB như số liệu đầu bài.

| Tệp | Byte trước | Byte sau | Giảm | MAE ngoài mặt nạ (/255) | ΔE nhỏ nhất sau vá |
| --- | ---: | ---: | ---: | ---: | ---: |
| full Nam | 16.265.496 | 9.813.992 | 39,66% | 1,721862 | 21,7283 |
| full Nữ | 19.850.144 | 12.197.840 | 38,55% | 1,955995 | 21,8129 |
| lite Nam | 5.933.100 | 4.458.556 | 24,85% | 0,956551 | 24,8352 |
| lite Nữ | 7.114.904 | 5.348.728 | 24,82% | 1,019409 | 26,9182 |

Cả bốn giữ 26 node, 1 mesh, 1 skin, 10 animation, 24 bone. Mọi bufferView ngoài ảnh bằng byte nguồn, bao gồm geometry, skin và animation (tổng dữ liệu ngoài ảnh lần lượt 2.868.840 / 3.840.240 / 1.995.752 / 2.433.964 byte). GLTFLoader + AnimationMixer thực của repo kiểm cả 10 clip tại 0%, 25%, 50%, 75%, 99% thời lượng: **200 mẫu, sai khác lớn nhất của mọi phần tử ma trận world của bone = 0**, ngưỡng 1e-5.

Màu kiểm từ `ref/n1_shoes.png`: RGB tại (238,67)=(15,16,26), (260,54)=(98,54,50), (248,31)=(143,46,38), sRGB → CIELAB D65, ΔE76. Trong alpha mặt nạ có 32.991 / 26.864 / 7.470 / 6.025 pixel nguồn cách palette <10; đầu ra còn **0**. Đây là phép đo vùng vá, không chứng nhận vùng cổ gót nằm ngoài mặt nạ. Ảnh gót cho thấy giới hạn đó rõ ràng.

## Kiểm thử

- `node --test tests/a3_n1_shoes.test.mjs`: 5/5 pass, 0 skip; parse GLB, bảo toàn dữ liệu, normal lossless, giới hạn bytes/kích thước, ngoài mặt nạ, màu sọc, viền UV, rebuild deterministic, bone world matrices. Log `a3/logs/a3-final.log`.
- `node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs`: 2 pass, 0 fail, 1 skip vì không có full N2. N1 đủ bốn GLB đã chạy: bàn tay tối đa 2,367179 cm, lệch hông 0,398796°. Base với full N1 nguồn cho đúng số đo và cùng skip: `base-full-fixride.log`, `fixride-final.log`.
- Lệnh nguyên văn `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` đã chạy trên base và đầu ra. Cả hai mắc tại lỗi PGlite trong `ld_queue_frontage` và không đóng handle. Có log nguyên văn và log timeout; không coi là pass. Bổ sung cùng suite với `--test-force-exit --test-timeout=60000` để thu đủ kết quả và tên lỗi. Base: 748 test, 732 pass, 14 fail, 2 skip. Đầu ra: 753 test, 737 pass, cùng 14 fail và 2 skip; **0 lỗi mới**, tập tên lỗi trùng base. Đối chiếu `a3/test-summary.json`.

Lỗi base được giữ nguyên, có stack trong `a3/logs/base-all-bounded.log` và đối chiếu trong `all-final-bounded.log`:

| Tệp / số lỗi | Tên hoặc dấu hiệu phân biệt | Nguyên nhân trên base |
| --- | --- | --- |
| `act_compact.test.mjs` / 1 | activities retain actual state counts and every authored coach key | Thiếu object Git `74050a34` |
| `audio_review.test.mjs` / 1 | Esc and forced room/home closure release only dialogue ducking… | DOM fixture thiếu `dots.append` |
| `en_polish.test.mjs` / 1 | phone contact, call and quest labels have EN paths | Thiếu chuỗi EN theo assertion |
| `ld_invite.test.mjs` / 3 | front door pictures…; invitation uses the site mode…; first page code transfer delta… | Path art `hero-`, regex PUBLIC_SOLO lệch base, thiếu lịch sử `4c29ddead…` |
| `ld_queue_frontage.test.mjs` / 1 | mandatory content has no frontage requirement… | PGlite `substring` trên undefined khi createDb |
| `ld_queue_server.test.mjs` / 1 | disposable capacity 2: burst and two tabs… | Cùng PGlite |
| `npc_talk_runtime.test.mjs` / 1 | dialogue adds a social line… | DOM fixture thiếu `dots.append` |
| `preship_fixset.test.mjs` / 3 | rollback SQL on PostgreSQL…; rollback executes recovery… succeeds/fails | PGlite và lệnh shell trong hộp không có status=0 |
| `tour_overlay_policy.test.mjs` / 1 | save reminder waits behind cinematic… | Đường dẫn Chrome Windows cứng |
| `wave7_atlas.test.mjs` / 1 | file-level failure khi dựng atlas | Canvas stub `getImageData()` trả undefined tại `facade_atlas.js:419` |

`node tools/check_assets.mjs` cũng đã chạy; dừng ngay ở audio checker vì thiếu blob `assets/audio/music/music-dawn.ogg` tại SHA `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e` trong hộp, log `a3/logs/check-assets.log`. Các checker và SHA ghim không đổi so base (`check-assets-base-diff.txt` rỗng); host phải kiểm lại với assets-storage đầy đủ.

Các nguyên nhân khác phạm vi A3 không được sửa để làm đẹp kết quả. Không cài gói, không đổi dependency/server.

## Bằng chứng hình ảnh

Tất cả ở `/work/evidence/`; script chụp `a3/visual.mjs`, viewer `a3/viewer.html`, tạo bảng so `a3/sheets.mjs`. Một Chromium CPU mỗi lúc, viewport 480×320; không đo hay kết luận hiệu năng. Sai khác ảnh turntable đầu ra/PNG thiết kế trên 12 góc: MAE 0,093–0,221/255 (`a3/render-diff.json`).

- `a3/turntable/{full,lite}-N1_{Nam,Nu}-{before,design,after}-{front,side,back}.png`: 36 ảnh GLTFLoader với PBR nguồn, ba góc mỗi GLB, cả PNG thiết kế trước nén. Summary chứa camera và lỗi tải.
- `a3/body/{full,lite}-N1_{Nam,Nu}-{before,design,after}-{front,side,back}.png`: thêm 36 ảnh turntable toàn thân; `quality/body-*` có 12 bảng ba cột để soi mặt/quần áo sau nén. Cả hai viewer summary: 0 pageerror, 0 request hỏng.
- `quality/{full,lite}-N1_{Nam,Nu}-{front,side,back}.png`: 12 bảng ba cột nguồn / thiết kế / đầu ra; `quality/phone-64px.png`: thu ảnh xuống 64 px cao; `quality/claude-design-reference.png`: mock gốc.
- `a3/game-shot/a3-{base,after}-lite/`: công cụ `/opt/box/game-shot.mjs`, cả hai pass, 0 pageerror/console error/JS/GLB failure. `a3-{base,after}-full/`: cả hai fail, 0 pageerror, 12 console error, 0 JS failure, 4 GLB failure (`lechan` ba lần, `flowerbed_a` một lần), 9 lỗi audio/horizon; assetFetch cuối chỉ lỗi `lechan`. `a3/game-shot-comparison.json` xác nhận URL và số lần lỗi trùng base sau khi chuẩn hóa cổng HTTP. Cả bốn raw run ghi một preload N1 bị `net::ERR_ABORTED`; công cụ loại request đã hủy khỏi lỗi tải cuối. Các ảnh cận cảnh có xác nhận N1 tải thành công trong `a3/game-validation.json`.
- Ảnh game `a3/game/{lite,full}-{male,female}-{before,after}-{day,night}.png`: đủ 16 ảnh ở 14h/21h, 0 pageerror, mọi actor loaded=true/fallback=false, LOD đúng lite/full. Lite đủ 8 ảnh, 0 lỗi tải/JS; full đủ 8 ảnh, GLB N1 đúng full, runtime TIER 3. Lượt full đầu ra ghi clock 0,583333/0,875, night=0/1, exposure ngày ≈1,10966 và đêm=4 trong summary. Khi tiến trình chụp bị SIGTERM lúc mở context thứ tư, đã giữ 12 ảnh hợp lệ và chạy riêng full/after bằng Chromium mới; không chụp lại hoặc đếm ảnh lỗi. Server QA thay riêng hai GLB môi trường full không được cấp (`lechan`, `flowerbed_a`) bằng bản lite có sẵn; thiếu horizon/audio full vẫn ghi 404, giống base. Không gọi đây là nghiệm thu toàn bộ bộ asset full. Bảng trước–sau nằm ở `quality/game-{lite,full}-{male,female}-{day,night}.png`. Các lần camera thử sai được giữ riêng trong `a3/camera-diagnostic*`, không dùng làm bằng chứng đạt. Góc cuối ở điểm audit (-35,79), nhắm tâm xương chân với offset mục tiêu y=-0,025 m/z=+0,055 m, camera lệch (+0,92,+0,80,+0,30) m, FOV 35°. Giữ toàn bộ cảnh/vòm trời và ánh sáng game; chỉ ẩn HUD, dừng mixer ở tư thế idle để so ảnh. Camera quá thấp từng bị che trên base; không sửa runtime để xử lý việc chụp.

Tự phê bình: mặt bên khớp PNG thiết kế tốt và dải teal đọc rõ khi thu nhỏ; chỉ sóng mất chi tiết ở 64 px như thiết kế. Game full ở góc sát chân có bóng/AO nặng hơn turntable và bóng động giữa các lượt không đồng nhất (rõ ở full Nữ ban ngày); bảng game minh họa trong cảnh, không dùng tính MAE ảnh trước–sau. Turntable có camera/đèn tĩnh mới là đối chiếu thiết kế định lượng; ngày/đêm vẫn phản ứng theo renderer gốc, không tăng sáng riêng để làm đẹp bằng chứng. Normal/geometry nguồn tạo nếp gồ và góc cạnh, rõ nhất Nữ lite; không thể làm mượt mà vẫn bảo toàn geometry/normal. **Gót Nam còn đốm đỏ/navy ở cổ giày, xuất hiện cả cột design lẫn after.** Phần này yếu hơn yêu cầu bằng chữ “bỏ hết … tab gót đỏ”, dù khớp file PNG; không nên ghim cả gói như đã hoàn tất xóa mọi dấu cũ.

## Phát hiện chuyển A12 / A2

A12: đã soi trực tiếp đủ 16 GLB lite `n2/*`, ảnh từng tệp ở `a3/audit/`, contact sheet `quality/audit-n2.png`. Không thấy sọc cong đỏ/navy tương phản giống N1 trong các mặt ngoài đã chụp. `pho_cang_{female,male}` có đế đỏ và thân tối; `phuong_do_female` có mảng nâu/xám cong cần duyệt hình dáng ở cả hai mặt; các bộ trắng (`cong_so_female`, `hai_dang_female`, `long_van_*`, `trung_thu_female`) còn đường biên/mảng chìm theo mesh gốc. Đây không phải chứng nhận không trade dress cho full hoặc mặt trong/gót. Cột 5 `ref/n2_zoom.png` có ngoại hình trùng N1_Nu mặc định; A12 cần kiểm ánh xạ outfit thay vì suy từ tên ảnh tổng. Không chỉnh asset N2 hay file A12 sở hữu.

A2: đã soi tám base lite `npc4_P1…P8`, `quality/audit-npc4.png`. P2/P5/P8 giày sáng, P1/P3/P6 nâu, P4/P7 tối; không xác định được logo hoặc sọc tương phản cũ trong ảnh. Nhiều phần giày/cổ chân của nguồn lite có lỗ tam giác/răng cưa lớn, nên chưa đủ bằng chứng để chứng nhận mặt hông. Ví dụ P1 chỉ 5.550 index, base và `l0_f0` cùng kích thước 1.033.004 byte; cần A2 đối chiếu full và toàn bộ LOD trước khi duyệt giày. Không dùng ảnh hỏng để kết luận đã sạch thương hiệu.

## Gói asset và bước trên host

`/work/evidence/out-assets/MANIFEST.json` có bốn mục đường dẫn repo, bytes, SHA-256 giải nén, đường dẫn/hash nguồn, lệnh tool và ghi chú. GLB được gzip mức 9 riêng tại:

- `out-assets/assets/N1_Nam.glb.gz`
- `out-assets/assets/N1_Nu.glb.gz`
- `out-assets/assets_lite/N1_Nam.glb.gz`
- `out-assets/assets_lite/N1_Nu.glb.gz`

Tổng bốn GLB: 31.819.116 byte; gzip mức 9: 26.890.334 byte. `a3/package-verification.json` xác minh giải nén, SHA-256 và parse từng gói.

Hash nguồn/PNG/lớp vá và encoder đầy đủ trong `a3/source-manifest.json`, `a3/build.json`; `a3/package.mjs` tạo manifest/gzip và kiểm hash trước khi đóng gói. Gói cuối chỉ có bốn `.glb.gz` và manifest; bản staging GLB không nén đã được xóa sau khi chụp. `a3/evidence-budget.json` ghi dung lượng thực, dưới trần a3+quality 50 MB và out-assets 120 MB. GLB đầu ra trong working tree chỉ là bản copy để chạy test, không được add/commit.

1. Mở evidence bằng `node tools/ai/box_codex.mjs --open-evidence <thư-mục-lượt>`; không `tar -x`.
2. Trả thiết kế Nam full/lite cho Claude Design để xóa phần đỏ/navy còn ở cổ gót đúng ý manifest, có ảnh rear đối chiếu. Gói hiện tại là ứng viên, không phải bản đã qua cổng hình ảnh.
3. Tái tạo từng tệp bằng lệnh `tool` trong manifest, với nguồn đọc từ `6fc748d0`, Sharp 0.35.5/libvips 8.18.7. Không lấy working-tree đã sửa làm nguồn.
4. Muốn chạy fixture A3 trên host, đặt `A3_DESIGN_ROOT` tới thư mục manifest/PNG, `A3_SOURCE_ROOT` và `A3_LITE_SOURCE_ROOT` tới gốc snapshot có `assets/` và `assets_lite/`; `A3_OUTPUT_ROOT` là checkout đầu ra (mặc định repo). Thiếu fixture ngoài repo được báo skip rõ; lần trong hộp không skip A3.
5. Sau khi thiết kế đạt và test lại: giải gzip từng GLB, xác minh SHA-256 **byte giải nén** theo manifest mới; commit vào assets-storage. A20 ghim SHA và sinh lại bảng kích thước theo pipeline; chạy `node tools/check_assets.mjs`, ba lệnh nghiệm thu, full scene với bộ asset full thật và `git diff --stat 3df64070` trên host. Không đổi `js/n1_assets.js`/`js/n1_character.js` vì URL giữ nguyên.

STATUS: NO-GO: PNG thiết kế Nam full/lite còn mảng đỏ/navy ở cổ gót, chưa đáp ứng yêu cầu xóa hết tab gót cũ.
