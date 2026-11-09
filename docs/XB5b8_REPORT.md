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
