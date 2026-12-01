# XB2cH — nối runtime kit vào game

Ngày 2026-11-08. Base được cấp là root `8bf4d2711a4bdcd429f41079ee6709eed6aaf5a3`, snapshot noibo có XB2cFF inert. Không có các commit lịch sử host trong object database; các tên `72d309a1`/`97cbda0e` được dùng theo FOLLOWUP và patch đính kèm. Bằng chứng thô, script chạy và các lần thử chưa đạt: `/work/evidence/xb2ch/`.

**Kết luận: NO-GO.** Hook/runtime đã nối và có bằng chứng chức năng, nhưng strict OFF T3 còn1pixel lệch; signsRight T1 lúc19:30 chỉ0,799673×OFF; selector còn17lỗi nền. Không push, cài gói, đổi asset/dependency hay `ASSETS_SHA`. Không dùng tác tử con.

## Binding và hook

Đã đọc primer, `XB2cFF-FOLLOWUP.md`, `XB2cF-REJECT.md`, D3-K §5/§7/§8 và các handoff liên quan. Đã kiểm **79/79 tệp** trong `/work/attach/XB2-in/MANIFEST.json`: đúng số byte và SHA256, 0 lệch. Manifest SHA256 `1741beca707a59a4aed22e48e77b26959d4e1a64c95b8dbc4ba56a61abb7abba`; kiểm đầu/cuối ở `manifest-verify.json` và `manifest-verify-final.json`.

Hai JSON `shopfront_slot`/`shopfront_plugins` khớp byte với binding D3-K (`binding-content.json`). Giữ nguyên các gain §7: interior lux `.55/.8/1.1`, security `.15`, sign `.9`, front-lit `.7`, cùng radius/budget. XD2 material provenance và các phần thiếu art lịch sử được ghi tách biệt; không thêm art hay tự tái dựng đầu vào. Pre-opening vẫn là giả định provisional 30 phút đã có trong runtime vì §7 không quy định độ dài.

Citygen/world áp đúng hook từ `hooks.patch` (+9/+5 dòng); main thêm wrapper Start một dòng. Wrapper chờ core warm rồi `kitsReady()`; bỏ đường thoát timer 20 giây của patch vì nó có thể mở Start khi kit chưa sẵn sàng. Bốn hook test đã bỏ TODO và chạy thật.

Giữ các quy tắc từ reject/D3D11: layout kit ≤16 attribute locations kể cả instancing, kiểm `LINK_STATUS`/diagnostics thật trước khi publish coverage; legacy facade được giữ tới khi kit runnable và quay lại khi lỗi/context lost. Mỗi optional warm step có try/catch riêng. Không suy ra D3D11 đạt từ SwiftShader.

## Các sửa FOLLOWUP

- **Night:** worker đã ghép state từng bay nhưng encoder trước đây dùng mặc định closed của cả request. Encoder nay lấy `part.frontState`; D3-K interior dùng gain binding, không bị nhân hệ số rèm cửa sổ dân cư. Cache ABI `xb2ch-1` ngăn tái dùng packet cũ.
- **Start/depth/horizon:** warm horizon chờ terrain ready và silhouette pending=0. Warm depth vẽ mesh thật của world, mở cả chuỗi parent ẩn để tạo program; khôi phục visibility, culling, shadow camera/matrix và yêu cầu cập nhật bóng bình thường sau warm. Test khôi phục vẫn chạy khi render ném lỗi.
- **Import:** cả 22 `import()` trong `runtime.js` là literal specifier (`runtime-imports.json`); các consumer kit/material cũng dùng specifier tĩnh. XB2a/XB3 static guard chỉ nhận các cạnh consumer cụ thể, vẫn chặn importer ngoài danh sách.
- **Residency:** đã tái sinh qua API thật `kitUseIndex` trên đủ44.056 plan index /43.919 kitted mỗi profile, đủ5 profile;64 phần ghép exact có self-check và kiểm đủ index (`residency/partition-summary.json`). Sau đó chạy `material_budget.mjs --selection used --residency reduced --jobs 1 --index-cache …` và `--check`, cả hai exit0.77/77 source pin khớp; card pin là `9efeb3d3…`;8 pin nguồn đổi, mọi trường ngoài sources và allocation giữ nguyên. Mọi profile/caps fits, không capacityLimited (`residency/output-audit.json`). Không sửa JSON tay. Guard mới kiểm mọi source pin cục bộ cả khi CITYX chưa có: đỏ trước tái sinh, xanh sau; audit root có3 pin cũ (`residency/pins-base-audit.json`).15 test residency đạt,1 skip CITYX rõ lý do,0 TODO (`residency/tests-after-generation.log`).

