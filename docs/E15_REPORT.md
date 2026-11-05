# E15 — đèn xe gần và đầu tín hiệu cầu Lạc Long

## E15FU — 05/11/2026, base noibo `a91715f`

**Bàn đo cuối đạt 108/108 ca, 180 ROI, 0 cổng trượt.** Ảnh world nguồn chốt đã đủ ngày T1/T3 và ba góc đêm T3; ROADS_DT cuối chạy riêng đạt 95,481 ms CPU <150 ms. Phần E15 gốc bên dưới là lịch sử, không phải số đo của viền 0,30 trong base hiện tại. Bằng chứng E15FU đặt tại `/work/evidence/e15fu/`; không có GPU thật trong hộp.

Kính pha gần đổi sang xanh xám `0xaabfc9` (ô tô) / `0xd2dfe7` (xe máy), roughness `0,16 → 0,06`. Normal mặt kính lồi nhẹ bắt phản xạ mặt trời/bầu trời ở T3; gradient vertex dịu giữ cảm giác bóng trên Lambert T1. Gioăng pha tối `0x242b31`, rộng hơn theo X/Y; mặt lưng kín, kính vẫn nổi 18 mm và lõi nhô 1 mm. Đây là kính opaque của material chung, chưa có truyền sáng/khúc xạ thật. Không thêm tam giác, material, group, texture, attribute, varying hay uniform. A17 vẫn giữ toàn bộ pin vùng được bảo vệ, người/poses/IK và LOD xa.

Giữ CH 25/26/27/28, cách decode `vKitLamp`, PARKED/uNight, lõi pha `(3.4,3.2,2.8)` với albedo `0x7d848a`, lõi hậu `(2.2,.08,.04)` và viền hậu `(.30,.010,.005)`. Chỉ viền pha hạ từ `(.30,.28,.24)` xuống **`(.005,.0047,.004)`** và cập nhật đúng literal pin. Giá trị này **thấp hơn khoảng gợi ý .15–.20**: glare không tăng nhưng contrast trượt ở .30 và vẫn trượt ở .15/.20. Thử thu diện tích lõi/DRL tới 50% cũng không giải được, nên loại thay đổi hình lõi. Kính bao ở T3 vẫn sáng bởi bloom; không gọi .15–.20 là đã đạt.

| TIER / phía | Min lõi/viền base 0,30 | Min sau E15FU | Glare max base → sau |
|---|---:|---:|---:|
| T1 / đầu | 1,1077 | **6,4021** | 0 → 0 |
| T1 / đuôi | 1,9109 | **1,9109** | 0 → 0 |
| T3 / đầu | 1,0358 | **1,3052** | 0 → 0 |
| T3 / đuôi | 1,4160 | **1,4160** | 0 → 0 |

Đủ 9 loại × đầu/đuôi × T1/T3 × ngày/đêm/đỗ đêm. Có 60 ROI đêm, mỗi ROI lõi lấy pixel có đủ bốn góc trong footprint; viền loại pixel lõi. Glare là pixel cả RGB≥250 **ngoài hợp footprint giãn 4 px**, đúng cổng E15, trần base×1,25 (base0 ⇒ sau phải0). Không suy glare bên trong cụm đèn từ số0 này. Đỉnh kênh màu ban ngày tăng tối đa **+1/255** (trần+12); PARKED so cùng cảnh/đèn với uNight0 có chênh emission **0**. Cổng độ sáng kế thừa vẫn core sau ≥ mean lens base. So core-core riêng, giảm tối đa 0,01203/255 do mất phần bloom/clipping của viền; không hạ cường độ/albedo lõi để giấu chênh này.

