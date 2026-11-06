# XB4d — API thời tiết đồ hoạ

Các mô-đun `js/gfx/weather/` chỉ hoạt động khi được gọi. Không có tệp game hiện hữu nhập chúng. XB4H sở hữu cờ `?gfx2=weather`, vòng đời, các móc cảnh và cài đặt người chơi. Chất lượng chỉ theo `profile.id`, không theo cách nhập liệu. Dữ liệu số sinh từ XD6 v1; không tải dữ liệu hoặc ảnh qua mạng trong các mô-đun này.

## Cài đặt và frame

```js
const weather2 = installWeather2({
  renderer, scene, camera, profile, library, lightGrid, lampIndex,
  textures, texManifest, shoreTexture, uvScale, registerWarm, seed,
});
await weather2.ready; // cả đường mask/sprite bất đồng bộ đã chọn xong
// Trước warm: installer đã register các chunk puddle với library.
// XB4H thêm các đối tượng do gói sở hữu vào cảnh, không thay mesh cũ:
if (weather2.lightning.object) scene.add(weather2.lightning.object);
if (weather2.fog2Pass?.wisps) scene.add(weather2.fog2Pass.wisps.object);
// Ghép weather2.patches vào chuỗi onBeforeCompile của các material lit.
// Thêm fog2Pass trước final pass của X0d, nếu khác null.

const flash = weather2.update({
  dt, realDt, hours, sunEl, rising, night, weather, camera,
  minutesSinceRainEnd,
  nowMs, // mở rộng: UTC thực đã đồng bộ; cùng miền thời gian với transitionStart
  clearAirFogDensity, // mở rộng: mật độ FogExp2 trời quang của XB4a
});
// Sau draw cảnh đã resolve, trước draw cảnh kế tiếp:
weather2.ssr.capture(sceneRT.texture, sceneRT.depthTexture, camera, uvScale);
```

`dt`/`realDt` tính bằng giây; `realDt` được ưu tiên cho lịch sử nước và chuyển động sương. `sunEl` theo độ, `hours` theo giờ game, `night` là trọng số tối 0–1. Caller cập nhật world/inverse/projection matrices của camera trước `update` để các uniform fog/SSR nhận đúng pose hiện tại. `weather` là rendered sample ENV5, dùng `state`, `from`, `revision`, `transitionStart`/`transitionEnd` (ms UTC), `precipitation`, `wetness`, `humidity`, `season`, `wind`, `windVector`. `minutesSinceRainEnd` do XB4H theo dõi từ kết thúc showers/thunderstorm; không suy từ giờ game.

Sét lấy cường độ từ `precipitation` khi `state === 'thunderstorm'`, không có trường `intensity`. `nowMs` cần đồng bộ với đồng hồ thời tiết để người vào muộn thấy cùng thời điểm đánh. Nếu không truyền, mô-đun dùng UTC cục bộ ở thời điểm `update`, không dùng đồng hồ game có thể tua. `lightning.info().clockSource` nêu nguồn này. Caller cần gọi update một lần cho mỗi khung hình được trình bày.

Installer trả `{ wet, puddles, ssr, fog2Pass, lightning, patches, update, info, stats, ready, dispose }`. Nó không gắn object/pass/patch vào cảnh, không sửa sương/đèn/mesh game. Khi `window.__hp.gfx` đã tồn tại, nó chỉ đặt `.weather={info,stats}` và chỉ xoá đúng entry của mình khi dispose. XB4H gỡ object/pass/patch trước dispose. `dispose()` gọi nhiều lần được.

## Trạng thái ướt và khe XB6

```js
const wet = createWetState();
wet.setSample(sample); wet.update(realDt);
wet.update(realDt, nextSample);
const { wetness, rain, puddleFill, sheen } = wet.state();
// getters cùng tên; uniforms là các object dùng chung bằng reference
```

`wetness` nhận trực tiếp wetness đã được ENV5 tính với τ 20/90 giây. Không tích phân hoặc lọc thêm lần nữa. `rain=precipitation`. Fill tăng 0→1 trong 480 giây mưa rào/nặng, phùn tăng 0→0.35 trong 1500 giây, rút với tốc độ 1/1500 mỗi giây. Target lấy từ `weather.<state>.rain.puddleFill` của XD6. Mưa đang chuyển pha còn dưới mức showers chỉ được target phùn; không mưa thì rút.