## Flag OFF identity

URL **không có tham số `gfx2`**, không dùng `gfx2=0` thay thế. Probe phục vụ file base trực tiếp từ `git show <root>:path` hoặc file candidate, cùng lite assets. Chromium 156/SwiftShader, 384×216 DPR1, ép T1/T3, cùng MSAA=0. Seed314159 và cell-atlas allocator giống nhau; golden hook giữ camera, giờ12:00/19:30, trời quang/ngày04-10, visual clock và Timer/Clock dt0; các actor động được ẩn theo hook golden có sẵn. Đây là identity trong giao thức QA đã ghi, không phải hình ảnh full-art/hardware hay chứng minh mọi trạng thái runtime.

Mỗi pose chờ stream, quan sát render thực, chờ sáu render có calls/triangles ổn định, rồi ghi tám render thực cùng camera và environment. So sánh PNG giải mã RGBA, **không tolerance**, và chuỗi calls/triangles exact. Hành vi so hash 14 typed array RB, frontEdges và10.000 mẫu collision/surface/spawn.

Kết quả cuối trong `off-identity-final-t1.json` / `off-identity-final-t3.json`:

| Tier | PNG exact | Frame calls/triangles exact | Behavior / camera / environment | Strict |
| --- | ---: | ---: | --- | --- |
| T1 |16/16|128/128| exact | đạt |
| T3 |15/16|128/128| exact | **trượt** |

Hai phía đều functional pass, cùng protocol/renderer, không có tham số `gfx2`, không thiếu tài nguyên/asset lỗi cuối; diag `[]`. T3 trượt ở **C4_night, pixel(91,107)**: RGBA nền `[231,199,126,255]`, candidate `[231,199,127,255]`, đúng1 pixel /1 kênh lệch1. Draw616calls/3.079.704triangles ở cả8frame. Không tolerance, bỏ pixel hay thay hàng capture.

T1 dùng cặp `off-{base,final}-t1-identity-final/`. T3 dùng cặp đầy đủ `off-{base,final}-t3-identity-atomic/`: `--atomic-camera` giữ rAF qua lần `await ready()` đầu của golden.apply. Cách cũ mở rAF trước khi đặt camera, làm C1_day có106/109 instance biển và lệch6triangles; cách mới hai phía106instance và exact. Đây là thay đổi QA, mã game không đổi trong các lượt này. Toàn bộ ma trận được chạy lại, không ghép riêng hàng C1.

Các lần đầu/gián đoạn vẫn giữ: T1 từng có transient C1; T3 từng lệch C1 và1pixel C4; một lần GPU process SwiftShader chết và một lượt bị SIGTERM trước khi hoàn tất không tính đạt. `c4-baseline-repeat.json` cho cùng pixel C4 biến thiên giữa các lần chỉ chạy base (`[230,198,125]`, `[231,199,126]`, `[231,199,127]`); `atomic-baseline-repeat.json` và `c4-atomic-pixel-difference.json` giữ diff cuối. Điều này chưa chứng minh regression sản phẩm, nhưng **không đủ đóng cổng exact identity T3**. `review.html` ngoài repo có cặp ảnh và liên kết JSON thô.

## Night / sign / Start trong box

Hai lượt cuối `on-final-t1/` và `on-final-t3/` đều functional pass:0page/console error,0missing/resource failure,0asset lỗi cuối, diag `[]`. Start cả hai `ready=true`, `error=null`, `warmErrors=[]`; horizon ready/pending0. Probe ép `MAX_VERTEX_ATTRIBS=16` và kiểm mọi link thật; đây vẫn là SwiftShader, không phải xác nhận D3D11.

