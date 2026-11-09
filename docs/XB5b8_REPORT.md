# XB5b8FFU — follow-up (09/11/2026)

**PARTIAL — budget CLI đã đạt; planner chưa đạt slice 300 ms.** Xem phần XB5b8FFU cuối báo cáo. Phần XB5b8F dưới đây là lịch sử được giữ nguyên.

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

## XB5b8FFU (09/11/2026)

Base kiểm bằng nội dung: `a86d595`. Ba precondition đều đạt. Commit layout `df77d75`; core/batching `4c8601c`; props/streetlife/hook riêng `b8f5135`; lifecycle `6eaaffc`; resource accounting `a0240b0`; chặn planner retry mỗi frame `4266647`. Cờ mặc định OFF; không sửa parser, kits, scanner, limits, mapdata, activities/chess/fishing/kite. Bằng chứng `/work/evidence/xb5b8ffu/`.

### 1. Reservation và timing — PARTIAL

`layout.js` dùng chỉ mục không gian ô 8 m và chỉ mục group, kể cả proposal thua. Resolve chỉ component bị tác động; cập nhật hàng accepted/rejected, count, sign, group và occupancy bằng binary insertion/removal. Không filter/sort lại mọi collection hoặc quét mọi proposal để tìm thành viên group trên mỗi reservation. Test thêm làm `filter`/`sort` của collection ném lỗi rồi chèn winner mới và displace blocker; 1.000 reservation độc lập vẫn giữ đủ hàng.

Full-world Node, cùng nguồn props/RB/terrain của CLI, giờ 12, T3; không phải số đo FPS/GPU. Chạy lại trực tiếp tool đã commit: `timeout 590s node tools/gfx/street_timing.mjs /work/evidence/xb5b8ffu/planner-timing-final.json`, exit **1** vì hard assertion. Log và toàn bộ 760 slice giữ trong `planner-timing-final.json/log`. Không chạy budget/selector đồng thời với lượt này; có một browser layout đối chiếu base ngắn trong lúc pass 4. Lần đầu `planner-timing.json` cũng được giữ:

| Pass | ms |
|---|---:|
| 1 | 10.47 |
| 2 | 726.69 |
| 3 | 14,236.62 |
| 4 | 244,510.94 |
| 5 | 12,217.55 |
| 6 | 1,353.16 |
| 7 | 19,006.39 |
| 8 | 12,115.03 |

Prepare gồm capture + seed: 3.712 s; tổng 321.820 s. Đủ passCounts `3277/35395/7785/2174/20/85/451/4930`. Pass 3 đã hết timeout >540 s. Slice dài nhất **244,511.26 ms**, assertion **FAIL** với trần 300 ms; finalization riêng cũng còn 13,804.76 ms. Lần đầu dài nhất 233,503.75 ms cũng FAIL (`slice-assertion.log`). Không ghi task 1 đã đạt.

`placeStreetAsync` nay đo mỗi bước, gọi `onSlice`, và reject nếu slice vượt 300 ms; GS planning failure phục hồi legacy và giữ trạng thái lỗi để không chạy lại mỗi frame. `restore()` hoặc facts đổi cho phép thử lại; test owner thật xác nhận callback replay một lần và năm frame sau không phát planner mới. `tools/gfx/street_timing.mjs <evidence.json>` đo đủ tám pass rồi hard-assert longest slice. Đây là guard phát hiện **sau** bước đồng bộ, không phải preemption hoặc chứng minh mọi task ≤300 ms. Seed pass 1/2 ở boot vẫn đồng bộ. Còn phải chia producer/finalizer hoặc có worker nhận đúng callback/snapshot của thế giới; không thay chúng bằng terrain/occupancy phỏng đoán. Chưa có worker production cho phần đó, vì vậy vẫn NO-GO activation.

Giới hạn phạm vi cụ thể: `stalls.js` dựng/cache toàn bộ quan groups và kiểm envelope qua danh sách poles, `kerb.js` chạy trọn side/bay loops, `decals.js` gọi finalizer `context.js` đồng bộ; các tệp này không nằm trong allowlist mở rộng. Chỉ chia facade bays hoặc yield giữa pass không chặn được chúng. Worker cần hợp đồng snapshot cho surfaceY, claims, obstacle grid và callback legacy; chuẩn hiện tại mang closures và một số test dùng callback tape phụ thuộc thứ tự. Không dùng worker thay callback bằng giá trị mặc định để làm assertion xanh.

### 2. World budget — đạt CLI exit 0