PROVISIONAL (XB10/XH1): boot fill = `wetness × target(state)`; boot sau mưa với trạng thái khô không phục hồi lịch sử trước boot. Trước sample đầu tiên, đọc `WEATHER_WET_U.value` / `WEATHER_SURFACE_U.rain.value`, suy state từ rain ≥.5/≥.1. `update(realDt)`, `state()` và `stepAt(realSeconds)` giữ dạng gọi của XB6. XB4H thay nguồn singleton `wet_input` bằng instance này; không tạo hai bộ tích phân fill chạy song song.

`sheen = .15 × humidWeight` (XD6 §3). PROVISIONAL (XB10/XH1): humidWeight mặc định là 1 trong humid, 0 ở trạng thái khác; sample có thể truyền trọng số đã trộn. Áp sheen riêng cho tile/terrazzo/glass thuộc XB3/XB10, không làm tối tất cả bề mặt.

## Vũng nước và hợp đồng chunk

```js
const puddles = createPuddles({profile,wet,textures,texManifest,lampIndex,ssr,library});
await puddles.ready;
for (const entry of puddles.xb3Chunks) library.registerChunk(entry.slot, entry);
puddles.update(frame);
// uniforms, maskTexture, info(), dispose()
```

Installer tự thực hiện register, caller độc lập chỉ register một lần. Hai entry là `frag_pars` (uniform/helper) và `light_end` (statements trong main), ID bắt đầu `30-xb4d`. XB3 sắp theo ID: cloud shadow trước `20-xb4c` → grid → `30-xb4d` puddles. Không có patch puddle cho material built-in; road chain và kerb distance thuộc XB6. Mọi uniform object sống được chia sẻ, không thay define/key theo frame.

Khi ba UID `XD6/puddle_mask_{road,paver,scatter}` đều có map được công bố trong manifest, đường ưu tiên là `library.acquire(ids)` → `library.maskArray()` và layer thực của lease. Đây là route của tài liệu XB3 trên base. Khi không truyền library, dùng `textures.loadArray(rows,'mask')` theo X0e. Các layer phải cùng pool/shape; lease mask được release khi dispose. Texture do library/X0e sở hữu không bị gói này dispose. Nếu thiếu manifest/map/capacity, dùng fallback thủ tục tất định và console note một lần; `info().fallback`/`maskRoute` ghi đường thực tế. XB4H chờ `ready`, rồi gọi `library.tick()` trong loading tới khi `library.stats().pendingUploads === 0` trước warm: acquire chỉ hoàn thành queue, không tự drain upload. Không hot-swap define sau Start.

| Lớp XB3 | Mask | Tile |
|---|---|---:|
| ground.paver_concrete, ground.paver_terracotta, ground.stone_paving | paver | 6 m |
| ground.asphalt_new/old, ground.concrete_yard, ground.soil, ground.kerb_granite | road | 12 m |
| Lớp còn lại, gồm concrete/terrazzo tường và mái phẳng | scatter | 8 m |

XB3 chưa đưa token ID vào fragment; GLSL nhận diện chữ ký `roughWet/porosity/dryTimeMul` trong layer table. Hai chữ ký concrete_yard/stone_paving lấy từ bảng XB3 (XD1 override), không ghi lại table hoặc dùng layer ID làm ID lớp toàn cục. Token mới/override làm đổi chữ ký sẽ về scatter, cần XB10 kiểm lại mapping. Cờ `vGfx2.w` quyết định có vũng; lớp không cho puddle luôn bằng 0.

`p = mask × lowPoint × layer.puddles × puddleFill`; lowPoint=1 ở đây. Threshold `1-fill` tăng khi rút để đường biên co lại. Albedo nước .02, đất dùng .04 giữ sắc đất đã có; roughness nội suy .05→.02 theo mưa. Rim rộng 6–15cm có đáp ứng ướt tối đa. Pháp tuyến phản chiếu được làm phẳng và thêm ring mưa, chỉ tính ring khi p>0. Ripples là GLSL inline theo cell .25m, vòng ra .12m trong .6s; không có pass normal riêng (thiết kế binding của XB4d).

`RIPPLES_GLSL` cung cấp `vec2 gfx4d_ripples(vec2 worldXZ, float timeS, float rain, float density)` cho XB6 dùng lại. Kết quả là độ dốc pháp tuyến theo world X/Z; density=1/.5/0 theo profile, chỉ gọi bên trong nhánh có vũng.

