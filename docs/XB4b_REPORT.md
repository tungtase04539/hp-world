# XB4b — shadows (2026-11-06)

> Follow-up XB4bFU: xem [XB4bFU_REPORT.md](XB4bFU_REPORT.md) cho phép đo có nhãn pha/đối chứng rỗng, scan 32 ứng viên, (cull động đã gỡ, xem XB4bFU_REPORT) và suite đối chiếu mới. Các bảng, scan 128 và STATUS dưới đây giữ nguyên như bằng chứng lịch sử của XB4b. Hợp đồng đang dùng và phần XB3 cut còn mở: [XB4b_SHADOWS.md](gfx/XB4b_SHADOWS.md).

Đã triển khai các mô-đun và đầu dò của items 1–6: layout/fit/policy, cache tĩnh, shader cascade, dynamic atlas T3/T2, tiếp đất và đầu dò độc lập. Game chưa import mô-đun mới. Cổng CPU tiếp đất **chưa đạt nếu 0,3 ms là trần của từng lời gọi**: mean/p99 thấp hơn ngưỡng nhưng vẫn có đỉnh vượt. Không đổi cách tính để coi batch trung bình là trần frame.

Base là root phẳng `0fffa04edcdd9ebcb1480095697743c3a03adbee`, tag cục bộ `noibo`; worktree đối chứng `/work/base`. Làm một mình, không cài gói, không mạng ngoài loopback của đầu dò, không push/deploy. Bằng chứng: `/work/evidence/xb4b/`; công cụ tái lập và raw mẫu được giữ cùng kết quả. Đầu dò dùng Chromium CPU/SwiftShader, WebGL2, MSAA tắt, 512². Các kết luận trình duyệt dưới đây chỉ về composition và số đếm, không về màu, thẩm mỹ, FPS hoặc thời gian GPU.

## Đầu vào, stop rules và test đỏ

Manifest thực tế ở `/work/attach/XB4-in/MANIFEST.json`, bao phủ sáu tệp XD6. Script kiểm đủ SHA256 và byte count: **6/6 đúng**, `preflight.json`. Riêng look JSON có SHA256 `6a4d4fe5e398b36c9faaf5f5b3a5bcaec44c343196a11aa6aac131d38add37b6`; SPEC có SHA256 `c7b6e9bf5a162602d4411c1310b86b83324aa3e9d0dc14ba81b82258a2d942fa`. Đã đọc §2.4, §5.4, §10. Softness đi vào qua `frame.softDeg`, từ XB4a/XD6; không tạo look mới. Các giá trị đầu vào lưu ở `input_softness.json`.

Three vendored revision **186** vượt cổng185. X0d và XB3 cùng các symbol REQUIRES đều có. `render_core.md`, `X0d_REPORT.md`, `XB3_MATERIALS.md` đã được đọc. Không thiếu khóa, tài khoản, asset hay thư viện cho scene tổng hợp.