Renderer phân bổ biển vào các child atlas tối đa bốn trang như ABI cũ, giữ kích thước/glyph/UV/LOD, rồi ghép **14 trang vào một draw** bằng page attribute và 14 sampler. Không giảm số biển, không sửa plan. Mỗi owner static/timed giữ tài nguyên riêng như trước; cleanup bao gồm atlas nguồn và buffer ghép. Resource accounting tính mọi page (probe 30 textures cho 3 draw), source buffer và merged buffer; CPU/GPU bytes không cộng trùng. Node dùng cùng packing/chunk/batch function; mọi geometry/count/triangle/missing-row gate còn nguyên. `cull.js` và `budget.js` byte-identical.

`timeout 1200s node tools/gfx/street_budget.mjs --profile all --json`: **exit 0**, 496.286 s (chạy cùng selector; không phải benchmark thời gian). Đủ **19.504/19.504 cells**, 19.348 empty, **780/780 cost rows**, **0 missing**, **0 excess**. Bản thử ghép tám trang còn 9 excess T1 được giữ ở `world-budget-eight.json.gz`; bản cuối `world-budget.json.gz`, `budget-summary.json`. Tam giác tối đa không đổi so với XB5b8F.

| Profile | Max session calls / limit | Max street calls / limit |
|---|---:|---:|
| T3 | 8 / 29 | 14 / 57 |
| T2 | 8 / 24 | 14 / 48 |
| T2M | 7 / 14 | 13 / 27 |
| T1 | 9 / 11 | 13 / 21 |
| T0 | 4 / 6 | 7 / 12 |

Worst session T1/T2 ở `-3:0`. Không cần quyết định đổi trần T1. Caps x2 1600>800, missing cells/costs/per-pass/batches, duplicate rows, unknown decal art và sample n=0 vẫn bị từ chối trong contract. CLI là topology mỗi cell, không phải mọi cell visible từ một camera; 240 golden/full-pipeline rows vẫn explicit N/A. Toàn thành phố còn có thể vượt resident atlas memory và thiếu XD3 art; không suy readiness từ CLI PASS.

### 3–4. Placement cũ và obst

Coverage journal nhận callback **trước push, occ, collider và obstacle mutation** của seating/café, umbrella, cart, A-frame, market/terrace. Khi chưa biết readiness, callbacks được hoãn; ready chỉ phát callback của slot không được GS thay. Font/material/planning/update/context/dispose failure replay mỗi callback còn treo đúng một lần. Props dùng lại factory/cull thật để phát batch mới, ground/color đúng và bỏ dù đã bị hiên quán thay. Các người ngồi/đứng và market NPC vẫn chạy luồng riêng; test hash người không đổi qua settle/replay. Replay kiểm lại live obst ở các vị trí hỗ trợ cần kiểm, không coi danh sách đã bị final support reject là có thể phục hồi tùy ý.

Ngay sau `buildStreetDressing`, toàn bộ `GS.plan.colliders` được thêm vào `obst` thật. Snapshot dùng cho canonical GS không bị thay bằng lưới legacy đang tiếp tục mutate. Collider world vẫn chỉ do GS gọi `ctx.addCollider` một lần; bước merge chỉ cập nhật placement grid. Test chạy **production props + streetlife**, dừng trước render, xác nhận marker GS có trong real obst và cả năm category đều bị hỏi trước placement, sau đó replay có output thật. Các pole reservations dùng suốt fallback; chưa tạo collider giả cho descriptor không có collider.

Test mới `gfx_xb5b8ffu.test.mjs`: 12/12; cùng hook là 13/13, zero skip/TODO. Red-on-base exit 1 vì factory batching mới chưa tồn tại. Contract XB5b8 26/26; lần cuối contract + hook + mới **39/39**, zero skip/TODO (`planning-retry-tests.log`); hook reconstruct vẫn ghim **22a5b183…**, pass1/2 cả năm profile giữ pin cũ. Stream **b3a926a5…**, seq **0305da99892900d9c5160696275c09eb2f8a7e0bf2961c531503556a7468fb92** qua 1/2/4 worker không đổi. Pin renderer cũ được kiểm trên archive base, vì render là nơi task này yêu cầu thay; các pin producer/context hiện hành không đổi. Không đổi scanner để cho phép patch.

### 5. Shader và regression

