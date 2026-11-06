# XB6 — mùa cây, ánh sáng lá, nước và bề mặt

> Kết quả XB6F mới nhất ở cuối báo cáo. Các số và STATUS XB6 bên dưới được giữ làm lịch sử.

Triển khai đủ các mô-đun mục 1–8 và bốn hook riêng; **chưa đạt cổng GO**. 24 kiểm thử mới đạt, sáu shader khi tắt cờ khớp base và không có lỗi suite mới theo tên test. Tuy nhiên, bộ RGBA 24 view vượt noise floor; bảng màu tháng của XD4 không thể đồng thời thỏa giới hạn tổng trọng số; smoke T3 còn thiếu bằng chứng sạch. Giữ cờ tắt mặc định và chuyển kết quả cho vòng xử lý tiếp, không phát hành như một gói đã nghiệm thu.

## Môi trường, base và phạm vi

Hộp Linux 4 CPU/6 GB, Chromium SwiftShader, không GPU, tài sản lite đã cấp, không cài gói và không push. Bắt đầu khoảng 11:38 UTC ngày 05/11/2026. `noibo` là tag cục bộ trỏ root archive `76501d2`; không có lịch sử/ref noibo của máy chủ hay object e230f508 trong hộp. Worktree đối chứng: `/work/base`.

Base có `js/gfx/{budget,stats,subsys,bench,bench_route,bench_schema,perf_hud,perf_entry}.js` và `kits/*`. Không có `flags.js`, `profile.js`, `warmup.js`: dùng fallback trong `veg/gfx2.js`, không tạo file của X0d và không đăng ký warmup chưa tồn tại. `qaProfile` qua `qaAllowed()` > `window.__hp.gfx.profile` > TIER; Node thuần không probe DOM và dùng T0. Chất lượng không xét cảm ứng. X0d cần liệt kê key mới `surfaces`.

Tất cả dữ liệu cần cho game nằm trong repo, runtime chỉ import JS sinh tự động. Năm JSON XD4 giữ nguyên phần thân byte/CRLF, chỉ thêm `_source`; 17 hàng XD1, 9 lớp XD5 và ba nhánh wet/puddles/tiers XD6 giữ nguyên byte của từng hàng/nhánh. Generator deep-freeze; kiểm sinh lại trong bộ nhớ khớp byte hai module. Không đọc attach lúc chạy game, không thêm asset AI hay phụ thuộc.

Mọi thay đổi sản phẩm nằm trong allowlist. `KNOWLEDGE.md` giữ nguyên toàn bộ prefix của base, chỉ nối một mục XB6 ở cuối. Không đổi vị trí/loài/LOD/card count, dữ liệu sinh, world/main/weather, file cấu hình hay asset. Các seam bên dưới chỉ có tác dụng qua cờ tương ứng.

## API bàn giao

`season.js` không trực tiếp dùng THREE; nhập duy nhất hàm hoa gốc từ trees.js theo yêu cầu. `rawChannels` là phép nội suy dữ liệu chưa chặn để đối chiếu thiết kế; consumer dùng `channels`.

```js
createSeason({now = Date.now, data = VEG_DATA, search})
// dateKey(), date(), setPreview(presetOrMMDD|null), preview, presets
// channels(sp, hash=.5), rawChannels(sp, hash=.5), bloom(), regrowth(sp)
// tick(nowMs), onChange(fn)->unsubscribe, isTet()
realDateParts(nowMs) // Asia/Ho_Chi_Minh, fallback UTC+7, 29/2 -> 28/2
```

Preview > URL date/month > ngày thật; tick chỉ đọc lại sau 600 giây thật. `today` xem hôm nay dù URL đang ghim ngày; null trả về URL/ngày thật. Preset Xuân 03-20, Hạ 06-10, Thu 10-15, Đông 12-28, Tết theo năm thật; ngoài bảng dùng tháng-ngày năm cuối và log một lần. Tết window −21…+15 ngày. Preview không đụng storage. `mountSeasonChips(container, season)` trả `{element, unmount}`, unmount xóa preview; control DOM đã kiểm vừa 374 px trong viewport điện thoại, chưa gắn photo mode.

```js
createTreeSeason({THREE,recs,season,groups,hash,schedule,clock})
// values, write(group,recordIndex,slot), refill(), flush(), stats(), dispose()
patchTreeMaterial(mat,{THREE,profile,depth,impostor,atlas,legacy,uniforms})
vegAtlasSource() // texture + canvas còn được giữ + cell map + cellsAreSeasonal
setVegAtlasSource(provider|null) // cập nhật texture/uniform, không đổi family shader
```

Installer trả null khi tắt veg. Khi bật, `trees.gfx2.ready` là promise hoàn tất dựng understory tùy profile. Khi bật, `aSeason=(foliage,flush,turn,red)` đi cùng mọi lần regroup; loài gói vào `aInst.z` theo bội 8, shader lấy pha cũ modulo 8 để vừa tối thiểu 16 attribute WebGL2. Tính bản ghi và chép buffer đều nhường theo hạn 4 ms/256 thao tác. Twig cũ hiện ở kit T3/T2, không dựng cành mới. Placeholder đổi hue theo luminance ramp; impostor giữ thân và áp cùng coverage/tint lên pixel tán. Atlas AI đổi uniform/cell map; bake impostor theo mùa dành bước sau. Canvas vẫn theo vòng đời release/restore gốc.

`world.trees.setDate(m,d)` và `setSeason` ghim preview khi bật; `getDate` trả ngày đang xem. Số `setSeason(0..1)` giữ override bloom; null trả nguồn ngày. Hero vẫn theo ngưỡng uBloom.x cũ. Lá wrap .35, xuyên sáng theo loài/shadow/sun và profile, tắt dưới chân trời; mưa/sương ×.5. Gió dùng amp/freq/flutter theo loài và hệ số thời tiết.

```js
await createLawnSampler({world}) // LU GRASS, đường/vỉa, nước, footprint đang sống
createGrass({profile,sample,groundHeight,season}) // mesh, update(x,z), stats(), dispose()
createLitter({profile,recs,season,sample,groundHeight}) // update(x,z,gameTime01)
// grassBudget(profile), litterBudget(profile); mỗi hệ chỉ một InstancedMesh
```

Cỏ giữ cache ô 8 m, không rebuild khi camera còn trong ô, có dither/fade theo bán kính; đầu lá khô 15% Dec–Mar. Litter dùng cùng jitter cây, n=round(litter*6), bán kính .9 crown, bias 60% về bó vỉa; phố giảm .4 ở 05–06h rồi hồi dần, công viên giữ. Không bóng, root có gfxSys=veg và bounding sphere. Cỏ/litter do một frame hook chung cập nhật.

```js
applyWater2(material,{profile}) // chain shader, không thêm mesh/pass/RT
setWaterReflectionSource(texture|null) // chỉ lưu seam SSR, chưa lấy mẫu
RIPPLES_GLSL; rippleDensity(profile) // water + road puddles dùng chung
```

Nước dùng river_cam/tambac_lake, giữ shore texture/night chunk; thêm mép 0.3–1.2 m và dải ẩm. Ring mưa: ô .25 m, chu kỳ .6 s, radius ≤.12 m, chỉ perturb normal. Nước vẫn một draw trong mọi mẫu.