Test được commit trước mô-đun (`f25ac87`). Chạy trên `/work/base` với loader Node cho kết quả đỏ 3/3, `tests_red_base.txt`:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/shadow/cache.js' imported from /work/base/tests/gfx_xb4b_cache.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/shadow/contact.js' imported from /work/base/tests/gfx_xb4b_contact.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/js/gfx/shadow/csm.js' imported from /work/base/tests/gfx_xb4b_csm.test.mjs
ℹ tests 3
ℹ pass 0
ℹ fail 3
```

Bản cuối: 19/19 pass, 0 fail, 0.619 s (<90 s). Có layout, yaw/pitch, texel, đường chạy được pin số, phân loại động, softness, patch strict/idempotent/shared uniforms/key cố định, stale caster removal/hiding, proxy batch không sửa texture source, tiếp đất/dedup/height, và import inert. Lệnh:

```sh
node --import ./tests/net/register.mjs --test tests/gfx_xb4b_*.test.mjs
```

## Cơ chế và bố cục

WebGLShadowMap r186 kiểm global `autoUpdate/needsUpdate`, rồi per-light `shadow.autoUpdate/needsUpdate`; khi vẽ, nó xóa map trước `renderObject`. Carrier light không có public API để nối actor vào depth tĩnh mà giữ map. Vì vậy chọn **render target RGBA packed depth riêng**, scene proxy tĩnh/động tách rời; một atlas động giữ đúng sampler cap. Không thêm directional shadow light, không đổi màu/cường độ sun. Native sun map được mượn target0 và đình chỉ update; dispose trả lại binding/matrix/flags cũ.

WebGLLights sort ổn định theo `(castShadow ? 2 : 0) + (map ? 1 : 0)`. Index sun được lấy trong danh sách directional đã sort, có assert; không suy từ thứ tự scene. Đèn khác castShadow bị từ chối để giữ phân bổ sampler. Các định nghĩa, số đèn có bóng và map size cố định suốt phiên, kể cả aerial. Mô-đun không đổi `renderer.shadowMap.enabled`; XB4H phải làm trước warm.

| Profile | Live ranges / map size | Far static | Dynamic | Contact radius / cap | Samplers |
| --- | --- | --- | --- | --- | --- |
| T3 | 0–50 P / 50–120 m, 2048 | 120–250 m, 1024 P | 2 viewport 2048, atlas4096×2048 | 60m /256 P | 4 |
| T2 | 0–50 P / 50–150 m, 1024 P | none | 2 viewport1024, atlas2048×1024 | 50m /192 P | 3 |
| T2M | 0–60 m, 1024 | none | none | 35m /128 P | 1 |
| T1 | none | none | none | 25m /96 P | 0 |
| T0 | none | none | none | none | 0 |

P = PROVISIONAL (XB10/XH1). Trần calls tổng lấy từ `budgetFor(profile).callsTotal`, không chép số budget vào code. `mapBytes` là ước lượng8 B/pixel (RGBA + depth có padding), không phải VRAM đo.

Fit dùng cầu quanh camera, reserve15% P, bám texel cả ba trục light-space; không phụ thuộc góc quay. Reserve depth theo tia tới caster80m P, floor elevation0,01 P, near1m P và margin1m P. Camera thật cung cấp FOV/aspect; camera-like fallback55°/1 là P. Refresh live khi tâm snapped đi quá0,15×halfSize hoặc sun bước>0,5° P; far chỉ lúc đầu/sun>1° P/teleport/invalidate. Teleport là >50m trong một update. Không có timer hoặc điều kiện yaw. Xóa/ẩn/đổi nhóm caster làm invalidate để xóa bóng cũ.

Dynamic = tag `traffic/npc/actors` hoặc `markDynamic` kế thừa. **Trên base này subsystemOf chỉ đọc tag**; name RULES nằm trong `tagRoots`, cần caller chạy/tag trước. Caster động không bao giờ vào cache tĩnh; T3/T2 vẽ các live layer mỗi update, T2M/T1 không vẽ map actor. Không sửa `castShadow` nguồn. Proxy share geometry/world matrix/instance matrix/skeleton. Batch proxy có indirect table riêng và mượn matrix/table XB3; tránh `BatchedMesh.copy` vì r186 clone dùng chung Texture.source rồi thay image.data.

Patch chỉ cho Lambert/Phong/Standard/Physical, prefix `gfx4b_`, marker idempotent, uniform wrapper chung theo reference, cacheKey phiên cố định; missing/duplicate target ném `xb4b: missing …`. Chỉ biểu thức sun shadow-factor trong chunk lights_fragment_begin được thay. `xb3Chunks:null`; XB4H nối transform sau hook XB3, nối key `|xb4:`. Probe đã compile/render token-fallback XB3 thật ở Mesh và BatchedMesh.

## Compile, chương trình và sampler

Compile smoke đã chạy **trước commit3 `fdaee29`**, chứng cứ giữ ở `smoke_before_commit3.json` và console kèm theo: đủ5 hồ sơ, Lambert/Phong/Standard/Physical và token-fallback XB3,0 shader/page errors,0 chương trình sau warm, sampler4/3/1/0/0. Đầu dò đầy đủ bản cuối còn thêm batch XB3.

| Profile | Programs after warm | Late programs | Shadow samplers / cap | Contact added programs | Estimated map MiB |
| --- | --- | --- | --- | --- | --- |
| T3 | 12 | 0 | 4 / 4 | 0 | 136 |
| T2 | 12 | 0 | 3 / 3 | 0 | 32 |
| T2M | 11 | 0 | 1 / 1 | 0 | 8 |
| T1 | 8 | 0 | 0 / 0 | 0 | 0 |
| T0 | 8 | 0 | 0 / 0 | 0 | 0 |

Số chương trình gồm engine depth và các biến thể hình học thực tế của scene. Contact tham chiếu được compile trước install; số chương trình `hp-kit-shadow` không tăng. Trên T0, bóng tham chiếu ẩn trước warm/capture, chỉ giữ material/program làm đối chứng. Active GL sampler uniforms được đếm cho **cả tên gfx4b lẫn native ShadowMap**, không bỏ qua sampler native bị tối ưu hoặc còn hoạt động. Native-expression branch của sun được compiler loại khỏi các sampler đang hoạt động.

Các bước soft, actor move, rotation, aerial/return, readback, scripted paths đều không tạo chương trình mới sau warm. Probe còn snapshot riêng warm của emulation native. `sourceUnchanged:true` xác nhận hash runtime/probe/vendor không đổi trong lượt chạy. Page/shader/HTTP/request/console errors đều0.

Static verification: bốn mô-đun chỉ import/khai báo hàm ở top level, không chạm DOM/window lúc import; đúng allowlist imports; không module game import shadow;0 WebGL1 matches. `verify.mjs` kiểm100 include targets theo ShaderLib/profile và duy nhất1 biểu thức sun,0 missing. Auditor X0a toàn cây vẫn có7 missing **ở tệp cũ**; với tệp XB4b,0 missing. Extractor không hiểu helper replaceOne nên không nhận ra literal target của nó; các assert độc lập ở trên bù khoảng trống này, không nhận công là auditor đã kiểm các đích đó.

## Đúng bóng, seam và ổn định

Tối thiểu121 ứng viên mỗi khoảng, loại vùng sát edge bằng tia CPU ở offset2 texel. Đọc debug shadow-factor ra RGBA, đối chiếu Raycaster với box/vehicle/capsule thật. Mỗi khoảng còn ít nhất30 điểm và đạt95% yêu cầu:

| Profile | Depth m | Accepted / excluded | Agreement % | Lit / shadowed |
| --- | --- | --- | --- | --- |
| T3 | 20 | 116 / 5 | 100.000 | 82 / 34 |
| T3 | 80 | 115 / 6 | 99.130 | 71 / 44 |
| T3 | 200 | 99 / 22 | 100.000 | 77 / 22 |
| T2 | 20 | 116 / 5 | 99.138 | 83 / 33 |
| T2 | 80 | 106 / 15 | 97.170 | 62 / 44 |
| T2M | 20 | 121 / 0 | 100.000 | 88 / 33 |

Điểm lit và shadowed đều có trong mỗi khoảng. Reader đặt world crop cố định, chọn cascade bằng view-depth của nó; cached fit vẫn là camera chính. Đây là kiểm factor bóng, không phải phép đo màu của cảnh.

| Profile | Split m | Line | Largest debug-luminance step /255 |
| --- | --- | --- | --- |
| T3 | 50 | lit | 0 |
| T3 | 50 | shadowed | 0 |
| T3 | 120 | lit | 0 |
| T3 | 120 | shadowed | 0 |
| T2 | 50 | lit | 0 |
| T2 | 50 | shadowed | 0 |

Lấy mẫu0,5m trên đường lit và shadowed đồng nhất, qua mỗi split nội bộ. T2M chỉ một tầng nên không có split nội bộ. Giới hạn4/255 được giữ.

| Profile | Rotation static refreshes | Rotation pixel bytes changed | 0.3-texel static refreshes | 0.3-texel bytes changed |
| --- | --- | --- | --- | --- |
| T3 | 0/0/0 | 0 | 0/0/0 | 0 |
| T2 | 0/0 | 0 | 0/0 | 0 |
| T2M | 0 | 0 | 0 | 0 |

Quay360° qua24 update:0 static render; crop world cố định có0 byte đổi. Dịch0,3 texel: tương tự. Điều này kiểm cache/snapping, không suy độ đẹp anti-alias trên GPU thật.

Xe tổng hợp đi từ(-3,-6) sang(-8,-6): T3/T2 điểm shadow cũ trở lit, điểm mới trở shadow,0 static refresh. T2M các điểm map đều lit và contact theo xe; T1 kiểm contact theo xe/mapBytes0; T0 không tạo map/contact. Những nhóm traffic có blob sẵn vẫn thuộc caller, không được installer nhân đôi.

## Đường chạy và đối chiếu hôm nay

Camera đi theo trục+X ở yaw cố định để kiểm policy (không mô phỏng collision/navigation). Virtual dt0,1s; đứng10s, đi bộ1,4m/s trong30s, xe máy14m/s trong20s; một trace sun cố định, một trace sun xoay1,1° P mỗi10s. Raw giữ từng update, không dùng elapsed time. Today dùng map native một light,2048 T3/1024 hồ sơ còn map, cap0,22s/floor0,1s, ngưỡng6m/0,3rad theo emulation mà task yêu cầu. Đây là lịch TIER3 chuẩn hóa; TIER2 game thật đang dùng0,5/0,25s. Fit ahead box của emulation là xấp xỉ, không claim pixel parity với daynight.

| Profile | Sun stepping | Segment | New static renders by cascade | Today renders | New dynamic passes by cascade | New shadow calls min..max |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | fixed | stand | 0/0/0 | 33 | 100/100/0 | 10..10 |
| T3 | fixed | walk | 3/1/0 | 100 | 300/300/0 | 10..35 |
| T3 | fixed | motorbike | 25/11/0 | 67 | 200/200/0 | 2..37 |
| T3 | 1.1° /10s | stand | 1/1/1 | 33 | 100/100/0 | 10..76 |
| T3 | 1.1° /10s | walk | 6/3/3 | 100 | 300/300/0 | 10..78 |
| T3 | 1.1° /10s | motorbike | 26/12/2 | 67 | 200/200/0 | 2..45 |
| T2 | fixed | stand | 0/0 | 33 | 100/100 | 10..10 |
| T2 | fixed | walk | 3/1 | 100 | 300/300 | 10..36 |
| T2 | fixed | motorbike | 24/8 | 67 | 200/200 | 2..36 |
| T2 | 1.1° /10s | stand | 1/1 | 33 | 100/100 | 10..51 |
| T2 | 1.1° /10s | walk | 6/3 | 100 | 300/300 | 10..52 |
| T2 | 1.1° /10s | motorbike | 26/10 | 67 | 200/200 | 2..44 |
| T2M | fixed | stand | 0 | 33 | 0 | 0..0 |
| T2M | fixed | walk | 3 | 100 | 0 | 0..17 |
| T2M | fixed | motorbike | 20 | 67 | 0 | 0..16 |
| T2M | 1.1° /10s | stand | 1 | 33 | 0 | 0..16 |
| T2M | 1.1° /10s | walk | 6 | 100 | 0 | 0..17 |
| T2M | 1.1° /10s | motorbike | 20 | 67 | 0 | 0..14 |

Mỗi tầng tĩnh, và cả tổng số lượt tĩnh, đều thấp hơn today trên từng đoạn ở hồ sơ có map. Trace sun cố định đứng yên0; trace có sun step refresh vì sun, không vì timer. Dynamic pass đúng số update cho từng live cascade T3/T2;0 trên T2M/T1/T0.

| Profile | Sun stepping | Segment | New shadow calls total | Today shadow calls total |
| --- | --- | --- | --- | --- |
| T3 | no | stand | 1000 | 891 |
| T3 | no | walk | 3133 | 2840 |
| T3 | no | motorbike | 1285 | 600 |
| T3 | yes | stand | 1066 | 891 |
| T3 | yes | walk | 3343 | 2858 |
| T3 | yes | motorbike | 1299 | 577 |
| T2 | no | stand | 1000 | 726 |
| T2 | no | walk | 3133 | 2183 |
| T2 | no | motorbike | 1509 | 222 |
| T2 | yes | stand | 1041 | 726 |
| T2 | yes | walk | 3266 | 2171 |
| T2 | yes | motorbike | 1523 | 217 |
| T2M | no | stand | 0 | 726 |
| T2M | no | walk | 49 | 2183 |
| T2M | no | motorbike | 72 | 222 |
| T2M | yes | stand | 16 | 726 |
| T2M | yes | walk | 98 | 2171 |
| T2M | yes | motorbike | 63 | 217 |

**Tổng shadow calls của T3/T2 cao hơn today trong scene nhỏ này**, vì actor được vẽ mỗi frame thay cho shadow cũ chạy chậm. Kết quả chứng minh giảm lượt tĩnh/loại caster động khỏi cache, không chứng minh giảm tổng công GPU hoặc60fps. Atlas clear/bandwidth và discovery roster cần kiểm ở GPU/scene thành phố thật. Không dùng số thời gian SwiftShader.

## Tiếp đất và ngân sách CPU

| Nhóm | Đã có bóng | Bổ sung/audit |
| --- | --- | --- |
| Traffic | traffic_shadow | giữ nguyên |
| Remote avatars/bikes | mp_shadow | giữ nguyên, loại mp_* khỏi additions |
| Player | player.blob | nhận đĩa sibling, không nhân đôi |
| Xe cưỡi | blobShadow | nhận đĩa sibling, không nhân đôi |
| NPC thủ tục có đĩa | có theo branch | giữ branch đó, vẫn thêm sibling thiếu |
| Props cars/bikes/bikesCov | chưa có | nguồn lists tương ứng |
| Props walkI/standI/sitI | chưa có | nguồn lists; dedup props_people* |
| Props stoolI/cartI/coaches/covered | chưa có | nguồn lists tương ứng |
| Nhánh tagged npc/actors khác | kiểm theo tên root | count branch có/thiếu trong audit |

Nguồn lists do caller truyền từ `window.__hpProps.lists`. Các lists hạ tầng/ô che/biển/cột/chợ/cây không phải actor. Một InstancedMesh dùng đúng hai helper model-kit, cùng program `hp-kit-shadow`, footprint ellipse theo heading. Heap nearest cap giữ arrays; scan128 P ứng viên/lát khi camera đi>5m. Selected transforms theo frame, không rebuild roster từng frame. `world.surfaceY` hoặc row.y đặt đúng cao độ; fallback0 P. Streaming thay danh sách cần collect/recreate ở boundary.

Đã loại biến số thực scratch bị capture (có thể cấp phát HeapNumber dù không có new), thay bằng typed sample/origin. Diagnostic chạy200.000 update với256 actor contacts và refresh liên tục:0 GC events; heap delta44.744 B gồm logging/setup trong khoảng đo, không phải GC hay tăng theo mỗi frame (`contact_allocation_diag.json` và trace giữ nguyên).

CPU đo trên Intel(R) Xeon(R) CPU E5-2695 v2 @ 2.40GHz, Node v24.21.0. CPU được đo tại runtime commit f192e11; sau đó runtime chỉ thêm comment PROVISIONAL, factory tiếp đất giữ nguyên byte, và AST cả bốn mô-đun không đổi (`runtime_ast_parity.json`). Một tiến trình Node mới cho mỗi profile/input case (profile phiên cố định),65.536 warm frame của **đúng vòng đo**,32.768 mẫu/case,10.000 props hoặc1.000 actor roots. WASI builtin `clock_time_get(THREAD_CPUTIME_ID=3)` cho ns CPU main-thread, bao gồm overhead clock; không cài addon/gói. Giữ cả raw wall/CPU, không loại outlier. Các lần thử rusage/batch/mixed-profile trước cũng được giữ, không thay bằng số đẹp hơn.

| Profile | Props CPU mean / p99 / max ms | Actors CPU mean / p99 / max ms | Strict 0.3 ms maximum |
| --- | --- | --- | --- |
| T3 | 0.0546 / 0.1030 / 0.2132 | 0.0518 / 0.1120 / 0.8437 | FAIL |
| T2 | 0.0421 / 0.0873 / 3.3486 | 0.0323 / 0.0773 / 1.6752 | FAIL |
| T2M | 0.0301 / 0.0635 / 2.3225 | 0.0210 / 0.0561 / 0.1678 | FAIL |
| T1 | 0.0235 / 0.0449 / 2.7537 | 0.0164 / 0.0512 / 1.7063 | FAIL |
| T0 | 0.0010 / 0.0011 / 0.1082 | 0.0014 / 0.0030 / 0.1724 | PASS |

**Cổng maximum0,3ms còn FAIL.** Mean và p99 dưới ngưỡng trong các case riêng, nhưng max vượt như bảng. Đo batch trung bình đã pass ở lượt trước không chứng minh trần từng frame. Diagnostic0GC cũng không chứng minh trần CPU; chưa xác lập nguồn của mọi đỉnh. Không quy chắc chúng cho GC, scheduler hoặc shader. Không hạ cap theo nhiễu đo để tuyên bố đạt, không che mẫu bằng percentile. Đây là lý do STATUS PARTIAL.

## Suite, contracts, phạm vi và commit

Lệnh đối chiếu toàn bộ root suite, cùng loader và concurrency1:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs
```

