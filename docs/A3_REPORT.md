# A3F — Giày N1, vòng sửa duy nhất (04/11/2026)

Đã sửa năm finding của review A3: tab cổ gót Nam full/lite, vệt đỏ mắt cá Nữ full/lite, dải teal/chỉ Nữ lite, cổng màu toàn UV và cấu hình nghiệm thu host. Gói ứng viên gồm bốn GLB, không thay đường dẫn runtime. Nghiệm thu A3: **6/6 pass, 0 skip**; toàn suite **0 lỗi mới so với base**. Kết quả này là GO của vòng sửa trong hộp; chưa merge vào noibo, chưa push/phát hành, chưa ghim A20. A12 vẫn cần mốc NOIBO_MERGED của orchestrator.

Bắt đầu 02:41 UTC, commit đầu lúc 02:56 (phút 15), rồi commit sau từng phần nghiệm thu. Báo cáo hoàn chỉnh được commit ở phút 62, trước hạn phút 120. Checkout thực tế là `78e64d1` (`base`, bản sao rv/A3), chỉ có lịch sử nhập; object `3df64070` không tồn tại. `git diff --stat 78e64d1` chỉ có năm tệp được phép. Host cần kiểm lại `git diff --stat 3df64070` sau nhập. Không sửa runtime, server, dependency, cấu hình, symlink; không cài gói hoặc gọi tác tử con.

## Nguồn và thay đổi thiết kế

`/work/attach/A3/MANIFEST.md` **vẫn là bản 31/10/2026**; không có bộ redraw 04/11 riêng. Vì vậy `tools/n1_shoe_fix.mjs` mở rộng chính mẫu đã giao theo nội dung sửa được giao ở A3F. Không nhận các PNG này là một lần giao mới của Claude Design. Đầu vào chỉ đọc không bị sửa. Công cụ xác nhận PNG thiết kế bằng từng pixel với phép ghép lớp vá vào nguồn trước khi thực hiện bước sửa A3F.

| Mục manifest được áp dụng | Nguồn đúng `6fc748d0` | Texel lớp cũ | Texel lớp sửa cuối |
| --- | --- | ---: | ---: |
| `full/N1_Nam_albedo_fixed.png` + `N1_Nam_patch_layer.png` | `assets/N1_Nam.glb` | 183.512 | 236.194 |
| `full/N1_Nu_albedo_fixed.png` + `N1_Nu_patch_layer.png` | `assets/N1_Nu.glb` | 148.085 | 169.406 |
| `lite/N1_Nam_albedo_fixed.png` + `N1_Nam_patch_layer.png` | `assets_lite/N1_Nam.glb` | 44.454 | 57.909 |
| `lite/N1_Nu_albedo_fixed.png` + `N1_Nu_patch_layer.png` | `assets_lite/N1_Nu.glb` | 34.278 | 39.867 |

Vẫn dùng image 1/material 0 `BakedMaterial.001`, đúng UV riêng từng tier. Giữ da trắng, dải đế thẳng `#1B7A80`, chỉ `#145E63`, ba ngọn sóng nhỏ nằm ngang. Không thêm logo, dấu móc hoặc sọc hãng. Các mảnh `patch_NNN` là bản cắt của lớp tổng, không ghép hai lần. `A3_before_after.png` được giữ dưới dạng ảnh tham chiếu trong evidence.

- **Finding 1 — Nam:** nướng vị trí 3D của cả tam giác Foot và Leg quanh cổ. Vùng gót `0,06<y<0,119 m, z<-0,03 m` được sửa thành da trắng; lấy màu từ texel da giày sạch lân cận trong không gian 3D để không trộn các đảo atlas không liên quan. Gót Nam không còn đỏ/navy trong ảnh sau, kể cả mặt sau.
- **Finding 2 — Nữ:** mở lớp vá cổ/mắt cá `0,065<y<0,14 m`. Texel đỏ sẫm hoặc vùng tối bị lỗi lấy màu da sạch khi y>0,095 m, da giày trắng khi thấp hơn. Da chân nguyên bản còn được giữ quanh vùng vá.
- **Finding 3 — Nữ lite:** dải ngang được tích phân 8×8 mẫu/texel từ vị trí và gradient UV của chính tam giác, thay cho lấy mẫu đơn với độ rộng đẳng hướng. Tâm/độ dày giữ 28/7 mm nhân hệ số chiều dài giày 0,90765. Chỉ vẫn ba ngọn, giảm từ sáu xuống ba mũi/ngọn, nét 2,2 mm trước nhân hệ số để rõ ở 1024. Viền mới 12 px full/6 px lite, loại đảo khác; test đo thực có texel đệm cách coverage ít nhất 6 px.

