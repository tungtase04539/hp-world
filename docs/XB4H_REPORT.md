# XB4H — báo cáo tích hợp (2026-11-06)

Kết quả: **PARTIAL; release HOLD**. Các hook và bộ cài đã hoạt động trong game; chưa đạt pixel identity, zero late owned và ngân sách của mọi góc. Không push, deploy hay sửa lịch sử.

Base archive/tag `noibo`: `aefca7c5a21023fa2aad338340da06aa13c74765`. Bắt đầu 18:38:43 UTC; mốc dừng dự kiến 23:08 UTC; hồ sơ chốt trễ ở23:21UTC (không có triển khai mới sau kết quả suite cuối). Chạy một mình trong hộp, một Chromium mỗi lúc. Bằng chứng ngoài repo: `/work/evidence/xb4h/`.

## Đầu vào và stop rules

Manifest SHA256 `0224ac3050072351db8e595647cb4634c081f29ac60f63b80079baff5a34601f`; 6/6 tệp khớp cả byte và SHA256. `sha_check.json` giữ từng hàng; `requires.json` ghi 22/22 REQUIRES. Đọc primer và các mục for XB4H trước khi nối.

| Tệp đầu vào | SHA256 |
|---|---|
| XD6/data/seam_check.json | `ae769db46040a2e57091ce383855a3530efa14fc9a8ea385ca0cd7488b36350c` |
| XD6/data/xd6_look.json | `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6` |
| XD6/index.json | `b6caa2384e5bb08d2933d1872d23f9d8bd88705d3aeb0861a148e5352db6a95a` |
| XD6/SPEC.md | `c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa` |
| XD6/tools/build_xd6.mjs | `2fdcb78956db5fc92990df3b2c46e2ae9c22de725fea7f9f55f88e85d1088bdd` |
| XD6/tools/skymodel_noibo.mjs | `cda17131d0e8e04948c7cc1e80f8e0560411bc12ec9eb10d6eaa3f21d10fad91` |

Các trạng thái đã gộp:

- `docs/XB4a_REPORT.md`: STATUS: PARTIAL: đã xong tests, data/tod/chips, tool + encodes, clouds/shadow, sky/install/probe, optional LUT hook và docs; còn theo thứ tự commit: (2) strict azimuth với dữ liệu làm tròn, (3) QC KTX2 bị loại, (4) hình thái fallback, (5–6) identity K07 mặc định.
- `docs/XB4b_REPORT.md`: STATUS: PARTIAL: hoàn tất commit 1–6 và tài liệu 8; chưa đạt trần CPU tiếp đất 0,3ms từng lời gọi; bỏ item7 tùy chọn
- `docs/XB4c_REPORT.md`: STATUS: PARTIAL: 1–6 code/QA/tài liệu hoàn tất; còn footer Co-Authored-By thiếu ở commit5 a7989ab, không sửa lịch sử theo yêu cầu.
- `docs/XB4d_REPORT.md`: STATUS: GO
- `docs/G1_REPORT.md`: STATUS: GO

G1: `useGameClock()`/getter `gameClock` và `clockNow()` hiện có trong daynight; không thay nguồn G1. Bridge dùng clockNow đổi UTC+7. QA chỉ dùng `trees.getDate().doy` khi qaAllowed và có date hoặc golden. Trong boot thường: 2026-11-06/doy310 UTC+7; golden dùng ngày trong JSON. `content/gfx/textures.json` vắng, một X0e system đọc chính sách materials.json cùng origin; mọi hệ dùng fallback. XB6 có; XB7 không có. Three r186.1. T2M RT đã có depth; post/rtpool không cần sửa.

## Thay đổi và hook budgets

| Tệp | git numstat +/− | Trần | Hunk/chức năng |
|---|---:|---|---|
| js/daynight.js | 21/2 | ≤30 added, ≤6 changed | createDayNight; applySky sun/weather/ambient/exposure/env; fogDensity; fitShadow; setXb4; shadowMoved; setAerial; hidePools sau nightParks |
| js/gfx/index.js | 14/2 | ≤40 added, ≤4 changed | imports; resize compile gate; look/date/LUT; frameEnd; install; warm |
| js/weatherfx.js | 11/0 | ≤20 added, ≤4 changed | grid GLSL import; setXb4 rain; rendered sample/now/wet |
| js/gfx/surfaces/wet_input.js | 4/1 | ≤10 lines seam | đọc shared wet, không tích phân lần hai |

Đếm numstat bảo thủ tính cả dòng thay vào phần cộng. Hunk đầy đủ giữ ở `hook_hunks.diff`; main/post/rtpool/skymodel/props/weather/device và implementation sky/shadow/light/weather/materials không đổi. Mỗi hook có commit riêng, sau đó có commit sửa tập trung; không squash/amend. Chỉ thêm KNOWLEDGE cuối tệp.

Bộ cài mới đặt accessor trên Lambert/Phong/Standard/Physical. Own hook chạy trước cascade XB4b → cloud XB4a → grid XB4c → fog T1 XB4d; giữ thứ tự câu lệnh thực khi hai patch chèn sau cùng include. Khóa = ORIGINAL + `|xb4:` + patch keys; xử lý owner lưu chuỗi khóa đã ghép, clone warm, hook gán muộn, own data sweep. Bypass nằm trong info().materialPatches.bypasses; nonconfigurable gây lỗi rõ tên. XB3 chỉ nhận cascade qua accessor, a/c/d qua helper chunks trước library.warm. XB7 adapter/classFor để chủ XB7 truyền khi gộp; test stand-in chứng minh không vá hai lần.