| Tree | Tests | Pass | Fail | Skip |
| --- | --- | --- | --- | --- |
| Base | 2100 | 2044 | 18 | 38 |
| Final quiet | 2119 | 2063 | 18 | 38 |

So bằng tên test: 0 lỗi mới, 0 test mất, 19 test XB4b mới đều pass; 18 lỗi nền được giữ nguyên. Raw: tests_base.txt, tests_final.txt; so sánh: suite_comparison.json.

Giữ nguyên lượt final đầu (tests_final_initial.txt, suite_comparison_initial.json): 2119 test / 2062 pass / 19 fail / 38 skip, có thêm 1 lỗi ở “20 L3 middlegame searches: slice p95 <=8ms and max <=16ms” khi QA CPU chạy đồng thời. Retry riêng trên base/final lúc yên đều pass (chess_timing_*_quiet.txt); chạy lại toàn bộ suite lúc yên cho bảng cuối trên. Không sửa mã/test chess hay Activities.

Water BFS base/final: 5/5 và 5/5. Không chạy diag: không đổi module game, task giao XB4H chạy kiểm tích hợp đó. Bản đồ/budget/material/asset source không sửa.

PROVIDES: copy đủ7 dòng spec vào `spec_provides.txt`; `verify.mjs` đọc từng dòng, dùng `new RegExp(re,'m')` trên final tree: **7/7 match**, `provides.txt`. KNOWLEDGE chỉ append đúng section `## XB4b (2026-11-06)` ở cuối, prefix base giữ nguyên; script so byte nội dung. Diff chỉ thuộc allowlist; không có binary/dependency/asset mới trong patch.

