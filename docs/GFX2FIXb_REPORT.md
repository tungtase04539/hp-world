# GFX2FIXbR — báo cáo Mac, 15/11/2026

GFX2FIXb_FIX: FAIL

Đã sửa morphology của mây fallback, bind datum nước vùng, đồng bộ độ chói height fog lúc bình minh và đóng băng hai đồng hồ fog/cloud thuộc phạm vi. Kiểm thử ứng viên đạt 25/25 ở cả Node thường và preload; hồi quy XB4a/XB4d/XB4H đạt 85/85. Chưa đủ điều kiện Provides: C3 vẫn washout khi height pass tắt; light-grid C6 vẫn đổi khi frozen; OFF chưa đạt pixel/resource/request parity. Các lỗi kiểm thử tồn tại trên BASE được tách riêng, không phải lý do NO-GO này.

## Snapshot, phạm vi và cách đo

- Worktree `/Users/macstudio/hp-world-work/macq/wt/GFX2FIXbR`, branch `mac/GFX2FIXbR`; BASE duy nhất `a993c2e505a6f53b08ee9c1ca46e1e50d894486b`. Ba tiền điều kiện nội dung đều đạt: `setDistanceFog`, `gfx4a_skyLod`, và test geometry tồn tại. Không dùng log/ancestry để xác nhận snapshot; không so với local noibo.
- Node 24.22.2, Darwin arm64, Chrome 157.0.8103.51; renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Browser headless thật, qua repo gpulock, `HPW_MAC_GPU_SLOTS=1`, listener port 0. Đây là bằng chứng Metal của Mac lane, không phải chứng nhận RTX/D3D11.
- Giữ Date/performance/requestAnimationFrame native; chỉ seed Math.random=314159 cho fixture. Cloud fallback seed=1. Không thêm noise theo frame, blur, gradient thay mây, tắt mây, đổi mask/tolerance hoặc retry cùng mã đến khi xanh.
- Giữ chính xác camera/date/hour/weather/wetness từ MAC_ATTACH. PC T3 1280×720 DPR1; phone T1 390×844 DPR3, buffer 585×1266, ảnh gốc 1170×2532. Mỗi cảnh thử settle tối đa 15 giây, rồi đúng 40 frame đã render; không đợi metric xanh. Tất cả 16 toàn cảnh ứng viên vẫn báo street settle FAILED. Không nâng các ảnh này thành strict whole-scene pass.
- Asset pin local `0120be106238e95d8db230ce960061a1defa15ec`, 2.798 file / 1.648.302.708 byte, chung BASE/ứng viên; không download, repin hoặc thay asset. Một số font/audio hiện hành không có trong pin này; 404 và lỗi facade/street được giữ trong từng manifest.
- Chỉ bốn file runtime thay đổi: clouds.js, sky2.js, fog2.js và plumbing XB4 fog có guard trong daynight.js. Flags/profile/budget/data/post/installer/street/assets, Activities tabs, Board v1 và fishing/kite hold split không đổi. gfx2 tiếp tục default OFF. [contracts.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/contracts.json)
- [Báo cáo trước follow-up](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/GFX2FIXb_REPORT.base.md) được giữ nguyên; số liệu hiện hành nằm trong báo cáo này. Commit, source hashes và trạng thái cuối ghi ở [part.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/part.json).

## 1. Mây và độ rõ bình minh

Nguyên nhân mây: octave 128-cell được tăng biên độ gấp bốn octave envelope 64-cell; ngưỡng clear-sky chỉ giữ đỉnh lattice nhỏ. Shader còn threshold raw noise sau mip averaging. Đó là nguồn fleck hồng/sáng, không chỉ là lựa chọn LOD.

Fallback mới dùng envelope tuần hoàn 8-cell, detail giảm nửa biên độ mỗi octave và domain warp tuần hoàn 4-cell từ cùng seed. Coverage được resolve trước khi tạo mip của sky array, nên pixel footprint lọc coverage thay vì threshold giá trị raw đã trộn. Texture/pass/resolution không tăng. Shadow pair và decoded/authored masks giữ hợp đồng raw-mask cũ; CPU sky mirror hiểu cờ baked coverage.