Probe read-only gọi actual packed kit material qua HTTP export tạm, không sửa file kits. Chromium SwiftShader: T1 card và L2 đều link; **13 sampler units bare**, **15 với sun-shadow + environment**, so với ngưỡng reviewer 16. Context thực của hộp vẫn MAX **32 fragment / 32 vertex / 64 combined**, không giả là context MAX16. `shader-probe.json`, `shader-probe.png`, `probe.mjs` giữ active-uniform list, GL error và configuration.

Street batch mới: 90 biển/30 page thành 3 draw, đủ 180 tam giác, mỗi linked shader **14 sampler**, GL error 0 và zero console/page errors sau bỏ request favicon. Đã xem ảnh chữ; ảnh nhỏ chỉ xác nhận hoạt động, không phải glyph/golden visual approval. Không có GPU performance hoặc Gate B claim.

Selector cuối chọn **129/1229 files**, không full suite. Chạy qua API `runTests` nguyên bản của `/work/attach/primer/test_select.mjs`, mỗi batch tối đa ba file và `timeout 590s`. Tổng các dòng TEST_SELECT của **128 file hoàn tất**: **pass=1267 fail=4 skip=20** (`aggregate-tests.py`, `test-totals.json`). Hai dòng batch bổ sung: `TEST_SELECT pass=22 fail=0 files=3 ms=11381` và `TEST_SELECT pass=22 fail=0 files=2 ms=5703`. Lần resource test thiếu injected library bị fetch file:// failure đã sửa fixture và chạy lại; cả log đỏ/lần cuối được giữ.

File còn lại `gfx_xb2c_health.test.mjs` đã chạy: hai subtest đầu đạt, subtest world/cache chưa xong khi timeout 590 s; không cộng vào pass/skip và không gọi là hoàn tất. Hai file phía sau trong batch bị cắt đã chạy riêng: `TEST_SELECT pass=3 fail=0 files=2 ms=1481 skip=1`. Không có batch >600 s (`batches-progress.json`).

Cả bốn failure đều tái hiện đúng lỗi trên base `a86d595` (worktree riêng, log `base-*.log`): E10 hermetic census có 11 external inputs chưa gate; XB2a isolation `ao_geometry.js → dialects.js`; XB5b5 provenance còn pin wires cũ; G3c portrait `corner-1 clipped outside stage`. Không sửa các lỗi ngoài phạm vi. 20 skip là thiếu input/môi trường được test khai báo, không phải bằng chứng đạt.

Smoke OFF bằng `/opt/box/game-shot.mjs`, quality lite, 640×360, T1 SwiftShader: vào game qua startBtn, **pass=true**, pageerror/console error/failed JS/GLB = 0. Đã xem `/work/evidence/shots/xb5b8ffu-off/01.png`: nhân vật ở quảng trường, UI game hiện. Summary giữ một request GLB bị abort rồi lần tải cuối thành công; không suy hiệu năng từ thời gian khung.

Smoke ON `?quality=lite&gfx2=1`, time 12, 640×360 cũng **pass=true**, zero JS/GLB/console/page errors. Lần cuối chạy cùng game-shot qua hook chỉ đọc QA stats (`game-shot-street.mjs`, không sửa tool). Đã xem ảnh `/work/evidence/shots/xb5b8ffu-on-final/01.png`. Capture xác nhận **GS ready=false**, planning failure `1431.10ms exceeds 300ms`, pending=false, queued=0, **10.881 callback replayed**, builds=0. Đây là bằng chứng game vào được và fallback đã phát lại đồ cũ; không phải readiness của dressing. Lần ON trước khi chặn retry cũng được giữ ở `shots/xb5b8ffu-on/`.

Provides checker: 4/4. Brand checker attachment bị exception khi lex KNOWLEDGE.md; cùng exception có trên nội dung base. Chạy nguyên hàm scanner trên từng file mã thay đổi qua `check-brands.mjs`, không sửa scanner; 11 file mã, **0 new hits**, kết quả ghi `brands-code.json`/`brands-code-final.log`. Các SHA mapdata/cull/budget/poles/wires đều khớp `unchanged.sha256`.

Nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag XB5b8FFU --spec /in/task.md --report docs/XB5b8_REPORT.md --no-tests --out /work/evidence/xb5b8ffu/accept-final.json`. Test đã chạy riêng theo batch ≤590 s; không chạy lại thành một suite dài. `accept-final.log/json` là kiểm tra handoff trạng thái PARTIAL, không thay cho kết quả test/timing ở trên.

STATUS: PARTIAL — budget CLI, suppression/replay và obst đã sửa; planner full-world chưa đạt hard gate 300 ms, chưa GO activation.