Phát hiện khác anchor nhiệm vụ: tour-camera và assets gọi compileAsync trước _gfx.install. Gate opt-in tại resize giữ yêu cầu/render target và khôi phục descriptor khi nhả sau cài. Không nới before-lit assert. Tất cả boot bật cờ qua assert, chỉ có ba program unlit environment/PMREM từ trước. Environment texture object giữ nguyên trong toàn bộ các boot.

Shadow dùng packed cache, fixed allocation, roster instance trước cull và swap/restore trong finally; tags dynamic trước render. T0 ẩn contact cũ; T1/T0 tắt native map. Pool legacy POOL_MESH_NAMES ẩn T3/T2M/T1. Cloud/env cùng cube+PMREM cũ. Fog trước final, SSR capture ngay sau scene. XB6 nhận history pointer T3/T2 nhưng water2 chưa sample. Bloom authored chỉ T3/T2; LUT theo date khi cùng sky+grade, không nhân EV lần hai.

Rain giữ 200/800/2400/5000 particles ở TIER0/1/2/3 (128 splash trong tổng ở tier≥2). T2M2400≤3000=60% trần5000; T1/T0 800/200≤1750=35%; T3/T2 không tăng. Khi có light+weather và grid, vertex nhân `(1+3*grid)` bằng LIGHTGRID_GLSL. Rendered sample cấp wet một lần, XB6 chỉ đọc.

## Flag-off identity

Lệnh: `node tools/qa/gfx/xb4h_check.mjs --only base_T1,off_T1,base_T3,off_T3,on_T1,on_T3,on_T2M --stable-start --no-gallery --out /work/evidence/xb4h/stable_boots`. Mỗi boot là browser/context riêng, SW block, MSAA0, DPR1, engine/app RNG tách giống nhau, thời gian QA cố định; chỉ dùng lite twins đã cấp, aliases và 404 ghi thật. URL identity đúng qa/perfstatic/timefreeze/time10/weatherclear/trafficoff/aq0. Chọn nhân vật, Start+3s, 24 views_std ngày +6 đêm640×360; drive60s sau ảnh. Chờ landmark/asset và reduced motion cho cả hai cây. Có lần đợi font phải resume rAF; không đổi pixel threshold.

| Profile | Start programs base/final | key+vertex/fragment SHA set | Descriptor | Pixel exact /30 | Cửa 1 |
|---|---:|---|---|---:|---|
| T1 | 84/84 | identical | identical | 11 | FAIL pixel |
| T3 | 173/173 | identical | identical | 14 | FAIL pixel |

Adjacent A/A phần lớn exact; snapshot `stable_identity_t1.json`, `stable_identity_t3.json` giữ mean/p95/max ΔE2000, diffPixels, max channel và pose/weather/exposure cho từng góc. Không dùng SwiftShader kết luận màu hay timing. Các sai khác còn gồm điểm tròn tiếp đất/fragment cây và số ít pixel rounding; nguồn chưa xác định đủ để kết luận vô hại. Full RGBA ở stable_boots; các lượt khám phá cũ được thay bằng bộ ổn định, SHA tệp bỏ trùng trong manifest evidence.

Đo A/A độc lập: checker chạy cả base làm off_T1/off_T3 vào independent_aa. T1 đã hoàn tất, dùng floor theo từng góc của hai lần BASE; vẫn 15/30 góc ngoài floor (`identity_independent_t1.json`). T3 đã hoàn tất; còn 5/30 góc ngoài floor (`identity_independent_t3.json`). Không lấy base/final delta làm A/A. `independentAA` là đối số thứ tư của comparator.

## Flag-on smoke và chương trình sau Start

| Boot | page/console errors | before-lit assert | grid/pools/env | Start programs | Late surviving / creation events / owned events |
|---|---|---|---:|---|
| on_T3 | 0/0 | True | grid=True; 4 pools hidden; env=True | 199 | 2/10/4 |
| on_T2M | 0/0 | True | grid=True; 4 pools hidden; env=True | 182 | 0/8/4 |
| on_T1 | 0/0 | True | grid=True; 4 pools hidden; env=True | 166 | 6/8/4 |

T3 sky1024/2layers/8steps, packed live/far/dynamic shadows, grid512+256, SSR16/fog/wisps. T2M390×844 mobile/DPR1 sky512/2layers, static cascade/contact, grid512+128, fog/bolt, SSR tắt mặc định. T1sky256/1layer, contacts, grid256, vertex fog; wet/flash hiện diện. Các info() đầy đủ trong stable_boots/on_*/summary.json. Bốn API __hp.gfx.sky/shadow/light/weather có trên các profile áp dụng; info.sky/light/weather nhận fallback, zero page/console errors. `objectsAttached:false` của weather installer là mô tả layer gốc, bridge đã attach bolt/wisps.

Drive:8 std views, giờ10→17:20→21→05:45, weatherclear→showers→thunderstorm→fog,60 giây lịch scripting; CPU có thể làm lệnh dài hơn, không dùng làm số perf. Trên cả ba boot **4 owned creation events sau Start**, vì vậy không đạt zero compile. Sau khi warm landmark/horizon, nhánh còn lại thuộc NPC/hoạt động/biến thể depth. Một số program bị dispose nên chỉ đếm surviving sẽ báo sai0; checker giữ cả creation journal.

