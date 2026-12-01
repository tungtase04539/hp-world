# A10 — địa danh ban đêm

Đã hoàn thành kit đêm, năm nhóm địa danh và kiểm tra ảnh ngày/đêm ở TIER 1/3. Chỉ sửa các file được giao, không thay ảnh chân dung,
mapdata, world/main, registry hay các module A8/A11. Không thêm ảnh, model, thư viện hoặc asset nhị phân.

Base thực tế trong hộp là `62aea8d`. Git không có object `3df64070` nên **không thể xác nhận diff với SHA yêu cầu**;
đối chiếu dưới đây dùng bản gốc được cấp. Bằng chứng: `/work/evidence/a10/requested-base-check.txt`, `base-revision.txt`,
`base-source/`. Mọi đường dẫn bằng chứng rút gọn `a10/…`, `quality/…` dưới đây đều tính từ `/work/evidence/`.

## Thay đổi theo công trình

- **Chùa Dư Hàng** — Hai bucket GPU instancing cho rồng chầu trên nóc và đầu ngói hoa sen; đèn giấy theo nhịp hiên, ô cửa
  có mask sáng. Giữ ba tầng gác chuông, đao cong và mặt bằng chữ Đinh. Giảm lưới mặt khuất, chi tiết cửa và đoạn ô tròn để
  đạt 35k/12k; loại tam giác suy biến tường minh. Dải sân dither rộng 4 m dùng đúng phép co khu đất 6 m của nền hiện hữu.
  Gộp stone/flat vào stucco để cả chi tiết mới vẫn chỉ sáu draw. Commit `5c16b55`.
- **Đình Hàng Kênh** — Hai rồng canvas chầu mặt nguyệt, dùng chung atlas với biển tên. Năm đèn giấy dưới mép hiên và ô đèn
  nghi môn sáng theo đêm; mái lớn có màu ngói cũ và mép sẫm. Sáu draw thật, cả TIER 0 vẫn giữ silhouette và đèn. Commit `fbc1757`.
- **Đền Nghè** — Gạch và ngói dùng material kit; gộp sân/gạch và gỗ/vữa/flat còn bốn draw thật. Atlas hoa chạm, câu đối,
  cửa, biển tên raster đúng 512² mọi TIER (RGBA8 + mip khoảng 1,33 MiB, trong mục tiêu khoảng 2 MiB). Kênh sáng đèn nhân
  màu texture để nan đèn còn tối. Commit `4ed029d`.
- **Bảo tàng Hải Phòng** — Vòm kẽm/đá đen có loang màu dịu, texture height canvas cho bump thật và gân hẹp 8–12 cm, nhô
  3,5 cm. Bỏ các dải trắng rộng 0,85 m khiến vòm trông như bạt. Giữ tám gân từ bản dựng mặt đứng hiện hữu; ảnh bàn giao
  không có elevation thật mới để đo độc lập số gân. Cửa kính và wash mặt tiền nối NIGHT_U. Commit `b2e907e`.
- **Nhà hát** — Atlas băng rôn 1024×512 (T2/3), 512×256 (T0/1), vẫn một draw. Bảng thông tin tại Nhà hát dày đúng 15 cm,
  có mặt in hướng cửa chính, lưng thép vẽ canvas 64², khung, hai chân và giằng. Giữ vị trí nhãn/tương tác.
  Raycast xác định mảng đỏ lớn trong audit là **lá cờ phẳng 4×2,6 m** ở `(12.758,16.5,51.91)`, không phải bảng.
  Adapter thay đúng lá cờ đó bằng vải gấp nếp có sao, neo cùng cột, hướng dọc quảng trường. Bảng và cờ chung một display
  draw, riêng băng rôn một draw; không sửa world.js. Chữ Việt công cộng có sẵn được giữ nguyên. Các ô atlas tách rời;
  test kiểm tám vùng không chồng nhau ở cả bốn TIER, và texture vân đá biển attic được clip vào đúng ô. Commit `e73f71a`.

Đèn và wash dùng uniform giờ chung; không thêm PointLight, vòng cập nhật mỗi khung hay animation. Dither cố định theo
tọa độ, cờ gấp nếp tĩnh ở mọi TIER/reduced-motion, không có bước nhảy LOD theo khoảng cách.

## API kit bổ sung, chỉ bật khi gọi