```js
SURFACE_CLASSES; ROAD_CLASSES; LAND_CLASSES; roadClass(layer,macroAge)
applyRoadSurfaces(material,{THREE,profile})
applyGroundSurfaces(material,{THREE,profile})
createWetInput(); wetInput() // update(dtRealSeconds,inputs?), stepAt(seconds), state()
```

Factory truyền THREE để import landuse/roadtex trong Node thuần vẫn hoạt động. Luminance procedural texel chặn vào [dark,light] trước wet/paint; giữ pattern và công thức vạch/zebra. XD6 thay hệ số wet chung; Phong shininess = clamp(2/roughness^4−2,2,256). Puddle noise thế giới × lớp × fill × ưu tiên rãnh (1 trong .6 m, giảm tới .3 ở 3 m); đất có tint nâu. E3 dùng aSurf.w làm số làn ở ribbon, nên khoảng cách rãnh ở đó lấy hw−abs(lateral UV). dryTimeMul được bàn giao trong bảng; chưa có model khô riêng từng lớp. Nguồn tạm wet_input đọc uniforms weather: rào đầy sau 480 s, phùn trần .35 sau 1500 s, khô rút 1500 s; XB4d thay seam này.

Chỉ thêm các key `__hp.gfx.veg={season,preview,stats}`, `.water={state}`, `.surfaces={state}` khi __hp có mặt; không thay object gfx hay key có sẵn.

## Hồ sơ và bảng lớp

| Profile | Leaf light | Cỏ | Litter | Ring mưa |
| --- | --- | --- | --- | --- |
| T3 | full + shadow | 30 m, ≤27.000 tuft /108k tris | 60 m, ≤6.000 /12k tris | đầy đủ |
| T2 | full + shadow | 22 m, ≤12.000 /48k tris | 60 m, ≤6.000 /12k tris | đầy đủ |
| T2M | sun, không shadow lookup | 0 | 40 m, ≤6.000 | nửa mật độ |
| T1 | wrap | 0 | 0 | tắt |
| T0 | tắt | 0 | 0 | tắt |

Mật độ cỏ T3 17²/64=4,516 tuft/m²; T2 13²/64=2,641, thấp hơn các trần 22/14 của XD4 để giữ tổng cỏ+litter ≤120k/60k tam giác. Shore animated T3/T2/T2M, static T1/T0. Không có nhánh WebGL1 mới.

| Layer road | Lớp |
| --- | --- |
| ASPHALT | ground.asphalt_new / asphalt_old (macro age ≥.42) |
| CONCRETE | ground.concrete_yard |
| GACH | ground.paver_concrete |
| CARO | ground.paver_concrete |
| TERRA | ground.paver_terracotta |
| CONSAU | ground.paver_concrete |
| CURB | ground.kerb_granite |
| DECAL | giữ nguyên |
| MACRO | giữ nguyên |
| KEHO | ground.embankment_stone |

| LU | Lớp gần nhất |
| --- | --- |
| NAT | ground.soil |
| URB | ground.concrete_yard |
| IND | ground.concrete_yard |
| PLAZA | ground.stone_paving |
| TEMPLE | ground.stone_paving |
| CAMPUS | ground.paver_concrete |
| PARKING | ground.asphalt_old |
| DIRT | ground.soil |
| GRASS | ground.grass |
| ROUGH | ground.soil |
| TURF | ground.grass |
| COURT | ground.concrete_yard |
| TRACK | ground.paver_terracotta |
| POOL | ground.stone_paving |
| MARKET | ground.paver_concrete |
| BLD | ground.concrete_yard |

| Lớp | Linear luma dark…light | Dry rough | XD6 wet row | albedo / sat / roughWet | puddles / dryTimeMul |
| --- | --- | --- | --- | --- | --- |
| asphalt_new | 0.0137…0.0436 | [0.8, 0.92] | asphalt_new | 0.55 / 1.07 / 0.22 | True / 1.2 |
| asphalt_old | 0.0436…0.1582 | [0.85, 0.96] | asphalt_old_patched | 0.5 / 1.08 / 0.28 | True / 1.3 |
| paver_concrete | 0.145…0.4531 | [0.82, 0.95] | paver_cement | 0.6 / 1.08 / 0.35 | True / 1.3 |
| paver_terracotta | 0.0649…0.2266 | [0.7, 0.9] | paver_terracotta | 0.55 / 1.1 / 0.4 | True / 1.6 |
| stone_paving | 0.2441…0.6007 | [0.7, 0.88] | terrazzo_washed_stone | 0.75 / 1.05 / 0.22 | True / 1 |
| kerb_granite | 0.1386…0.388 | [0.65, 0.85] | stone_kerb_embankment | 0.65 / 1.06 / 0.3 | True / 1.2 |
| embankment_stone | 0.0707…0.2515 | [0.8, 0.95] | stone_kerb_embankment | 0.65 / 1.06 / 0.3 | True / 1.2 |
| soil | 0.0465…0.177 | [0.88, 1] | soil_bare | 0.45 / 1.11 / 0.5 | True / 2 |
| grass | 0.0708…0.2592 | [0.85, 0.98] | grass | 0.85 / 1.06 / 0.35 | False / 1 |
| gravel | 0.1004…0.3343 | [0.88, 1] | gravel | 0.6 / 1.07 / 0.4 | False / 1.2 |
| concrete_yard | 0.1093…0.367 | [0.8, 0.95] | concrete_bare | 0.6 / 1.1 / 0.4 | True / 1.5 |

## Tái hiện trước, kiểm mùa và dữ liệu

Bảy file test được viết và chạy trước các module. Log nguyên bản: `/work/evidence/xb6/tests_new_base.txt`. Các dòng lỗi ban đầu:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/surfaces/classes.js' imported from /work/repo/tests/gfx_surfaces.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/veg/gfx2.js' imported from /work/repo/tests/gfx_veg_flag.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/veg/grass.js' imported from /work/repo/tests/gfx_veg_grass.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/veg/season.js' imported from /work/repo/tests/gfx_veg_season.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/veg/tree_season.js' imported from /work/repo/tests/gfx_veg_trees.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/js/gfx/water/water2.js' imported from /work/repo/tests/gfx_water2.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/repo/tools/gfx/xb6_data.mjs' imported from /work/repo/tests/gfx_xb6_identity.test.mjs
```

Cuối lượt: **24/24 pass**, không skip. Lệnh đúng bộ bảy file:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_veg_season.test.mjs tests/gfx_veg_flag.test.mjs tests/gfx_veg_trees.test.mjs tests/gfx_veg_grass.test.mjs tests/gfx_water2.test.mjs tests/gfx_surfaces.test.mjs tests/gfx_xb6_identity.test.mjs
```

Đã kiểm `2026-11-04T17:30Z → 11-05`, leap 2028-02-29 → 02-28, URL/date priority, mọi preset, Tết 2027→02-06, tick/change/storage, attribute/regroup, đổi atlas fake không đổi shader family, ≥2.000 vị trí loại trừ bản đồ và ≥2.000 tuft phát ra thực sự ngoài đường/vỉa/nước/footprint, caps mọi profile, clamp luminance, fill/drain, không import mạng, generator/flag-off identity. Regrowth ngày 05/11/2026: catcut **0.688838**, lop **0.409225**.

Các khoảng kiểm đều duyệt từng ngày, jitter hash=.5 tức lệch ngày bằng 0. Dữ liệu từng ngày và đủ monthly raw/bounded ở `season_checks.json` trong evidence.