Danh sách đầy đủ cacheKey+source: `stable_boots/on_*/late_creation.sources.json.gz`; hashes/name/key/ownership trong summary. Từng owned event:

- on_T3: id204, `(anonymous)`, key SHA256 `a21cf3729f24a31d30cfc881a6729d53cbd85dac35723efbbbfe2b955115666a`, tail `se,false,false,false,,true,false,0,,0,1,0,3,0,1,0,0,1,0,0,0,0,1,5,0,0,0,8388624,8391683,srgb,fish-fx-v1|xb4:gfx4b:v1:T3:0:3:1|gfx2:xb4a:cloud-shadow:v1:T3|gfx2:xb4c:v1:T3`.
- on_T3: id207, `(anonymous)`, key SHA256 `4e43bb9bb04e29caabaaec80a9cc97fa6ef9c4dc2c4b8281748977047b0554b1`, tail `0,3,0,1,0,0,1,0,0,0,0,1,5,0,0,0,8388624,8520707,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}|xb4:gfx4b:v1:T3:0:3:1|gfx2:xb4a:cloud-shadow:v1:T3|gfx2:xb4c:v1:T3`.
- on_T3: id208, `(anonymous)`, key SHA256 `b80f12a61318be1d22ac152fad525e66ea6d9ad5dde472fe05d6ba5bf208b5ee`, tail `se,false,false,false,,true,false,0,,0,1,0,3,0,1,0,0,1,0,0,0,0,1,0,0,0,0,8388624,8391683,srgb,fish-fx-v1|xb4:gfx4b:v1:T3:0:3:1|gfx2:xb4a:cloud-shadow:v1:T3|gfx2:xb4c:v1:T3`.
- on_T3: id211, `(anonymous)`, key SHA256 `de7f5b0c961fe2924285e7fae3abb5de62509cb5f453a94e2c184b0518a31c5b`, tail `0,3,0,1,0,0,1,0,0,0,0,1,0,0,0,0,8388624,8520707,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}|xb4:gfx4b:v1:T3:0:3:1|gfx2:xb4a:cloud-shadow:v1:T3|gfx2:xb4c:v1:T3`.
- on_T2M: id185, `(anonymous)`, key SHA256 `88a05e1a9c51d25a7cf88a628b54507ac6fc42cbbd9ad666f445e3b7b1fafb91`, tail `false,false,false,,true,false,0,,0,1,0,3,0,1,0,0,1,0,0,0,0,1,5,0,0,0,8388624,8391683,srgb,fish-fx-v1|xb4:gfx4b:v1:T2M:0:1:0|gfx2:xb4a:cloud-shadow:v1:T2M|gfx2:xb4c:v1:T2M`.
- on_T2M: id188, `(anonymous)`, key SHA256 `044deda0e32109ccaa462f9c056f82655ac0804945543a5f30c2e22a34bea8e1`, tail `,0,1,0,0,1,0,0,0,0,1,5,0,0,0,8388624,8520707,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}|xb4:gfx4b:v1:T2M:0:1:0|gfx2:xb4a:cloud-shadow:v1:T2M|gfx2:xb4c:v1:T2M`.
- on_T2M: id189, `(anonymous)`, key SHA256 `c24bebbab9b62090c955a1ca66e5e381966ebcdf8ea54b0b20efec66683a148c`, tail `false,false,false,,true,false,0,,0,1,0,3,0,1,0,0,1,0,0,0,0,1,0,0,0,0,8388624,8391683,srgb,fish-fx-v1|xb4:gfx4b:v1:T2M:0:1:0|gfx2:xb4a:cloud-shadow:v1:T2M|gfx2:xb4c:v1:T2M`.
- on_T2M: id192, `(anonymous)`, key SHA256 `9fdfea2cfa6f279b6895428f07e24e3e5fee76d75888ba32791ffb8d2caf7904`, tail `,0,1,0,0,1,0,0,0,0,1,0,0,0,0,8388624,8520707,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}|xb4:gfx4b:v1:T2M:0:1:0|gfx2:xb4a:cloud-shadow:v1:T2M|gfx2:xb4c:v1:T2M`.
- on_T1: id169, `Material_0.003`, key SHA256 `c131ab8f1a2cc56ebb57a851a924e87ff2249efd2110ff107235674331658cc4`, tail `,0,0,0,0,1,0,0,0,0,8421456,8521763,srgb,npc4_clothmask_v1:npc4_dither_v1|xb4:gfx4b:v1:T1:-1:0:0|gfx2:xb4a:cloud-shadow:v1:T1|gfx2:xb4c:v1:T1|gfx2:xb4d:river-fog-vertex:v1`.
- on_T1: id170, `(anonymous)`, key SHA256 `0335c2bea8e734111b4e6fe5741ecc66f3519fdc1d6213894db80141a747c914`, tail `3,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}:npc4_dither_v1|xb4:gfx4b:v1:T1:-1:0:0|gfx2:xb4a:cloud-shadow:v1:T1|gfx2:xb4c:v1:T1|gfx2:xb4d:river-fog-vertex:v1`.
- on_T1: id173, `(anonymous)`, key SHA256 `746fae363457e196a6e8858077d1b690465e5ddd11d8cf6c1683e2bfe83b2e11`, tail `e,0,,0,1,0,3,0,1,0,0,1,0,0,0,0,1,5,0,0,0,8388624,8390659,srgb,fish-fx-v1|xb4:gfx4b:v1:T1:-1:0:0|gfx2:xb4a:cloud-shadow:v1:T1|gfx2:xb4c:v1:T1|gfx2:xb4d:river-fog-vertex:v1`.
- on_T1: id176, `(anonymous)`, key SHA256 `16ba66e100c1cf803b0f62448c3e7db092d053de21fc99c7dc74c85a71bb16f8`, tail `,8388624,8519683,srgb,onBeforeCompile( /* shaderobject, renderer */ ) {}|xb4:gfx4b:v1:T1:-1:0:0|gfx2:xb4a:cloud-shadow:v1:T1|gfx2:xb4c:v1:T1|gfx2:xb4d:river-fog-vertex:v1`.

