# XB5b8FFU — sửa các phát hiện sau XB5b8F

**Trạng thái hiện hành: PARTIAL.** Mã đã sửa reservation tăng dần, planner worker với giới hạn host slice, batching biển, coverage trước placement và overlay obstacle thật. Giữ mặc định OFF; giới hạn/scanner/kits/mapdata/pass1/2 không đổi. Phần dưới “XB5b8F” là lịch sử, kể cả các lỗi và số đo cũ. Kết quả cuối FFU được ghi sau “Ghi chú duyệt”.

# XB5b8F — vòng sửa sau review

**Chưa đủ điều kiện merge/activation.** Import isolation, ABI migration và giữ tài nguyên tĩnh đã sửa. Budget Node có đủ hàng đo nhưng vượt giới hạn thật; suppression trước placement và timing đầy đủ toàn thế giới còn thiếu. `?gfx2` vẫn mặc định OFF. Không sửa giới hạn, scanner, producers ngoài allowlist, kits, asset hay cờ mặc định.

Base là snapshot `99d5ff1738bd97ad4a7ffde573ae8d7f9aa6f2a2`, kiểm bằng nội dung, không suy từ ancestry. Evidence: `/work/evidence/xb5b8f/`; `self_review.md` ghi cả giới hạn của proof. `props.js` + hook test ở commit riêng `416ddce`. Không có ảnh ON/GPU; ma trận đó thuộc XB5b/Gate B.

| Task | Kết quả và bằng chứng |
|---|---|
| 1. Isolation | Ba computed import dùng URL literal + `.href`, giữ nguyên target/runtime. Offgraph: 3 unknown / 3644 files → 0 unknown / 621 files, 0 missing. `offgraph-explain-before.json`, `offgraph-explain-after.json`; G4a–e + I1a/c/e activation **63/63**, `isolation-final.log`; I1e graph riêng **1/1**, `i1e-graph-final.log`. Không sửa scanner/test isolation. |
| 2. ABI | Giữ nguyên hash và stream pass 1/2; callback tape chỉ phục vụ legacy, normalization mới không gọi thêm `crossSection` trên tape. Bảy assertion đã di chuyển, không xóa/skip test. Bảng dưới ghi từng file. |
| 3. Budget | Node dùng dressingCosts, topology xe thật, packing/quads biển và topology decal; T1 art policy-disabled được báo riêng. rbData + actual props planner: 1062 poles, 465 lamp poles, 150 trafos, 1333 spans. Ba worker, cache legacy state/choices và một plan/cell dùng lại cho năm profile. Đủ 780 cost rows, 0 missing; 240 golden rows + world rows ghi `applicable:false` kèm reason. Có excess thật, CLI exit 1, chưa đạt exit 0. |
| 4. Lifecycle | Owner tách static/timed, giữ identity/static resources khi nội dung tĩnh không đổi. Test dùng geometry/material Three thật: **0 allocation** qua stationary day/night/date/weather refresh. Admission cộng chi phí hai owner trên giới hạn gốc, không cộng limits hoặc shared storage. |
| 5. Suppression | **Chưa đạt.** Legacy arrays/occupancy vẫn được tạo trước readiness rồi mask/retire. Market nằm trong `streetlife.js` ngoài allowlist, chưa có hook nhận category trước placement. Không coi `covers()` luôn false tại boot hoặc lọc sau push là một fix. Restore hiện có chỉ kiểm coverage/collider đã detach, chưa phải replay placement từng category. |
| 6. Seq/clearance | Hash global canonical seq và kiểm seq từng shard qua 1/2/4 worker. Đây là full canonical fixture rồi chia emission, chưa chứng minh independent real-world sharding. Sweep toàn 156 active cells × 5 profiles đo transformed cloth, pole feet và wire vertices; chi tiết dưới. |
| 7. Boot/timing | Planner async dùng cùng generator/finalizer, test byte equality và cancellation; input lớn hoãn pass 3–8 tới update, yield giữa pass và mỗi 16 facade bays. OFF static graph loại heavy street visual factories, có eager-import mutation; hook reconstruct pin gốc. Tuy nhiên full main-thread timing vẫn timeout trong pass 3; chưa có ms pass 3–8 hoặc upper bound cho slice muộn. |
| 8. Shader base | Không sửa kits. Linked probe độc lập: cả `gfx_kit_l2_T1` và `gfx_kit_card_T1` dùng 13 sampler units bare, 15 khi thêm một sun-shadow + environment. Xem phân tích dưới; chưa tái hiện context MAX=16 của reviewer. |