| Check | Ngày từ…đến | Số ngày | Min…max | Ngưỡng | Kết quả |
| --- | --- | --- | --- | --- | --- |
| bang_red_peak | 12-25…01-20 | 27 | 0.900000…0.950000 | 0.85…1 | pass |
| bang_bare | 02-12…02-26 | 15 | 0.040000…0.085360 | 0…0.1 | pass |
| phuong_peak | 05-25…07-05 | 42 | 0.800000…0.800000 | 0.75…1 | pass |
| phuong_offseason | 10-01…04-20 | 202 | 0.020000…0.020000 | 0…0.05 | pass |
| banglang_peak | 06-05…07-08 | 34 | 0.780000…0.780000 | 0.7…1 | pass |

| Loài/kênh | Ngày trung tâm | Số đạt /1.000 | Min…max |
| --- | --- | --- | --- |
| bang/red | 01-05 | 1000 | 0.904751…0.947230 |
| bang/foliage | 02-19 | 1000 | 0.040000…0.085360 |
| phuong/flower | 06-15 | 1000 | 0.800000…0.800000 |
| banglang/flower | 06-20 | 1000 | 0.780000…0.780000 |

**Mâu thuẫn phải giữ nguyên trong kết luận:** Jan15 bàng raw red=.95 + turn=.124 =1.074. Ngay cả giảm mỗi số .03 vẫn là1.014>1, nên không có nghiệm vừa khớp ±.03 vừa có flush+turn+red≤1. Runtime ưu tiên chữ ký đỏ rồi flush rồi turn: Jan turn=.050; Dec turn=.275 thay vì .314. Test raw monthly pass (sai số lớn nhất 0.0004815), nhưng **acceptance monthly trên API channels bị thiếu** ở hai ô này. Test riêng ghi nhận mâu thuẫn, không coi đổi sang rawChannels là đã đạt acceptance.

Bảng 15 hằng tháng dưới đây là giá trị **API channels trả về**, thứ tự cột F=foliage, Fl=flush, Tu=turn, R=red, Hoa=flower, Quả=fruit. Giá trị raw ngoài hai ô bàng nêu trên nằm trong ±.03 của XD4. Litter và raw đầy đủ có trong JSON evidence.

### phuong

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.450 | 0.000 | 0.553 | 0.000 | 0.020 | 0.882 |
| 2 | 0.327 | 0.000 | 0.377 | 0.000 | 0.020 | 0.900 |
| 3 | 0.531 | 0.374 | 0.100 | 0.000 | 0.020 | 0.492 |
| 4 | 0.894 | 0.226 | 0.000 | 0.000 | 0.020 | 0.165 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.640 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.800 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.666 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.000 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.329 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.504 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.782 |
| 12 | 0.722 | 0.000 | 0.331 | 0.000 | 0.020 | 0.854 |

### bang

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.650 | 0.000 | 0.050 | 0.950 | 0.000 | 0.000 |
| 2 | 0.040 | 0.000 | 0.000 | 0.300 | 0.000 | 0.000 |
| 3 | 0.482 | 0.850 | 0.000 | 0.000 | 0.000 | 0.000 |
| 4 | 1.000 | 0.068 | 0.000 | 0.000 | 0.036 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.137 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 11 | 0.994 | 0.000 | 0.497 | 0.000 | 0.000 | 0.000 |
| 12 | 0.900 | 0.000 | 0.275 | 0.725 | 0.000 | 0.000 |

### banglang

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.616 | 0.000 | 0.186 | 0.500 | 0.020 | 0.595 |
| 2 | 0.350 | 0.000 | 0.006 | 0.176 | 0.020 | 0.432 |
| 3 | 0.653 | 0.437 | 0.000 | 0.000 | 0.020 | 0.000 |
| 4 | 1.000 | 0.068 | 0.000 | 0.000 | 0.020 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.105 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.780 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.690 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.067 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.415 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.504 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.020 | 0.531 |
| 12 | 0.900 | 0.000 | 0.278 | 0.225 | 0.020 | 0.567 |

### sau

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 2 | 0.773 | 0.000 | 0.378 | 0.000 | 0.000 | 0.000 |
| 3 | 0.850 | 0.663 | 0.000 | 0.000 | 0.000 | 0.000 |
| 4 | 1.000 | 0.000 | 0.000 | 0.000 | 0.132 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.256 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.283 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.010 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 12 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |

### xacu

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 2 | 0.910 | 0.000 | 0.250 | 0.000 | 0.000 | 0.000 |
| 3 | 0.901 | 0.450 | 0.000 | 0.000 | 0.000 | 0.000 |
| 4 | 1.000 | 0.024 | 0.000 | 0.000 | 0.000 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.020 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.122 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.136 |
| 12 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.056 |

### da

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 2 | 1.000 | 0.000 | 0.249 | 0.000 | 0.000 | 0.000 |
| 3 | 0.890 | 0.700 | 0.000 | 0.000 | 0.000 | 0.000 |
| 4 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 12 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |

### me

| Tháng/15 | F | Fl | Tu | R | Hoa | Quả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.950 | 0.000 | 0.141 | 0.000 | 0.000 | 0.000 |
| 2 | 0.567 | 0.000 | 0.283 | 0.000 | 0.000 | 0.000 |
| 3 | 0.713 | 0.400 | 0.000 | 0.000 | 0.000 | 0.000 |
| 4 | 1.000 | 0.196 | 0.000 | 0.000 | 0.052 | 0.000 |
| 5 | 1.000 | 0.000 | 0.000 | 0.000 | 0.491 | 0.000 |
| 6 | 1.000 | 0.000 | 0.000 | 0.000 | 0.380 | 0.000 |
| 7 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 8 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 9 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 10 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 11 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |
| 12 | 1.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 |

## Hook và commit

Tất cả hook là bốn commit code cuối, không squash/amend. H1 có 8 dòng thêm thuần và 3 dòng thay để bọc API; numstat tính là +11/−3. H2/H3/H4 mỗi file +2/−0. Các chain material nằm trong installer gọi ở cuối buildTrees, sau khi cả mat/depth/impostor đã được tạo. Khi tắt cờ installer trả null và không thêm attribute/material key.

| Hook | Commit | File duy nhất | Added /removed | Các dòng thay |
| --- | --- | --- | --- | --- |
| H1 | 97c86e5 | js/trees.js | 11 /3 | setSeason, setDate, getDate: thêm early delegate nếu vegX |
| H2 | 62a3252 | js/water.js | 2 /0 | không; typeof guard hỗ trợ test A15 bỏ import |
| H3 | c63b07f | js/roadtex.js | 2 /0 | không |
| H4 | 58ad37f | js/landuse.js | 2 /0 | không |

Ba dòng cũ còn nguyên phần sau guard. Không đổi bloomShare/DEFAULT_DOY/calendar khi tắt cờ. H1/H2 phải đợi X0a; H3 đợi E3+X0a; H4 đợi E8+X0a khi nhập về theo điều phối.