Base/off cùng drive: T1 8 surviving late mỗi bên; T3 33 mỗi bên. T1 on6 surviving/8 creation, T3on2/10; other events=4/6 và không vượt surviving off8/33. So sánh creation-event base/off cũng lưu trong summary. Thiếu offT2M tương ứng, không tuyên bố gate total của T2M đạt. Full other-late keys giữ ở `lateCreationEvents`/`latePrograms`, không giấu anonymous.

Asset thiếu trong bộ lite: `/assets/n2s/N1_body_male.glb` 404 và last GLB error, fallback N1 vẫn vào game. Các abort lechan trước đó được giữ log và last success. Vì có GLB thiếu, smoke tài nguyên cũng FAIL; không gọi thiếu asset là đạt. Info boot vẫn chỉ dùng dữ liệu được cấp, không tải mạng ngoài.

## Golden gallery

Đã gọi golden.apply cho C1main+variant,C3main,C4main+variant(+Jun20),C5main,C6variant,C8main ở T3/T2M:18 PNG. Sau mở ảnh, phát hiện toDataURL ở task riêng sau buffer present tạo ảnh đen: **toàn bộ18 ảnh INVALID**, không đưa vào gallery nghiệm thu. `gallery_invalid.json` ghi tên; raw summary/legend giữ nguyên. Công cụ đã sửa render+read trong cùng evaluate và chặn blank. `verified_live.png` đã mở xác nhận có cảnh T3 sau sửa, nhưng không phải golden set. Theo cut order, không reshoot gallery trước identity; Acceptance3 còn mở.

Golden JSON trên archive thực đã pin C4variant và C8variant20Jun (khác mô tả snapshot cũ của nhiệm vụ). Không sửa JSON; C4variant as-filed và manualJun20 hiện cùng ngày. X0c/XB10 cần xác nhận lại pins với XD6§2.3, không áp change giả khi dữ liệu đã đúng.

## Counts và budgetFor

Chỉ calls/triangles/programs; không đo FPS/GPU/frame-time. callsShadow là packed cache cộng split, không gồm pass contact/main; view đêm cache có thể reuse. Bảng on/off cùng view; T2M off chưa có. `callsTotal` trong raw gồm post, dùng để so callsTotal budget.

| Profile/view | Main calls off/on | Shadow calls off/on | Tris main/shadow on | Programs off/on | Vượt budget |
|---|---|---|---|---|
| T3/h10-pano_001_h270 | 268/271 | 95/41 | 2354372/92300 | 206/209 | không trong số đã đo |
| T3/h21-pano_085_h180 | 235/235 | 54/8 | 2171927/83704 | 206/209 | không trong số đã đo |
| T3/h21-pano_007_h090 | 483/478 | 84/8 | 2839998/83520 | 206/209 | callsMain |
| T2M/h10-pano_001_h270 | —/169 | —/0 | 2079649/0 | —/190 | trisTotal |
| T2M/h21-pano_085_h180 | —/138 | —/0 | 1627799/0 | —/190 | không trong số đã đo |
| T2M/h21-pano_007_h090 | —/264 | —/0 | 2457652/0 | —/192 | callsMain, callsTotal, trisTotal |
| T1/h10-pano_001_h270 | 338/337 | 0/0 | 1141943/0 | 92/172 | callsMain, callsTotal, trisTotal, programsOverBase |
| T1/h21-pano_085_h180 | 258/256 | 0/0 | 1065754/0 | 92/172 | callsMain, callsTotal, trisTotal, programsOverBase |
| T1/h21-pano_007_h090 | 586/580 | 0/0 | 1527879/0 | 92/172 | callsMain, callsTotal, trisTotal, programsOverBase |

Trần: T3main380/total650/tris6M/+12program; T2M180/260/1.8M/+8; T1 140/180/1M/+6. Các hàng vượt đưa XH1 (`over_budget.json`); không tối ưu/tune look theo SwiftShader. Không có memory GPU đo thật.

## Test, diagnostics và PROVIDES

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs` chạy ở hai cây, logs tests_base.txt/tests_final_end.txt. Không sửa test hiện hữu.

| | tests | pass | fail | skip | todo |
|---|---:|---:|---:|---:|---:|
| Base | 2371 | 2254 | 11 | 105 | 1 |
| Final | 2386 | 2268 | 15 | 102 | 1 |

11 lỗi base vẫn có tên tương ứng. Bốn tên mới đều là assertion isolation đời trước mâu thuẫn consumer bắt buộc; giữ nguyên tests, không né scanner hay giả báo xanh:

- XB4a runtime import allowlist, no new game imports, no network or obsolete renderer API
- XB4b modules import without browser globals and no game module imports shadows
- XB4d new modules import without DOM and contain only authorised imports, no runtime consumers
- vendor integrity, inert runtime imports, game isolation and WebGL2-only new code

Chi tiết toàn bộ tên base/final: suite_comparison_end.json. LD preload/stream/retry dao động trong lượt giữa; recheck final21/21, base cũng tái hiện lỗi; final whole-suite cuối không còn tên LD mới. Các lỗi chess giới hạn thời gian không dùng làm bằng chứng perf engine.

Test mới15/15 đạt; cùng X0d tổng30/30. Kiểm đỏ trên base giữ ở tests_final_on_base.txt; dòng thực:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/xb4_install.js' imported from /work/base/tests/gfx_xb4h_patches.test.mjs
✖ tests/gfx_xb4h_patches.test.mjs (788.065813ms)
```