T2M/T1 dùng bốn đèn gần camera từ `lampIndex.nearest(x,z,4,out)`; cập nhật mảng khi camera dịch >4m. Vệt chạy trên mặt nền từ chân đèn về phía người nhìn, dài 3–8m, rộng .3m, sáng .35×màu đèn rồi nhân Fresnel. Khi không có hit SSR, dùng IBL của `scene.environment`; fallback lamp cộng vệt lên IBL. T0 không phản chiếu. Không tạo PointLight hoặc per-material envMap.

## SSR-lite

```js
const ssr = createSsrLite({renderer,profile});
ssr.setCamera(camera); // trước draw cảnh khi camera thay đổi
ssr.capture(sceneColor,sceneDepth,camera,uvScale); // đúng một lần, sau resolve
// enabled, uniforms, GLSL, historyTexture, historyTarget, material, info(), dispose()
```

Một MRT / một fullscreen draw ghi colour RGBA16F và linear view-depth RGBA32F. History giữ ma trận view và view-projection của frame đã chụp. Ray phản chiếu được bước trong screen space hiện tại bằng nội suy phối cảnh đúng; candidate được chiếu lại về history trước khi so linear depth. Hai bước binary refine, thickness test, fade roughness và env miss fallback. Weight=0 trong 8% biên ở receiver và hit; ramp tới đầy ở 16%. Source/history chỉ dùng rect hợp lệ của dynres và clamp source tới tâm texel hợp lệ. Dynres đổi viewport/scissor, không cấp phát lại RT; chỉ đổi kích thước nguồn mới resize.

T3 16 bước, T2 8 bước full resolution. T2 full resolution là PROVISIONAL (XB10/XH1) theo task. T2M mặc định tắt; chỉ `qaAllowed()` + `?ssr=on` bật 4 bước / nửa resolution để XH1 đo thiết bị thật. T1/T0 luôn tắt. Các texture cần được tạo qua một capture lúc loading trước snapshot warm-up. Gọi `setWaterReflectionSource(ssr.historyTexture)` sau capture đầu tiên và về null khi tháo. Base XB6 hiện chỉ giữ con trỏ này, chưa sample SSR: phần nối thực sự thuộc XB4H/XB6.

## Sương

```js
const fog = createFog2Pass({profile,shoreTexture,uvScale,lightGrid});
// T3/T2/T2M: Pass + uniforms/material/wisps, update/frame, info/dispose
fog.setSceneInputs({depthTexture:sceneRT.depthTexture,camera});
// T1: {riverFogVertexPatch,uniforms,update,info,dispose}; T0: null
const amount = riverFogAmount({hours,sunEl,rising,season,state,humidity,minutesSinceRainEnd});
```

Pass đọc colour composer ở full rect và depth từ scene RT ở `uvScale`; không dùng depth của buffer composer ping-pong. XB4H đặt nó trước final tone map/grade. T3/T2 cần depth đã resolve từ scene RT MSAA; T2M cần cùng depth với MSAA=0 và không bật AO/bloom. T1 không cần depth RT cho weather; T0 không có pass/tint.

Tích phân giải tích của `core × (1-smoothstep(coreTop×.4,fadeTop,h))` được tính qua nguyên hàm đa thức bậc bốn, cắt h<0 và phía trên fadeTop. Core .035/m (.06 ở fog), coreTop 4m, fadeTop 11m; coreTop nâng tới 9m khi burn-off (fog state giữ 4m). Inland nửa ở 25m và về 0 ở 70m, hoặc 160m khi fog; lake ×.5. Giờ 03:30–05:00 lên .8, peak đến sau sunrise, burn 8–25°, sau mưa chiều 17–22h / humidity≥.85 trong 60 phút. Gates mùa và thời tiết lấy từ XD6; fog ép amount=1.

Texture gốc của nước chỉ giữ ±40m trong R. Gói giữ đúng band chưa bão hoà và mở rộng CPU theo lân cận 8 hướng, rồi encode khoảng cách có dấu 16-bit ở R/B với bước .125m; G giữ lake. Đây là xấp xỉ ngoài band 8m/texel, không tạo dữ liệu địa hình hoặc sửa texture nước. Shore không có CPU data thì river component tắt; city-height component vẫn có thể hoạt động. PROVISIONAL (XB10/XH1): water level=0m; host có thể cập nhật uniform nếu datum khác. Colour dùng bốn màu linear từ XD6; ban đêm pass fetch light grid một lần ở nửa coreTop.