```text
4afdd98 XB6: nhập dữ liệu thiết kế và sinh module bất biến (mục 1)
d529fee XB6: cờ và hồ sơ đồ hoạ dự phòng X0d (mục 2)
a233cfd XB6: mùa cây theo lịch thật Việt Nam và kiểm chuyển mùa (mục 3)
c9e0667 XB6: thuộc tính mùa, atlas thay thế và xuyên sáng lá (mục 4)
837c983 XB6: màu nước phù sa, bờ ẩm và gợn mưa dùng chung (mục 6)
cb9be52 XB6: lớp mặt đường, vỉa hè và đất theo bảng ướt (mục 7)
62a8be3 XB6: cỏ theo ô và lá rụng có trần theo hồ sơ (mục 5)
1d31a2a XB6: khép API, kiểm hồi quy và công cụ bằng chứng (mục 8)
97c86e5 XB6 H1: móc mùa cây GFX2, giữ nguyên nhánh tắt cờ
62a3252 XB6 H2: móc màu nước và gợn mưa GFX2
c63b07f XB6 H3: móc bảng lớp mặt đường và vỉa hè GFX2
58ad37f XB6 H4: móc bảng lớp đất và độ ướt GFX2
```

Commit mục 8 gồm công cụ QA, tài liệu, mục KNOWLEDGE duy nhất và các sửa được phát hiện qua kiểm: packing attribute WebGL2, scheduler/copy slices, API atlas/season, hỗ trợ Node thuần và probe A15. Mọi commit có Co-Authored-By theo yêu cầu. Commit báo cáo nằm sau H4.

Đã tạm thay cả bốn hook bằng byte từ noibo rồi chạy lại cả bảy file: **21 pass, 3 fail dự kiến**, đều trong gfx_veg_trees: `tree hook: attributes, calls and date pin`; `atlas provider changes uniforms and sampling source without changing the shader family`; `visible regroup data matches records, phase packing fits minimum WebGL2 attributes`. Hai test tree-season thuần vẫn pass; tất cả flag/data/season/grass/water/surface/identity pass. Đã khôi phục byte hook rồi kiểm lại. Log: tests_without_hooks.txt.

## Flag-off shader identity

`xb6_shader_sha.mjs --root /work/base` dựng fixture 13 loài cùng water/road/ground, gọi onBeforeCompile trên ShaderLib Lambert/Depth/Standard/Phong và renderer giả WebGL2. Probe chỉ thay import NIGHT_U bằng uniform để tránh preload asset vốn có của base trong Node; không sửa shader. `tools/qa/gfx/xb6_base_sha.json` là output base. Final không cờ: cache key, source vertex/fragment và **toàn bộ tên uniform** khớp cả sáu material. Bật gfx2Override: cả sáu key và shader khác.

| Material | Base/off cache key | Enabled key | Uniform count base |
| --- | --- | --- | --- |
| tree | hpveg1 | hpveg1\|xb6-veg-T3 | 64 |
| depth | hpveg1d | hpveg1d\|xb6-veg-T3 | 19 |
| impostor | hpvegimp21 | hpvegimp21\|xb6-veg-T3 | 65 |
| water | chuỗi callback onBeforeCompile gốc (đối chiếu nguyên byte) | xb6-water-T3 | 67 |
| road | roadnet-v4-lanes-wet | roadnet-v4-lanes-wet\|xb6-surfaces-T3 | 65 |
| ground | landuse-v6-a15-lite | landuse-v6-a15-lite\|xb6-surfaces-T3 | 62 |

| Material | Vertex SHA-256 (base = final off) | Fragment SHA-256 (base = final off) |
| --- | --- | --- |
| tree | 2284fff8754e572bc5a775c6215c49654b6ce35965b64408209c7db3cb1404dd | 4f4826e144bae197362eaedadbd1b0b92710319ddb757597aa8c4e4019ffe5f4 |
| depth | 56324ec4016328bc7f8d7a09125d9f772f367446325d6771c63dd2b0f9813d18 | d10167bc86d11234d39339b395251722ff34d3a3c8a35532f362d2e60c187760 |
| impostor | 70041575c096679aacfc29ea2fe21bbcb23314de5731d72df4a0fa9909d847e5 | 51d26bc338239998ed3c8b44faad43fd899c9f6bfb5822666ef55f9b7dc49428 |
| water | bbe86f89385aac615808357785f56e196f9134a582cf5cc424de812623311481 | 5bb383a2c632d342bebbe4c230592513ae891c2900ef4cf9cd117a9ffda83eeb |
| road | 499ec8af9b664d68cbf87d3e540c9c9c7c700cb865b15397c426d1f8abccf80e | b70f97d19708876aad909e12cb446ef3b43d821611ad23cec9da5817e2e6595e |
| ground | be392891fbee4bc0584e5c39997912b9efe888b650089cd6cc2083684fcaee1a | cd2e830500eff4e6a18370e7f2984c4d41a7cd0613cb1e7360fa9589ce9487c2 |

## Flag-off RGBA: chưa đạt

Đúng bốn boot game chính, nối tiếp, không reboot theo view: (a) base T1 không cờ, (b) final T1 không cờ, (c) final T3 bật cả ba, (d) final T1 bật cả ba. Preflight shader dùng context nhỏ trong cùng browser ở c/d. Chromium 156, MSAA off, serviceWorkers block. Identity 480×270; ảnh minh họa 640×360. Dùng preserveDrawingBuffer + readPixels sau frame, so RGBA trực tiếp; không giải PNG. Raw đã xóa sau so sánh.

Mỗi view base có hai mẫu cách ít nhất 1 giây thật, có frame render giữa. Bản cuối cũng chụp hai mẫu; delta chính dùng base.a/final.a. **1/24 buffer khớp tuyệt đối** (pano_150_h090). **15/24 view vượt ít nhất một cực đại kênh hoặc số pixel khác của cặp base**; **23/24 có pixel vượt noise cục bộ từng pixel**. Không nhận là đạt pixel identity. Cặp base vốn có chuyển động lớn; phép đo này không xác định nguyên nhân từng khác biệt, không được quy hết cho nhiễu hay cho code XB6.

Bốn view aerial trong danh sách chuẩn được teleport bằng camera perspective với góc/độ xa quy đổi, không phải camera trực giao chuẩn. Công cụ nguyên bản chưa cố định toàn bộ animation. Đây là hạn chế phương pháp phải khắc phục khi host đo lại; không bỏ view hay mở rộng noise sau khi thấy kết quả.