Trường hợp cache-string mới cũng có unit test. Đã kiểm patch order, khác own hooks khác khóa, default stable, late assignments, XB3, actor stand-in, off descriptors, date, shadow roster, compile gate/target restoration và XB6 no-double-integration.

Water BFS:5/5 base và final, raw logs giữ; water_debug.png là đầu ra ignore của tool, không thêm patch. `node tools/diag.mjs` đã thử matching base/final, không có server/CDP8177 nên không đạt CLI. Không chạy launch GPU Windows trong hộp. In-session hp.diag/world[], trafficcheck không violations, npc4invalid[] từ checker là subset; không thay thế CLI/GPU tour.

PROVIDES: spec_provides.txt chép đúng3 dòng. Script Node đọc từng dòng và `new RegExp(re,"m")` trên final:3/3 PASS trong provides.txt. Không mạng trong code/test mới; policy JSON local FileLoader. SW không precache explicit JS list; chỉ cache heavy extension, không sửa SW.

## Quyết định, tự phê bình, XH1 và still open

Đã giữ hook budgets, nguồn clockG1, profile policy60fps và lookXD6. Các module a–d giữ nguyên; workaround nằm bridge. Không dùng touch làm quality. Bước đầu giả định anchor trước compile sai và được thay bằng queue có test; có failed-boot evidence. Cách chụp gallery ban đầu sai, bộ đen bị loại sau mở ảnh; không dùng nó để báo đạt. Số boot vượt7 do lỗi harness/boot và A/A cần kiểm lại; mỗi boot vẫn tuần tự một Chromium. Chưa đạt đầy đủ nhiệm vụ, không xin owner duyệt kết quả chưa đạt.

Tự phê bình: installer cross-cutting còn lớn và có runtime coupling composer/cache; unit test không thay thế game smoke. Warming muộn thuộc NPC/hobby chưa được giải quyết dù mẫu landmark đã chuẩn bị; program budget tăng nhiều. Pixel khác chưa định danh đến từng object nên không đủ cam kết flag-off pixel identity. Giá trị material custom key mặc định vẫn yêu cầu chủ tự phân biệt closure shader khác nhau. Các own data hook tạo ngay trong onBeforeRender có thể chạy trước sweep kế tiếp; cần chủ giữ accessor hoặc đăng ký trước render. Stand-in XB7 không thay kiểm thật khi XB7 merge.

XH1 trên host: GPU deltas riêng sky/cloud, shadow static/live/dynamic, grid, SSR/fog/lightning trên T3/T2/T2M/T1/T0; so hitch shadow890M trước/sau tại cùng camera/drive, iPhoneT2M memory/thermal soak và shader compilation trace. Không có chứng cứ thời gian/GPU ở hộp. Review XB3fog slot sau output conversion so direct tint, cloud/EV/bloom/LUT, rain lamp colours và motion SSR.

Still open: pixel identity cả hai tier; zero late compile NPC/hobby; bốn assertion integration cần chủ cập nhật theo scope; golden reshoot và offT2M; missing N2S input; publish textures.json/KTX2; XB6 water mới nhận pointer chưa sample; dynamic streamed contact roster; optional thunder audio/bolt shadow không nối; settings row reduced flashes; profile microbench/governor đổi sau XB4 allocation chưa tái cấu hình hệ (QA profiles pinned, cần X0d/XB10 giải quyết trước release).

## Diff và handoff

```text
js/daynight.js                  |  23 ++-
 js/gfx/index.js                 |  16 +-
 js/gfx/surfaces/wet_input.js    |   5 +-
 js/gfx/xb4_install.js           | 371 ++++++++++++++++++++++++++++++++++++++++
 js/weatherfx.js                 |  11 ++
 tests/gfx_xb4h_patches.test.mjs | 134 +++++++++++++++
 tools/qa/gfx/xb4h_check.mjs     | 184 ++++++++++++++++++++
 tools/qa/gfx/xb4h_compare.mjs   |  24 +++
 8 files changed, 763 insertions(+), 5 deletions(-)
```

Stat ở thời điểm trước commit docs; final_audit.json/patch_stat.txt giữ snapshot cuối gồm docs và KNOWLEDGE. Không sửa main, lib, assets, content, server, generated data, Activities/chess/fishing-kite contracts hoặc tệp cấu hình bị cấm.

STATUS: PARTIAL: commit1–6 và bộ cài/hook đã nối, tests tập trung đạt; commit7 có checker và chứng cứ nhưng pixel identity/zero late/golden/resource/budget chưa đạt; commit8 tài liệu+báo cáo+KNOWLEDGE hoàn tất, release HOLD

## XB4HFU (07/11/2026) — kết quả sau vòng follow-up

Hộp hết giờ (codex exit 124 sau 5 giờ); nhánh gộp vào noibo ở dạng một phần, cờ `?gfx2` vẫn mặc định TẮT.