Bench dùng kit/post thật: T1 Lambert/direct; T3 Standard + SceneAOPass (AO/MSAA off) + bloom `.6/.5/1.06÷4` + FinalPass; exposure ngày1/đêm4, studio hemi/key cố định, không có sky IBL/fog/đường. `bench-base/summary.json` và `bench-after/summary.json` đều có 108 ca, 0 pageerror/console/request lỗi. Base source SHA-256 `4be005ff12e24a8cce4c508ee26eb33af34f037a892b96958a47a5ebc7b21155`; cuối `652d95c7e7e63447526df4a8fad9c652ccbd715b02124472c1df4c86fba412ec`. `lamp_metrics.json` chứa mọi ROI/cổng, `final_summary.json` chứa bảng tổng hợp. `crops/` có đủ 108 cặp 200% nearest, base trái / cuối phải, gồm ngày T1/T3 cho tất cả loại xe. `tuning-final/summary_raster.json` xác nhận trên đúng source cuối: sedan T3 ở viền .20/.18/.15 chỉ đạt 1,0960/1,1035/1,1172. `tuning/`, `core-tuning/`, `bench-initial/`, `bench-pre-final/` giữ các phương án bị loại, không tính là pass.

QA phục vụ đúng byte model base qua `--kit`, không copy checkout, không thay đèn/post. Ảnh world đóng băng source trước boot; lấy model/màu/vị trí/hướng/options của một xe traffic thật rồi dựng bản đối chiếu ở nguyên vị trí/hướng trong scene/composer game. Camera/giờ/weather/exposure trùng cho cặp ngày; traffic/NPC4/player được ẩn bằng API để tránh che. `images.py` nay từ chối ma trận thiếu/ROI rỗng và đọc lại raster của đúng thư mục, tránh cache thuộc revision khác. `followup_crops.py` không cần ảnh A17 attach lịch sử.

Ảnh world T3 nguồn chốt đã đủ **5/5**: cặp ngày10h đầu MPV (agent384), đêm21h đầu/đuôi cùng MPV, đuôi underbone (agent286). `world-t3/summary.json` ghim source SHA đúng bench, cùng camera/exposure cho cặp ngày. Ba ảnh đêm có uNight1, exposure4, bloom bật strength.6/radius.5/threshold.265; đã xem từng ảnh. Cả session0 pageerror, 0 request JS lỗi. Hộp chỉ có lite: `/assets/lechan.glb` và `/assets/N1_Nam.glb` dùng twin lite; `assets/n2s/N1_body_male.glb`, horizon land và audio full thiếu được giữ nguyên trong log. Vì vậy đây là ảnh kiểm chức năng/mỹ thuật với giới hạn input, **không phải smoke đầy đủ T3 đạt**. `world-t3-superseded` là lượt nguồn cũ đã dừng, không dùng làm ảnh cuối. Tất cả dùng **SwiftShader Vulkan (Subzero)**, Chromium156; không phải GPU thật.

Kiểm đã hoàn tất: E15/A17 **57/57** (base56/56, thêm kiểm hình kính/normal/tint/gioăng, albedo lõi cố định); signal/FIXLAMPS/NIGHTFIX/A10 **29/29**; kiểm riêng giữ byte 76 cột/2888 slot **1/1**. Không chạy lại motion/mount cầu. ROADS_DT riêng trên base đạt **77,233 ms CPU** /85,057 ms wall; cây cuối đạt **95,481 ms CPU** /118,211 ms wall, **1/1 pass**, trần150 ms nguyên vẹn. Chromium đã đóng trước lần đo cuối. `scope_preservation.json` xác nhận `roadprobe.js`, `roadnet.js`, `mapdata.js`, bài test/helpers và các module traffic/world giữ đúng byte base, nên không quy flake thời gian cũ cho thay đổi đèn. Đây là rerun riêng, không thay thế một lần whole-suite mới và không xoá lần fail lịch sử của E15. Các log tương ứng `focused_final.txt`, `signals_night.txt`, `signal_preservation.txt`, `roadprobe_base.txt`, `roadprobe_final.txt`.

Ảnh world T1 nguồn chốt cũng đủ **2/2** trước–sau ngày10h, cùng id/camera/exposure; source SHA trùng bench. `crops/inventory.json` cuối có **113 crop**:108 cặp bench,2 cặp ngày world và3 crop đêm T3 sau. Đã xem toàn bộ7 ảnh world cuối và108 cặp crop qua4 contact sheet (`crops/contacts/index.json`, hàng là9loại, cột ngày/đêm/đỗ; base trái/cuối phải), cùng crop chi tiết ngày/đêm đại diện; không dùng crop world làm số photometry studio. Lượt T1 cũ được giữ trong `world-t1-superseded`, không nhận là ảnh cuối. Bằng chứng tổng hợp/ghi chú tái lập: `/work/evidence/e15fu/README.md`.