Probe shader sản xuất, coverage support ≥7/255, bright peak ≥26/255, component có cả hai cạnh dưới 10 CSS pixel là fleck. Đây là observer riêng; không dùng mask để bỏ pixel của ảnh full-color, temporal hoặc OFF. Các khối mây lớn phải còn hiện diện.

| Profile | C1 BASE → hiện tại | C2 | C6 | C7 |
|---|---:|---:|---:|---:|
| T3 | 102 → 0 | 117 → 0 | 109 → 0 | 100 → 0 |
| T1, DPR3 | 4 → 0 | 1 → 0 | 0 → 0 | 0 → 0 |

BASE T1/C7 còn thất bại vì mất khối mây lớn; ứng viên giữ khối mây ở cả tám probe. BASE T1/C6 đã đạt metric này, không được kể là một witness đỏ. [cloud-morphology.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/cloud-morphology.json) chứa component đầy đủ. `cloud-development-3` có đúng hash clouds/sky2/tod hiện tại; hash fog cũ không tham gia probe mây riêng này. Hai lượt toàn cảnh `on-radiance-*` có toàn bộ source hash hiện hành khớp. [current-source-checks.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/current-source-checks.json)

C4: palette sunrise cũ có luminance linear 0,723980 trong khi chân trời scene chỉ 0,117705 và exposure=4. `setDistanceFog(density,color)` nay giữ tỷ lệ màu authored, lấy độ chói từ FogExp2 của scene. Uniform mới `[0.14435936,0.11281031,0.08770907]`; core=0,06, amount=1, coreTop=4m và fadeTop=11m giữ nguyên. Không sửa global exposure hoặc density law.

Đo cùng hình chữ nhật cột lan can `(815,399,3,20)` và nền `(824,399,10,20)`, luminance sRGB tuyến tính: Weber contrast 0,138024 → 0,196844, tăng 42,6%; ảnh vẫn đọc là sương. ΔY tuyệt đối giảm 0,080630 → 0,046256 khi toàn cảnh tối đi; không dùng riêng số Weber để tuyên bố art approval. Đây là cải thiện diagnostic có witness BASE-red, chưa phải whole-scene certification. [c4-contrast.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/c4-contrast.json)

C3 vẫn washout khi tắt height pass. C3 07:00/cloudy có exposure=1,925566 và FogExp2 RGB `[0.67221899,0.69870367,0.71404026]`. Đối chứng height-off và height-off/exposure=1 giữ ở gallery; giảm exposure giúp nhưng không loại hết màn sáng. Owner cần xem `js/daynight.js:456–458` (adaptation, maxGain=4 ở dòng 64), `js/daynight.js:519–529` (horizon/FogExp2 colour) và `js/gfx/finalpass.js:39–45` (tone mapping → sRGB → LUT). Các đoạn đó nằm ngoài plumbing được phép; không sửa để ép ảnh đạt. Height pass không phải nguyên nhân duy nhất; nguyên nhân cuối cùng trong chuỗi look chưa được cô lập hoàn toàn.

[Gallery BASE/ứng viên PC và phone, kèm ablation](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/gallery.html). Khung chính: [PC C1](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C1-0.png), [phone C1](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-phone/C1-0.png), [PC C4](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C4-0.png), [PC C3 height-off](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/on-radiance-pc-ablation/C3-height-off.png).

## 2. Datum nước vùng

`terrain.waterLevelAt` được bind qua guard XB4 đến pass và patch T1. Alpha của extended-shore texture thuộc fog mã hóa min/span cao độ nước vùng; hai lượt raster lan surface gần nhất qua bờ khô. Shader integral, vị trí lấy light-grid và wisp cùng dùng datum; không đổi texture nước nguồn hay density law, không thêm GPU texture/pass.