ABI expectation edits (bảy test cũ, bốn file):

| File | Trước → sau |
|---|---|
| `tests/gfx_street_place.test.mjs` | Registry `[1,2]` → `[1,2,3,4,5,6,7,8]`; các assertion profile/transform/order giữ nguyên. |
| `tests/gfx_xb5b2_contract.test.mjs` | Registry inert `[1,2]` → actual registry `[1..8]`; producer assertions giữ nguyên. |
| `tests/gfx_xb5b6_contract.test.mjs` | Registry `[1,2]` → `[1..8]`; real-span toàn-plan hash → projection pass 1/2 so **cùng hash pin cũ**, giữ items/wires/colliders/stats legacy. |
| `tests/gfx_xb5b9_contract.test.mjs` | Ba test recorded stream/class/worker: whole-plan/new item arrays → legacy projection, **không đổi candidate hash, wire/item/collider pins**. |

Test XB5b8 provenance chuẩn hóa đúng hai import expression được phép trước khi so renderer SHA. Do root archive đã có XB5b8, dispatch body độc lập được ghim SHA `9d8ce706b1e23aa5cd31d609a8b3ebd747c9eafb5ef35cc7a612e795073cdaf7`; so byte pass 1/2 đủ năm profile, không giả có ancestor trước XB5b8. Hook phục hồi source SHA `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`.

Lệnh `timeout 1200s node tools/gfx/street_budget.mjs --profile all --json` chạy **392.121 s**, exit **1**: 19.504/19.504 cells, 19.348 empty, 156 active × 5 = **780/780 cost rows**, **0 missing**, 240 explicit N/A golden rows. Có **268 excess**: 135 `batch.kitCalls`, 89 session calls, 44 total street calls. Evidence: `world-budget.json`, `world-budget.log`, `budget-summary.json`. Không tăng limits để lấy exit 0.

| Profile | Max session calls / limit | Max street calls / limit | Max session tris / limit | Max street tris / limit |
|---|---:|---:|---:|---:|
| T3 | 25 / 29 | 31 / 57 | 4970 / 420000 | 42840 / 900000 |
| T2 | 25 / 24 | 31 / 48 | 4580 / 280000 | 33798 / 600000 |
| T2M | 10 / 14 | 15 / 27 | 3452 / 126000 | 16866 / 270000 |
| T1 | 47 / 11 | 51 / 21 | 1566 / 70000 | 9216 / 150000 |
| T0 | 17 / 6 | 20 / 12 | 474 / null | 17070 / null |

Worst calls ở `-3:0`, riêng T2M `-1:-2`. T0 dùng whole-world 400.000 triangle ceiling, không tạo street share. Max triangle có thể ở cell khác; JSON giữ cell của từng max. Mutation fixtures caps x2 (**1600 > 800**), omitted cells/costs/per-pass/batch rows, duplicate batch rows và sample n=0 vẫn fail closed.

Clearance sweep không có offender theo Node road/terrain model:

| Profile | Min cloth (m) | Min wire (m; cell) | Min cross-wire (m; cell) |
|---|---:|---|---|
| T3 | 2.60010001 | 2.65062785; `3:1` | 5.56569427; `2:3` |
| T2 | 2.60010001 | 2.66295244; `2:-3` | 5.56569427; `2:3` |
| T2M | 2.60010001 | 2.66295244; `2:-3` | 5.56919094; `2:3` |
| T1 | 2.60010001 | 3.02547859; `-2:-3` | 5.72565851; `-3:1` |
| T0 | 2.60010001 | 3.02547859; `-2:-3` | 5.72055029; `-3:1` |