| View | Noise max RGBA | Noise pixel | Delta max RGBA | Delta pixel | Pixel vượt noise tại chỗ |
| --- | --- | --- | --- | --- | --- |
| pano_001_h270 | 189/184/192/0 | 28712 | 185/184/193/0 | 29439 | 16718 |
| pano_001_h090 | 171/166/191/0 | 38015 | 171/169/192/0 | 38733 | 22807 |
| pano_007_h090 | 180/184/193/0 | 33307 | 180/184/193/0 | 33346 | 16478 |
| pano_014_h180 | 171/181/196/0 | 19960 | 172/181/197/0 | 23190 | 17050 |
| pano_021_h270 | 172/181/196/0 | 46660 | 221/201/196/0 | 44838 | 21280 |
| pano_055_h000 | 193/190/192/0 | 25178 | 192/184/193/0 | 25136 | 13883 |
| pano_062_h090 | 187/186/194/0 | 34268 | 187/186/192/0 | 29777 | 11486 |
| pano_085_h180 | 158/160/187/0 | 7608 | 166/165/189/0 | 7598 | 4134 |
| pano_089_h270 | 173/171/188/0 | 16369 | 173/171/188/0 | 15748 | 7829 |
| pano_092_h000 | 172/163/187/0 | 5109 | 167/159/185/0 | 4449 | 1811 |
| pano_102_h090 | 0/0/0/0 | 0 | 1/1/1/0 | 13 | 13 |
| pano_141_h000 | 162/160/156/0 | 838 | 162/160/156/0 | 838 | 1 |
| pano_150_h090 | 51/77/103/0 | 1354 | 0/0/0/0 | 0 | 0 |
| pano_190_h180 | 178/177/196/0 | 17135 | 177/175/195/0 | 16161 | 7597 |
| pano_457_h270 | 161/156/187/0 | 384 | 172/180/192/0 | 370 | 261 |
| pano_071_h180 | 154/155/186/0 | 25628 | 154/153/186/0 | 32703 | 22575 |
| cam_spawn | 187/188/191/0 | 16449 | 190/188/191/0 | 18309 | 10419 |
| cam_high_center | 189/201/191/0 | 13853 | 190/191/192/0 | 8460 | 3088 |
| cam_high_lake | 200/198/211/0 | 110092 | 200/197/195/0 | 83919 | 21257 |
| cam_street_low | 221/201/193/0 | 18168 | 183/178/191/0 | 16714 | 8372 |
| game_1 | 200/198/196/0 | 94634 | 205/197/195/0 | 38689 | 11388 |
| game_3 | 171/159/172/0 | 1068 | 174/159/172/0 | 1229 | 698 |
| game_6 | 168/159/166/0 | 1120 | 168/159/166/0 | 953 | 357 |
| game_8 | 133/109/105/0 | 414 | 143/136/133/0 | 591 | 399 |

## Calls, triangles, programs và CPU

Bằng chứng `budget.json` gộp hai tier. Đo mỗi render bằng wrapper trên renderer instance / renderBufferDirect, không sửa info.autoReset; không cộng nhầm các pass composer. Vòng drive thật ≥60 giây và hai lượt sáu view có count riêng. Sau đó tạm dừng rAF để ghép off/on cùng scene/camera và ép shadow refresh. Off ở phép ghép là khôi phục callback/key/map/color vật liệu đã lưu, ẩn hai root understory; đây không phải boot mới với cờ tắt. aSeason/phase packing vẫn tồn tại khi giả lập off, nên phép ghép chỉ được dùng cho counts, không dùng pixel identity.

C7_eye T3 còn −1.158 tam giác ngoài hai root giữa hai render; vì scene callback/lazy state vẫn có thể đổi, bảng dưới giữ cả tổng và **understory được đếm theo object**. Không coi delta tổng là số tam giác cỏ. Shadow calls không tăng; dưới T1 shadow vốn tắt. Các số không phải FPS/thời gian GPU.

### T3, ghép cặp off/on

| View | Main calls | Shadow calls | Main tris | Shadow tris | Nước calls | Understory tris on | Programs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C7_eye | 294→296 | 89→89 | 2145328→2173122 | 900401→899237 | 1→1 | 28952 | 189→191 |
| C7_high | 145→147 | 91→91 | 1983448→1997308 | 965300→965300 | 1→1 | 13860 | 190→192 |
| C7_far | 345→346 | 78→78 | 2021847→2021895 | 793112→793112 | 1→1 | 48 | 190→191 |
| C4_clear | 131→132 | 88→88 | 1267219→1267275 | 732240→732240 | 1→1 | 56 | 190→191 |
| C4_rain | 132→133 | 88→88 | 1267227→1267283 | 732240→732240 | 1→1 | 56 | 190→191 |
| C5_rain | 380→381 | 107→107 | 2176615→2176679 | 963988→963988 | 1→1 | 64 | 193→194 |

### T1, ghép cặp off/on

| View | Main calls | Shadow calls | Main tris | Shadow tris | Nước calls | Understory tris on | Programs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C7_eye | 386→386 | 0→0 | 1364507→1364507 | 0→0 | 1→1 | 0 | 92→93 |
| C7_high | 136→136 | 0→0 | 991623→991623 | 0→0 | 1→1 | 0 | 94→95 |
| C7_far | 415→415 | 0→0 | 1367944→1367944 | 0→0 | 1→1 | 0 | 92→93 |
| C4_clear | 162→162 | 0→0 | 836669→836669 | 0→0 | 1→1 | 0 | 92→93 |
| C4_rain | 164→164 | 0→0 | 836679→836679 | 0→0 | 1→1 | 0 | 92→93 |
| C5_rain | 488→488 | 0→0 | 1478448→1478448 | 0→0 | 1→1 | 0 | 92→93 |

Main delta T3 +1…+2, T1 +0; shadow delta +0, nước 1→1. Mẫu T3 lớn nhất: 7.210 grass instances/28.840 tris +56 litter/112 tris =**28.952 tris**. T1 stats: 8.622 cây, 0 grass, 0 litter. Shader/LOD tree không thêm mesh; fixture chỉ tăng đúng hai root understory ở T3.

| Tier | Off end pass 1/2 | On end pass 1/2 | Delta end | Phạm vi |
| --- | --- | --- | --- | --- |
| T3 | 189 / 189 | 191 / 191 | 2 | drive + sáu pose ban đầu |
| T1 | 94 / 94 | 95 / 95 | 1 | drive + sáu pose ban đầu |

Program length không tăng ở lượt thứ hai của pose ban đầu. **Không có log compiler-event/program-ID đầy đủ ở các lượt đã chụp**, nên không thể khẳng định 0 program mới compile sau warmup. C5 của drive ban đầu dùng anchor cũ sai phố; đã chụp và ghép counts lại ở (220.7,−456.5), nhưng chưa lặp đủ warmup/drive mới cho pose sửa. Tool đã thêm lưu program IDs và paired pass cho lần host chạy lại; không giả mạo đó thành evidence đã chạy.

Các micro-benchmark sau là **Node trên CPU**, không phải SwiftShader/GPU: 200 bước ô 8 m qua vườn trung tâm/phố cạnh, bỏ 20 bước warmup; static 10.000 update. Full-lawn dùng sampler toàn đúng và cao độ hằng; real-map dùng dữ liệu LU, đường, nước, footprint và terrain thật. Số đo trước đó khi Chromium chạy song song đã được thay bằng lượt CPU rảnh, script benchmark.mjs được giữ để tái hiện.

| Profile /sampler | Rebuild p95 ms | Static p95 ms | Max instances | Max grass tris |
| --- | --- | --- | --- | --- |
| T3 full lawn | 0.331675 | 0.000331 | 25721 | 102884 |
| T3 real map | 1.064596 | 0.000050 | 15859 | 63436 |
| T2 full lawn | 0.147321 | 0.000050 | 9633 | 38532 |
| T2 real map | 0.274392 | 0.000031 | 6655 | 26620 |

Season final CPU fixture: 8.622 cây đủ 13 loài +8.800 instance copies/22 nhóm, timer thật; tổng 102.819 ms, lát lớn nhất **2.242512 ms**. Test clock giả kiểm cả copy slices và cancellation. Trong boot c, bản timer trước khi tách copy từng lát đã ghi 20.1…66.9 ms wall-time dưới tải CPU. Bản cuối chỉ có chứng minh Node, chưa được chụp lại trên trình duyệt; **mốc ≤8 ms trình duyệt chưa được nghiệm thu**.

