# XB4d — weather look (2026-11-06)

Đã hoàn thành các mô-đun weather mới và đầu dò synthetic; game chưa nhập hoặc cài chúng. Base là archive root `166002a271ef2505bbb2f2e803b23a0975e8b051` qua local tag `noibo`; runtime/QA chốt tại commit `f1cda46` (commit tài liệu đi sau). Không push/deploy, không cài gói và không dùng tác tử con. Primer được đọc trước preflight. Chỉ thay đổi các đường dẫn được giao; KNOWLEDGE chỉ có phần append ngày chạy.

## Đầu vào và prerequisite

Manifest thực nằm ở `/work/attach/XB4-in/MANIFEST.json`, SHA-256 `0224ac3050072351db8e595647cb4634c081f29ac60f63b80079baff5a34601f`. **6/6 tệp khớp SHA-256 và kích thước**; xem `sha_check.json`. `xd6_look.json` có SHA-256 `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`. Generator chạy trực tiếp với đầu vào gốc và fixture đều cho output byte-identical; `generated.json` ghi 12971 byte output và fixture 17840 byte, dưới giới hạn fixture.

Three revision **186**, vượt gate X0a. Đủ các prerequisite X0d/XB3/XB4c trong `preflight.json`:

- X0d: SceneAOPass sở hữu `sceneRT` riêng, colour half-float và UnsignedInt DepthTexture, ngoài các RT composer. Chính sách T3/T2 MSAA=4, T2M/T1/T0=0; weather T3/T2 cần depth đã resolve, T2M cần depth MSAA=0; T1/T0 không cần weather depth. Pool cấp phát theo kích thước tối đa, dynres chỉ đổi viewport/scissor và `uUvScale`; composer colour được expand ra full rect. Không dùng depth của buffer ping-pong cho fog/SSR.
- XB3: có slots `frag_pars` và `light_end` sau `lights_fragment_end`, uniforms sống bằng reference, layer-table row2.a là puddle flag. `light_end` nằm trong main; uniform/helper chỉ ở `frag_pars`. Mask dùng route documented `library.acquire`/`maskArray`, rồi fallback X0e `textures.loadArray` khi không có library. ID `30-xb4d` cho thứ tự cloud → `20-xb4c` grid → puddles.
- XB4c: đúng exports `createLightGrid`, `LIGHTGRID_GLSL`, `collectLamps`, `createLampIndex`; probe dùng sáu emitter qua `collectLamps({extra})`, grid và nearest index thật.
- XB6: cả `js/gfx/surfaces/wet_input.js` và `js/gfx/water/water2.js` có trên base. Wet replacement giữ `update(realSeconds)`/`state`/`stepAt`; `setWaterReflectionSource` trên base hiện chỉ lưu pointer, chưa sampling. Không sửa hai seam này.
- `docs/gfx/XB4a_SKY.md` chưa có trên base, nên không giả định chữ ký setFlash hoặc nối sky. Thiết lập `?gfx2=weather`, G1 và hooks là việc XB4H.

## Test đỏ trước implementation