Không làm lại mục cầu ref98/96: giữ kết luận E15 62/62 đè lòng đường, clearance −0,18 m. Cần chủ quyết phương án cần chìa phía dải giữa/giàn cao >2,6 m, hoặc chấp nhận cột xa20,7 m. Va chạm xe với mép lan can −0,18 m thuộc xe/bề rộng mặt cầu, ngoài E15FU. Không coi các việc đó là lỗi mới hay tính năng đã giao trong lượt này.

**Trước phát hành:** chủ/art director duyệt mỹ thuật trên GPU thật, đặc biệt mức viền pha thấp hơn khoảng gợi ý và bloom T3. SwiftShader chỉ kiểm chức năng/ảnh; chưa có duyệt GPU thật và không có kết luận perf. Không push/phát hành.

---

## E15 gốc — lịch sử trước E15FU

Base hộp: `adb172d` (snapshot nhánh noibo sau các merge phụ thuộc). Không có ref Git `noibo` trong hộp; kiểm phạm vi dùng commit này và `/work/base-wt`, tạo trước khi sửa. Không sửa mô phỏng, vạch dừng, điều khiển, vị trí cột, world.js hay dữ liệu đường.

**Đã kiểm:** đèn xe gần được làm lại, qua các cổng hình học và photometry phần mềm. Chưa giao đầu tín hiệu cầu vì toàn bộ hai đoạn lan can được phép chồng hình chiếu mặt đường thật. Sáu motion đã hoàn tất và loại mọi ứng viên; ảnh trong game chưa đủ ở mốc dừng80phút, không xin GO.

## Tái hiện trước khi sửa

Hai test chạy trên base trước khi sửa runtime:

```text
vehicle_base_failure.txt: ℹ fail 13
AssertionError [ERR_ASSERTION]: sedan: missing core/lens lamp codes
AssertionError [ERR_ASSERTION]: underbone_2: missing core/lens lamp codes
bridge_base_failure.txt: ℹ fail 1
AssertionError [ERR_ASSERTION]: missing parapet-mounted bridge signal head
```

Cùng lỗi core/lens xuất hiện ở cả sáu CAR_TYPES và ba BIKE_TYPES × det1/2; shader thiếu mã mới. Log đầu: `e15/vehicle_base_failure.txt`, `e15/bridge_base_failure.txt`. Chạy lại chính test đèn xe cuối trên base:15/15trượt (`vehicle_base_current_failure.txt`); trên E15:15/15đạt, A17:41/41đạt. Test cầu cuối giữ lỗi tính năng thiếu dưới `todo`, không gọi đó là đã triển khai.

## Đèn xe

| Hình học | CH / vKitLamp | RGB scene-referred × uNight |
|---|---:|---|
| Lõi pha gần |25 /5 |(3.4,3.2,2.8) |
| Kính/viền pha gần |26 /6 |(.025,.023,.020) |
| Lõi hậu gần |27 /7 |(2.2,.08,.04) |
| Kính hậu gần |28 /8 |(.05,.002,.001) |
| Pha xa / lo:true |5 /1 |**(2.6,2.4,2.0), nguyên vẹn** |
| Hậu xa / lo:true |6 /2 |**(1.6,.05,.03), nguyên vẹn** |

Gioăng tối có mặt lưng kín. Kính nhô18mm so với gioăng, thành bên kín; mặt lõi nhô thêm1mm để tránh z-fighting. Pha có projector sáu cạnh và DRL ngắn ở mép trên, hậu có dải đỏ ngang. Xe máy một lõi pha trong kính sáng dịu và lõi hậu riêng. Xe tải/xe máy dùng cover bốn góc để giữ ngân sách. Không thêm material, group, texture, uniform, varying, attribute hoặc discard; giữ một draw mỗi mesh. `hp_kit_v3` chỉ đổi cache key màu; depth/shadow không đổi. Mọi mã qua PARKED; AMBER tắt.