`--redraw <thư mục>` xuất PNG albedo/lớp RGBA sau sửa để duyệt. Đủ tám PNG trong `a3/redraw/{full,lite}/`, kèm `MANIFEST.md`. Đây là **đầu ra kiểm hình**, không đưa ngược vào tool: tái tạo vẫn dùng PNG/lớp gốc 31/10, vì tool đã có bước A3F. Hash ảnh/lớp đầu vào, pixel đầu ra, encoder và lệnh đầy đủ nằm trong `a3/metrics/*.json`, `a3/build.json`, `out-assets/MANIFEST.json`.

## Cổng màu và hồi quy

**Finding 4:** `footUV()` raster mọi tam giác có trung bình trọng số Foot/Toe >0,5 tại tâm pixel. `gutterEvidence()` giữ `covered` cho phép quét **toàn bộ coverage**, không giao với alpha. Regression tổng hợp có một texel gót đỏ nằm ngoài alpha và một texel quần navy ngoài Foot: phải bắt đúng gót. Cổng cổ giày riêng quét cả phía Leg, không để ngưỡng trọng số che tab gót lần nữa.

Palette kiểm từ audit `ref/n1_shoes.png`: RGB (15,16,26), (98,54,50), (143,46,38), tại (238,67), (260,54), (248,31); sRGB→CIELAB D65, ΔE76<10. Trong **toàn lớp vá**: 0 texel cũ cả bốn tệp. Trong **toàn vùng cổ**: 0, cộng cổng đỏ bão hòa rộng hơn ba swatch cũng bằng 0.

Màu navy gần đen trong audit cũng trùng bóng đế Nữ và gấu quần Nam. Quét toàn UV vẫn đếm chúng, không loại theo alpha/màu/pháp tuyến; ngân sách cố định dưới đây giữ các bóng nguồn đó. Vì vậy không tuyên bố toàn coverage có 0 pixel gần đen. Ngưỡng này cùng cổng cổ=0 bắt được cả bốn ứng viên A3 cũ sau JPEG (`gate-proof.json`); không tăng ngưỡng theo kết quả chạy.

| Tệp | Texel UV quét | ΔE<10 A3 cũ → A3F | Trần toàn UV | ΔE<10 cổ A3 cũ → A3F | Đỏ bão hòa cổ A3 cũ → A3F |
| --- | ---: | ---: | ---: | ---: | ---: |
| full Nam | 360.357 | 3.412 → 2.536 | 2.600 | 14.953 → 0 | 3.482 → 0 |
| full Nữ | 277.402 | 3.734 → 3.380 | 3.400 | 445 → 0 | 503 → 0 |
| lite Nam | 88.780 | 862 → 633 | 650 | 3.778 → 0 | 945 → 0 |
| lite Nữ | 65.587 | 547 → 494 | 500 | 84 → 0 | 120 → 0 |

Số đo cổ trên PNG thiết kế chưa JPEG: Nam 15.235/3.846, Nữ 431/83. Cả bốn về 0 sau sửa/nén. Không nhầm hai mốc PNG và GLB trong bảng trên. Log kiểm cổng 0 thuần trước khi xác định bóng nguồn được giữ ở `whole-uv-rejects-A3.log`; phép so cuối có ngân sách là `gate-proof.json`.