C3 far ray: eye `[-1179.8,3.6,150.6]`, world `[-1041.723877,1.219112,19.793236]`, dài 190,213318m. Terrain=1,1m; shader BASE=0, hiện tại=1,100000024m. CPU midpoint độc lập 40.000 bước với tham số thực của draw cho integral 6,65746612549; shader mới 6,65746641159 (sai số 2,86e-7), BASE 6,60941410065 (sai số 0,0480520). Factor mới lệch CPU 3,81e-8. Near/mid là bờ khô: giá trị terrain=0 không phải datum nước được kéo sang bờ; dữ liệu thô vẫn giữ rõ điều này. [regional-c3.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/regional-c3.json)

Test GPU riêng dùng terrain API thật, shore all-water có nhãn rõ và FOG_GLSL thật ở T3/T1; so density reference, sai số datum <0,005m và factor <0,00002. Đây là fixture số học, không thay scene trong các ảnh acceptance. Cả witness regional và guard binding đỏ trên BASE, xanh trên ứng viên.

## 3. Temporal

Fog drift/evolve và forced cloud crossfade nay dừng theo `timefreeze`, resume không catch-up. Native clocks không bị thay thế. Ngưỡng giữ nguyên 0,10 mean-abs RGB byte delta; tất cả ba cặp của ba frame được đo, không mask. Vùng PC: sky `(0,0,1280,200)`, facade/bloom `(0,200,1280,300)`; phone: `(0,0,1170,850)` và `(0,850,1170,1350)`.

| PC, maximum MAD | BASE sky / facade | Hiện tại sky / facade |
|---|---:|---:|
| C1 | 0 / 0 | 0 / 0 |
| C2 | 0 / 0 | 0 / 0 |
| C6 | 0,329315 / 1,468176 | 0,320053 / 1,442927 — FAIL |

Phone hiện tại: C1/C2 bằng 0; C6 sky=0, facade=0,004772. Không lấy kết quả phone hoặc một lượt diagnostic xanh để miễn PC C6. Các lượt trước có C1 biến động và toàn bộ frame/log vẫn được giữ, có nhãn nguồn cũ. [temporal.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/temporal.json)

Observer sáu frame riêng trên BASE và ứng viên xác định thêm nguồn thay đổi: `js/gfx/light/index.js:18` cộng realSeconds bỏ qua timefreeze; dòng 22 chuyển nó vào lampActivity. `js/gfx/light/lamps.js:75,79` có stagger 90s và HPS warmup 75s; `js/gfx/light/lightgrid.js:280–289` refresh texture mỗi giây khi nguồn đổi. Khi frozen=true ở C6, staticRenders tăng 38→46, staticSplats 21→23 ở cả BASE và ứng viên. Ứng viên giữ nguyên mọi uniform số/vector của sky/fog, LUT, exposure, drift=0; grid samples/digests vẫn đổi. Đây là animation thật còn sống trong file bị deny, không đủ cơ sở gọi là lỗi screenshot. [temporal-cause.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/temporal-cause.json)

## 4. OFF và hai cặp A/A

Tám boot độc lập: BASE aa1/aa2 và ứng viên aa1/aa2 cho PC/phone. Mỗi boot PC đủ 14 tọa độ, phone 11; ba frame tại C1/C2/C6, giữ mọi frame. So decoded RGBA chính xác, shader/resource digest và tập request path. Không hợp nhất request giữa các lần chạy để che đường dẫn mới.