## Smoke và danh sách ảnh

19 PNG trong `/work/evidence/xb6/`, dưới trần30 ảnh/60 MB. Không kết luận màu chính xác, ΔE, FPS hay frame time. Bằng chứng cũ giữ nguyên lịch sử lỗi.

Boot c/T3: không pageerror hay shader error sau sửa attribute-slot preflight; nhưng có **7 request full GLB 404 lúc đầu**, ba URL lần cuối còn lỗi trong log asset: `assets/lechan.glb`, `assets/n2s/N1_body_male.glb`, `assets/N1_Nam.glb`. Máy chủ QA sau đó trả lite sẵn có cho full URL thiếu, không chép/chỉnh asset. `smoke_t3.json.pass=false` được giữ nguyên. Không tính các ảnh sau sửa server là một boot T3 sạch.

Preview lúc đầu bị requestIdleCallback đói; đã thay scheduler trực tiếp trong cùng phiên c và chụp lại C7, giữ metadata riêng t3_C7_*.json. Không reboot hay xóa lỗi đầu. Các ảnh C7 cho thấy bàng đỏ/trơ rõ ở góc riêng; số cây trong frustum metadata không phải chứng minh không bị che. Góc phượng xa300m còn nhiều nhà che, chưa chứng minh chữ ký bloom ở đúng khoảng cách. C5 đã chụp lại đúng phố và mưa, fill tạm được đưa qua update(480) để thấy puddle; điều này được ghi trong metadata, không nhận là chờ8phút thật.

Boot d/T1: pass=true, 0 pageerror, 0 JS/GLB request lỗi, 0 asset lỗi cuối, cỏ/litter0. Ảnh T1 vẫn từ pose eye/high trước wrapper hiệu chỉnh riêng cho c; không coi là bằng chứng camera40m tuyệt đối. Chỉ có lượt c đã hiệu chỉnh eye1.6/high40m.

| PNG | Nội dung/giới hạn |
| --- | --- |
| t1_C5_showers.png | T1, C5 20:30 showers; không cỏ/litter, ring tắt. |
| t1_C7_dong_eye.png | T1, Đông C7 góc thấp; camera theo teleport cũ. |
| t1_C7_dong_high.png | T1, Đông C7 cao; chưa xác minh eye40m tuyệt đối. |
| t3_C4_clear.png | T3, Tam Bạc18:15 clear; giữ shore/night chunk, không nhận kiểm màu. |
| t3_C4_showers.png | T3, Tam Bạc18:15 showers; đường gợn shader đã compile, ảnh tĩnh không đo thời gian. |
| t3_C5_showers.png | T3, đúng Điện Biên Phủ20:30 showers; mặt ướt/puddle, fill480s qua seam. |
| t3_C7_02-19_eye.png | T3 C7 02-19 trơ, eye1.6m; preview/record cập nhật xong trước chụp. |
| t3_C7_02-19_high.png | T3 C7 02-19 trơ, eye40m; preview/record cập nhật xong trước chụp. |
| t3_C7_bang_bare.png | T3, cùng góc ngày02-19: bàng mất phần lớn lá, cành lộ. |
| t3_C7_bang_dong.png | T3, góc riêng bàng ngày12-28: lá đỏ, nguyên phố/vị trí. |
| t3_C7_dong_eye.png | T3 C7 12-28 đỏ, eye1.6m; preview/record cập nhật xong trước chụp. |
| t3_C7_dong_high.png | T3 C7 12-28 đỏ, eye40m; preview/record cập nhật xong trước chụp. |
| t3_C7_far_02-19.png | T3 xa300m, preview 02-19; bố cục còn che tán, không chốt acceptance phượng xa. |
| t3_C7_far_dong.png | T3 xa300m, preview dong; bố cục còn che tán, không chốt acceptance phượng xa. |
| t3_C7_far_ha.png | T3 xa300m, preview ha; bố cục còn che tán, không chốt acceptance phượng xa. |
| t3_C7_ha_eye.png | T3 C7 06-10 hoa, eye1.6m; preview/record cập nhật xong trước chụp. |
| t3_C7_ha_high.png | T3 C7 06-10 hoa, eye40m; preview/record cập nhật xong trước chụp. |
| t3_C7_today_eye.png | T3 C7 11-05 thật, eye1.6m; preview/record cập nhật xong trước chụp. |
| t3_C7_today_high.png | T3 C7 11-05 thật, eye40m; preview/record cập nhật xong trước chụp. |

Tool chính `xb6_smoke.mjs --root DIR --boot base|identity|t3|t1` dùng một browser mỗi lệnh; đọc launch/ready từ game-shot, chọn nhân vật và solo. Phiên d dùng bản sao runner có inspector chỉ để giữ browser sau khi xong, phiên c được giữ tương tự. Các helper live chỉ truy cập browser đang có. Bản tool commit tích hợp helper đã thực thi, lỗi preflight thì fail-fast; chưa chạy lại toàn bộ bản tool sau khi tích hợp vì giữ đúng bốn boot.

## Whole suite và kiểm bổ sung

Base chạy sớm nền ở `/work/base`; final chạy ở `/work/repo`, không Chromium game đồng thời. Lệnh hai bên: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Đối chiếu **tên test**, không chỉ tổng. `tests_base.txt`, `tests_final.txt`, `suite_comparison.json` giữ kết quả; các lượt trung gian lỗi đã giữ riêng, không dùng làm final.

| Tree | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| base | 1591 | 1551 | 21 | 19 |
| final | 1615 | 1581 | 18 | 16 |

**Lỗi mới: 0. Lỗi kế thừa: 18.** Các tên kế thừa:

- `tests/a12_n2_split.test.mjs`
- `tests/a13_2d.test.mjs`
- `tests/a16a_facade.test.mjs`
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`
- `full/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `full/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nam: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `lite/N1_Nu: design, bytes, masks, normals, size, deterministic export and 5 animation times`
- `tests/a4_cde_art.test.mjs`
- `tests/act1_chess_look.test.mjs`
- `rendered guest reminder waits for its trigger and respects snooze`
- `tests/j5_fidelity.test.mjs`
- `first page code transfer delta stays under 10 KiB and art references have provenance`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock`
- `tests/ui3_brand.test.mjs`

Ba lỗi base nay pass (không nhận là sửa bởi XB6):

- `200 legal self-play plies per level from varied legal positions`
- `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms`
- `LD preload/stream/retry: crash, tier 3`

Hai test chess có ngưỡng CPU nhạy với tải; base đã chạy cùng boot a theo yêu cầu bắt đầu sớm. LD preload cũng phụ thuộc thời điểm. Ba test N1/hold-release từ skip sang pass vì base archive không có ignored lite assets trong thư mục của nó, final có tài sản được cấp; không coi đó là cải thiện do XB6.

Hai hồi quy thực đã sửa trước chốt: A15 strip-import Function thiếu gfx2On (thêm typeof guard), generator kite import landuse kéo Three/DOM vào Node (factory truyền THREE, gfx2 chỉ import device trong môi trường có window). Không sửa test cũ. Lượt hồi quy A15/J12b cùng flag/surfaces/identity:29/29 pass; cuối toàn bộ suite không có tên lỗi mới.