Drift .2–.6m/s theo hướng wind, noise hai octave 25/70m tiến .02/s. Nếu chưa có windVector, lấy gió từ 45° trong winter/cold, 135° trong summer, 90° các mùa khác (XD6 §3); vector chuyển động ngược from-bearing. Chưa có river-axis/road-graph direction trong API, nên chưa bias theo trục sông hay boost inland ×1.4 dọc phố vuông góc bờ. T3/T2 có 12/6 sheet 30×6m từ bank CPU, một InstancedMesh; fade cận cảnh và grazing. T2M không có sheet.

Fog state thêm height fog khắp phố, dùng lại vertical profile của sông. PROVISIONAL (XB10/XH1): ngưỡng visibility là 2% transmission tại 120m; city core = `[ln(50) − (clearAirDensity×9×120)²]/120`, không âm. Giá trị mặc định clearAirDensity .00075/m lấy từ base; XB4H phải truyền giá trị XB4a thực. T1 xấp xỉ bằng vertex tint; không có thể tích sương trên khoảng trống.

Patch T1 có `{id,appliesTo,transform,cacheKey,uniforms,xb3Chunks:[]}`. Chỉ Lambert/Phong/Standard/Physical. Nó chèn quanh whole include `common`, `fog_vertex`, `opaque_fragment`, kiểm mỗi target đúng một lần, thiếu/trùng ném `xb4d: missing <chunk>`, marker làm idempotent; cache key cố định. World position tính từ `transformed`, batchingMatrix, instanceMatrix và modelMatrix; không lệ thuộc biến `worldPosition` có điều kiện của engine. Khi có lightGrid, vertex lấy màu sương ban đêm ở cùng mid-height như pass; uniforms grid giữ bằng reference. Caller chạy transform sau hook của material, gắn key vào key cũ; có thể dùng trên XB3 Standard cho tint T1. Không áp cùng tint lần thứ hai bằng chunk.

## Sét và an toàn

```js
const lightning = createLightning({profile,seed,textures,texManifest,reducedFlash});
const {flash,skyAdd,azimuth,hemiMul,boltVisible} = lightning.update(frame);
lightning.setReducedFlash(on); // cài đặt “Giảm chớp sáng” thuộc settings owner
const delay = thunderDelayS(distanceM); // distance/343 giây, audio owner
```

Lịch tất định từ revision + seed, neo vào transitionStart, khoảng 20–60 giây. Pulse kế hoạch 2–4, rộng 40–90ms, gap 50–160ms, tổng 200–650ms; pulse thứ tư bị chặn bởi trần 3 chớp trong mọi cửa sổ một giây. Afterglow 250ms. Peak skyAdd=6 linear, hemiMul=6, màu #EBECFF; vùng trời trong 40° quanh azimuth do XB4a áp dụng. Sky2 chưa có trên base này, XB4H phải dùng API thực đã merge; không suy chữ ký `setFlash` từ ví dụ của gói khác.

Proxy an toàn là `(ambient × (hemiMul−1)) + skyAdd`, với ambient nội suy từ 1 ban ngày tới .072 ban đêm (XD6 lamp ambient). Giả định toàn viewport nằm trong vùng trời chớp 40°: không dùng tỷ lệ góc khối làm giảm proxy khi camera có thể nhìn thẳng vào vùng này. Envelope giới hạn chênh proxy giữa hai lần update ≤.6, giữ cap cả khi revision/đồng hồ thay đổi; peak 6 chỉ là trần khi envelope bị safety làm mềm. Tiếp tục gọi update sau khi rời thunderstorm để envelope hạ theo cap; caller áp dụng output mỗi frame. Đây là proxy kiểm được, không phải xác nhận độ sáng/thời gian trên GPU thật. Bolts dùng phần năng lượng sky budget, không có gain phụ không được cap. Reduced mode dùng một glow sin² mềm 400ms, peak proxy tối đa .6 để cả frame thưa vẫn kết thúc đúng 400ms; mặc định theo `prefers-reduced-motion` với try/catch. Không tạo flash/shadow khác ngoài envelope.

Bolts T3/T2/T2M: một InstancedMesh additive, ở 1.5–6km, cao .9–1.5km, intracloud 60%, 1–3 lần trình bày/pulse. Có hai row XD6 thì `textures.loadArray(rows,'albedo')`, dùng cell 2×2 và luminance-alpha. Thiếu texture dùng strip zigzag thủ tục; không đổi define khi texture đến. T1/T0 chỉ flash trời và ambient. T3 one-frame bolt shadow là tuỳ chọn của XB4H/XB4b; không tạo light trong gói này.