| API | Hành vi mới |
|---|---|
| `k.builder({night:{wash,height}, aliases:{…}})` | Bật attribute `lmNight=[emission,wash,coverage]`; wash ấm giảm theo cao độ và yếu trên mặt ngang. Alias gộp bucket trước flush. |
| `B.light(n)` / `B.opacity(n)` | Mask sáng và độ phủ cho các đỉnh ghi tiếp theo; đặt lại `0` / `1` sau chi tiết. Không thêm material hoặc pass. |
| `nightMaterial(source)` | Clone/cache material opt-in; shader đọc chính `NIGHT_U`. Nạp daynight lazy trong browser để CPU builder không kéo GLB Worker. |
| `vnRoof(…, {large:true})` | Mép mái sẫm, gradient ngói cũ; mặt dưới dùng ít đoạn hơn. Mặc định `false` như cũ. |
| `vnRidge(…, {hipSegments})`, `holePoly({segments})` | Cho module tự chọn số đoạn bờ mái/ô tròn; mặc định cũ được giữ. |
| `templeAtlas`, `ridgeDragons`, `lantern`, `roofTileInstances` | Canvas tự vẽ rồng, đầu ngói hoa sen, biển tên; đèn giấy có nan. |
| `B.instances(key, prototype, poses, material)` | InstancedMesh thật; buffer CPU mở rộng đủ instance để kiểm toán không đếm thiếu tam giác. |
| `B.clean(minArea=1e-6)` | Chỉ loại tam giác nhỏ khi gọi tường minh, không thay đầu ra legacy. |

Các mesh opt-in đã gộp trong Builder đặt `noMerge`: splitter của freezeStatic hiện chỉ giữ position/normal/color/uv,
sẽ mất mask nếu để gộp lại. Không thay vật liệu kit toàn cục. Snapshot 26 nhóm helper ở TIER 1/3 kiểm cả counts và SHA256
của position/normal/color/UV/index; mặc định và `night:false` khớp bản gốc. Wash cuối: chùa/đình/đền `0.16`, bảo tàng `0.12`.
Đối chiếu toàn bộ module ngoài bốn địa danh A10 ở TIER 1/3 cũng giữ nguyên tam giác, material/call, chiều cao, số vòng
va chạm và số đỉnh ngoài footprint; bằng chứng `a10/unchanged-landmarks.json`.

## Hình học

Số draw call cột trước/sau là cách đếm của `tools/lm_check.mjs` (bỏ qua `flat`). Cột cuối là số mesh/draw THẬT sau sửa,
bao gồm InstancedMesh. Số tam giác của ngói lặp đã nhân số instance. Raw: `a10/before-tier{0,1,2,3}.json`,
`final-tier{0,1,2,3}.json`, `final-tier{0,1,2,3}-actual.json`, `geometry-comparison.json`. Đây là số hình học, không phải
đo hiệu năng SwiftShader.

| Công trình | TIER | Tam giác trước → sau | Call lm_check trước → sau | Call thật sau |
|---|---:|---:|---:|---:|
| Chùa Dư Hàng | 0 | 17,179 → 11,759 | 5 → 6 | 6 |
| Chùa Dư Hàng | 1 | 17,179 → 11,759 | 5 → 6 | 6 |
| Chùa Dư Hàng | 2 | 46,818 → 32,141 | 5 → 6 | 6 |
| Chùa Dư Hàng | 3 | 59,204 → 33,119 | 5 → 6 | 6 |
| Đình Hàng Kênh | 0 | 7,965 → 8,263 | 6 → 6 | 6 |
| Đình Hàng Kênh | 1 | 7,965 → 8,263 | 6 → 6 | 6 |
| Đình Hàng Kênh | 2 | 18,411 → 17,579 | 6 → 6 | 6 |
| Đình Hàng Kênh | 3 | 22,811 → 21,163 | 6 → 6 | 6 |
| Đền Nghè | 0 | 8,546 → 8,298 | 6 → 4 | 4 |
| Đền Nghè | 1 | 8,546 → 8,298 | 6 → 4 | 4 |
| Đền Nghè | 2 | 14,632 → 13,648 | 6 → 4 | 4 |
| Đền Nghè | 3 | 17,146 → 15,386 | 6 → 4 | 4 |
| Bảo tàng | 0 | 11,209 → 11,689 | 5 → 6 | 6 |
| Bảo tàng | 1 | 11,209 → 11,689 | 5 → 6 | 6 |
| Bảo tàng | 2 | 35,417 → 36,137 | 4 → 5 | 5 |
| Bảo tàng | 3 | 36,433 → 37,393 | 4 → 5 | 5 |

Trước freezeStatic, số mesh nền lần lượt là chùa 6, đình 7, đền 7, bảo tàng 5 (T2/3) hoặc 6 (T0/1).
Sau sửa không cần miễn đếm flat: 6, 6, 4, 5/6. Chùa sau sửa không có tam giác diện tích `<1e-6 m²`, kiểm cả buffer CPU
và Float32 sau ma trận instance; diện tích nhỏ nhất đã kiểm khoảng `3.66666e-5 m²`.