Regression dải teal dùng oracle độc lập **32×32** mẫu/texel, 10.336 texel, 1.560 texel biên có phủ một phần. Tỉ số r/g ước lượng phần teal, khử ảnh hưởng độ sáng bake. Sau JPEG: MAE 0,008789→0,007677 (**giảm 12,65%**), p95 0,064672→0,036658; sai lệch >0,25 giảm **15→0**. Test yêu cầu p95<0,05, MAE tốt hơn PNG cũ, 0 outlier. `antialias-proof.json` ghi cả bản PNG trước nén. Không dùng số này làm phép đo GPU/FPS.

## Dung lượng và bảo toàn

Nguồn vốn đã 2048² full/1024² lite, không hạ thêm. Albedo/PBR opaque JPEG q90 4:4:4; bảng lượng tử albedo full=2/lite=1, PBR=0. Normal PNG lossless (`compressionLevel:9`, `adaptiveFiltering:true`), giữ nguyên pixel và kích thước. Sharp 0.35.5/libvips 8.18.7 có sẵn tại server. Đây là ngoại lệ lossy đã được chủ dự án duyệt, ghi cùng commit trong KNOWLEDGE.

| Tệp | Byte nguồn | Byte A3F | Giảm | MAE ngoài lớp vá (/255) | ΔE nhỏ nhất trong lớp vá |
| --- | ---: | ---: | ---: | ---: | ---: |
| full Nam | 16.265.496 | 9.805.052 | 39,72% | 1,719877 | 21,7283 |
| full Nữ | 19.850.144 | 12.200.652 | 38,54% | 1,958528 | 23,3778 |
| lite Nam | 5.933.100 | 4.455.124 | 24,91% | 0,955912 | 24,8352 |
| lite Nữ | 7.114.904 | 5.354.016 | 24,75% | 1,019991 | 27,3516 |

Đạt trần **13.000.000/5.500.000 byte**; MAE ngoài lớp sửa ≤2/255. Trước JPEG, ngoài lớp sửa bằng nguồn từng byte RGB. Lớp mới chỉ thêm giày/cổ đã chỉ định và gutter; **0 texel rò vào nội thất đảo khác**. Raster tâm pixel so với PIL integer của thiết kế gốc khác nhau 84/97/31/34 texel mép, ghi riêng, không tính là nội thất.

Giữ 26 node, 1 mesh, 1 skin, 10 clip, 24 bone; cấu trúc node/mesh/skin/animation/accessor/material/texture/scene bằng nguồn. Mọi bufferView ngoài ảnh byte-identical (2.868.840 / 3.840.240 / 1.995.752 / 2.433.964 byte). Helper riêng `glb_io_a3.mjs` chỉ splice ảnh và relocate offset, có regression payload meshopt. Bốn N1 nguồn không dùng meshopt; không re-encode geometry hoặc bỏ attribute.

GLTFLoader/AnimationMixer thật kiểm 10 clip × 5 thời điểm (0/25/50/75/99%) × 4 GLB = **200 mẫu**. Max sai khác mọi phần tử ma trận world xương **0**, ngưỡng 1e-5. Tái tạo trong test và CLI cho SHA-256 đầu ra giống hệt.

## Kiểm thử và lỗi có sẵn

**Finding 5:** test không còn mặc định `/work/attach`. Thiếu `A3_DESIGN_ROOT`, `A3_SOURCE_ROOT`, `A3_LITE_SOURCE_ROOT` thì **FAIL**, không tự skip. `A3_OUTPUT_ROOT` mặc định repo. `A3_ALLOW_MISSING_FIXTURES=1` là opt-in unit-only (2 pass/4 skip), không phải nghiệm thu; hai regression đó chạy được ngay cả khi cố ý chặn import Sharp (`unit-without-sharp.log`). Lane asset yêu cầu Sharp có sẵn trong server; không tự cài.

Ba lệnh nghiệm thu được chạy với các root đúng (log trong `a3/logs/`):