```text
 KNOWLEDGE.md                    |  16 +++
 docs/XB4b_REPORT.md             | 251 ++++++++++++++++++++++++++++++++++++++
 docs/gfx/XB4b_SHADOWS.md        | 132 ++++++++++++++++++++
 js/gfx/shadow/cache.js          | 264 ++++++++++++++++++++++++++++++++++++++++
 js/gfx/shadow/contact.js        | 149 +++++++++++++++++++++++
 js/gfx/shadow/csm.js            |  91 ++++++++++++++
 js/gfx/shadow/index.js          |  14 +++
 tests/gfx_xb4b_cache.test.mjs   |  55 +++++++++
 tests/gfx_xb4b_contact.test.mjs |  38 ++++++
 tests/gfx_xb4b_csm.test.mjs     |  57 +++++++++
 tools/qa/gfx/xb4b_probe.html    | 213 ++++++++++++++++++++++++++++++++
 tools/qa/gfx/xb4b_probe.mjs     |  31 +++++
 12 files changed, 1311 insertions(+)
```

Dung lượng tệp bằng chứng khi chốt báo cáo: 41.57 MiB (43587361 byte); raw CPU được gzip, trần100MB. Report tables được tạo bởi `report_tables.mjs` đọc raw JSON; so suite bằng tên qua `compare_tests.mjs`; audit/provides qua `verify.mjs`. Probe cuối giữ hash sources, ảnh không vẽ chữ, console và raw point/path readings. API: `docs/gfx/XB4b_SHADOWS.md`.

