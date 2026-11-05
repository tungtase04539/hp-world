# E15 — đèn xe gần và đầu tín hiệu cầu Lạc Long

**Bổ sung E15FUFU 05/11/2026:** phần E15 cũ dưới đây là lịch sử. Kết quả mới nằm ở mục E15FUFU cuối báo cáo, dùng base hộp `1eaa465`. Chưa có nền/ảnh E15FU đúng phiếu ART hoặc GPU thật trong hộp; trạng thái cuối vẫn PARTIAL.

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

## E15FUFU — 05/11/2026

Đã chỉnh pha ô tô gần để kính có gradient dọc và chiều sâu, đồng thời giảm diện tích phát sáng của projector/DRL. Bản này là ứng viên để xem lại mỹ thuật; chưa đạt nghiệm thu đêm hoặc ảnh GPU thật. Không làm cầu ref98/96.

### Nền và nguồn

Hộp chỉ có commit `1eaa465` (`base`), không có lịch sử E15FU. SHA256 `js/models_kit.js` trước sửa: `136db97427301bca9a7af9274aadb319e8e07d7ef3aff42d1fc399af57ae2674`; candidate: `0f067f43e04ec1bee0415fb42756be959be4773ff309f4e5fe1b3327bba31233`. Module base nguyên văn được giữ tại `/work/evidence/e15fufu/base-models_kit.js`; các inventory ghi SHA256 candidate và từng PNG.

**Sai khác đầu vào ảnh hưởng trực tiếp mục đêm:** shader và `lamp_statements.json` của base thực tế ghim surround pha `(0.30,0.28,0.24)`, hậu `(0.30,0.010,0.005)`. Phiếu ART mô tả E15FU có pha `(0.005,0.0047,0.004)`; báo cáo E15 lịch sử còn ghi mức khác nữa. Giữ nguyên shader của base được cấp, không tái dựng E15FU bằng giá trị phỏng đoán. Vì vậy không nhận đây là so sánh trực tiếp với bản E15FU đã được ART xem ngày 05/11.

Máy không có `/dev/dri`. Renderer thực đo của các ảnh mới: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`, T3 ép bằng QA; ảnh box đều **640×360 DPR1**. Chưa có ảnh PC1280×720 hoặc phone390×844 DPR3 trên AMD890M. Không có kết luận hiệu năng.

Đính kèm chỉ có tám PNG A17 cũ và `world_shots.mjs`: script ghi snapshot `tonghop 3df64070`, viewport1280×720 và chạy qua gpulock, nhưng thiếu log GPU/hash nguồn của từng ảnh. Ảnh xe hơi ngày chủ yếu thấy đuôi xe tải và capo xe trước, không phải cặp pha gần; ảnh xe hơi/xe máy đêm thấy đuôi. Đã giữ nguyên vào `e15fufu/references/`, nguồn/hash trong `e15fufu/inputs.json`. Không gán các ảnh này cho AMD890M hoặc E15FU/E15FUFU, không tính vào mục4 đã hoàn tất.

### Hình học và quyết định viền

`carHeadGlass` dựng ba dải ngang theo cùng outline kính cũ. Màu đỉnh chuyển từ đáy `#142c3d` qua xanh trời tới đỉnh `#dceaf0`; dải sáng chiếm phần trên kính thay cho một vệt mảnh. Kính cong nhẹ thêm tối đa5mm; collar sáu cạnh xanh lạnh không phát sáng bao projector nhỏ/tối hơn. Kính vẫn opaque, không có phản xạ môi trường động hay khúc xạ mới.

Tổng diện tích chiếu lên mặt trước của core+DRL còn **43,64% base**, giảm **56,36%**, không đổi RGB phát sáng. Sedan: `0.004515836 → 0.001970910 m²` cho cả hai đèn. Toàn bộ mã từ mặt trước/sau trở về cuối tệp, shader Lambert/Standard, CH, uniforms và interface attribute được ghim theo base thực tế. Giữ một material/draw, không thêm texture hoặc xử lý mỗi khung. Toàn bộ tam giác nửa sau ô tô và xe máy det0/1/2 khớp byte base; A17 low/far và các vùng bảo vệ vẫn đạt.

| Loại | Base → candidate (tam giác) | Trần E15 |
|---|---:|---:|
| sedan |2076 →2092 |2124 |
| hatch |2132 →2148 |2180 |
| suv |2112 →2128 |2160 |
| mpv |2160 →2176 |2208 |
| van |2160 →2176 |2208 |
| truck |998 →1014 |1014 |