## Profile và các móc còn lại cho XB4H

| Profile | Ripples | Reflection | Fog | Wisps | Bolt |
|---|---|---|---|---:|---|
| T3 | toàn bộ cell | SSR 16 | pass giải tích | 12 | có |
| T2 | toàn bộ cell | SSR 8 | pass giải tích | 6 | có |
| T2M | nửa số cell | vệt đèn + IBL; QA SSR 4 nửa res | pass giải tích | 0 | có |
| T1 | tắt | vệt đèn + IBL | vertex tint | 0 | không |
| T0 | tắt | tắt | tắt | 0 | không |

Bolts và wisps dùng RawShaderMaterial GLSL3: shader tự khai báo built-in camera/geometry inputs, giữ một chương trình khi X0d warm bằng Mesh và khi vẽ InstancedMesh. Fog post pass dùng ShaderMaterial; SSR capture dùng RawShaderMaterial. Probe gọi registerWarm/warmAll thật, rồi kiểm số chương trình của từng material.

Mọi profile giữ wet/fill và envelope sét với caps giống nhau. Đăng ký tất cả define variant và gắn cảnh/đèn/fog/environment đúng trước warm; không đổi các loại này sau warm. `registerWarm` nhận fog/SSR ở target `post`, wisps/bolt ở target `scene`; XB3 tự warm family chứa chunk.

XB4H còn nối rain shader: brightness `×(1+3×grid)` (XD6 §5.3); streak share T3/T2=1, T2M=.6, T1/T0=.35; splash radius 25/18/10/0/0m, kích cỡ .06–.15m, alpha .55; drip T3/T2 mỗi .15–.3m, chu kỳ .25s. HPS halo trong sương radius ×1.8. Không sửa `weatherfx.js` hoặc emitter registry ở đây.

## Giá trị tạm và giới hạn

PROVISIONAL (XB10/XH1): mask fallback 128²/layer, periodic lobes/paver-depth tự tạo; threshold mask rộng .02; gate mặt gần ngang normal.y .7→.95; ring rộng .008m, slope .04; Fresnel Schlick F0=.02/exponent 5. SSR bias .03m/range 80m, thickness max(.25m, .5% depth), roughness fade .05→.5, edge ramp .08→.16; T2 full resolution. Peak fog .8→1 dùng sunEl −6→0°, sau mưa chọn smoothstep cho ramp 0→10 phút theo mốc XD6, thêm fade 50→60 phút; colour chọn band predawn/sunrise/day/dusk tại −2°/8°, inland nội suy smoothstep qua các mốc XD6. Noise optical depth ±15%; sheet cận cảnh fade 8→16m, xa 160→200m, grazing cosine 0→.35, bank spacing 200/count. Bolt thủ tục 16 segment, path spread .22, soft core .006; ground sprite width=.25×height, intracloud width=height; cloud height là đỉnh ground bolt/tâm intracloud, billboard hướng camera và tâm dựa trên camera của người nhìn. Cùng revision/time giữ strike/azimuth chung, không phải một điểm đánh địa lý tuyệt đối giữa mọi người.

SSR có thể ghost khi quay nhanh, miss mảnh/ngoài màn hình và không phản chiếu vật bị che; không có temporal blur/jitter. Mask ảnh XD6/KTX2 chưa có trong hộp; route publish được test bằng fixture, fallback thủ tục được render. Sương có banding do RT/shore quantization, bank metric gần đúng, inland lấy tại receiver thay vì tích phân ngang dọc ray. T1 tint không có fog volume. Chứng cứ SwiftShader chỉ dùng cho composition/toán học và lỗi; không dùng cho màu, 60 FPS hoặc đo thời gian GPU. XB10/XH1 cần duyệt look và thiết bị thật.

Đầu dò phụ cho env miss dùng environment equirect 128×64 và tắt history/streaks để cô lập IBL. Fixture thử 8×4 tạo CUBEUV_MAX_MIP=1 và trả đen mà không có lỗi shader; dùng PMREM hợp lệ trước khi đánh giá nhánh fallback. Bằng chứng lỗi fixture và lần đạt cuối đều được giữ ngoài repo.