Cloth min ở `-2:-3`, limit 2.6 m; pole foot min **+0.03067989 m** ở `1:4` cho cả năm profile. Wire limit 2.65 m; crossing kiểm từng vertex 6 m trên carriageway, 5.5 m ngoài carriageway. Các min cross-wire trong bảng là điểm ngoài carriageway. Ground/cloth đo trên vertices đã transform, không phải chỉ anchor.


Giới hạn của model: chính xác topology/LOD tại tâm cell theo Node input, chưa phải tổng mọi cell nhìn thấy từ một camera. Node không có runtime landmark/tree colliders. Cell jobs giữ toàn bộ canonical callbacks/choices nhưng chưa chứng minh toàn bộ private-occupancy qua boundary bằng full-world reference. Golden/full-pipeline N/A được khai trong schema, không phải chứng nhận GPU hoặc bỏ lặng hàng thiếu. Runtime XD3 art readiness vẫn thiếu; topology không thay thế art.

Timing Node (không phải FPS/GPU): lần đầu prepare 2360.99 ms, pass 1 **25.30 ms**, pass 2 **737.18 ms**; full plan dừng sau khoảng 540 s trong pass 3. Lần `timeout 600s` kế tiếp cũng exit 124 trong pass 3 (có worker/test chạy đồng thời: input 5545.70 ms, pass 1 52.52 ms, pass 2 1215.97 ms). Không báo pass 3–8 bằng 0. `timing.mjs`, `planner-before-timeout.json`, `planner-progress.json`, `timing.log`. `layout.js` publish/filter/sort toàn collections và groups trên mỗi reservation là hotspot ngoài allowlist. Yield đã có, nhưng chưa chứng minh real ON ready hoặc đáp ứng 300 ms main-thread budget.

Base shader task tiếp theo: `shader-linked.mjs/json` gọi đúng factory + packed wrapper qua read-only export trên HTTP, không thay source repo. `gl.getActiveUniform` đếm 12 sampler riêng + r186 `dfgLUT` = **13**; thêm `envMap` + `directionalShadowMap[0]` = **15** cho từng material. `cardSurfaceTable` dùng hai stage nhưng là một linked uniform. SwiftShader cho fragment/vertex/combined **32/32/64**, không phải MAX 16 của reviewer; cần host capture program/light/map configuration khi lỗi để biết tổng chính xác ở context đó. 17 khai báo fragment thô trong probe cũ gồm các standard-map conditional, **không phải 17 active units**. Không kết luận lỗi base đã được sửa.

Validation final đang tổng hợp. Selector đầu (127/1227, full=no) timeout 1200 s trước dòng tổng; giữ nguyên `test-select.log` và biên bản timeout browser. Không xem timeout là PASS. `i1e_proof` đầy đủ timeout 180 s ở cả candidate và base, có thiếu revision trong archive; graph subtest chạy riêng. Không chạy toàn suite.

STATUS: NO-GO: budget vượt giới hạn thật; suppression trước placement và full-world timing chưa đạt.

## Ghi chú duyệt (09/11, vòng sửa)
- Bằng chứng seq 1/2/4 worker chỉ là fixture chuẩn tắc được chia theo shard, KHÔNG chứng minh chia độc lập trên thế giới thật.
- Bộ chọn test (129/1227) hết giờ 1200 s, chưa phải PASS; i1e_proof hết giờ cả ứng viên lẫn base.
- Ảnh chụp `SL.obst` truyền cho GS (props.js) khiến vật chiếm chỗ của GS không đến được các bước đặt đồ cũ sau đó (quán cà phê, xe đẩy, khung A đọc `obst` thật ở props.js ~1254–1299) — việc của vòng theo dõi.