`waterbfs`:5/5 điểm tới được ở cả base/final. `ci_brand_grep`: output70 dòng base/final **khớp byte**, không có phát hiện mới trong file XB6. `diag`: đã thử hai bên, đều thoát trước tải game với ERR_CONNECTION_REFUSED tại127.0.0.1:8177 qua launcher; không có kết quả diag chức năng, không nhận là pass. Không dùng launcher để suy hiệu năng GPU.

## Cho các gói sau / còn mở

- X0e/XB3: texture AI qua vegAtlasSource, giữ premultiplied/linear atlas contract; dựng bake impostor theo mùa, kiểm normalization và ΔE của leaf_light targets bằng GPU host ở C7. Placeholder hiện không chứng minh màu đạt target.
- X0d: thay fallback flags/profile bằng API chính, đăng ký key surfaces và materials vào warmup khi API có; không thay semantics all/0/list.
- XB4d: thay wet_input bằng nguồn wetness/puddle chuẩn, áp dryTimeMul theo lớp. SSR: setWaterReflectionSource mới chỉ giữ texture, chưa sample.
- Chủ photo mode: mount/unmount season chips; DOM control/API đã có, chưa gắn vào UI game.
- Giữ yêu cầu chặn tổng màu và chữ ký bàng đỏ; cần điều chỉnh nguồn monthly15th/ràng buộc so khớp của Jan/Dec trước khi xác nhận acceptance. Không tự sửa JSON chủ thiết kế.
- Đo lại flag-off RGBA bằng replay/camera chuẩn và lịch animation kiểm soát; giữ toàn bộ24view và noise floor. Hiện15view vượt tiêu chí tổng và23view vượt so từng pixel.
- Chạy smoke T3 sạch với asset đủ, camera C7 eye/high chuẩn và phượng xa300m không bị che; đối chiếu final timer/copy slices trong trình duyệt. Bản cuối chỉ được kiểm scheduler bằng Node.
- Warm-up đúng các pose đã sửa (đặc biệt C5), ghi program IDs/compiler events để xác minh0 compile sau lượt đầu. Program length ổn định không đủ thay chứng cứ này.

## Kết luận cổng nghiệm thu

Mục1–8 đã có code, unit/contract tests và seam bàn giao. Bốn hook ở đúng commit/line limit; không có lỗi suite mới. Shader-off identity đạt; **pixel-off identity chưa đạt**, monthly bounded API không thể khớp dữ liệu được giao, và smoke/bằng chứng warmup/scheduler trình duyệt chưa đầy đủ. Do điều kiện identity bắt buộc cả với PARTIAL, không dùng nhãn PARTIAL cho lượt này.

STATUS: NO-GO: flag-off RGBA vượt noise floor; monthly colour constraints mâu thuẫn; smoke T3 và warmup/slice browser chưa đủ bằng chứng

## XB6F 3 — đo lại identity với animation cố định (06/11/2026)

Đối chứng là root snapshot `a4aa65f` được cấp, chứa kết quả XB6. Harness `tools/qa/gfx/xb6f_review.mjs` chạy một Chromium SwiftShader mỗi lần, viewport480×270, service workers block, MSAA off; URL không có gfx2. Date cố định2026-06-10T03:00Z, Math.random seed123456789; rawDt=0 bằng route override chỉ trong QA; reduced-motion và uTime cây=0; rAF/CSS animation dừng khi chụp, performance.now=100000. Cả24 tên từ views_std.json được giữ; aerial dùng __hp.aerial, projection perspective ghim near=.3/far=2600. Không sửa main/world/trees để phục vụ QA.

Lượt đầu còn sai projection do horizon readiness (far90000/2600); giữ tại identity-initial. Lượt khóa projection còn3 view lệch; giữ tại identity-projection. Lượt cuối thêm fence assetsBusy=false và mọi preload done/failed trước dừng animation; camera matrix bằng nhau, cả48 cặp lặp trong hai boot đều noise0. Raw RGBA gzip và thông số ở `/work/evidence/xb6f/identity/`.

**22/24 view khớp byte; pixel identity vẫn KHÔNG ĐẠT.** Hai tên lệch cuối cùng:

| View | Pixel khác /129600 | Max delta RGBA | Repeat noise |
| --- | --- | --- | --- |
| cam_high_center | 69 | 151/138/125/0 | 0 |
| game_6 | 125 | 110/117/145/0 | 0 |

Diff tập trung ở vài mảng công trình xa. Chưa chứng minh nguyên nhân còn lại; không quy hết cho gió hay asset. Đã kiểm toàn bộ js/lib/content: chỉ sáu tệp runtime/data của lượt sửa khác snapshot; các consumer đều được chặn bởi flag. Không tìm được hồi quy sản phẩm khi tắt cờ, nhưng bằng chứng ảnh chưa đủ để tuyên bố identity. Không nới noise, bỏ view hoặc sửa renderer ngoài allowlist.

Sáu shader-off (tree/depth/impostor/water/road/ground), tên uniform và cache key khớp pin gốc `tools/qa/gfx/xb6_base_sha.json`; ghi `shader-final-off.json`.

## XB6F 4 — lịch sử commit được cấp

Hộp chỉ có `main` tại root archive `a4aa65f`, không có ref box/XB6/noibo, parent hoặc các object 4afdd98,76501d2,58ad37f. Vì vậy **không thể re-split lại tám commit gốc và H1..H4** từ lịch sử thật; không dựng parent giả hoặc commit hook rỗng. Đặc tả gốc XB6.md không có trong repo/attach; đã đọc docs/gfx/XB6.md, docs/XB6_REPORT.md và primer. Hai ảnh owner trên C: không được đính kèm; không nhận đã xem chúng.

Bốn file hook js/trees.js,js/water.js,js/roadtex.js,js/landuse.js giữ nguyên byte (unchanged-contracts.json); các sửa XB6F tách theo mục. Yêu cầu git log có tám commit chức năng và bốn hook cuối **chưa đạt do thiếu lịch sử đầu vào**, dù báo cáo XB6 cũ ghi các hash gốc.

## XB6F 5 — nhựa ướt T3

`xd6_wet.json` thêm override `xb6fT3Asphalt` có chú thích yêu cầu owner; các hàng XD6 gốc giữ nguyên. `road.js` chỉ áp khi profile T3 và lớp asphalt: albedo ướt ×.94, specular .04→.055, puddle albedo .02→.008 và contrast .65→.75. Lớp khác, dry và vạch giữ công thức cũ. `surface_data.js` được sinh lại bằng `node tools/gfx/xb6_data.mjs`.

Cặp ảnh `/work/evidence/xb6f/acceptance/C5_showers_2030_before.png` và `after.png`: (220.7,-456.5),20:30,showers,T3, cùng camera/scene. Harness thay riêng callback road bằng bản XB6 rồi khôi phục; mưa/wetness=.85, puddleFill=1 sau bước QA480s (không nói đã chờ8phút). Đã xem ảnh: nhựa tối hơn nhẹ, phản sáng đèn rõ hơn; không thêm mesh/pass. Shader compile trong game không có lỗi; surface/generator/shader-off6/6 test đạt. Không đo hoặc suy hiệu năng GPU bằng SwiftShader.

## XB6F 1–2 — kết quả phượng và cỏ