Commit theo thứ tự: `f25ac87` test đỏ; `70621d0` csm; `fdaee29` cache/install + compile smoke; `e0d0f4a` dynamic; `cb1d211` contact; `f192e11` probe + sửa lỗi đã kiểm qua đầu dò. Commit tài liệu cuối gồm báo cáo/API/append KNOWLEDGE và làm rõ cổng CPU/capture T0. Mọi commit có trailer tác giả được task yêu cầu; không amend/squash/rewrite/push.

## Quyết định đã lấy

Tất cả P sau đều ghi PROVISIONAL (XB10/XH1) trong code, hoặc nằm trong nhóm mặc định P tương ứng; cần review ở integration/look QA:

- Split50m, T2 map1024, far1024, blend5m; sphere reserve15%, caster80m, sun step0,5° live/1° far; depth elevation floor0,01, near1m/margin1m; camera-like fallbackFOV55/aspect1. Teleport50m là yêu cầu binding của task.
- Blocker8m, clamp1–4 texel,12/8/4 tap, disk golden-angle và spatial hash cố định. Input softness guard0..89° chỉ ngăn tan vô hạn; giá trị XD6 thực đi vào qua parameter. Không thêm noise theo thời gian hoặc tạo preset shadow look.
- Depth hai mặt trừ khi source có shadowSide; RGBA packed depth/nearest-filter/manual comparison là cơ chế. Bias/normalBias/intensity giữ từ sun. Aerial ground-box giữ đúng margin30m có sẵn của daynight, không phải look mới.
- Radius/cap tiếp đất60/256,50/192,35/128,25/96; scan128. Footprint radii/alpha: cars .95×2.2/.32; bikes .4×1/.28; bikesCov .5×1.2/.28; walk/stand .32×.42/.23; sit .38×.4/.23; stool .25×.25/.2; cart .7×1/.25; coach1.3×4.5/.32; covered1×2.4/.3. Row.hw/len/metadata/bounds được ưu tiên; mesh min.15m, group min.25/.3m; y0 khi thiếu height/query. Phạm vi này là actor/contact, không lan sang props hạ tầng.
- Đầu dò chọn virtual dt0,1s, ray sample grid, sun step1,1°/10s và fit legacy xấp xỉ để kiểm số đếm; các giá trị QA này không vào runtime/look. Giữ cả hai lịch fixed-sun/stepped-sun, không claim FPS/màu.