## XB5b8FFU — kết quả trên snapshot hộp 09/11

Base: `1c4f67206bf5151aba382307e25846e4e4537c51`; candidate code `a7eda62`, props/hook riêng `104ce8b`, actual-owner restore regression `bbaf894`. Primer `/work/attach/primer/PROJECT_PRIMER.md` và task `/in/task.md` là nguồn kiểm. Evidence hiện hành: `/work/evidence/xb5b8ffu/`; ảnh OFF: `/work/evidence/shots/xb5b8ffu-off/`. Không dùng evidence lịch sử chưa được cấp lại để kết luận FFU.

### 1. Reservation và thời gian planner

`layout.js` duy trì proposals theo spatial bucket, group và cell; chỉ resolve thành phần liên thông vừa chạm. Published rows dùng append/swap-removal; rejections/counts cập nhật tăng dần; groups chỉ sắp khi đọc. Không filter/sort toàn bộ collection trên mỗi reservation. Finalizer vẫn sắp stable-ID/seq. Chạy Node toàn thế giới, cùng source `worldSource()`, đủ tám pass:

| Pass | Lần 1 (ms) | Lần 2 (ms) | Count T3 |
|---|---:|---:|---:|
| 1 | 15.68 | 15.24 | 3277 |
| 2 | 684.83 | 641.82 | 35395 |
| 3 | 13615.03 | 11937.22 | 7785 |
| 4 | 250305.54 | 233373.29 | 2174 |
| 5 | 13502.57 | 11324.42 | 20 |
| 6 | 1585.57 | 1414.14 | 85 |
| 7 | 16434.07 | 18440.30 | 451 |
| 8 | 7971.42 | 2728.76 | 4930 |

Prepare lần 2:3127.66ms, tổng293898.86ms; slice đồng bộ lớn nhất233373.70ms. Không gọi đường đồng bộ đó là đạt300ms. Vì pass2–8 vượt300ms, runtime >256bays hoãn **cả tám pass** tới update và dùng module worker; fixture nhỏ giữ đường cũ. `timing.mjs`, `timing.log`, `timing-2.log`, `planner-timing.json` giữ số thô.

`createStreetPlannerWorker` dùng cùng producers/finalizer. Callback riêng của world đi qua batch64 + ACK; cache câu trả lời, chạy tới không còn missing query rồi mới publish. Input8rows/message, output64/nested32, host yield giữa messages và khoảng4ms khi trả lời query. Hard assertion300ms kiểm từng operation và accumulated segment trước resolve; test ép bound âm chứng minh fail closed. Exact obstacle buckets và RB dead-copy chạy trong worker; custom surface/road/claims vẫn dùng host bridge. `adaptInput` giữ road surface trước `releaseClearance`, có regression sau release. Native terrain/open-water/default-featured shortcut chỉ bật cho **offline no-road/empty-claims model**, không bật trên live world.

Native Chromium module-worker probe dùng mặc định `new Worker(new URL('./place.js',import.meta.url),{type:'module'})`: deep-equal plan đồng bộ, 2legacy items/1wire/1decal,1241host samples,max1.60ms,0errors (`browser-worker.json`). Không cần import-map workaround trong worker. Fixture Node kiểm toàn-plan equality, legacy seed, cancellation/replacement, custom callbacks, obstacle bucket, dead flags không mutate host và terrain shortcut. Đây chưa phải chứng minh whole live-world readiness/render upload hay frame-time300ms.

Full-world worker lần11 **exit0**: tổng237304.22ms,prepare3741.75ms,4queryrounds,57.372host samples, **max14.36ms≤300ms**. Pass1–8 cuối trong worker(ms):20.77/2981.95/10894.66/143292.14/6955.79/949.25/12551.10/3100.48; đây là thời gian CPU trong worker, không phải host slice. Counts bằng bảng đồng bộ. Assert legacy items SHA `76201aed87bf7b928001e265d3dd7004c984acd229c2f6443c02971d1ea11c4c`, trimmedT3wires SHA `75095194158749ea9753f12ae9fd90e16e828c1ed255d46d1ef9f1f847d5c02c` bằng đúng synchronous legacy boundary. `timing-worker-11.log`, `worker-world.json`.