| Lệnh | Kết quả cuối / đối chiếu |
| --- | --- |
| `node --test tests/a3_n1_shoes.test.mjs` | **6 pass, 0 fail, 0 skip**, `a3-final.log` |
| `node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs` | 2 pass, 0 fail, 1 skip N2 full thiếu; N1 đủ bốn GLB. Cùng base; tay 2,367179 cm, hông 0,398796°. `base-fixride.log`, `fixride-final.log` |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | Cả base A3 và cuối mắc handle PGlite, timeout 360s/exit 124. `base-all-exact.log/.exit`, `all-final-exact.log/.exit`; không coi là pass |
| Cùng suite thêm `--test-force-exit --test-timeout=60000` | Base A3 753 test: 737 pass/14 fail/2 skip. Cuối 754: 738 pass/14 fail/2 skip. **Tập 14 tên lỗi giống hệt, 0 lỗi mới**; `test-summary.json`, `base-all-bounded.log`, `all-final-bounded.log` |

Base suite là archive đúng `78e64d1`, dùng lại dependency đã cấp và GLB A3 cũ tái tạo bằng tool base. Git read-only trỏ `GIT_DIR=/work/repo/.git`, `GIT_WORK_TREE=/work/a3-base` để giữ khả năng đọc lịch sử của cùng bản sao. Lượt thử archive thiếu ngữ cảnh Git và lượt thử suite ở cây đang sửa được giữ log riêng, không dùng để chứng minh tương đương. Exact suite nguyên thủy với nguồn 6fc748d0 cũng giữ tại `initial-original-assets-exact.log`, không thay bằng base A3 cuối.

| Tệp | Số lỗi | Tên phân biệt / nguyên nhân trùng base |
| --- | ---: | --- |
| `act_compact` | 1 | activities retain actual state counts…; thiếu object `74050a34` |
| `audio_review` | 1 | Esc and forced room/home closure…; fixture thiếu `dots.append` |
| `en_polish` | 1 | phone contact, call and quest labels…; thiếu chuỗi EN assertion |
| `ld_invite` | 3 | front door pictures…; invitation uses the site mode…; first page code transfer delta…; path art/regex lệch, thiếu lịch sử |
| `ld_queue_frontage` | 1 | mandatory content has no frontage requirement…; PGlite `substring` trên undefined |
| `ld_queue_server` | 1 | disposable capacity 2…; cùng PGlite |
| `npc_talk_runtime` | 1 | dialogue adds a social line…; `dots.append` |
| `preship_fixset` | 3 | rollback SQL…; rollback executes recovery… succeeds/fails; PGlite + shell fixture |
| `tour_overlay_policy` | 1 | save reminder waits behind cinematic…; đường dẫn Chrome Windows không có trong hộp |
| `wave7_atlas` | 1 | file-level failure; canvas stub không có `.data` |

`node tools/check_assets.mjs`: base và cuối đều exit 1 vì thiếu blob `assets/audio/music/music-dawn.ogg` ở SHA `2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e`. Hai log `check-assets-{base,final}.log`; checker/SHA ghim không đổi. Host có assets-storage đầy đủ phải chạy lại. Không sửa các lỗi ngoài phạm vi.

## Bằng chứng hình ảnh

Mọi đường dẫn sau tương đối với `/work/evidence/`. Một Chromium CPU tại một thời điểm, viewport 480×320, service worker bị chặn; **không đo/kết luận hiệu năng**. `a3/visual.mjs`, `viewer.html`, `world-shoes.mjs`, `audit.mjs`, `sheets.mjs` giữ script tái hiện. Viewer dùng mesh/PBR gốc, không thay bằng primitive/material mặc định.