## Tự phê bình và bàn giao XB4H

Peter-panning có thể tăng vì normal bias/two-sided depth và depth span dài; grazing sun vẫn cần kiểm acne. Far1024 cho texel thô, kernel clamp tối thiểu có thể quá mềm so với gần. Far tĩnh có thể hết phủ sau di chuyển xa khi sun đóng băng; phải invalidate ở boundary rõ ràng. Vật đổi transform mà không tag/mark/invalidate có thể để bóng cũ. Thay batch capacity/geometry cần rebuild cache. Contact bbox không thay authored footprint, bề mặt dốc/bridge cần surface query/yRef đúng. CPU maximum chưa đạt; source scan/world-matrix updates mỗi frame và dynamic atlas clear chưa được kiểm budget trên scene thật.

XB4H phải làm những việc cụ thể sau dưới flag, trước warm, không áp dụng ngầm cho game legacy:

1. Giữ sun object của daynight, truyền hướng key light **đang hoạt động** (moon sau chuyển đêm), softDeg từ XB4a và colour/intensity vẫn do daynight quản lý. Tag/mark actors trước map đầu. Apply patch cả built-in lit và XB3 sau hook riêng, nối key đúng hợp đồng; warm cả geometry variants thật.
2. Thay nhánh shadowTimer/cap/floor/shadowMoved/markShadow ở main và các periodic/global needsUpdate dưới flag bằng cache update/invalidate. Không để quality-governor setMap hoặc legacy setAerial sửa/resize/dispose target mượn. Không đổi shadowed-light count, define hoặc loại shadow sau warm.
3. T1/T0 đặt shadowMap.enabled=false một lần dưới flag; T0 ẩn cả blob cũ do player/traffic/remote/vehicle sở hữu. Trên T3/T2 bỏ logic tắt castShadow của người chơi/xe đang chạy; dynamic layer thay việc bám map chậm. T2M/T1 giữ contacts và actor tuyệt đối không vào static map.
4. Giữ phần fitShadow cập nhật sun.position/target từ _key (hoặc tách pose-only); không xóa cả call, vì applySky không tự ghi pose đó. Chạy daynight trước cache.update. Route aerial `{cx,cz,half,asp}` tới cache.setAerial, bỏ ghi native shadow-camera/resize4096/dispose cũ dưới flag nhưng giữ state exposure/fog/environment của daynight; exit bằng null. Mọi cascade giữ kích thước/define, fit cùng box; sun–moon chuyển vai trò chỉ đổi direction/uniform rồi policy refresh.
5. Truyền propsLists và world.surfaceY/row.y; collect lại ở mốc thay roster/streaming. Mark trước khi xe đỗ bắt đầu chuyển động; invalidate static content edit và thay projection/aspect. Buffer instance tĩnh phải chứa caster roster ổn định; buffer compacted riêng cho main view cần nguồn shadow riêng ở integration. Giữ các contact đã có để không tạo bóng đôi; chạy QA thực với assets/GPU và diag/tour ở bước integration.

Còn mở: cổng CPU maximum0,3ms; review look/hardware và actual-city cost do XB4H/XB10/XH1 thực hiện. Item7 cutDepthMaterial là tùy chọn, chưa triển khai: XB3 array cut layers vẫn cast solid qua depth mặc định, cần adapter alpha/UV/table cho các geometry feed và warm contract. Bóng lightning một frame theo XD6 được để cho XB4a/d/H; không thêm light shadow tạm thời phá count của phiên.

STATUS: PARTIAL: hoàn tất commit 1–6 và tài liệu 8; chưa đạt trần CPU tiếp đất 0,3ms từng lời gọi; bỏ item7 tùy chọn