Hash canonical emission trước/sau: `b3a926a51a17e37f0b8b44480fa9740a49714aa6c20835440299b129f67eafb6`; seq `0305da99892900d9c5160696275c09eb2f8a7e0bf2961c531503556a7468fb92`. Các test pass1/2 so dispatch đủ5profile vẫn đạt; renderer source pin gốc được reconstruct quanh đúng sign-array integration, không repin. Proof1/2/4workers vẫn là fixture canonical rồi chia emission, không nhận độc lập mọi boundary thế giới.

### 2. Batching và world budget

`render.js` dùng `streetSignPacking` chung với Node model: giữ kích thước pixel/thuật toán cấp atlas, nguồn shard≤4pages, gộp pages thành texture-array≤64layers và geometry theo layer. Biển ở nhiều cell có thể chia sẻ draw; measurement vẫn ghi contribution theo cell thật. Giữ UV, entry mirroring, night glow, face size và toàn chữ catalogue. `Material.clone()` không copy hook nên clone mới copy đúng source `onBeforeCompile`. Tài nguyên array/geometry/material/readback thuộc owner và được dispose; không sửa kits/sign_atlas/cull.

Browser raster:16T1lightbox cards, source4draws→array1draw,32triangles,16visible, **maxPixelDiff0/changedChannels0**,0shader/page/consoleerrors. Ảnh `sign-plain.png`/`sign-array.png` đã xem; cùng chữ TRÀ, màu/chiều/kích thước. Đây là proof cards tại camera30m, không phải đủ9frame/52shop/tất cả near/night/GPU. New regression dùng Three objects thật, đếm1draw/32tris và dispose array1lần. Fails-on-base: source cũ reject `Pinned sign atlas capacity/budget exceeded` cho16cards; candidate đạt (`array-red.log`, `array-green.log`, `array-regression-2.log`). XB5b6 renderer suite20/20, gồm submitted/shadow equality/lifecycle.

Lệnh cuối trên code đã commit: `timeout 1200s node tools/gfx/street_budget.mjs --profile all --json`, **exit0**, **270871.22ms**. Duyệt đủ19.504/19.504cells,19.348empty,156active×5profile=**780/780cost rows**,0missing,**0failures**;240golden rows explicitN/A. `world-budget-final.json.gz`, `world-budget-final.log`, `world-budget-final.exit`, `world-budget-final-summary.json` giữ toàn kết quả. Lần trước cũng exit0/464849ms (`world-budget.json.gz`) nhưng trước multi-cell packing cuối; chỉ dùng lượt cuối làm kết luận. Lượt dừng chủ động giữ riêng `world-budget-stopped.*`, không tính PASS.

| Profile | Max session calls / limit | Max street calls / limit | Max session tris / limit | Max street tris / limit | Max batch.kitCalls / limit |
|---|---:|---:|---:|---:|---:|
| T3 | 7 / 29 | 13 / 57 | 4970 / 420000 | 42840 / 900000 | 11 / 13 |
| T2 | 7 / 24 | 13 / 48 | 4580 / 280000 | 33798 / 600000 | 11 / 13 |
| T2M | 7 / 14 | 13 / 27 | 3452 / 126000 | 16866 / 270000 | 11 / 13 |
| T1 | 4 / 11 | 10 / 21 | 1566 / 70000 | 9216 / 150000 | 9 / 13 |
| T0 | 4 / 6 | 7 / 12 | 474 / null | 17070 / null | 6 / 13 |