Đã chạy tests mới trên worktree `/work/base` ở root base. Lỗi là thiếu các module/generator mới, không phải lỗi fixture. Raw `tests_red_base.txt`:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/weather/puddles.js' imported from /work/base/tests/gfx_xb4d_contract.test.mjs
✖ tests/gfx_xb4d_contract.test.mjs (296.000705ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/weather/fog2.js' imported from /work/base/tests/gfx_xb4d_fog.test.mjs
✖ tests/gfx_xb4d_fog.test.mjs (166.484722ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/weather/lightning.js' imported from /work/base/tests/gfx_xb4d_lightning.test.mjs
✖ tests/gfx_xb4d_lightning.test.mjs (192.045243ms)
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/tools/gfx/xb4d_data.mjs' imported from /work/base/tests/gfx_xb4d_state.test.mjs
✖ tests/gfx_xb4d_state.test.mjs (140.43299ms)
ℹ tests 4
ℹ pass 0
ℹ fail 4
ℹ duration_ms 328.773728
```

Final command: `node --import ./tests/net/register.mjs --test tests/gfx_xb4d_*.test.mjs`: **25/25 pass**, 0 fail, 0 skip, 1.002s (dưới 90s). Tests gồm generator, fill timeline/XB6 no-sample call, fog gates ba ngày, quadrature độc lập, inland, lightning/reduced/safety, streak geometry, inert import, patch/chunk/uniform/cache-key và install/dispose.

## Profile và chương trình

| Profile | Ripples | Reflection | Fog | Wisps | Bolts |
|---|---|---|---|---:|---|
| T3 | full | SSR16 full res | analytic pass | 12 | một InstancedMesh |
| T2 | full | SSR8 full res | analytic pass | 6 | một InstancedMesh |
| T2M | half density | lamp streak + IBL; QA SSR4 half res | analytic pass | 0 | một InstancedMesh |
| T1 | off | lamp streak + IBL | vertex tint | 0 | không |
| T0 | off | off | off | 0 | không |

Wet/fill và caps sét áp dụng mọi profile. Không lấy touch làm profile. Số chương trình đo từ `probe.json` (warm total gồm cả scene, grid, native materials và QA calibration):

| Profile | Warm total | Weather pass/object programs | T1 native tint variants | XB3 puddle family | Compiled after warm |
|---|---:|---:|---:|---:|---:|
| T3 | 19 | 4 | 0 | 7 | 0 |
| T2 | 19 | 4 | 0 | 7 | 0 |
| T2M | 17 | 2 | 0 | 7 | 0 |
| T1 | 13 | 0 | 2 | 4 | 0 |
| T0 | 10 | 0 | 0 | 3 | 0 |

X0d warmAll dùng Mesh cho scene entries. Kiểm trước sửa cho 6 owner programs vì bolt/wisps ShaderMaterial sinh thêm variant; sau đổi hai object sang RawShaderMaterial GLSL3, warmer thật cho 4 trên T3, mỗi material một program. Raw camera/geometry inputs được khai báo tường minh, công thức hình ảnh và safety giữ nguyên. Probe cuối dùng registerWarm/warmAll thật.

Mỗi profile có tối đa bốn chương trình weather mới (fog/SSR/bolt/wisps), cộng variant XB3 đã đếm riêng; T1 có hai native tint variants trong probe. Mọi bước puddles/reflections/fog/lightning ghi riêng `newPrograms: []`. Smoke trước commit puddles đã qua năm profile (`smoke_precommit3.txt`); smoke cuối cũng qua. Warm dùng đúng scene RT, lights và environment trước snapshot.

## Probe SwiftShader

Commands: `node tools/qa/gfx/xb4d_probe.mjs --smoke`, `node tools/qa/gfx/xb4d_probe.mjs`; thêm `--smoke --ssr-on --out /work/evidence/xb4d/qa_ssr` cho nhánh T2M QA. Một Chromium tại một thời điểm; mỗi lần chạy đi tuần tự năm profile và dispose giữa các profile. Full probe 512×512, MSAA off, synthetic shore band/cảnh/đèn, không game assets. EffectComposer nhận depth từ scene RT riêng và đặt fog trước final. Source SHA trong smoke/probe/QA khớp cây cuối.

Env fallback được kiểm riêng bằng nguồn equirect synthetic 128×64, SSR history vô hiệu và lamp streak colours=0; 5/5 profile qua readback/compile, không có chương trình sau warm. Fixture trước dùng8×4 tạo CUBEUV_MAX_MIP1 nên trả đen; tăng kích thước fixture tới PMREM hợp lệ, không đổi runtime. Raw env_attempt1/env_attempt2 giữ lỗi fixture và env_smoke.json giữ lần cuối.

Renderer thực: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. **5/5 profile đạt**, 0 page errors, 0 shader errors, 0 GL errors, 0 request errors. SwiftShader chỉ chứng minh composition/toán học/lỗi; không có kết luận màu/look, FPS, GPU timing hoặc hiệu năng từ lượt này.

Coverage puddle so CPU mirror sai số tương đối tối đa 0.003123373 (0.312337%, giới hạn 25%). Fill 1→.8→.6→.4→.3→.2→0 co đơn điệu; fill .3 ít pixel hơn fill1. SSR bright-box mirror có pixel phản xạ và delta dương; static 600 frame/10s, ripples tắt; border8% có weight0, dynres sentinel không lọt vào history.

| Profile | Coverage error | SSR red pixels / mirror delta | Static max Δ /255 | Fog factor max error | Draw fog / SSR / wisps / bolt |
|---|---:|---:|---:|---:|---|
| T3 | 0.003123373 | 495 / 45 | 0 | 0.001777671 | 1 / 1 / 1 / 1 |
| T2 | 0.003123373 | 250 / 45 | 0 | 0.001777671 | 1 / 1 / 1 / 1 |
| T2M | 0.003123373 | — | — | 0.001777671 | 1 / 0 / 0 / 1 |
| T1 | 0.003123373 | — | — | vertex | 0 / 0 / 0 / 0 |
| T0 | 0.003123373 | — | — | off | 0 / 0 / 0 / 0 |

Fog GPU/CPU đối chiếu 12 mẫu height/depth mỗi profile pass; sai số lớn nhất 0.001777671 < 2/255. Inland half/zero ở25/70m, fog zero160m, lake×.5; city-height component và poisoned depth ngoài dynres cũng được kiểm. T1 tint thay đổi gần sông và không đổi ở điểm xa70m; màu đêm phản ứng với live light grid (max readback difference 252/255 khi bật/tắt grid). T2M/T1 kiểm bốn vệt đèn từ nearest arrays; dài3–8m, rộng.3m và có readback dưới từng đèn. Sky add calibration sai số tối đa 0.001775805 <1/255, native Lambert readback tăng cùng hemiMul. Browser envelope khớp Node tuyệt đối; bolts có readback/draw trên ba profile cao và bằng0 ở hai profile thấp.

Mỗi profile có contact PNG512², bốn panel (puddle fill1, drained fill.3, fog/tint hoặc profile không fog, lightning hoặc ambient-only), không vẽ chữ. Đã kiểm ảnh bằng mắt; các ảnh là bằng chứng bố cục synthetic, không phê duyệt look. Log console, probe JSON, ảnh và những lần thử trước còn trong evidence. Attempt1 thất bại budget warm vì warm vào screen trước RT; sửa warm đúng target rồi chạy lại, không xoá bằng chứng lỗi. Các lần sau bổ sung proxy bảo thủ toàn viewport, kiểm mép dynres và T1 night-grid tint. Smoke của nhánh T1 bổ sung bắt một macro GFX4C_SPEC chưa có ở vertex; thêm guarded default0 rồi kiểm lại, lỗi cũ giữ ở attempt6.

## An toàn sét

Lịch revision+seed, intensity=precipitation khi state thunderstorm và≥.6. Cùng revision/time cho cùng schedule; UTC injected qua nowMs để late join không lệch. Plan2–4pulse theo XD6 nhưng pulse thứ tư không phát vì cap3chớp/s. Proxy bảo thủ=`ambient*(hemiMul−1)+skyAdd`, ambient1 ban ngày/.072 ban đêm; giả định toàn viewport nằm trong vùng40°, không giảm theo tỷ lệ góc khối. Bolt không có gain phụ ngoài flash sky budget. Envelope cap qua clock/revision correction; reduced mode một sin² glow400ms, peak proxy≤.6, mặc định theo prefers-reduced-motion (try/catch).

`lightning_simulation.json` và trace gzip: 600s ở60Hz mỗi profile, kết quả:

| Profile | Max flashes / rolling second | Max proxy jump | Bolt-visible frames | Peak envelope |
|---|---:|---:|---:|---:|
| T3 | 3 | 0.6000000000000005 | 93 | 0.849056604 |
| T2 | 3 | 0.6000000000000005 | 93 | 0.849056604 |
| T2M | 3 | 0.6000000000000005 | 93 | 0.849056604 |
| T1 | 3 | 0.6000000000000005 | 0 | 0.849056604 |
| T0 | 3 | 0.6000000000000005 | 0 | 0.849056604 |

Sai số số thực của trần .6 được kiểm bằng tolerance1e-8. Test bổ sung kiểm day/night ở10/30/60Hz, kết thúc reduced glow sau400ms, clock lùi/revision đổi, camera có parent và matchMedia bị chặn. Đây là proxy safety đã định nghĩa; XB4H phải dùng chính envelope cho sky/hemi và không thêm flash riêng. Settings “Giảm chớp sáng” vẫn thuộc settings owner.

## Toàn suite, static và waterbfs

Cùng command, concurrency1: `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs`. Hai suite chạy nền, chờ bằng lệnh có deadline; comparator đọc raw output và gate theo tên test.

| Tree | Tests | Pass | Fail | Skip | Exit |
|---|---:|---:|---:|---:|---:|
| base | 2116 | 2060 | 18 | 38 | 1 |
| final | 2141 | 2085 | 18 | 38 | 1 |

**0 lỗi mới theo tên**. Cả 18 lỗi base còn nguyên; không tuyên bố whole suite xanh. Xem `suite_comparison.json` và `tests_base.txt`/`tests_final.txt`. Các tên lỗi nền:

- `tests/a12_n2_split.test.mjs`
- `tests/a13_2d.test.mjs`
- `tests/a16a_facade.test.mjs`
- `resize uses premultiplied alpha and dilation does not grow cutout coverage`
- `tests/a4_cde_art.test.mjs`
- `J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract`
- `all shipped VI/EN keys and text are complete and intact`
- `E10 every pinned Git, host or box input declares its environment contract`
- `E15 allowed shader statements are pinned; interfaces and texture reads equal base`
- `E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích`
- `X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures`
- `X0a all static shader targets exist`
- `every J11 CSS rule excludes the desktop HUD`
- `two generator runs produce byte-identical checked-in outputs`
- `tests/ld_queue_frontage.test.mjs`
- `tests/ld_queue_server.test.mjs`
- `rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice`
- `tests/ui3_brand.test.mjs`

`node tools/waterbfs.mjs`: base 5/5 và final 5/5 reachable, exit0; giữ raw logs và water_debug.png. Không chạy tools/diag.mjs (dành XB4H).

Static: 16 target include native ở Lambert/Phong/Standard/Physical đều xuất hiện đúng một lần; 21 imports được phép; không game consumer/network API/WebGL1; inert-import test không đọc DOM/window. Full patch audit có 7 missing trên base và 7 trên final, **0 missing mới**; các missing kế thừa nằm ngoài weather và không sửa. Helper insert weather là dynamic trong audit, nên kiểm target cụ thể bằng ShaderLib/test/smoke. PROVIDES script đọc từng dòng spec_provides.txt và new RegExp(re,'m'): **9/9 match**, raw provides.txt. Published mask và bolt paths có fixtures kiểm ownership; ảnh dùng procedural fallback do KTX2 chưa publish trong hộp.

## Decisions taken

- Các giá trị look lấy từ XD6 JSON hoặc prose có section comment ở generator/source; output chỉ số và deep-frozen. Generator không hand-edit. Xung đột SPEC ghi render-normal riêng với task inline ripple: làm inline theo task.
- Intensity sét dùng precipitation, không invent trường intensity; cap3flash/s thắng khả năng pulse thứ tư. Peak skyAdd6/hemiMul6 là trần, envelope safety có thể không chạm peak.
- Boot puddle-fill=wetness×target(state); không dựng lại lịch sử mưa trước boot. Không-sample suy state từ rain≥.5/≥.1 như seam XB6; sheen=.15×humidWeight, mặc định state humid=1.
- Mask mapping: ground paver concrete/terracotta và stone_paving→paver6m; asphalt/concrete_yard/soil/kerb_granite→road12m; các lớp khác→scatter8m. Dựa wet signatures khi fragment không có class ID. lowPoint=1 ở XB3; gutter/crown ở XB6.
- Hướng gió mặc định lấy from-bearing XD6 §3: winter/cold45°, summer135°, còn lại90°; windVector do host truyền có ưu tiên. T1 vertex lấy màu đêm từ cùng LIGHTGRID_GLSL và mid-height như pass.
- Shore raw bão hoà±40m nên mở rộng CPU theo metric8hướng, giữ band gốc/G và encode16-bit bước.125m để đạt gate70/160m. Inland factor lấy tại receiver; không raymarch ngang. Datum nước mặc định0, caller có uniform để override.
- City-height provisional dùng cùng cubic vertical profile và ngưỡng transmission2% tại120m, trừ optical depth FogExp2(clearAirDensity×9) tại120m; mặc định clearAirDensity.00075 từ base, XB4H truyền số thực của XB4a.
- Proxy daylight ambient1 và XD6 night wall ambient.072; dùng toàn viewport làm upper bound. Reduced glow peak xuất phát từ budget.6; envelope không reset đột ngột khi clock/revision đổi. Bolts đặt theo camera của viewer, cùng strike/azimuth chứ chưa một tọa độ world tuyệt đối.

PROVISIONAL (XB10/XH1): mask fallback 128²/layer, periodic lobes/paver-depth tự tạo; threshold mask rộng .02; gate mặt gần ngang normal.y .7→.95; ring rộng .008m, slope .04; Fresnel Schlick F0=.02/exponent 5. SSR bias .03m/range 80m, thickness max(.25m, .5% depth), roughness fade .05→.5, edge ramp .08→.16; T2 full resolution. Peak fog .8→1 dùng sunEl −6→0°, sau mưa chọn smoothstep cho ramp 0→10 phút theo mốc XD6, thêm fade 50→60 phút; colour chọn band predawn/sunrise/day/dusk tại −2°/8°, inland nội suy smoothstep qua các mốc XD6. Noise optical depth ±15%; sheet cận cảnh fade 8→16m, xa 160→200m, grazing cosine 0→.35, bank spacing 200/count. Bolt thủ tục 16 segment, path spread .22, soft core .006; ground sprite width=.25×height, intracloud width=height; cloud height là đỉnh ground bolt/tâm intracloud, billboard hướng camera và tâm dựa trên camera của người nhìn. Cùng revision/time giữ strike/azimuth chung, không phải một điểm đánh địa lý tuyệt đối giữa mọi người.

## Tự phê bình và còn mở

SSR history có thể ghost khi quay nhanh; không phản chiếu vật ngoài màn hình hoặc bị che và có miss ở vật mảnh. Chưa có real-GPU motion/colour/performance review; XH1 cần đo điện thoại cho T2M QA SSR. Procedural masks là fallback cho tới host publish XD6 KTX2; texture route có fixture nhưng chưa render asset KTX2 thật. Fog có thể band do RT/shore quantization, metric8hướng và endpoint inland approximation; chưa có input river-axis/road graph cho bias và inland×1.4 dọc phố vuông góc bờ. T1 tint không có fog volume, phụ thuộc mật độ đỉnh mesh. Không đổi các số look để làm SwiftShader đẹp hơn.

## For XB4H

Chờ G1 rồi opt-in gfx2=weather; truyền đúng profile, camera matrices đã cập nhật, synchronized nowMs, weather sample và minutesSinceRainEnd. Chờ ready và drain library.tick tới pendingUploads0 trước warm, register puddle chunks trước library.warm; ghép T1 patch sau hook riêng của material, cacheKey cố định và uniform references. Gắn/gỡ owned wisps/bolt/pass rõ ràng, chỉ update lightning một lần/frame.

Thay XB6 wet_input bằng wet instance; nối setWaterReflectionSource(ssr.historyTexture) sau capture đầu tiên, null khi tháo. Gọi capture một lần/frame sau scene colour/depth resolve, setCamera trước draw sau, giữ đúng uvScale. Fog pass trước final; colour composer full rect, depth lấy sceneRT, không ping-pong. T3/T2 depth MSAA phải resolve; T2M MSAA0; T1 không cần fog depth.

Nối lightning→API sky2.setFlash thực đã merge, azimuth/40° và hemiMul, giữ nguyên safety envelope/reduced setting; T3 một-frame bolt shadow tùy chọn thuộc XB4H/XB4b. Audio nhận thunderDelayS. weatherfx brightness×(1+3×grid), streak shares T3/T2/T2M/T1/T0=1/1/.6/.35/.35; splash radius25/18/10/0/0m, .06–.15m/alpha.55, drip T3/T2 .15–.3m/chu kỳ.25s; HPS fog halos×1.8. Những đường game này chưa được nối trong nhiệm vụ XB4d.

## Phạm vi patch và evidence

`git diff --stat noibo` (sau stage tài liệu):

```text
 KNOWLEDGE.md                      |  20 ++
 docs/XB4d_REPORT.md               | 187 +++++++++++
 docs/gfx/XB4d_WEATHER.md          | 152 +++++++++
 js/gfx/weather/fog2.js            | 251 +++++++++++++++
 js/gfx/weather/index.js           |  24 ++
 js/gfx/weather/lightning.js       | 133 ++++++++
 js/gfx/weather/puddles.js         | 200 ++++++++++++
 js/gfx/weather/ssr_lite.js        | 127 ++++++++
 js/gfx/weather/weather_data.js    | 647 ++++++++++++++++++++++++++++++++++++++
 js/gfx/weather/wetness.js         |  34 ++
 tests/fixtures/gfx_xb4d/xd6.json  | 614 ++++++++++++++++++++++++++++++++++++
 tests/gfx_xb4d_contract.test.mjs  |  59 ++++
 tests/gfx_xb4d_fog.test.mjs       |  43 +++
 tests/gfx_xb4d_lightning.test.mjs |  44 +++
 tests/gfx_xb4d_state.test.mjs     |  32 ++
 tools/gfx/xb4d_data.mjs           |  33 ++
 tools/qa/gfx/xb4d_probe.html      | 172 ++++++++++
 tools/qa/gfx/xb4d_probe.mjs       |  33 ++
 18 files changed, 2805 insertions(+)
```

Allowlist và append-only prefix KNOWLEDGE đã kiểm bằng check_static.mjs. Evidence tại `/work/evidence/xb4d/`; script đọc tất cả regular files ghi footprint 8022165 byte ở lần tổng hợp này, dưới120MiB. Các số tổng hợp trong report được build_report.py đọc từ raw outputs, không suy từ exit0. Commit theo thứ tự tám bước, thêm các commit sửa T1 night-grid tint và khép warmAll variants đã kiểm trước commit tài liệu; không squash/amend/rewrite. API chi tiết: `docs/gfx/XB4d_WEATHER.md`.

STATUS: GO