**Quyết định mục3:** đã ghi mức `0.005/0.0047/0.004` là dữ kiện từ phiếu ART trong KNOWLEDGE, không nhận biết lý do hạ viền khi thiếu mã/lịch sử E15FU. Chưa thử nâng 0,05–0,1: điều kiện mục2 chưa được giải và duyệt trên đúng base/GPU thật. Viền `0.30/0.28/0.24` trong snapshot này giữ nguyên byte theo ràng buộc không sửa emission.

### Ảnh đối chứng mới và giới hạn

Studio dùng kit/post thật, hemi/key cố định, không sky/IBL/đường, AO/MSAA tắt như bench E15. Cặp world dùng cảnh/game sky/IBL/post thật tại `(53,2,-459)`, subject QA procedural cùng paint, ẩn nhóm traffic và dừng lịch RAF sau boot để giữ cảnh/camera giữa hai bản. Camera fov50, mắt0,9m trên nền; cự ly4/6m đo dọc trục từ mặt đầu thân xe, không từ tâm xe. World exposure ngày `1.0634356594`, đêm4; metadata ghi từng ảnh. Đây là subject kiểm tra trong cảnh thật, không phải ảnh giao thông đang chạy. Dừng RAF chưa khóa mọi công việc `onBeforeRender`/async: bốn cặp đuôi world không cùng hash PNG dù hình học đuôi bất biến; không coi ảnh world là phép so pixel tuyệt đối. Bốn cặp đuôi studio cùng SHA256 PNG.

| Bộ bằng chứng | PNG mới | Kết quả công cụ |
|---|---:|---|
| `e15fufu/studio-final/` |16 +8 crop200% |exit0, 0pageerror/console error/request lỗi |
| `e15fufu/world/` |16 |session kết thúc143; gate ghi lỗi input, 0pageerror;8request404,7console error |
| `shots/e15fufu-smoke/` |title +1 game |game-shot exit0, trước lượt đối chứng, không dùng làm ảnh candidate |
| `shots/e15fufu-after/` |title +1 game |game-shot exit0, candidate T1/lite, 0pageerror/console error/JS-GLB lỗi |
| GPU thật E15FUFU |**0** |chưa có adapter hoặc ảnh ART đính kèm |

World giữ rõ lỗi đầu vào: `/assets/n2s/N1_body_male.glb`, `/assets/horizon/land.png` và `/assets/audio/ambience/ambience-street.ogg`; hai model `/assets/lechan.glb`, `/assets/N1_Nam.glb` được server QA fallback sang lite, có log. Sau khi lưu đủ16ảnh, công cụ ghi ngoại lệ `Capture has page/console/request errors`; lúc thu hồi session nhận mã143, không xác định nguồn SIGTERM. Không tính đây là lượt chạy sạch hoặc cổng chức năng đạt, không chép/tạo asset thay thế. Lượt studio đầu (`e15fufu/studio/`) có console404 favicon; đã giữ nguyên log trượt, bổ sung favicon data URI vào trang bench và chạy lại đủ16ảnh sạch ở `studio-final`.

Đã xem ảnh native/crop ngày4/6m và đêm4m: gradient ngày rõ hơn, projector nhỏ hơn; ở đêm kính trên nền viền0,30 vẫn gần trắng và mất tương phản dọc. Chưa nhận mục2 đạt. Các crop sau có **base bên trái, candidate bên phải**, nguồn **SwiftShader, studio640×360**, không phải ảnh GPU thật:

![Ngày 6m, SwiftShader, base trái/candidate phải](../../evidence/e15fufu/studio-final/crops/sedan_front_10h_6m.png)

![Đêm 21h 4m, SwiftShader, base trái/candidate phải](../../evidence/e15fufu/studio-final/crops/sedan_front_21h_4m.png)

Đầu xe trong game, ngày4m, cùng cảnh/camera; nguồn SwiftShader T3:

![Base: đầu xe ngày4m trong game](../../evidence/e15fufu/world/box/sedan_front_10h_4m_base.png)

![Candidate: đầu xe ngày4m trong game](../../evidence/e15fufu/world/box/sedan_front_10h_4m_candidate.png)

Ảnh đuôi ô tô/xe máy ngày10h, đêm21h có đủ hai bản trong `world/box/sedan_rear_{10,21}h_6m_{base,candidate}.png` và `world/box/scooter_rear_{10,21}h_4m_{base,candidate}.png`. Tên ảnh, SHA, source, GPU/tier, camera/exposure và drawing buffer ở `world/inventory.json`; studio tương tự. Các ảnh đuôi là đối chứng bảo toàn, không có thay đổi runtime ở đuôi.