Mỗi max trong bảng có thể thuộc cell khác; JSON giữ cell và IDs. T1 max session ở `-1:-2`, street ở `-4:0`; T2 max street ở `-3:0`. T0 vẫn không có triangle share, whole-world ceiling400.000 không đổi. Giới hạn T1 áp dụng được với model này sau batching, không cần đổi giới hạn hay quyết định ngoại lệ.

Không tăng `DRESSING_LIMITS`, `SESSION_LIMITS`, pool caps, share hoặc sửa scanner. Mutation test giữ actual1600>800, caps×2, omitted/duplicate/cost/per-pass/batch rows, missingcells và n=0 đều reject. Node gate đo topology tại camera tâm từng cell; golden/correlated full-pipeline rows vẫn explicitN/A. Không coi exit0 là đủ mọi cell đang nhìn trong một camera, texture resident thế giới thật hay GPU certificate.

### 3. Coverage trước placement và phục hồi

`createLegacyPlacementGate.place(category,side,slot,run)` hỏi coverage **trước** push vào lists/occ/obst/colliders. Khi planner pending, queue các candidate; plan tới replay uncovered, covered chờ readiness. Lỗi/lost/dispose xóa overlay rồi replay covered một lần qua sink emit delta meshes thật, ground/colors/collider bindings. Props: café stools/umbrellas, café+ambient carts, A-frames/bins; streetlife: market umbrella/tarp, stalls/produce, vendor stools/roadstrip và terrace café stools/canopy. NPC anchors tạo ngoài callback nên replay không nhân người. `marketT` bắt giá trị mỗi vòng để closure muộn không trượt vị trí.

Tests gọi source closures thật: từng category seating/umbrellas/carts/standees không có initial mutations, restore sinh rows/mesh và collider, repeated restore không nhân bản; chợ kiểm umbrellas/stalls/seating, terrace kiểm seating/umbrella; NPC arrays giữ nguyên qua replay. Pending/uncovered test và readiness/context/disposal cũ vẫn đạt. Đây không phải full-world count parity sau khi bikes/people muộn đã chiếm chỗ: replay kiểm lại obstacle hiện hành nên có thể bỏ candidate thực sự bị chặn.

### 4. Reservations tới obst thật

Ngay sau `buildStreetDressing`, props gọi `GS.mergeReservations(obst)`; grid thật có overlay GS thay thế được. `hit`/`rectHit` thấy reservations; snapshots dành planner/people loại overlay để tránh tự chặn. Plan async tới cập nhật overlay trước replay; failure/lost/dispose clear overlay giữ nguyên legacy obstacles. Test nhận actual GS body, xác nhận grid thật chặn còn snapshot không chặn; context loss trả đúng grid legacy.

Giới hạn rõ: với thế giới deferred, categories đồng bộ **ngoài gate** (ví dụ hydrant/xe muộn) đã chạy trước khi worker plan có kết quả; merge không dời chúng ngược thời gian. Các slots thuộc yêu cầu café/carts/A-frame/market được giữ queue tới khi có plan/overlay. Không khẳng định toàn bộ legacy thế giới có reservation ngay lúc worker còn pending.

### 5. Selector, sampler và smoke

Các nhóm≤5file, timeout590s; tệp health riêng timeout585s, kill-after10s. Không chạy full suite. Hai nhóm bổ sung do docs/KNOWLEDGE: `e9_xq_labels`+`solo_public`23/23. Selector cuối129files.

TEST_SELECT pass=1295 fail=4 files=129 skip=20;128files hoàn tất,1file health chỉ2case đầu đạt và world-cache timeout585s. Số pass đã tính2case đầu của health; timeout không phải PASS và không đổi thành skip. `test-summary.json` ghi phép thay thế kết quả rerun để không đếm lặp. Initial completed batches1224pass/12fail/20skip/122files giữ lịch sử; batch4 timeout590s không cộng vào số đó.