Opera băng rôn thủ tục hiện dùng: 8 → 8 tam giác, 1 → 1 draw, mọi TIER; test dựng nhahat và kiểm mesh banner sau flush.
GLB adapter cũ cũng giữ 2.776 tam giác, một draw. Bảng + cờ: 50 → 156 tam giác T0/1, 50 → 188 T2/3,
4 → 1 draw (không tính cột cờ vốn giữ nguyên). Bảng mới riêng 124 tam giác. Raw: `a10/opera-geometry.json`.
Không tính cả module nhahat vào ngân sách adapter: nhahat 7 draw là lỗi nền thuộc A11, chi tiết bên dưới.

## Kiểm thử và ngoại lệ nền

| Lệnh | Kết quả và bằng chứng |
|---|---|
| `node --test tests/a10_lm_night.test.mjs` | **6/6 đạt**, cả lần chạy `HP_TIER=1`; các tiến trình con kiểm đủ TIER 0–3. `a10/a10-tests-final.log`, `a10-tests-final-t1.log`. |
| `node tools/lm_check.mjs` | Trượt cả nền và sau: Node không resolve `three` khi thiếu loader repo. `a10/base-lm-bare.log`, `after-lm-bare.log`. Không cài package. |
| `node --import ./tests/net/register.mjs tools/lm_check.mjs chuahang dinhhk dennghe baotang --both --margin 45` | Bốn module đạt; log lệnh trong a10/final-lm-owned.log; đã chạy riêng đủ bốn TIER. Sân/ao/nghi môn đình vốn ngoài footprint nhà, margin 45 m theo ghi chú nền. |
| `node --import ./tests/net/register.mjs tools/lm_check.mjs --both` | Các lỗi nền giữ nguyên: đình và Lê Chân vượt margin mặc định 15 m; NHNN 68.359/21.779 tam giác; nhahat 7 draw. `a10/base-lm-all.log`, `final-lm-all.log`. |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` | Sau: **748 bài, 729 đạt, 17 lỗi, 2 bỏ qua**. Nền: 742 bài, 723 đạt, 17 lỗi, 2 bỏ qua. Không lỗi mới; hai bài LD timing cũng trượt trên nền. `a10/base-suite.log`, `final-suite.log`, `failure-proof.json`. |

Tên từng lỗi còn lại, đều có đối chứng trong `a10/failure-proof.json` (location + lý do trước/sau):

| Test | Lý do có trên nền |
|---|---|
| `act_compact`: activities retain actual state counts and every authored coach key | Thiếu Git object `74050a34`. |
| `audio_review`: Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion | DOM giả thiếu `dots.append`. |
| `en_polish`: phone contact, call and quest labels have EN paths | Assertion chuỗi EN cũ không khớp UI hiện tại. |
| `ld_invite`: front door pictures and OG art match approved provenance | Fixture đường dẫn `assets/brand/ui3-out/hero-` không tồn tại. |
| `ld_invite`: invitation uses the site mode and preserves legal, age, identity and boot hooks | Regex front door không khớp mã nền. |
| `ld_invite`: first page code transfer delta stays under 10 KiB and art references have provenance | Thiếu lịch sử `4c29ddead…:index.html`. |
| `ld_load`: LD preload/stream/retry: dedup, tier 1 | `shared fetch does not merge placement ownership`: 1 thay vì 2, cùng location trên nền. |
| `ld_load`: LD preload/stream/retry: crash, tier 3 | `worker crash retries through main-thread fetch`: 0 thay vì 1, cùng location trên nền. |
| `ld_queue_frontage.test.mjs` | Thiếu package server `ws`. |
| `ld_queue_server.test.mjs` | Thiếu package server `ws`. |
| `npc_talk_runtime`: dialogue adds a social line, keeps original story lines, language and completion action | DOM giả thiếu `dots.append`. |
| `preship_fixset`: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | Thiếu `@electric-sql/pglite`. |
| `preship_fixset`: rollback executes recovery in order when cleanup succeeds (all production calls stubbed) | Không có `powershell.exe` trong Linux, subprocess trả status null thay vì 0. |
| `preship_fixset`: rollback executes recovery in order when cleanup fails (all production calls stubbed) | Cùng lỗi thiếu `powershell.exe` trên nền. |
| `tour_overlay_policy`: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock | Đường dẫn Chrome Windows không có trong hộp Linux. |
| `ui3_brand.test.mjs` | Thiếu `sharp`. |
| `wave7_atlas.test.mjs` | Canvas giả không trả `getImageData().data`. |

## Ảnh, camera và giới hạn môi trường

Bộ chụp `a10/capture.mjs` mở rộng `/opt/box/game-shot.mjs`: giữ launcher, chọn nhân vật, vào game, thu pageerror,
request JS/GLB, assetFetch và thống kê ảnh; thêm camera từ `ref/world_shots.mjs`, góc rõ và ghép PNG. Smoke bằng công cụ
gốc có bản nền trong `a10/base-smoke/` và bản cuối **đạt** trong `a10/final-box-smoke/` (vào game, 0 JS/GLB lỗi, font Việt đủ dấu). Chỉ một Chromium mỗi lúc, service worker bị chặn, 640×360, không đo FPS/thời gian
khung hay suy diễn hiệu năng.

Ma trận đã chụp: `?quality=lite&qaTier=1|3`, `--time 10|21`. Camera audit giữ thuật toán chọn vị trí trong `shotList()`;
tọa độ thực của từng shot ở `summary.json`. TIER 3 vẫn dựng geometry TIER 3 nhưng yêu cầu GLB full trong khi hộp chỉ cấp
lite. Lượt nguyên trạng lỗi 404 đã giữ ở `a10/base-t3-10-missing-full/`; các lượt so sánh phục vụ **cùng fixture GLB lite**
cho URL full thiếu ở cả hai phía, ghi rõ `served.liteFixtures`, không đổi tier hoặc code sản phẩm. Audio/horizon thiếu vẫn
ghi trong summary; không tuyên bố hộp này kiểm được bộ asset full hay âm thanh. Lượt ngày T3 sau có thêm request tiếng bước chân
`/assets/audio/sfx/sfx-foot-tile-01.ogg` không xuất hiện trong lượt nền ban ngày tương ứng; file này không có trong cùng bộ asset được cấp,
và A10 không thêm/sửa asset. Chi tiết `a10/other-404-comparison.json`; không gọi toàn bộ request là sạch.

Riêng góc audit Chùa TIER 1 có nền xám ban ngày/đen ban đêm ở **cả bản gốc được cấp lẫn bản sửa**, khác ảnh reference.
Bộ chụp đã chờ `world.landuse.stats.ready=true`, `uLuOn=1`, không có lỗi raster mà hiện tượng vẫn còn. Raycast hình học
ghi `horizon_ground` ở cao độ 2,035 m trên `ground_local` 2,012 m; xem `pagodaGroundPick` trong
`a10/after-t1-21/summary.json`. Raycast không mô phỏng discard của shader nên chưa kết luận nguyên nhân shader cụ thể.
Giữ nguyên ảnh audit và lớp horizon; góc trong sân dùng để đánh giá đèn/tam quan, TIER 3 để kiểm biên sân. Đây là mục
đối chiếu tiếp cho phần terrain/horizon của J4, không che giấu bằng cách tắt geometry trong ảnh A10.

Nền TIER 3 ban đêm được chụp lại trọn 14 góc sau khi phát hiện metadata camera của lượt cũ đã bị ghi đè. Bộ kiểm bắt buộc
metadata cho mọi cặp audit/clear/bảng; chỉ sáu góc pano bổ sung đã nêu mới được thiếu ảnh nền tương ứng.

Mục lục ảnh: [quality/INDEX.md](/work/evidence/quality/INDEX.md). Các file kiểm camera, source hash và dung lượng nằm ở
[a10/visual-validation.json](/work/evidence/a10/visual-validation.json).

Kết quả cuối: bốn lượt đều đạt, **60 ảnh sau sửa**, **74 ảnh ghép** (40 cặp audit, gồm reference/sau và trước/sau),
**54 camera trước/sau trùng khớp**; sáu góc pano bổ sung có ghi rõ ngoại lệ. Không có pageerror, request JS/GLB cùng
origin hỏng hoặc GLB còn lỗi ở lần tải cuối. Smoke công cụ gốc và kiểm font Việt đều đạt. Bằng chứng khoảng **48,6 MB**,
dưới trần 50.000.000 byte; số byte chính xác được ghi trong `visual-validation.json`. Nguồn bảy file sản phẩm của mọi
lượt ảnh sau khớp mã cuối; lượt nền TIER 3 đêm chụp lại khớp Git base `62aea8d` (`a10/baseline-repair-source-check.json`).

Ảnh sau nằm trong `a10/after-t{1,3}-{10,21}/`; ảnh ghép nằm trong `quality/`:

| Công trình | Cặp reference → sau và trước → sau |
|---|---|
| Chùa | `t{1,3}_{day,night}_audit_chuahang_{reference-after,before-after}.png`; thêm `clear`, `pano`, `pano-wide`. |
| Đình | `t{1,3}_{day,night}_audit_dinhhk_{reference-after,before-after}.png`; góc `clear` nhìn được đèn hiên. |
| Đền | `t{1,3}_{day,night}_audit_dennghe_{reference-after,before-after}.png`; góc `clear` qua phố không bị cây che. |
| Bảo tàng | `t{1,3}_{day,night}_audit_museum_{reference-after,before-after}.png`; góc `clear` nhìn cả hai vòm. |
| Nhà hát | `t{1,3}_{day,night}_audit_opera_{reference-after,before-after}.png`; `board-front`, `board-back`, `clear`, `pano`. |

Các ảnh Nhà hát được chụp lại sau khi kiểm atlas để bảo đảm băng rôn dọc không bị ô mặt bảng che chữ. Metadata từng lượt
được giữ trong `first-pass-summary.json` / `opera-retake-summary.json`; `summary.json` ghép camera mới đúng tên ảnh.
Lượt TIER 3 ban ngày đầu đã chụp đủ ảnh nhưng quá hạn khi ghép PNG, được chụp lại đầy đủ; không dùng lượt trượt để đạt QA.
Lượt TIER 3 ban đêm đầu bị ngắt trước ảnh thứ nhất, cũng được chạy lại đầy đủ. Công cụ chốt assetFetch rồi đóng trang game
trước bước thống kê/ghép ảnh; vẫn chỉ có một Chromium.

PNG được nén không mất dữ liệu; ảnh ghép có kiểm equality từng pixel RGB sau khi giải mã trước/sau. Không đổi kích thước
để đạt trần bằng chứng. Log kiểm nằm ở `a10/png-pair-optimization.json`.

Ảnh ghép dùng 480×270 mỗi nửa (ảnh gốc sau vẫn 640×360); reference 1280×720 được thu cùng tỉ lệ; phần hình game không sửa màu/retouch. Không gỡ cây
hay nhà để chụp. Ảnh `clear` là góc phụ, không thay ảnh audit. Các summary nền bổ sung giữ bản audit trước đó trong
`audit-summary.json`; ảnh cùng tên mới là camera đã sửa. `pano-wide` là góc phụ mới, không có ảnh nền tương ứng.

Góc bàn giao A22, dạng `[x,z,độ cao mắt, targetX,targetZ,độ cao target,FOV]` (cao độ tương đối mặt đất):

- Chùa trong sân, nhìn tam quan: `[-610.851485,1110.319923,1.7,-619.595493,1119.991651,6.5,86]` (`pano-wide`).
  Góc cận hơn `pano` dùng target cao 4,5 m, FOV 76°. Góc audit ngoài sân bị nhà/cây che; không dùng nó thay góc đi bộ A22.
- Nhà hát từ quảng trường: `[13,52,1.7,0,9,8,68]` (`pano`).
- Góc rõ bổ sung: đình `[235,1236,4.5,273,1242,5.8,58]`; đền `[-186.5,306,5.8,-160,321,4.2,62]`;
  bảo tàng `[97,-457,18,91,-492,15,57]`. Chùa `clear` cùng vị trí pano, mắt 4,2 m, target 5,8 m, FOV 76°.

## Tự phê bình hình ảnh

Ảnh cuối ở cả TIER 1/3 cho thấy đèn giấy sáng rõ, wash ấm còn giữ được bóng hiên và mái tối; vòm kẽm đọc thành khối kim loại.
TIER 3 giữ được nan đèn và nhịp cửa gỗ dưới mái, trong khi bóng của mái trên vẫn tối. Rồng card đọc được silhouette ở cỡ điện thoại nhưng mỏng ở góc ngang dọc nóc; đây là đánh đổi
có chủ ý để giữ ngân sách. Chạm khắc đền bị giản lược ở 512². Biên sân dither còn thấy hạt ở cỡ ảnh nhỏ; nền audit Chùa
TIER 1 yếu hơn reference do hiện tượng nền nêu trên. Cây phố vẫn che một phần đền và bảo tàng ở camera audit.
Chưa có elevation thật mới để chứng minh độc lập tám gân vòm; không coi ảnh audit game là nguồn đo thực địa.
Mặt tiền Nhà hát về đêm còn tối ở phần kiến trúc thuộc A11; A10 hoàn thiện băng rôn, bảng và cờ, không thay ánh sáng của
toàn bộ nhahat. Các giới hạn này nhìn rõ trong ảnh gốc và không được che bằng chỉnh màu hoặc tắt geometry.

STATUS: GO