| Mục | T1 | T3 |
| --- | ---: | ---: |
| Horizon resident lúc warm |12|64|
| Link / link fail |196/0|246/0|
| Max locations (kể cả instance matrix) |15|15|
| Program Start / cuối |194/194|244/244|
| Lần link sau Start / depth program mới |0/0|0/0|

Kết luận chương trình sau Start giới hạn trong hai pose C2 ngày/đêm này, không thay cho drive60s hay toàn thành phố. Log link còn ghi shader type/name để audit; các program warm đã dispose vẫn được tính ở tổng số link.

C2_night19:30, camera/environment exact với OFF cùng tier, ROI cố định384×216; sRGB decode rồi linear Rec.709 arithmetic mean:

| Vùng | T1 ON/OFF | T3 ON/OFF |
| --- | ---: | ---: |
| shopsLeft |1,246636|1,068498|
| signsLeft |1,034540|1,119751|
| shopsRight |0,957492|2,282598|
| signsRight |**0,799673 — trượt**|1,635188|

T3 đạt4/4ROI; T1 đạt3/4. `night-final-t*.json` giữ giá trị đầy đủ; không làm tròn0,799673 thành0,8. ROI `[x,y,w,h]`: shopsLeft `[42,102,130,31]`, signsLeft `[43,67,132,42]`, shopsRight `[330,82,54,75]`, signsRight `[330,27,54,55]`. Gain/radius/budget giữ binding; không nâng brightness hoặc đổi ROI để đẩy cổng. Luminance là đo trên ảnh lite trong box, không phải visual sign-off hardware/full-art.

Inspector đọc instance matrix đã upload và footprint edge có normal khớp:

| Tier/pose | Biển đo | Trong frustum / dải phải x≥330 | Unmatched | Offset min…max (m) |
| --- | ---: | ---: | ---: | --- |
| T1 day |80|30/7|50|0,0499857…0,0500134|
| T1 night |122|30/7|8|0,0499857…0,0500149|
| T3 day |37|11/2|93|0,0499892…0,0500087|
| T3 night |116|30/7|14|0,0499857…0,0500149|

Không biển đo nào vượt0,15m. Unmatched gồm chưa được thay bằng kit runnable/fallback hoặc không có edge; không nhận sign toàn thành phố đạt, frustum không chứng minh không bị che. Ground LOD0 night quan sát1/1bay lit ở T1 và26/28ở T3; chưa full shop coverage. Raw rows ở `on-final-t*/result.json`, tóm tắt `final-summary.json`; `review.html` có cặp ảnh.

Cả hai cache vẫn0hit và timeout (T1 21miss,T3 28miss); T3 cuối có `workerFallback='kit worker timeout'`. Program/legacy fallback cuối0building, nhưng cache/worker và các cảnh báo GL upload (`texStorage2D`, `texSubImage2D`, `generateMipmap`) còn mở. Không gọi robustness đạt. Probe ON dùng native CPU-work clock dưới visual clock cố định. Smoke `/opt/box/game-shot.mjs` với đồng hồ game bình thường đã **PASS** (`game-shot/xb2ch-final-native/summary.json`,384×216,T1,lite,19:30); công cụ vào game qua Start,0page/console error,0request JS/GLB hỏng theo cổng của công cụ, ảnh không trống. Đây là kiểm chức năng độc lập, không thay cho cặp ảnh đo. Baseline game-shot trước thay đổi cũng PASS (`game-shot/xb2ch-base-smoke/summary.json`); waterBFS5/5 (`waterbfs.log`). Diag cùng trang của các cặp probe đều `[]`; launcher diag/tour chuẩn cần Windows/GPU nên không chạy trong hộp, đã xem ảnh golden trực tiếp.

## Kiểm thử

Focused:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_*.test.mjs tests/gfx_xb2a_provides.test.mjs tests/gfx_xb3_static.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1c_qa.test.mjs tests/v2/i1a_offgraph.test.mjs
```

**42/42** package/hook/import guard, **8/8** I1 graph:0 fail/skip/TODO (`tests-kit-hooks-complete.log`, lượt xác nhận `tests-kit-confirmed.log`, `test-import-graph-with-loader.log`). Test depth-warm mới đỏ khi dùng runtime base (`test-warm-fails-base.log`) và xanh trên candidate. Có regression worker mixed closures dùng builder/packet thật. Các lần gọi sai đường dẫn hoặc thiếu loader được giữ riêng, không tính là kết quả ứng dụng.

Selector bắt buộc đã chạy đủ:

```sh
node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Lượt cuối trên nguồn/data cuối:

```text
TEST_SELECT pass=1865 fail=17 files=278 ms=1034109 skip=38
```

Exit1; **không all-green** (`test-select-final.log`, `selector-final-summary.json`). Có1TODO nền A16a2 về memory facade (`tests/a16a_facade.test.mjs`, byte-identical với root); **0TODO trong hook/gfx_xb2c**. Các skip do thiếu input/CITYX/full-core measurements/storage/Pillow được giữ nguyên, không tính đạt. Thay đổi import tĩnh và các kiểm nguồn làm selector cuối chọn278file, rộng hơn267file của lượt đầu; không so sánh số pass đơn thuần như mức tăng coverage của sản phẩm.

Lượt đầu:1791pass/18fail/35skip/267files (`test-select-initial.log`). XB2a isolation cũ vốn đỏ trên base vì đã có consumer nhưng test còn producer-only; nay đã sửa bằng exact edge allowlist và pass.17lỗi cuối thuộc10file có bằng chứng lỗi nền trong bảng dưới; `selector-failed-files-final.json` và `base-failures-summary.json` ghi provenance. Không nới các cổng nền khác.

| Nhóm còn đỏ lượt cuối | Đối chứng base |
| --- | --- |
| D5 VI/EN Fleet keys; E10 11 input chưa khai báo | `base-extra-failures.log` |
| E3b thiếu herokit_keep; E3c1 hardcoded `/work/base-ro` | `base-core-gates.log` |
| X0a fixture capture cũ; static shader targets cũ | `base-core-gates.log` |
| G3c hash dormant cũ | `base-g3c-hash-audit.json`: bytes root xác nhận,3 hash stale; assertion đầu props khớp lỗi candidate |
| G9 Fleet title và browser ready timeout | `base-g9-test.log` |
| Server G15b duplicate `worldV2` provider | `base-world-http-deps.log`: source base, chỉ resolver bare dependency dùng thư mục server đã cấp |
| G17b DOM control class/rewards | `base-g17b-dom.log`: base tái hiện4 subtest class `pc-btn`+parent và timeout rewards30s |

Các file nguồn liên quan lỗi ngoài phạm vi kit được so hash với root ở `base-unchanged-test-sources.json`. Không coi selector đỏ là all-green.

## Review / Gate B

Cần host có GPU thật: ANGLE/D3D11 với giới hạn16,0 Shader Error và mọi kit program runnable; GPU frame time/VRAM; visual review phone390×844 DPR3 và PC1280×720 ngày/đêm. Box chỉ có CPU/SwiftShader và lite assets, không thể chứng nhận các mục này.

Các cổng XB2cFF khác chưa được công nhận lại: full runtime residency/coverage≥97%, share/cost đủ profile, drive dài không program mới, LOD swap monotonic/no-hole/DeltaE, cache browser≥90%, context restore≤2s, giải thích upload warnings và full-art. Sinh material residency là kiểm kê UID/capacity tĩnh, không thay thế bằng chứng runtime residence.

Follow-up XB2cHFU (2026-11-08): xem `docs/XB2cHFU_REPORT.md` cho phép đo lại và bằng chứng mới. T1 signsRight nay0,8558308197524334×OFF (4/4ROI); nguyên nhân upload GL và warm-cache đã có sửa/hồi quy. Ma trận OFF lặp, T3 và selector đang hoàn tất; kết quả lịch sử ở trên được giữ nguyên.

STATUS: NO-GO: A4 worker/cache health; Gate B 1 (tier/profile mismatch; context/renderer DPR mismatch; drawing-buffer size mismatch); Gate B 2 (actual capture environment/renderer settings missing or mismatched; OFF/ON actual camera/settings mismatch; actual capture viewport/DPR/drawing-buffer mismatch); Gate B 3 (resident LOD0 cells below ten); Gate B 6 (reload profile does not match lane); A5 clean focused set unmeasured / health failure unclassified