Sáu thử cường độ đầu cho thấy bloom T3 xoá cấu trúc khi surround=1.2/.75. Hạ riêng core lại trượt mức sáng base vốn gần clipping255. Thiết kế cuối thu diện tích core ô tô còn .18w×.28hL, DRL .29w×.02hL; core xe máy .22w×.40hL. Hai vòng sửa diện tích trong cùng phiên/page bench, rồi re-import module sản xuất từ đĩa để đo chốt. `lamp_tuning.json` giữ thử bị loại; `lamp_chosen.json` ghi lựa chọn cuối.

| Loại/detail | Base thực đo | E15 | Cap |
|---|---:|---:|---:|
| sedan | 2044 | 2076 | 2124 |
| hatch | 2100 | 2132 | 2180 |
| suv | 2080 | 2112 | 2160 |
| mpv | 2128 | 2160 | 2208 |
| van | 2128 | 2160 | 2208 |
| truck | 998 | 998 | 1014 |
| scooter_1 | 1052 | 1038 | 1200 |
| scooter_2 | 1072 | 1058 | 1200 |
| underbone_1 | 1176 | 1162 | 1200 |
| underbone_2 | 1196 | 1182 | 1196 |
| bigscooter_1 | 1100 | 1086 | 1200 |
| bigscooter_2 | 1120 | 1106 | 1200 |

A17.contracts giữ bounds/trần lịch sử: không cần nới giá trị nào. Low/far digests không sửa. **56/56 ca A17+E15 đèn xe đạt**, gồm ray từ ngoài chạm lamp trước body/bezel, cover nổi≥12mm. Shader capture qua onBeforeCompile cho Lambert/Standard kiểm mã, PARKED, uNight, legacy literal, interface và texture/discard inventory.

## Photometry

108 trường hợp trong một page load mỗi cây:9 loại × trước/sau × T1/T3 × ngày/đêm/đỗ đêm. **180 ROI,0 cổng trượt**, gồm60 ROI đêm. Footprint từ tam giác chiếu ra màn hình. Core chỉ lấy pixel có bốn góc trong polygon để bỏ phủ một phần ở biên; surround loại toàn bộ core. Glare dùng hợp footprint hai đèn, giãn4px, đếm pixel cả ba kênh≥250 bên ngoài. Giữ trung bình Rec.709 trên RGB màn hình (0..255); ghi thêm luminance tuyến tính ảnh sau. Cổng tương phản dùng RGB màn hình nghiêm hơn. Không chọn ROI thủ công theo điểm sáng.

| TIER/phía | Mean lens base (khoảng) | Mean core E15 (khoảng) | Min core/surround | Max glare base→E15 |
|---|---:|---:|---:|---:|
| 1/front | 249.821–253.928 | 254.928–254.928 | 6.1858 | 0→0 |
| 1/rear | 111.967–213.884 | 226.200–226.200 | 3.9392 | 0→0 |
| 3/front | 254.888–254.997 | 254.988–255.000 | 1.3039 | 0→0 |
| 3/rear | 162.632–234.277 | 233.975–235.799 | 1.7894 | 0→0 |

Max tăng kênh ban ngày **+9/255** (cap+12). PARKED: so ảnh đêm với cùng lighting/exposure nhưng uNight=0, **max khác biệt0**. Core ít nhất26 pixel hoàn toàn phủ. Min core−base chỉ0.001264/255 vì base gần trắng bão hoà; cần giữ giới hạn độ chính xác này khi đọc kết quả. Mỗi ROI/cổng ở `e15/lamp_metrics.json`; polygon và camera ở `bench-{base,after}/metrics.json`.

Khác game đầy đủ: studio hemi/key cố định, nền tối, không sky/env/fog/đường, AO/MSAA tắt. T1 Lambert/direct; T3 Standard + SceneAOPass/FinalPass thật từ post.js và UnrealBloomPass strength.6/radius.5/threshold1.06÷4 (đúng main.js hiện tại). Exposure ngày1/đêm4, uNight0/1. Đây là hình ảnh SwiftShader; **không có kết luận FPS hay frame-time**.