| Thiết bị / cặp | Ảnh exact | Shader exact | Resource exact | Request thêm ở vế phải |
|---|---:|---:|---:|---|
| PC BASE A/A | 1/14 | 14/14 | 0/14 | 0 |
| PC ứng viên A/A | 11/14 | 0/14 | 0/14 | voice/hp_voice_074.ogg |
| PC BASE→ứng viên aa1 | 1/14 | 0/14 | 0/14 | 0 |
| PC BASE→ứng viên aa2 | 11/14 | 0/14 | 0/14 | voice/hp_voice_074.ogg |
| Phone BASE A/A | 10/11 | 11/11 | 0/11 | assets_lite/npc4_P3_l1_f0.glb |
| Phone ứng viên A/A | 10/11 | 11/11 | 0/11 | 0 |
| Phone BASE→ứng viên aa1 | 10/11 | 11/11 | 0/11 | assets_lite/npc4_P3_l1_f0.glb |
| Phone BASE→ứng viên aa2 | 10/11 | 11/11 | 0/11 | 0 |

Không boot OFF nào load `/js/gfx/weather/fog2.js` hoặc `/js/gfx/sky/sky2.js` trong navigation ứng dụng. Request ứng dụng được ghi từ index.html, tách bootstrap numeric fixture trước navigation. Không có đường dẫn gust thêm ở đối chiếu hiện hành. Tuy nhiên zero-new-request vẫn FAIL do voice/NPC; A/A bất định và guard không đủ để chứng nhận toàn bộ khác biệt là capture noise. [off-parity.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/off-parity.json)

Owner pointers cho request bất định: `js/audio_files.js:46–47` dùng Math.random và performance.now, `js/ambience_layers.js:169–175` lập lịch/chọn voice; `js/audio/weather_sfx.js:6,23,55–56` dùng wind≥0,45, interval 40→12s và native weather age cho gust. Không sửa audio/NPC/streaming. Chưa cô lập hết resource/shader digest khác nhau. Digest hiện bao phủ CPU geometry/texture/mip/canvas và linked GLSL; không hash riêng instance matrices hoặc GPU-only texels, nên không tuyên bố proof hoàn chỉnh.

## Kiểm thử và selector

- Thêm 13 ca; trong tập 15 ca witness (gồm hai ca binding đã có), BASE có 3 pass / 12 assertion fail ở cả hai chế độ, không setup/import/skip/timeout red. T1/C6 đã đạt trên BASE; hai ca binding cũ tiếp tục đạt. [red-plain-latest.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/red-plain-latest.log), [red-preload-latest.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/red-preload-latest.log).
- Ứng viên: 25/25 plain và 25/25 preload, zero skip. Các test mới tự load register ở statement đầu, import repo động sau đó. [green-plain-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/green-plain-final.log), [green-preload-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/green-preload-final.log).
- Hồi quy được chỉ định: 85/85, zero skip. [regression-final.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/regression-final.log).

```text
HPW_MAC_GPU_SLOTS=1 python3 E/deadline.py 5400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base a993c2e505a6f53b08ee9c1ca46e1e50d894486b --files-from E/regression-manifest.txt --run --no-cache --concurrency 1 --test-timeout 1500000
TEST_SELECT pass=981 fail=14 files=81 ms=941975 skip=18
```

`E` trong command là `/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR`. Manifest 23 seed gfx tests chọn safe closure 82/1829, 81 file chạy sau Darwin skip. [test-select.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/test-select.log). Trong 14 fail, một regex XB4d ghim datum cũ được cập nhật theo item 2 và đã xanh ở hồi quy 85/85. 13 fail còn lại tái hiện trên BASE: E10 census 1, NX86 Linux libc 4, NX07/NX75 Linux supervisor 6, build_pages source-text refusals 2. So khớp giữ nguyên assertion/value, chỉ chuẩn hóa prefix đường dẫn checkout. [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/base-env-comparison.json). Lượt BASE đầu thiếu local PGlite tạo thêm một setup red; không dùng red đó làm đối chứng; sau khi symlink dependency local, control v2 đạt 3 pass / 6 fail đúng hiện tượng gốc. Không install.

SELECTOR_FULL_SKIPPED: graph mặc định chọn 1829/1829 vì fixture mới được 62 tests dùng (>40). Theo ngoại lệ SELECTOR FULL của task, không chạy full suite; dùng explicit manifest gồm các gfx2fixb mới và toàn bộ regression được chỉ định. [selector-plan.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/selector-plan.log), [selector-explicit.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/selector-explicit.json).