![Đuôi ô tô đêm21h,6m: candidate, SwiftShader T3](../../evidence/e15fufu/world/box/sedan_rear_21h_6m_candidate.png)

![Đuôi xe máy đêm21h,4m: candidate, SwiftShader T3](../../evidence/e15fufu/world/box/scooter_rear_21h_4m_candidate.png)

Chỉ số studio mô tả, không phải cổng ART: trung bình hai kính, mask từ tam giác chiếu, Rec.709 RGB màn hình; contrast dọc = mean35% trên − mean35% dưới, loại core. Pixel trắng có cả ba kênh≥250; native PNG được giữ nguyên.

| Điều kiện | Contrast dọc base → candidate (/255) | Tỉ lệ pixel kính trắng base → candidate |
|---|---:|---:|
| Ngày10h,4m |−2,79 →127,68 |0 →0 |
| Ngày10h,6m |−0,86 →131,99 |0 →0 |
| Đêm21h,4m |1,19 →0,84 |17,65% →3,10% |
| Đêm21h,6m |−0,36 →−0,42 |4,14% →2,19% |

Giảm clipping không đồng nghĩa kính đêm đã đọc rõ: contrast dọc vẫn gần0. Số đo/crop tái tạo bởi `followup_metrics.py`, dữ liệu `studio-final/comparison.json`. Mục1/2/4 vẫn cần cặp GPU thật; phone DPR3 chưa được chạy trong hộp.

### Kiểm tra và chạy lại

```sh
node --test --test-concurrency=1 tests/e15_vehicle_lamps.test.mjs tests/a17_vehicles.test.mjs
node --test --test-concurrency=1 tests/e15fufu_head_glass.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/a17_vehicles.test.mjs tests/e15_vehicle_lamps.test.mjs tests/e15fufu_head_glass.test.mjs tests/fixlamps.test.mjs tests/nightfix.test.mjs tests/nightfix_tools.test.mjs tests/a10_lm_night.test.mjs tests/net/traffic_cd9_signals.test.mjs
node tools/qa/e15/followup_shots.mjs --scene studio --out /work/evidence/e15fufu/studio-final
python3 tools/qa/e15/followup_metrics.py /work/evidence/e15fufu/studio-final
node tools/qa/e15/followup_shots.mjs --scene world --out /work/evidence/e15fufu/world
node /opt/box/game-shot.mjs --name e15fufu-after --path '/index.html?quality=lite&aq=0&labels=0&server=off&weather=clear' --time 21 --shots 1 --w 640 --h 360 --settle-s 12 --hud off --timeout-s 480
```

Base focused **55/56 đạt**, E15FUFU mới **8/8 đạt**, bộ chọn cuối **93/94 đạt**, 0skip/0todo. Một lỗi cùng tên trước/sau: `E15 allowed shader statements are pinned; interfaces and texture reads equal base`; fixture `lamp_shader_base.json` cũ thiếu uniform `dispersion`, `retroreflectivity` đã có trong Three r186 của base. Không sửa fixture để che lỗi; test mới ghim nguyên shader/uniform của base thực tế. Log: `base-tests.txt`, `new-tests.txt`, `final-tests.txt`; hình học: `geometry.json`, `base-contract.json`. Không chạy toàn bộ suite cho thay đổi cục bộ này. `node --check` cho bốn tệp JS/MJS đã đổi và `git diff --check` đạt.

Công cụ đã chuẩn bị cho host GPU thật, cần đầy đủ full assets và chạy dưới GPU lock của host:

```sh
node tools/qa/e15/followup_shots.mjs --hardware --scene world --base-module /work/evidence/e15fufu/base-models_kit.js --out /work/evidence/e15fufu/gpu
```

Lệnh này tạo PC1280×720 DPR1 + phone390×844 DPR3, đầu xe ngày10h/đêm21h ở4/6m, đuôi ô tô/xe máy ngày/đêm:32PNG. Kiểm renderer thực tế và drawing buffer; từ chối SwiftShader/llvmpipe/software. Chế độ hardware chưa chạy ở hộp. Module trong lệnh là base `1eaa465` đã cấp; để duyệt đúng E15FU phải dùng module base E15FU chính xác, không thay số emission bằng phỏng đoán. Không có ảnh mới nào được gắn nguồn AMD890M khi chưa có bằng chứng.

STATUS: PARTIAL