## Pin bảo vệ

Các lát dưới được hash trên `/work/base-wt`, so với E15, tất cả bằng nhau. Tổng65138byte không sửa vẫn được bảo vệ. Năm câu/vùng sửa được ghim nguyên văn, kể cả byte không đổi bên trong câu, tại `tools/qa/e15/lamp_statements.json`; inventory shader/uniform capture base tại `lamp_shader_base.json`. Không loại phần mã không sửa khỏi hợp đồng.

| Lát (đầu → cuối không gồm) | Byte | SHA256 base = E15 |
|---|---:|---|
| `BOF/EOF` → `export const CH = {` | 2639 | `5d9566ff9873b22ba43a467e2bdbced268522da44a4d624510564568eae45924` |
| `// bit 0/1/4` → `function bikeWheel(` | 28471 | `7fc85162bc948978e8a3ca74249dfec240885c4ac379c9a7849fd8da0170ec1e` |
| `export const BIKE_TYPES` → `export function motorbikeGeometry(` | 890 | `36de3c10eda2e366c4102847428ff9515805c7ec09ca2db404bf4592e1488f7e` |
| `export function riderContacts(` → `// mặt cắt thân (` | 5581 | `1caf59df928a08a6faa0490fed3c645ed40c8d8e9de14822ff127adbefd9f780` |
| `// LOD XA ô tô:` → `  else if (ch < 6.5` | 16254 | `0de8c3d275b556a75d894ff0a8dcd615e8b73d807eafd3c26d916b1e7eef2e5c` |
| `  else if (ch < 7.5)` → `  vKitLamp =` | 1238 | `954996599288e2351be1df493e348517402b7c234a1a7c67de9302f340d024c4` |
| `  float m = step(1.5, aKit.w);` → `const GL_LAMP =` | 2861 | `2cb5894ecc0865530ccd3ca6437332690f4fb8493c7bf95df68aa1591ee28984` |
| `const _mats =` → `  m.customProgramCacheKey =` | 1481 | `fbeb09bfa1e394401651f71c7441558c829d9f37020c090d48692c33dca54599` |
| `  // bóng đổ (props:` → `BOF/EOF` | 4701 | `f7c499390902fa9120dbb2ed487bb9d30579d9bf8fe1d447b0f07c261fdd4d44` |
| `  if (rider === 'ride') {↵    person(` → `  const g = K.build();↵  g.userData.shadow = [0.42` | 1022 | `84cadff35356b1899220c1615c637c57d7332117f60cba99cc7dfb6450cb0ce0` |

## Cầu: mapping và giới hạn an toàn

| Mốc | Ref / x,z |
|---|---|
| Fixture phẳng |98 / (-487.15936539336053,-480.5888508666053) |
| Production: terrain, trimmed roads, bridgeWays |96 / (-487.213805167104,-480.8098175903234) |
| Cột riêng không lọc |(-486.0941436327401,-460.121786816995),y2.25 |
| Khoảng cách line→pole |20.718307344706464m |
| Junction / road / dir / phase |(-541,-470) /ri20 /-1 /0 |

Bridge160430051, Cầu Lạc Long, kind deck,w20,ri[20], đoạn nâng i0=2..i1=63. Deck tại stop line y≈2.117624; tim parapet9.85m mỗi phía. Thử kẹp0.34m trên post0.30m thật, bracket ngang0.30m/upright0.10m, phần thấp từ0.92m trên deck. **Không có mount record sản xuất**; chưa dựng phần cứng không đạt clearance.

62 vị trí: hai phía ×31 vị trí (bước0.1m, dọc±1.5m). **62/62 có tam giác đường thật dưới tâm kẹp.** Cắt barycentric đoạn liên tục với toàn bộ tam giác đường chứng minh hợp phủ đủ[-1.5,+1.5] ở cả hai phía, không chỉ lấy mẫu. Mặt đường y2.130000/2.131500 gần đồng mức cầu. Xem `mount_static_candidates.json`, `mount_static_interval.json`. Phần thấp không thể đạt điều kiện(b) khi giữ nguyên mạng đường/vị trí.