Lỗi phượng được tái hiện: `flower` có.8 nhưng trước đây không đi vào aSeason. Nay sp2 dùng w=flower, ramp `veg.flower_phuong` theo cùng đường shader với bàng đỏ; cả near/impostor và atlas mùa được xử lý. Không sửa species/placement/LOD/card count. Test colour có R/G linear trung bình9.159 ngày10/06 và1.217 ngày12/01 (vàng lá chuyển mùa, không đỏ trội). `flower-before.tap` fail; sau sửa pass.

Đã xem ảnh cận thực tế `/work/evidence/xb6f/acceptance/phuong_close_ha.png` và `phuong_close_01-12.png`: cùng cây sp2 tại(-328.2508,203.2447),H10.796m,hero=-1; hạ đỏ rõ, tháng1 vàng. Attribute đọc trực tiếp trong world lần lượt[1,0,0,.8] và[.4483,0,.5714,.02]. Ảnh cận đầu từ phía nam bị bàng che, không dùng nó làm bằng chứng phượng. Ảnh300m phía nam bị nhà che; ảnh300m phía tây trong acceptance bị tán gần che. Giữ tất cả ảnh và không gọi góc bị che là đã thấy hoa xa. Bổ sung `/work/evidence/xb6f/far/phuong_300m_high_ha.png`: camera cao hơn điểm ngắm70m, khoảng cách3D đúng300m; thấy các tán đỏ trong toàn cảnh, gồm vùng cây mục tiêu giữa khung. Góc cao không thay bằng chứng góc ngang bị che.

Cỏ dùng staticLU làm ứng viên rồi loại claim plaza/parking, tam giác lát thực và hố cây. Bộ oracle độc lập dùng ray THREE trên **world XB6 gốc** trước freezeStatic; các điểm(-100,137),(-90,135),(-120,141) chạm garden_paths y2.15 trước garden_lawn y2.12 trong vùng vườn trung tâm C7. Triangle fixture trong tests/fixtures/xb6f_paving.json; raw ray hits trong paving-ray-oracle.json. Kỳ vọng không lấy từ sample.inspect hoặc thuật toán sample. Kiểm riêng claim qt_lechan quanh pose(-234,166), vị trí tuft phát ra, nền lát và hố cây xoay. Hai test mới fail trênbase, bộcỏfinal5/5pass; grass-oracle-before.tap và grass-final.tap giữ đầy đủ.

## XB6F 6 — quyết định dữ liệu mùa và kiểm cuối

**Không sửa seasons.json:** SHA256 `edfd3567dda7ffb63bc3657a363f1f9e6e432b26e6091a49a19392e3c4381f87` khớp snapshot; payload JSON (bỏ _source) khớp attach. Các hàng xung đột chính xác trong `monthly15th`:

| Species / ngày | flush | turn | red | Tổng | Vượt1 | channels hiện trả turn |
| --- | --- | --- | --- | --- | --- | --- |
| bang /01-15 | 0 | .124 | .950 | 1.074 | .074 | .050 |
| bang /12-15 | 0 | .314 | .725 | 1.039 | .039 | .275 |

**Claude Design/owner cần quyết định:** Jan không có nghiệm vừa giữ mọi ô trong±.03 vừa tổng≤1: tổng tối thiểu vẫn1.014. Dec có thể phân bổ lại trong tolerance (tổng tối thiểu.979), nhưng runtime hiện ưu tiên red nên turn lệch.039; không tự chọn dữ liệu mới. `design-conflicts.json` liệt kê đủ hai hàng; không coi rawChannels là đã đạt acceptance bounded channels.

Kiểm mục tiêu: **24 test XB6 hiện có +3 test hồi quy mới =27/27pass**,0skip; lệnh `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_veg_season.test.mjs tests/gfx_veg_flag.test.mjs tests/gfx_veg_trees.test.mjs tests/gfx_veg_grass.test.mjs tests/gfx_water2.test.mjs tests/gfx_surfaces.test.mjs tests/gfx_xb6_identity.test.mjs tests/gfx_xb6f_trees.test.mjs tests/gfx_xb6f_grass.test.mjs`. Sau bổ sung fixture ray thật, bộcỏ5/5pass; không sửa runtime sau lượt full suite. Expectation regroup cũ được cập nhật cho w=flower của sp2.

So toàn bộ suite theo **tên test**, giữ log thô và cả lỗi/skip (suite-comparison.json, isolated-checks.json):

| Suite / lệnh | Base pass/fail/skip/todo | Final pass/fail/skip/todo |
| --- | --- | --- |
| root+net: node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 'tests/*.test.mjs' 'tests/net/*.test.mjs' | 2198/29/25/6 (2258) | 2205/25/25/6 (2261) |
| 49 file nested còn lại, danh sách nested-files.txt, cùng loader/concurrency | 495/40/15/0 (550) | 498/37/15/0 (550) |
| server: node --test --test-reporter=tap --test-concurrency=1 'test/*.test.js' | 732/234/4/0 (970) | 731/235/4/0 (970) |

Hai tên mới trượt root là `200 legal self-play plies per level from varied legal positions` và `20 L3 middlegame searches: slice p95 <=8ms and max <=16ms`, trong lượt chạy cùng Chromium. Chạy riêng toàn file tests/j13b_ai.test.mjs khi không có Chrome: **base11/11,final11/11pass**. Không coi đây là sửa AI bởi XB6F.

Server còn một tên mới trượt: `speed: < 1 ms per message (p99), deterministic`. Kiểm riêng final vẫn trượt p99=1.002ms,base8/8pass; giữ đây là **gate timing chưa đạt**. Mã textfilter và test giữ nguyên hash; không sửa server/ngưỡng ngoài scope. Có23 lỗi root,37nested và234server kế thừa theo tên; thiếu dependencies (không được cấp node_modules), fixture/Git objects được giữ nguyên là lỗi/skip, không tự cài packages. Baseline là archive không có.git;6 lỗi root và3nested chuyển pass có khác biệt môi trường/Git/timing, không nhận là thành quả XB6F. Log preliminary suite chạy nhầm trên candidate được giữ dưới suite-base.tap nhưng **không dùng đối chứng**; đối chứng đúng là immutable-base.tap.

Smoke T3 đã vào game,0pageerror/0shader error, hp.diag=[]; còn404 assets/n2s/N1_body_male.glb. Full GLB được phục vụ bằng lite twin có ghi URL fallback; audio/horizon full thiếu. Không chứng nhận full-asset/GPU, warmup compiler events hoặc performance. Không gọi launcher Windows tools/qa/launch.mjs/diag.mjs/tour.mjs theo luật hộp; lấy hp.diag trong harness, không nhận đã chạy nguyên hai tool đó. Waterbfs base/final5/5.

Bằng chứng ngoài Git: `/work/evidence/xb6f/` (raw RGBA gzip, PNG, TAP, manifest hashes, script/ghi chú); game-shot đầu ở `/work/evidence/shots/xb6f-initial/`. Không cài gói, không push, không thêm asset. Bản sửa chỉ trong các module/data/docs/tools XB6 và tests.

**STATUS: NO-GO** — flag-off RGBA còn2view lệch sau khi khóa clock/camera; thiếu lịch sử thật để re-split items1–8/H1..H4; hai hàng mùa cần Claude Design/owner quyết định; T3 full-asset/warmup chưa đủ và safety p99 còn trượt. Phượng cận, oracle cỏ, điều chỉnh ướt và shader-off đã được kiểm; đây là kết quả duy nhất của vòng XB6F, không tuyên bố gói đã nghiệm thu.