4failure tái hiện cùng tên trên root base (`preexisting-base-1.log`, `preexisting-base-portrait.log`): E10 census inputlist, XB2a static isolation, XB5b5 immutablewires pin và G3c portrait clipped. Không sửa ngoài phạm vi. Intermediate8renderer failures đã sửa và suite cuối20/20; voice host trước timeout90s nay23/23 dưới300s/test. Contract cuối45/45 (44XB5b8+hook1), thêm array regression1/1 và actualGS startup-failure/replay1/1; source-pin reconstruction1/1. `contract-final-3.log`, `batching-final.log`, `array-regression-2.log`, `startup-restore.log`, `remaining-*`, `batches-progress.log`, `extra-batches-progress.log`, `selected-docs-extra.log`. Một harness cũ đã ghi đè `batch-01..04.log` và `batches.json` bằng extra batches: nguồn tổng hợp original là `batches-progress.log`; không dùng logs bị ghi đè làm bằng chứng original.

Health `gfx_xb2c_health`: ENV guard và module-worker/cache đạt, world streamed-LOD0/cache chưa xong; owned Chrome/test processes đã dọn. Không né bằng ENV giả hay skip. OFF game-shot exit0: vào game,0pageerror/consoleerror/JS-GLBfailure được gate tính/lastGLBfail,1request GLB bị abort khi đổi nhân vật nhưng retry cuối đạt,67consolewarnings,ảnh không trống (std69.4),640×360; đã xem nhân vật ở quảng trường Nhà hát. Không nhận FPS/perf SwiftShader; không chạy Windows/GPU-only diag/tour trong hộp.

Read-only linked sampler probe đúng T1card/lod2: **13bare,15shadow+environment**, linkedtrue,GLerror0; MAX fragment/vertex/combined32/32/64. Vẫn chưa có contextMAX16 reviewer; cần host capture đúng program/light/map ở máy đó. Kits không sửa. `browser-probe.json`, `browser-probe-5.log`.

Code+test trước docs: official brands11checks0fail, provides4checks0fail. Khi cập nhật KNOWLEDGE, official brand parser lỗi `Unterminated string` trên cả base và candidate; bổ sung mới scan bằng cùng scanner0hits (`brand-supplement.json`), không sửa scanner. Final scan13changed files còn lại0hits; API prose từng làm parser báo unterminated possessive, đã viết lại câu và scan đạt (`brand-api.json`, `brand-api-final.json`, `final-scan.json`). Protected9sources+wholekits không đổi; selector cuối vẫn129files,0newskip/TODO. Scope attachment cũ chưa biết allowlist mở rộng layout/streetlife/render và quy tắc§10; task hiện hành thắng, không sửa attachment để làm xanh.

Các lần worker/benchmark thất bại hoặc chủ động dừng được giữ đầy đủ (`timing-worker*.log`): heap failure, exact callback RPC quá lớn trước khi thêm snapshot, một OOM do chồng heavy jobs ở lần đầu; cgroup oom_kill1 không tăng sau đó. Lần10 chạy đủpass/maxhost15.71ms nhưng assertion của **script đo** so finaltrimmedT3wires với untrimmedlegacyOnly state; không phải chứng minh hash đạt. Lần11 dùng `trimWires(T3)` để so đúng cùng boundary. Không có package install, asset addition, child agent hay push.

Acceptance sau commit `be08caf` bằng `node /work/attach/primer/accept_check.mjs --tag XB5b8FFU --spec /in/task.md --report docs/XB5b8_REPORT.md` đạt **ok=1,status=PARTIAL,fails=[],warns=[],uncommitted=0,todo_skip=0**; `acceptance.log`/`acceptance.exit` lưu trong evidence. Kiểm lại cùng lệnh sau commit ghi kết quả này. Với STATUS PARTIAL, đây là structural acceptance, không được tính là lượt chạy lại selector. XD3 art readiness, real ON world, đầy đủ OFF matrix và host GPU/GateB vẫn mở; mặc định OFF.

STATUS: PARTIAL: năm finding đã có sửa/proof, world-budget exit0; health world-cache timeout, ON/XD3/GPU/MAX16 chưa chứng nhận.