Motion: createTraffic, seeds1/2/3 qua loader seed sẵn có, TIER1/3,600s,dt.05,player(-487,-481,y100) như CD11; chỉ chạy khi Chromium đóng. Ghi corners/midpoints/centre các lower-part và tâm kẹp riêng để xác nhận va chạm không dựa vào một bao bảo thủ. 
| Seed | TIER | Giây | Vị trí va /62 | Số overlap (vị trí×frame×xe) | Min clearance m |
|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 600 | 31 | 1224 | -0.180000 |
| 1 | 3 | 600 | 62 | 663 | -0.180000 |
| 2 | 1 | 600 | 14 | 71 | -0.180000 |
| 2 | 3 | 600 | 62 | 91598 | -0.180000 |
| 3 | 1 | 600 | 11 | 9548 | -0.141620 |
| 3 | 3 | 600 | 62 | 35282 | -0.180000 |

Không có vị trí đạt cả sáu lượt: từng seed T3 đều va62/62. Seed2/T3 có minimumPointClearance=-.18m tại tất cả62 tâm kẹp. Với bước.1m, mọi điểm giữa cách mẫu≤.05m; khoảng cách tới OBB là1-Lipschitz, nên mỗi điểm giữa cũng có một thời điểm va với clearance≤-.13m. Đây là chứng minh liên tục riêng cho motion, ngoài chứng minh road-face. T1 có ứng viên không va trong riêng một seed, không gộp chúng thành đạt. File đầy đủ: `e15/mount_motion_s{1,2,3}_t{1,3}.json.gz`, bảng `motion_summary.json`.


76 cột/2888 slot cũ giữ byte qua200 thời điểm seeded: SHA256 `ac098b96f3743f397ad5d5b367bdd5959096c478afdfc7ea4aea0d9479fb6773`. Test cầu giữ TODO tính năng thiếu, kiểm hash đang đạt. Không tạo signal_mounts.js, không sửa traffic_signals.js/world.js; cột xa và mọi dữ liệu/control nguyên vẹn. QA ghi lại thử bị loại, không đưa một gá đèn tạm vào runtime.

## Ảnh/crop

Smoke base duy nhất bằng game-shot: vào game,0pageerror,0JS/GLB lỗi, đạt. Bench base/sau đủ108 ảnh mỗi cây,640×360. Có108 crop200% nearest-neighbour (base trái/E15 phải), danh sách ROI trong `quality/e15/crops.json`; crop trong game thêm A17 reference bên phải khi cặp ảnh xong. Traffic không deterministic; summary ghi id/type/camera/teleport.

Cầu: driver mắt1.3m trên ground/deck sample,25m trước line, nhìn dọc(-.980187877,.198059764); quarter cao10m, lệch17m/lùi13m. Tọa độ thực ghi trong summary mỗi session. Base T3 lượt xe đầu0ảnh vì chưa có quần thể gần; không tính là đạt. Harness đổi sang đợi≥3xe mỗi nhóm và dùng lại phiên cầu T3 để bổ sung. Hộp chỉ có lite: giữ log fallback hai GLB; N1_body_male/horizon/audio404 ở T3 là giới hạn input, không che lỗi.

## Suite theo tên

Base:2319tests,2264pass,24fail,25skip,6todo. Final được khởi chạy13:32UTC; focused lamp tests chạy lại sau tuning cuối. Bộ signal/FIXLAMPS/NIGHTFIX/A10 bắt buộc **37/37pass**, không sửa test cũ. Final whole suite:2336tests,2279pass,25fail,25skip,7todo; **24 lỗi kế thừa +1 lỗi mới theo tên**. Lỗi mới là `ROADS_DT thật: dựng lưới ≤ 150 ms, mọi đỉnh tim đường là road`: buildCpuMs151.484 >150 trong suite (roadnet/terrain/mapdata không đổi). Rerun riêng cùng test:base147.359ms đạt,final138.308ms đạt. Không sửa test, không nới trần và không xoá lỗi khỏi bảng so sánh; strict whole-suite GO vẫn bị chặn bởi lần chạy gốc. `test_comparison.json`, `roadprobe_{base,final}_isolated.txt` giữ kết quả. Focused tests đã chạy lại trên code lamp chốt sau tuning:15/15E15 và41/41A17. Test bridge cuối:1pass/1todo, exit0 theo ngoại lệ PARTIAL; không phải feature pass.