- `a3/turntable/{full,lite}-N1_{Nam,Nu}-{before,design,corrected,after}-{front,side,back}.png`: **48 ảnh**; 12 bảng bốn cột trong `quality/`. Cột source=6fc748d0, design=31/10 còn lỗi, redraw=A3F trước JPEG, final=GLB. Đủ rear Nam cả hai tier. `detail-*-back/side.png` phóng pixel cùng crop để soi cổ giày.
- `a3/body/` cùng ma trận: **48 ảnh toàn thân**, 12 bảng `quality/body-*`. 0 pageerror/HTTP ở cả viewer cận và toàn thân. Chênh corrected/final trong crop giày tối đa **0,175889/255 MAE**, `a3/render-diff.json`.
- `quality/phone-64px.png`: crop giày thu về cao 64 px, thiết kế cũ cạnh A3F, front/side/back cả bốn. `quality/design-reference.png`: mock Claude Design đầu vào.
- `a3/game/{lite,full}-{male,female}-{before,after}-{day,night}.png`: **16 ảnh**, tám bảng `quality/game-*`. Camera tại điểm audit (-35,79), nhắm tâm hai xương Foot, offset mục tiêu (0,-0,025,+0,055)m; camera lệch (+0,92,+0,80,+0,30)m, FOV35°. Chỉ ẩn HUD và đóng băng tư thế idle sau tải để so; dùng scene, đèn, vật liệu, hậu kỳ game thật. Day14h/night21h, exposure thật 1,109657/4; tier1/3, N1 đúng lite/full, loaded=true/fallback=false, 0 pageerror. `game-summary.json`, `game-validation.json`.
- `/opt/box/game-shot.mjs`: `a3/game-shot/a3f-{base,after}-lite` **PASS** cả hai, không lỗi JS/GLB. `a3f-{base,after}-full` vào game nhưng **FAIL do thiếu môi trường full**: base 12 console error/4 GLB failure/9 other; after 14/5/10. Thời tiết/NPC ngẫu nhiên làm số request khác nhau. Ghi rõ, không coi counts bằng nhau.
- Full thiếu `lechan.glb`, `flowerbed_a.glb`, `npc4_P2_l0_f1.glb`, horizon và audio; không thay bằng lite để che lỗi. Hợp 11 URL lỗi của game-shot + cận cảnh đều được request độc lập trên cả hai cây: **22/22 HTTP404**, `game-shot-comparison.json`. N1 không có lỗi tải cuối. Một số preload bị hủy `ERR_ABORTED` trên cả before/after, nhưng ảnh chỉ chụp sau actor loaded. Đây là kiểm N1 full trong hộp thiếu asset full môi trường, không chứng nhận toàn bộ cảnh full.

Tự phê bình: gót Nam đã sạch và đọc thành da trắng; cổ áo giày thêm hơi đều hơn phần da bake cũ vì tab gót trước đây đã che dữ liệu bóng. Chỉ Nữ lite rõ và gọn hơn nhưng vẫn mất nét nhỏ ở 64 px. Mặt giày Nữ lite còn gồ/nhấp nhô do normal và geometry nguồn; bộ sửa không làm phẳng silhouette hoặc nếp bake. Ảnh full đêm có AO/bóng đậm hơn viewer; giữ ánh sáng thật, không nâng exposure riêng. Dải teal cải thiện phần raster, không xóa góc cạnh vật lý của mesh. Các điểm này không còn tạo tab đỏ/navy hoặc vệt đỏ như finding chặn.

## Chuyển phát hiện cho A12 / A2

Đã chụp mới cả side/back của **16 N2 lite + 8 npc4 base lite**: 48 ảnh tại `a3/audit/`, hai bảng `quality/audit-{n2,npc4}.png`, summary 0 pageerror/HTTP. Không sửa asset của các nhóm đó.

A12: không thấy lại sọc đôi đỏ/navy N1 trong các mặt đã chụp. `pho_cang_*` có đế đỏ/thân tối; `phuong_do_female` còn mảng hông cong xám với thân nâu đỏ, nên duyệt riêng mặt trong/gót/full. Các bộ trắng vẫn có đường biên theo mesh nguồn. Ảnh audit cũ `n2_zoom.png` cột 5 giống N1_Nu mặc định: kiểm ánh xạ outfit. Bằng chứng lite side/back không chứng nhận full hoặc mọi góc.

A2: P2/P5/P8 sáng, P1/P3/P6 nâu, P4/P7 tối. Không xác định logo/sọc tương phản trong ảnh, nhưng nhiều mẫu có lỗ/khuyết tam giác rõ ở giày/quần; không đủ để kết luận sạch trade dress toàn bộ. Cần kiểm full và các LOD/biến thể trước khi duyệt. Ảnh hỏng không được dùng làm chứng nhận sạch.

## Gói bàn giao và tái hiện trên host