- Làm xong: mở allowlist tích hợp cho 4 assertion (daynight, weatherfx, gfx/index, xb4_install); warm theo ĐỐI TƯỢNG (`registerWarm({object})` nhân bản mesh thật nên giữ skinning/thuộc tính riêng); chuyển hướng đích biên dịch cảnh (`sceneTarget`) cho biên dịch lúc tour; `createWarmRandom` để warm tất định. Biên dịch muộn của đồ sở hữu (cá, NPC) 4→0 trên T1, ownedLate=0 trên T3/T2M, 0 lỗi trang.
- Số chương trình T1: 166→172 (gốc) xuống 108→112 (ứng viên); trần 98 → CHƯA đạt. Số calls/tris cũng chưa đạt.
- Chưa làm / chưa chứng minh: nhận dạng cờ TẮT (compare_T1 programIdentity=false, chênh vài điểm ảnh gần sàn base-vs-base, chưa tìm nguyên nhân); đốm tối trên quảng trường (nhiệm vụ 5); điểm nóng đêm trước Nhà hát — ảnh GPU thật 21:00 bật cờ có khối sáng cháy trắng ở mép quảng trường cạnh đèn xe, tắt cờ không có (lightgrid.js); golden 18 ảnh và off_T2M mới chỉ nằm trong evidence; T3/T2M drive pass=false (nghi do ngân sách).
- Việc còn lại xem `phaseD/jobs/XB4HFU-FOLLOWUP.md` (job XB4HFUFU).

### XB4HFUFU (07/11/2026) — kết quả trong hộp

Tiền điều kiện kiểm theo nội dung đạt. Snapshot không kèm evidence XB4HFU hay `candidate_drive`/`phaseD/jobs/XB4HFU-FOLLOWUP.md`; lưu overlay bốn tệp gốc tại `/work/evidence/xb4hfufu/base/` và tái đo. Không có GPU thật.

Baseline là nội dung snapshot `38ccb1c`, không suy từ tổ tiên Git. Overlay lưu đúng bốn tệp trước sửa (`lightgrid.js`, `shadow/cache.js`, `xb4_install.js`, `warmup.js`); tệp khác phục vụ từ cây không đổi. Không nhận được 18 golden hay summary cũ, nên chụp lại và giữ rõ provenance. `?gfx2` vẫn mặc định TẮT; `installShadows`/`installLightGrid` và các tệp bị khóa giữ nguyên.

**Điểm nóng và đốm quảng trường (nhiệm vụ 1, 4).** `lightgrid.js` giới hạn tổng đóng góp diffuse + specular grid/lamp ≤1,5×albedo theo từng kênh bằng một hệ số chung để giữ sắc HPS/halogen. Irradiance ≤1,5π, CPU `sample()` khớp; headlight pool amplitude ≤0,6 (giữ giá trị thấp hơn do nguồn đặt). Cache version tăng v2. Không đổi exposure/post/bloom toàn cảnh. Test có nhiều đèn chồng nhau, màu ấm và nguồn headlight cực lớn; target XD6 thường vẫn đạt.

Cùng T3,1280×720,DPR1,seed314159,21:00 clear,wetness0,teleport(25,60),yaw=atan2(25,60)=0,39479112,pitch0,1,dist14; camera mắt(30,357715;5,597668;72,858515), nhìn về Nhà hát. Giữ nguyên MSAA0 và nguồn lite cho SwiftShader. Đo hotspot TRƯỚC drive để tránh wetness do mưa. ROI x520,y335,w120,h100 quanh(580,385), clipped khi cả RGB≥250; luminance Rec.709 của linear-sRGB [0,1].

| Trạng thái | Clipped trước | Clipped sau | Max luminance trước | Max sau |
|---|---:|---:|---:|---:|
| gfx2 bật | 0 | 0 | 0,154334294 | 0,154334294 |
| gfx2 tắt | 0 | 0 | 0,142611118 | 0,142611118 |

Bản tắt cờ dùng lại capture gốc vì đường chạy không đổi. Mean bật trước/sau0,051300668; mean tắt0,046715572. PNG bật trước/sau byte-identical. Max/clipping không giảm vì phần mềm không tái hiện blob trắng báo từ GPU thật. Đây là đo trước/sau trong hộp, **chưa đạt acceptance GPU thật**. Ảnh mở bằng mắt vẫn có đèn ấm; không suy hiệu năng hay khẳng định đã chữa được blob GPU. Reviewer cần dùng `tools/qa/gpulock.mjs` giữ khóa, đúng renderer phần cứng và cùng pose/seed/weather/resolution trên cả bật/tắt.

Plaza ROI x180,y320,w620,h70: detector đốm tối (pixel giữa thấp hơn láng giềng tối thứ hai trong bốn hướng >12 display-luma) cho bật151/tắt149 trước, sau vẫn151/149. Crop mở bằng mắt thấy chấm ở cả hai trạng thái. Điều kiện “chỉ bật cờ mới có chấm” không xảy ra; giữ nguyên csm/cache bias để tránh bóng tách mặt. Số đốm này chỉ là detector ảnh phần mềm, không chứng nhận CSM thật. PNG toàn cảnh/crop/metrics tại `/work/evidence/xb4hfufu/{hotspot_before,final_t3,crops_before,crops_after}/`; tool tái đo `tools/qa/gfx/xb4h_pixels.mjs`.