Các tên lỗi base:

- `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms`
- `all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole`
- `first page code transfer delta stays under 10 KiB and art references have provenance`
- `full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset`
- `manifest and favicon reference exact approved F3 branded derivatives`
- `rendered guest reminder waits for its trigger and respects snooze`
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`
- `shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent`
- `shipped actor spawn timing sample (owned geometry, 30 fresh clones)`
- `tests/a12_n2_split.test.mjs`
- `tests/a13_2d.test.mjs`
- `tests/a16a_facade.test.mjs`
- `tests/a4_cde_art.test.mjs`
- `tests/act1_chess_look.test.mjs`
- `tests/j5_fidelity.test.mjs`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `tests/ui3_brand.test.mjs`

## Tự phê bình

Cores nhỏ + kính tối hơn đọc rõ hơn mảng sáng cũ; hậu thành dải đỏ có kính bao. Kính vẫn opaque dùng material chung, không có refraction/reflector thật. Projector và DRL nhỏ ở khoảng cách phố, T1 dễ chỉ còn vài pixel; core hậu T3 vẫn ngả vàng trắng khi clipping như reference, viền đỏ mang phần lớn màu. Bench studio không thay thế art director trên GPU thật. Với cầu, giữ đầu đèn xa là hạn chế nhìn thấy rõ; không tuyên bố đã đáp ứng REDO cả hai.


## Danh sách ảnh bàn giao

| Session | Ảnh world | Cases bench | Metadata camera/id |
|---|---:|---:|---|
| base-smoke | 1 | — | `base-smoke/summary.json` |
| bench-after | 0 | 108 | `bench-after/summary.json` |
| bench-base | 0 | 108 | `bench-base/summary.json` |
| bridge-base-t1-21 | 2 | — | `bridge-base-t1-21/summary.json` |
| bridge-base-t3-10 | 2 | — | `bridge-base-t3-10/summary.json` |
| bridge-base-t3-21 | 2 | — | `bridge-base-t3-21/summary.json` |
| veh-after-t1 | 4 | — | `veh-after-t1/summary.json` |
| veh-base-t1 | 12 | — | `veh-base-t1/summary.json` |
| veh-base-t3 | 4 | — | `veh-base-t3/summary.json` |

Inventory đầy đủ tên PNG: `e15/screenshot_inventory.json`. Crop/ROI: `quality/e15/crops.json`, gồm108 cặp bench,4triptych với A17 reference và cặp world T1 hiện có. Sau T1 chỉ4ảnh; T3 sau và cả ba phiên cầu sau chưa chạy. T3 base chưa đủ12ảnh. Không tính các phiên thiếu là pass. Tổng evidence dưới60MB.

Phạm vi: `git diff --quiet adb172d -- js/traffic.js js/traffic_control.js js/roadnet.js js/mapdata.js js/bridges.js js/world.js` đạt; world.js không có diff. KNOWLEDGE giữ nguyên toàn bộ prefix base, chỉ một mục E15 nối cuối. Không có asset, dependency, symlink hoặc tệp cấu hình bị cấm trong commit.

## Còn mở

- Ảnh trong game chưa đủ toàn bộ base/after×T1/T3 và ba bộ cầu sau; bench đủ, ảnh world thiếu không được tính là đạt.
- Strict whole-suite có1tên lỗi mới ở ngưỡng CPU150ms (rerun riêng đạt);24tên lỗi khác kế thừa, chưa xử lý ngoài phạm vi.
- Mount tại line cần phương án an toàn ngoài hình học/placement đang bị phong toả; không tự ý dời cột.
- Review mỹ thuật GPU thật bởi Claude; SwiftShader không chứng nhận performance.

STATUS E15 gốc (lịch sử trước E15FU): PARTIAL: đèn xe gần và bench đạt; cầu bị chặn bởi clearance, ảnh world chưa đủ và whole-suite còn1lỗi timing mới