Selector bổ sung chỉ seed oracle vừa cập nhật, timeout vẫn 5400s; chờ slot 513468ms là trạng thái queue, không phải NO-GO. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` giữ nguyên phân loại base/env. Kết quả bổ sung: `TEST_SELECT pass=882 fail=13 files=59 ms=678897 skip=18` (59 file thực chạy; cả 13 fail là BASE/env, oracle XB4d đã xanh). [test-select-oracle.log](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/test-select-oracle.log)

Các browser test có sẵn do selector chọn được chạy headless. Fixture deploy_pages chỉ dry-run với stub_wrangler và guard refusal; không có deploy hoặc đăng nhập thật. Các gate mới dùng Node và Chromium/Metal qua fixture, không có dịch vụ ngoài hay paid API.

## Test oracles updated

Áp dụng ngoại lệ “TEST ORACLES OUTSIDE WRITE_SET” (orchestrator 14/11) trong yêu cầu. Không xóa test hoặc đổi assertion không liên quan.

| File:line | Trước → sau | Quyết định được viện dẫn |
|---|---|---|
| tests/gfx_xb4a_clouds.test.mjs:50,55 | Probe 600m (`-300…300`) → full tile 6000m (`-3000…3000`); đổi title cho đúng vùng. Giữ ≥5 component và area≥4 pixel. | Item 1 và art-director: soft coherent cloud shapes, không dot-grid/fleck; cửa sổ 600m cũ ghim tần số cao mà task buộc loại bỏ. |
| tests/gfx_xb4a_grain.test.mjs:23,29 | Bốn pedestrian views ở tâm → thêm offset 1/2km khắp cùng tile, cùng tia và vùng view. Giữ Laplacian, crossfade và ≥2 edge. | Cùng quyết định item 1: mây coherent có thể phủ toàn cửa sổ 600m cũ; vẫn phải có nhiều mass/edge trên tile, không fallback phẳng. |
| tests/gfx_xb4d_contract.test.mjs:60 | Regex `gfx4d_waterLevel+gfx4d_coreTop*0.5` → `gfx4d_waterLevelAt(gfx4d_world.xz)+gfx4d_coreTop*0.5`. Shared uniforms/mix và hệ số mid-height giữ nguyên. | Item 2 buộc regional water datum thay global 0; assertion cũ ghim đúng hành vi phải đổi. |

## Incidental

Không có census/registry incidental edit. Không sửa KNOWLEDGE vì ngoài WRITE_SET. Source-text tools và mọi file runtime bị deny đều không đổi.

## Bằng chứng, giới hạn và bàn giao

[frame-inventory.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/frame-inventory.json) có dimensions/byte size/SHA256 của toàn bộ 313 PNG đã giữ, gồm cả failed/superseded runs. Mỗi boot có manifest và log riêng; [matrix-ledger.json](/Users/macstudio/hp-world-work/jobs-out/GFX2FIXbR/matrix-ledger.json) giữ exit và wall time (bao gồm đợi GPU, không phải timing claim). Không dùng native GPU wait hoặc số frame dưới host load để tuyên bố performance.

Chưa giải quyết: C3 look/exposure/horizon washout; frozen clock của light-grid và temporal PC C6; OFF exact pixels/resources/zero-new-request; strict street/facade settlement. Các bảng đếm/probe xanh không miễn những gate này. Chủ file liên quan có vị trí/value và raw controls để tiếp tục. Provides vẫn FAIL; gfx2 default OFF; không push/deploy/release, không cài hay tải công cụ, không child agents, không đọc secrets, không dừng process của job khác.

STATUS: NO-GO: C3 vẫn washout; light-grid C6 ngoài WRITE_SET tiếp tục đổi khi frozen; OFF chưa đạt pixel/resource/request parity.