`out-assets/MANIFEST.json`: bốn mục `path,bytes,sha256,source_path,source_sha256,tool,notes`, thêm hash tool/helper/design/lớp sửa và bytes gzip. **31.814.844 byte giải nén**, **26.885.791 byte gzip -9**. `a3/package-verification.json` xác minh giải nén, SHA-256 và parse từng file.

| Đường dẫn gzip | SHA-256 GLB giải nén |
| --- | --- |
| `out-assets/assets/N1_Nam.glb.gz` | `5d9990dce1c53f17efc899639de6e3a3021f36435c509ae4cc476ce7ab29c84e` |
| `out-assets/assets/N1_Nu.glb.gz` | `09249d7d3b5aa0217b463502075d81e42f8d1b3b2fd0ca98cfc6001127214cfb` |
| `out-assets/assets_lite/N1_Nam.glb.gz` | `a173a7938e8dbb115d198513a255a6b5ce5ec69d8f3057f11ee3f7c7531ec838` |
| `out-assets/assets_lite/N1_Nu.glb.gz` | `1885a90fc15cc66d6f3ffb7669a055efe4e42e7ca7fd60e6e3651384ecdfe9b3` |

Ngân sách thực tại `a3/evidence-budget.json`: a3+quality khoảng **34,1 MB <50 MB**, out-assets **26,9 MB <120 MB**. GLB chỉ copy vào tệp working-tree bị ignore để test; không có GLB/texture/dependency trong patch.

1. Mở evidence bằng `node tools/ai/box_codex.mjs --open-evidence <thư-mục-lượt>`, không `tar -x` evidence. Giữ manifest cùng bốn gzip.
2. Host đã có `server/node_modules/sharp` 0.35.5. Từ checkout có object assets-storage, dùng script evidence `a3/export-originals.mjs <thư-mục-nguồn>` để xuất đúng `git show 6fc748d0:<path>` thành byte nhị phân, xác minh hash nguồn, có cả `assets/` và `assets_lite/`. Không lấy GLB đầu ra làm nguồn.
3. Giải gzip vào checkout ứng viên theo `path`, kiểm SHA-256 **byte giải nén** theo bảng/manifest. Không dùng các ứng viên A3 cũ trong archive 01/11.
4. Đặt môi trường PowerShell dưới đây; thư mục source phải chứa hai thư mục con đã xuất. Không dùng `A3_ALLOW_MISSING_FIXTURES=1` cho nghiệm thu.

```powershell
$env:A3_DESIGN_ROOT = 'C:/Users/Admin/hp-world-work/design/asset-fix/A3'
$env:A3_SOURCE_ROOT = 'C:/Users/Admin/hp-world-work/design/asset-fix/A3-source-6fc748d0'
$env:A3_LITE_SOURCE_ROOT = $env:A3_SOURCE_ROOT
$env:A3_OUTPUT_ROOT = (Get-Location).Path
node --test tests/a3_n1_shoes.test.mjs
node --import ./tests/net/register.mjs --test tests/net/fixride.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

Tái tạo thay vì giải gói: chạy `node tools/n1_shoe_fix.mjs --source <root>/<assets|assets_lite>/N1_<Nam|Nu>.glb --design <design>/<full|lite>/N1_<Nam|Nu>_albedo_fixed.png --layer <design>/<full|lite>/N1_<Nam|Nu>_patch_layer.png --tier <full|lite> --out <checkout>/<assets|assets_lite>/N1_<Nam|Nu>.glb --redraw <proof-dir> --metrics <metrics.json>` cho bốn tổ hợp. Lệnh tuyệt đối trong manifest là lệnh của hộp; thay root trên host, giữ PNG gốc và encoder. CLI cũng giữ nguyên output hash.

5. Orchestrator nhập các commit mã/báo cáo, kiểm phạm vi theo base thật. Đưa bốn GLB đã kiểm vào assets-storage và để A20 repin/sinh bảng kích thước theo quy trình; chạy `node tools/check_assets.mjs` với đầy đủ blob và xác nhận cảnh full trên GPU thật. Không tự mở thêm vòng art review trong hộp. Ghi NOIBO_MERGED trước khi mở A12.

STATUS: GO