**Trần chương trình T1 (nhiệm vụ 2).** Census GLSL không thấy program hoàn toàn giống nhau bị nhân đôi; các cặp opaque/fade khác chủ yếu define `OPAQUE`, nên không alias cache key mù. Bridge chia sẻ chương trình Lambert/Phong/Standard/Physical và Basic qua uniform alpha. Opaque NormalBlending dùng NoBlending, đúng trạng thái GL mà Three vốn chọn; transparent list, blending tùy biến, alphaToCoverage, depth và hook owner được giữ. Chỉ áp dụng T1 bật cờ; prototype và blending được phục hồi khi dispose. Gate sweep cả root compile muộn trước khi Three chọn key.

Warmer T1 chỉ giữ original layout của landmark đã xuất bản (nó không fade lần nữa), tránh front/back fade chỉ dùng lúc warm. Nhánh tắt cờ giữ warmer cũ. Bỏ đăng ký env Sky2 như post quad vì env được bake trên cube target thật; tách dome legacy ẩn khỏi all-visible warm; T1 giải phóng vật liệu env/dome đã thay để không giữ chương trình chết. Không bớt đối tượng gameplay, không đổi cap và không lọc giả danh sách program.

| Phép đo cùng exhaustive harness | Start | Sau drive/captures | Owned late |
|---|---:|---:|---:|
| baseline snapshot bật T1, chỉ warm | 111 | 111 (không drive) | 0 |
| candidate ban đầu | 103 | 109 | 0 |
| sweep/lazy/sky warm | 99 | 105 | 0 |
| bỏ fade warm thừa T1 | 94 | 100 | 0 |
| **final T1** | **92** | **98** | **0** |

Số112 của lượt XB4HFU không đo lại được chính xác vì thiếu evidence cũ. Final đạt cap≤98 cả sau drive8chặng và3capture. Sáu program xuất hiện sau Start là Basic/Sprite UI/preview ngoài owner XB4; vẫn tính đủ vào98. Không lỗi JS; `firstCompile`, environment và pose đạt. Drive T1 `pass=false` còn request NPC abort được checker giữ đỏ (`npc4_P2_l0_f0.glb`, không có kết quả cuối trong log assets); không che lỗi đó.

| T1 final | callsMain / total | trisTotal | Trần main/total/tris |
|---|---:|---:|---|
| h10-pano_001_h270 clear | 334 / 336 | 1.107.167 | 140 / 180 / 1.000.000 |
| h21-pano_085_h180 clear | 255 / 257 | 1.065.805 | như trên |
| h21-pano_007_h090 showers | 582 / 584 | 1.548.838 | như trên |

Calls/tris vẫn vượt. Chỉ báo số đếm cảnh; quyết định thiết bị/chất lượng/thermal và timing GPU thuộc XH1. Raw journal `/work/evidence/xb4hfufu/final_t1_v2/`, bản gọn `docs/qa/xb4hfufu/drives.json`.

**Nhận dạng cờ tắt và RNG (nhiệm vụ 3, 8).** Một Node process và MỘT Chromium PID cho ba context tuần tự `base_T1`, `base2_T1`, `off_T1`; engine UUID RNG tách khỏi app RNG, cùng seed314159, Date2026-11-06T03:00Z, Clock/Timer getDelta0 từ boot. Tám view: bốn pano001_h270/001_h090/007_h090/014_h180 ×10:00/21:00. Chọn view rõ trong protocol, không giả báo đủ30view.

Cả ba có102program Start,108cuối; danh sách key+vertex/fragment SHA và GLSL đầy đủ khớp hoàn toàn ở cả Start lẫn cuối. Không có shader khác để định danh trong tái hiện này. Branch/base7/8RGBA exact; view h21-pano_014_h180 còn1pixel khác1mức, nằm trong sàn A/A độc lập và cùng pose/weather/exposure. A/A ban ngày có pixel(326,165) [185,41,47]→[185,42,47]. Các tuple program/list và kết quả giữ trong `docs/qa/xb4hfufu/identity.json`; nguồn shader/ảnh RGBA/scene fingerprint gzip giữ ngoài repo.

Đối tượng duy nhất thay đổi fingerprint lúc Start A/A là **`real_shop_signs_streamed`**: geometry/instance matrices/texture atlas do streaming. Tree uniforms, tree geometry/maps và ground fingerprint khớp; trace RNG chỉ khác số lần lấy audio lúc startup. Đây là đối tượng biến thiên đã định danh, không chứng minh pixel1mức do chính atlas hay xác nhận tree/ground RNG tất định ở mọi boot. Không có summary/source của `compare_T1 programIdentity=false` cũ nên chưa thể truy nguyên shader lịch sử; giữ vấn đề đó có giới hạn, không gán bừa cho RNG. Dòng KNOWLEDGE XB4HFU đã sửa thành bảo đảm cô lập RNG đồng bộ của warmer.

**Drive fail và asset (nhiệm vụ 5).** Đọc đúng biểu thức pass trong checker: AND của JS/console/resources/lastGLB/environment/firstCompile/ownedLate/identity; budget chỉ được báo riêng. Summary cũ không được giao, nên các failure dưới đây là lượt tái đo, không kết luận nguyên nhân lịch sử.

| Profile/lượt | pageerror | ownedLate | failedCriteria | Chi tiết |
|---|---:|---:|---|---|
| T3 bật | 0 | 0 | resources, assets | N1_body_male404/abort; NPC P2 abort thêm |
| T2M bật | 0 | 0 | resources, assets | N1_body_male404/abort |
| T2M tắt drive | 0 | 0 | resources, assets | N1_body_male404/abort |
| T2M tắt boot-only mới | 0 | 0 | resources, assets | N1_body_male404/abort |
| T1 final | 0 | 0 | resources | NPC P2 abort |

Thiếu `/assets/n2s/N1_body_male.glb` trong bộ gửi; fallback vào được game nhưng không là asset pass. Không có đầu vào để sửa hợp lệ, không copy/alias GLB khác hoặc tạo asset. NPC abort chưa có final-success record để bỏ qua an toàn; giữ đỏ, không đổi checker cho đạt. Các tiêu chí khác đạt; **không phải pass=false do budget**. T3 ngày đo847calls/82,16Mtris (packed shadow full roster); T2M ngày290calls/28,35Mtris cũng vượt. Không dùng các số đó để kết luận FPS trong CPU box. Export installer yêu cầu XB10b giữ byte-identical.

**Golden và kiểm thử (nhiệm vụ 6, 7, 9).** Đã commit19PNG nhỏ + JSON tương ứng trong `docs/qa/xb4hfufu/`:18golden (mỗi T3/T2M9ảnh: C1main/variant,C3main,C4main/variant/variantJun20,C5main,C6variant,C8main) và `off_T2M_boot` mới tại Start+3s, seed/clock/pose/hash/renderer có trong manifest. T3 chụp640×360 sau hotspot1280×720; T2M390×540. Đã xem contact sheet toàn bộ, ảnh đêm/mùa cây và boot riêng, không có ảnh đen. Bộ khoảng7,4MB gồm cả8crop hotspot/plaza, không phải asset runtime.

Giữ rõ **18/18 golden settle=false**: timeout90s và số frame không đủ trong CPU box, thêm lỗi harness dùng clock cố định cho `signFade` làm elapsed0. Không gọi chúng là accepted goldens hay đã qua GPU/settle. Final checker đã tách scheduling clock sang performance.now; không có lượt18ảnh mới sau sửa clock. Bản T3 thu trước thay đổi warmer cuối (chỉ giữ original ở T1), ảnh T2M thu trước giới hạn đó; nó chỉ bỏ representative không hiển thị, vẫn ghi lệch nguồn trong manifest. C1/C5 cũng cho thấy sáng đèn cần reviewer đánh giá, không chứng nhận look toàn cảnh. `off_T2M_boot` hiện là đúng Start10:00, không phải ảnh cuối drive cũ (ảnh cũ còn ở evidence).

`tests/gfx_xb4h_patches.test.mjs` import env trước rồi mới dynamic import module browser; chạy trực tiếp19/19, ca tour compile thật đã chạy. Focused48/48,0skip (patches,PERF1warmup,grid,headlights,CSM,sky install); waterBFS5/5; syntax/diff check đạt. Lần chạy thiếu preload cho các tệp đồ họa khác lỗi `Cannot find package three`; chạy lại đúng loader đạt, không cài gói. Kiểm alpha WebGL nhỏ192×96 gọi đúng hàm installer với import game không liên quan được bỏ trong fixture: 12→7program,0kênh RGBA khác,0GLerror,0JSerror qua5lớp opaque/fade + additive + alphaToCoverage/alphaTest. Probe toàn module ban đầu bị kẹt và đã hủy; chỉ probe cô lập này có kết quả, ghi tại `alpha_webgl.json` (SwiftShader). Không chạy full suite hay GPU diag/tour Windows trong hộp; subset `hp.diag()`/traffic/npc và camera tour từ checker không thay CLI host.

Lệnh chính (log và state thô dưới `/work/evidence/xb4hfufu/`):

```sh
node --test tests/gfx_xb4h_patches.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb4h_patches.test.mjs tests/perf1_warmup.test.mjs tests/gfx_xb4c_grid.test.mjs tests/gfx_xb4c_headlights.test.mjs tests/gfx_xb4b_csm.test.mjs tests/gfx_xb4a_install.test.mjs
node tools/qa/gfx/xb4h_check.mjs --only base_T1,base2_T1,off_T1 --base /work/evidence/xb4hfufu/base --base-overlay --one-process --stable-start --exhaustive --freeze-dt --trace-state --trace-rng --identity-views pano_001_h270,pano_001_h090,pano_007_h090,pano_014_h180 --no-drive --no-counts --out /work/evidence/xb4hfufu/identity
node tools/qa/gfx/xb4h_check.mjs --only on_T1 --stable-start --exhaustive --no-identity --no-gallery --trace-state --out /work/evidence/xb4hfufu/final_t1_v2
node tools/qa/gfx/xb4h_check.mjs --only on_T3 --stable-start --exhaustive --no-identity --hotspot --width 1280 --height 720 --gallery-width 640 --gallery-height 360 --trace-state --out /work/evidence/xb4hfufu/final_t3
node tools/qa/gfx/xb4h_check.mjs --only on_T2M,off_T2M --stable-start --exhaustive --no-identity --boot-shot --trace-state --out /work/evidence/xb4hfufu/final_t2m
node tools/qa/gfx/xb4h_check.mjs --only off_T2M --stable-start --exhaustive --no-identity --no-drive --no-counts --boot-shot --out /work/evidence/xb4hfufu/off_t2m_boot
```

STATUS: PARTIAL — T1≤98, shader identity tái hiện có kiểm soát, test load và19ảnh/metadata đã hoàn tất; hotspot/speckles cần reviewer GPU thật, golden settle chưa đạt, thiếu N2S asset và abort NPC giữ drive đỏ. Calls/tris và quyết định thiết bị giao XH1. Không push hay bật cờ mặc định.
