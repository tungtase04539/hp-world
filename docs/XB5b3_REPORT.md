# XB5b3 — kerb pass 4 và quán pass 5

Ngày 2026-11-08. Đã triển khai hai producer thuần/inactive, nhóm kerb/quán nguyên tử, đủ 4 layout, 8 cart/stall và 4 umbrella. Test mới 17/17 đạt; selector không có lỗi mới. Phần neo trà ở **cây** chưa hoàn thành vì ABI dispatch không cung cấp danh sách tọa độ cây. Không mở rộng ABI ngoài allowlist hoặc suy cây từ callback va chạm.

## Base, input và phạm vi

- `BASE=$(git rev-list --max-parents=0 HEAD)` = `ff839dab4270eeb0a16ca8581ac81ced569f3043`; archive không có lịch sử/nhánh noibo. Code candidate sau các commit `0ed41d4`, `c834acd`, `4fa0f08`.
- FACTS ref `e0509617455658afc03999eab206c68284b02186`. So với FACTS, dispatch đã đổi `KNOWLEDGE.md` và `tools/gfx/street_rules.mjs` do dependency XB5b1; không sửa generator trong việc này. Pin dispatch từng nguồn ở `/work/evidence/xb5b3/source-pins.json`.
- Đã đọc primer trước mọi đọc repo; kiểm SHA256SUMS và REQUIRES trên dispatch trước sửa nguồn. Manifest 5/5 và REQUIRES 6/6 đạt. `STREET_SIGN_SYSTEM`, state/finish, reservation/trim và rng đều tồn tại thật.
- Input SHA256: COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `d762fefae1a3542c5fac9a01762b697ee932ee44da10c13cd1c122072076f65f`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; check.mjs `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- Ba JSON nguồn bất biến: street_kit `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`; street_rules `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`; sign_system `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`.

Tệp thay đổi đúng allowlist: `js/gfx/street/{kerb,seating,stalls}.js`, `tests/gfx_xb5b3_contract.test.mjs`, fixture mới `tests/fixtures/gfx_xb5b3/pavement.mjs` (2.091 byte), `docs/gfx/XB5b3_API.md`, báo cáo này và một mục EOF `KNOWLEDGE.md`. Không thay tests/pins cũ, generated data, renderer, registry, legacy, flags, assets hoặc NPC. Không cài dependency, tạo tác tử con, push hay deploy.

## Kết quả theo yêu cầu

| Yêu cầu | Kết quả và chứng cứ |
| --- | --- |
| Export callable ID/name 4/kerb, 5/seating | PASS: import rồi run thật qua ABI; passCounts và dữ liệu khác rỗng. `green-final.tap` test 1, Provides 2/2. |
| Bin 60–90 m, umbrella density/pitch, bollard 1,5 m, cart ≤1/40 m | PASS: source seed riêng từng slot, class/overlay/choice/hour; đủ 8 cart/stall và 4 umbrella reachable. Test 4, 6, 11, 12. Park gate phải có tọa độ, corner phải có giao segment thực. |
| Toàn bộ 4 quán, exact offsets/repeats/pitch/extras | PASS: test 3 đối chiếu từng part với JSON, số people slot, xác suất extras, transform độ→radian. Tea-kit đỡ bởi mặt bàn +0,45 m. Café nhìn phố/nước và hai hàng đúng bề rộng. |
| Common owner và footprint nguyên tử | PASS: umbrella của quán thuộc pass 4 và cùng group với pass 5; đủ body/canopy/envelope nhóm trước reserve. `stall_table_umb` tách đúng subset parts, không dựng lặp cả item. Test 3, 7, 10, 15. |
| Use/hour/closed curve | PASS: seed hiện diện tách hình học; closed chỉ stack xác suất 0,5 hoặc không có quán; không có giờ thì bỏ scheduled pieces. Bin/geometry dùng chung ID không reroll. Test 5, 11. |
| Tea ở pole/corner/cây | PARTIAL: pole thật, corner thật và pole không có façade đã chạy; xác suất class.quan×0,15 với curve tea. **Không có tọa độ cây trong input/1**; `treeAnchorsUnavailable:true`. Callback `obstHit` chỉ kiểm va chạm, không cung cấp vị trí/loại anchor. Test 11, 16 và `immutable-abi.log`. |
| Full footprints, family/overlay và walkway | PASS: tight sidewalk, door, pole/cột đôi, tree obstruction, pano, body/carriageway, canopy rim/ground height; WATERFRONT, villa/warehouse/civic/pagoda, PARK_EDGE, R/H/W. Test 7, 8, 12, 13, 15, 16. Không đặt quán nhậu tối qua khoảng ngang 0,8 m trên R/T. |
| Caps/subset/occupancy T3 | PASS: đếm từng mảnh, không đếm set; trim nguyên group, giữ nguyên pose/seq ở subset; không hồi sinh slot bị T3 blocker loại. Test 10; số liệu profile trong `measurements.json`. |
| Worker/cell order và không mutate caller | PASS: hai run, shuffled cells và sharding 1/2/4 worker dùng canonical facts đầy đủ; replay cả loser proposals rồi finish stable-ID sort. So sánh **toàn bộ plan**, gồm thống kê. Test 2, 17. |
| Giữ pass 1/2 | PASS: items/wires/colliders/seq byte-identical sau hai producer mới. Test 14; source pass 1/2 không đổi. |

Full-plan SHA256 đồng nhất giữa main, repeat/shuffle và workers 1/2/4:

- Tea: `25ff309874c8b17407b70ab54082f70bef532da7919d97f3c696a8252650c112`.
- MARKET: `4f72fa734d23bb9d5fae701d54aed8f2ec42480a8fcb6e9dd35e542306f3385e`.

Chi tiết descriptor, `partIndices/partTransforms`, seatSlots, worker merge và đổi giờ: [XB5b3_API.md](gfx/XB5b3_API.md). Các transform là hợp đồng dữ liệu cần owner renderer tiêu thụ; gói này chưa kích hoạt chúng trong game.

## Red/green và regression

`/work/base-red` được tạo bằng `git archive BASE`, chỉ chép test mới/fixture nhỏ. SHA của hai tệp red khớp candidate (`red-proof-detail.log`). Red TAP cuối: exit 1, **0 pass / 17 fail / 0 skip / 0 todo**, đều do thiếu pass objects; không có lỗi import môi trường. Red proof commit đi trước implementation.

Candidate exact command: exit 0, **17 pass / 0 fail / 0 skip / 0 todo**, `green-exact.log`. Lần TAP cùng candidate: exit 0, cùng 17/17, `green-final.tap`. Các lần phát hiện lỗi footprint và fixture được giữ trong evidence; chỉ bản cuối được dùng làm gate.

Preflight selector cuối: `full=false`, chọn 51/1192, không chạy full fallback. KNOWLEDGE thêm hai test E9/solo_public so với lượt code49; đã chạy lại đúng51tệp. Lệnh selector exit 1:

```text
TEST_SELECT pass=385 fail=2 files=51 ms=413366 skip=17
```

Hai failure được chạy lại riêng trên worktree `BASE` có Git metadata và candidate, cùng command/preload/TAP, mỗi bên exit 1, cùng 2 failure names và cùng nội dung (`inherited-{base,candidate}.tap`, `inherited-comparison.json`):

1. `E10 every pinned Git, host or box input declares its environment contract`: cùng 11 input chưa khai báo environment contract, không có test XB5b3 trong danh sách.
2. `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng cạnh có sẵn `js/gfx/street/input.js -> js/gfx/kits/plan.js` của XB5b1.

Không sửa hai test ngoài phạm vi. 17 skip là test cũ; không coi input bị thiếu hoặc skip là PASS. Không có failure mới.

## Chi phí, clearance và lifecycle

Đo Node bằng factory geometry hiện có, không sửa factory: 21 loại item/subset parts trong 6 fixture, dispose geometry tạm sau đếm. Đây là số vertex/triangle thực của LOD0 ứng với plan; không phải submitted/active/shadow GPU, draw-call hoặc chứng nhận full-world budget.

| Fixture T3 | Items | Quan pieces | Groups | LOD0 factory triangles | JSON plan bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Food, 4 side/cell | 13 | 223 | 35 | 14.342 | 371.203 |
| Café, 2 side/cell | 8 | 691 | 74 | 47.680 | 1.135.186 |
| MARKET rộng, 1 side | 161 | 0 | 82 | 9.960 | 204.769 |
| MARKET hẹp, 1 side | 3 | 0 | 3 | 264 | 25.841 |

Café có 2 cell: T2M còn 432 pieces, T1 còn 234, T0 bằng 0; cap kiểm **mỗi cell**, không lấy tổng 2 cell so với cap 1 cell. Source cap/priority và literal `all` do ABI giữ nguyên. Không tạo street triangle share T0.

MARKET morning: free 240 m → target 120 m. Hè rộng: attempted/admissible/accepted đều 142,2 m, rejected 0. Hè hẹp 1,6 m: attempted 142,2 m, admissible/accepted 0, rejected 142,2 m, shortfall 120 m. Thống kê ghi rõ `planningProfile:T3`, trước cap trim. Full envelope giữ walkway/cửa/camera; tán cao ít nhất 2,6 m, chân trụ vẫn trên đất. Envelope ABI là AABB bảo thủ, có thể loại thêm nhóm trên phố chéo.

Probe kết thúc có RSS 310.087.680 byte, heapUsed 99.239.776 byte; đây là footprint tiến trình Node gồm ABI/dữ liệu base, không phải bộ nhớ GPU hoặc peak đo đảm bảo. Producer chỉ tạo descriptor/Map/WeakMap, không canvas, texture, buffer GPU, timer, listener hay material lease. Cache geometry có tập item hữu hạn; state cache dùng WeakMap. Đổi giờ bằng state mới, giữ seed hình học; bỏ state/plan để kết thúc đời dữ liệu. Raw counts/buffers theo variant/profile và script tái lập ở `measurements.json`, `measure.mjs`, `measure.log` (exit 0).

## Lệnh, gate và bàn giao

Mọi lệnh Node dùng `NODE_OPTIONS=--max-old-space-size=1536`, heavy runner chạy lần lượt. Command/exits/logs ở `/work/evidence/xb5b3/commands.txt`, các tệp `.exit`, `final-gates.log` và `self_review.md`.

```sh
timeout 30s node /work/attach/XB5b3-in/check.mjs inputs
timeout 30s node /work/attach/XB5b3-in/check.mjs requires
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b3_contract.test.mjs
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
timeout 30s node /work/attach/XB5b3-in/check.mjs provides
timeout 30s node /work/attach/XB5b3-in/check.mjs scope --base "$BASE"
timeout 30s node /work/attach/XB5b3-in/check.mjs brands --base "$BASE"
timeout 30s git diff --check
```

Inputs/requires/provides/scope/diff-check đạt. **Gate brands đầy đủ exit 1**: scanner gặp `KNOWLEDGE.md: Unterminated string at 2397377` trong phần kế thừa. Gọi nguyên `scanBrandText` trên KNOWLEDGE của BASE và candidate tái hiện cùng lỗi/cùng offset. Không sửa scanner hoặc prefix KNOWLEDGE để né gate.

Kiểm bổ sung bằng scanner nguyên bản: toàn bộ 7 tệp mới còn lại và riêng mục KNOWLEDGE mới có 0 hit; ba module JS qua đúng SVG/network/emoji guard. `brand-supplement.json` ghi lỗi base/candidate, SHA scanner bất biến `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43`, prefix append-only và từng kết quả. Kiểm bổ sung **không thay thế** full brand gate chưa đạt. KNOWLEDGE chỉ append một mục đúng tên ở EOF.

Diag: **N/A — pure inactive planning/data**. Không sửa renderer/world/registry, không có game capture hoặc GPU certificate. Selector tự chạy một raster browser của test E9 hiện có (font atlas), không phải diag hay street render. Full-world cell budget, submitted/shadow/calls, readiness/material binding và activation cần XB5b6/XB5b8; XB5b9 vẫn sở hữu wire mass. Golden/OFF matrix, màu/đêm, alias/warm programs và các gate GPU/phone/owner review thuộc XB5b/Gate B, **chưa chạy/chưa PASS**; không lấy báo cáo cũ làm gate hoàn tất.

Host actions: owner XB5b1 cần xuất tọa độ/ID cây thật qua ABI để hoàn thiện tea-tree và bổ sung fixture dương; owner E10/XB2a xử lý hai failure kế thừa; owner scanner xử lý parse Markdown KNOWLEDGE trước khi full brand gate có thể đóng. Owner renderer dùng đúng subset/transform descriptor và cùng group khi compose; không tự dựng thêm umbrella của quán. Không mở rộng API dự đoán hay sửa upstream trong lượt này.

STATUS: PARTIAL: thiếu facts tọa độ cây cho tea-tree; full brand gate lỗi parser KNOWLEDGE kế thừa; selector có 2 lỗi kế thừa, không có lỗi mới.

## Follow-up XB5b3BFU

Ngày 2026-11-08. Base snapshot `390bb54baea79e80dd4ab107f0ac0dae521f8e7c`; tiền điều kiện được kiểm bằng nội dung file và chạy test, không dùng lịch sử commit. Primer được đọc trước repo. Trên base, export pass 4/5 có đủ và 17/17 test cũ đạt. Follow-up đã bổ sung tea-tree; trạng thái lịch sử XB5b3 bên trên được giữ nguyên.

### Nguồn cây và thay đổi

- `tools/process_osm.mjs:618-624` lấy node từ `osm_trees.json`, chiếu X/Z mét, làm tròn 0,1 m; xuất `TREES` tại dòng 1135. `js/mapdata.js` có 211 tọa độ, world đọc tại `js/world.js:21219`; `streetTree` dùng collider gốc 0,55 m. Không sửa generator/mapdata. Nguồn chỉ chứng minh kind tree, không giữ OSM ID/loài hoặc danh sách cây sau world lọc/dời.
- `input.js` thêm tùy chọn `treeAnchors`, mặc định từ cùng mapdata cho adapter world/SL (kể cả alias `input.sides === SL.sides`); input có sides/đường riêng phải cung cấp facts. Mỗi row mới có ID ổn định theo tọa độ hoặc ID caller, copy/sort/deep-freeze; invalid/kind khác và ID mâu thuẫn bị loại. Không đổi field cũ, completeness, pass 1/2 hoặc consumer `trees` có sẵn.
- `stalls.js` thêm candidate trên segment/side thực, seed `:tea` với `class.quan × 0,15`, seed `:hour` với curve trà như pole/corner. Full body/floor/canopy/extras qua reserve nhóm hiện có, kiểm gốc 0,55 m + biên 0,1 m; hướng lệch dùng chiều sâu footprint nguồn. Tree descriptors có anchorKind/anchorId; umbrella vẫn owner pass 4. Phân bay worker và merge/dedupe/replay không thay phương pháp.
- Chỉ bỏ cờ `treeAnchorsUnavailable` khi input có mảng facts (kể cả mảng rỗng đã biết); input legacy/custom không có nguồn vẫn báo thiếu. Bốn neo fixture đều có tọa độ trong TREES; pavement test là dữ liệu tổng hợp để kiểm producer, không phải ảnh world.

### Kiểm thử và bằng chứng

Contract base: 17 pass / 0 fail. Candidate exact command sau kiểm alias SL: 24 pass / 0 fail / 0 skip / 0 todo (khoảng 67,7 s), `candidate-final-contract.log`; nguyên 17 test cũ, thêm 7 test. Các case mới gồm dương 4 nhóm cây (có umbrella), blocked full floor/canopy/occupancy, 6 class × giờ null/2/7/17/23, nguồn thiếu/rỗng/khác side và không suy vị trí từ collision callback. Thất bại assertion thứ tự descriptor trong lượt đầu đã sửa trong test mới, giữ log lần đầu.

Fixture `input_before_tree.json` được chụp từ code base trước sửa: SHA256/byte count của field cũ trên supplied (4.936 byte), ROADS_DT (11.476 byte), SL (1.080 byte) giữ nguyên. Pin pass 1/2 gồm 6 items và 1 wire thật ở supplied. Bằng chứng thô nén: `base-inputs.json.gz`; không cập nhật pin theo implementation.

Hash toàn plan qua main, input/cell shuffle và worker 1/2/4:

- Tree: `5087d948809b49948ab6b1b5cfe159c5a303fab60529a5b9c7e0f3e20a890d59`.
- Hai fixture cũ tea/market vẫn giữ đúng hash base `25ff309874c8b17407b70ab54082f70bef532da7919d97f3c696a8252650c112` / `4f72fa734d23bb9d5fae701d54aed8f2ec42480a8fcb6e9dd35e542306f3385e`.

Lệnh bắt buộc:

```sh
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b3_contract.test.mjs
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

Red proof: cùng test/fixture candidate trên snapshot base sạch, chạy riêng tên XB5b3BFU, exit 1 với **1 pass / 6 fail / 0 skip / 0 todo**; test byte-identity đạt và sáu test tính năng trượt vì chưa có tree anchors/candidates. Pin file red/candidate khớp, log cuối `base-red-final.log`, `red-proof-pins.json`. Bảy test mới trên candidate đều đạt; toàn suite 24/24 như trên.

Selector chọn 56/1199 tệp, full=false; exit 1 sau khoảng 554 s:

```text
TEST_SELECT pass=462 fail=3 files=56 ms=553656 skip=17
```

Ba failure đã được chạy lại trên base sạch và candidate, cùng tên và nội dung; **0 lỗi mới**:

1. `E10 every pinned Git, host or box input declares its environment contract`: cùng 12 input chưa khai báo environment contract.
2. `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng cạnh có sẵn `js/gfx/street/input.js -> js/gfx/kits/plan.js`.
3. `immutable authored provenance, pass1/2 bytes, source words and no caller mutation` trong `tests/gfx_xb5b5_contract.test.mjs`: pin wires cũ `95aa1c45…` không khớp SHA base/candidate `010f8a84…`; file wires không đổi trong follow-up.

Đối chiếu lưu ở `inherited-{base,candidate}.tap`, `xb5b5-{base,candidate}.tap`, `inherited-comparison.json`. Không sửa failure ngoài allowlist. Skip là test kế thừa thiếu môi trường, không coi là PASS.

Full brand gate exit 1: scanner nguyên bản gặp `KNOWLEDGE.md: Unterminated string at 2398300` ở **cả base và candidate**. Scanner SHA256 giữ nguyên `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43`. Kiểm riêng bảy tệp mới/đổi còn lại và mục KNOWLEDGE nối thêm: 0 hit; đây không thay thế full gate chưa đạt. `brand-full.log`, `brand-comparison.json` giữ chứng cứ. Kiểm allowlist/append-only và byte nguồn ở `scope-check.json`: 8 tệp đúng phạm vi, fixture tổng 4.197 byte, report và KNOWLEDGE giữ nguyên prefix. `original-tests-identity.json` xác nhận thân 17 test cũ giữ nguyên byte. Mọi log ở `/work/evidence/xb5b3bfu/`.

Kiểm nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag XB5b3BFU --report docs/XB5b3_REPORT.md --spec /in/task.md --tests-timeout-sec 1200 --out /work/evidence/xb5b3bfu/accept.json`; kết quả và lượt selector sau commit được lưu ở `accept.json`/`accept.log`.

Chỉ đổi input/stalls, test và fixture thuộc XB5b3, API/report và append mục KNOWLEDGE này. Không thay renderer/registry/flags/assets/NPC, không cài dependency, không tạo agent, không push. Diag/render/GPU: N/A cho producer inactive; không suy kết luận hiệu năng từ CPU trong hộp.

STATUS: GO: hoàn tất tea-tree trong phạm vi follow-up; 24/24 contract, byte-identity và worker 1/2/4 đạt; chỉ còn lỗi test/brand kế thừa đã đối chiếu.


## Follow-up XB5b3BFUFU

Ngày 2026-11-08. Base snapshot `b073097451856d5ae33d4c656eb7aa9daa8e1c69`. Đọc primer trước repo; xác nhận ba tiền điều kiện bằng nội dung, không dùng git log/ancestry. Bản gốc có 24/24 contract đạt, 0 skip/todo (`base-contract.log`).

Đã dùng phương án thu hẹp input được spec cho phép: helper private trong `js/gfx/street/input.js` phản chiếu ba phép lọc cao độ/sông/bán kính địa danh ở vòng OSM của world. Giữ 201/211 neo mặc định; loại 9 cây do `riverFactor > 0.01`, 1 cây `(-141.9, 326.8)` vì cách địa danh dưới 18 m. Mọi neo mặc định có `candidate:true`; nguồn explicit không bị lọc theo world, giữ cờ qua chuẩn hóa/gộp trùng độc lập thứ tự. API nêu rõ gate runtime `resolveCollisions(p, 0.5)` và ngưỡng dịch chuyển `< 0.3 m`, phụ thuộc trạng thái world nên không thể suy lại từ dữ liệu thuần.

Không tách module ngoài allowlist hoặc import toàn bộ street/input vào world; world/terrain/mapdata không sửa. Không đổi renderer, thứ tự gọi collision/plant, collider hay dữ liệu sinh tự động. Hai test mới đối chiếu bằng vòng OSM thật đọc từ source với gate collision chấp nhận, kiểm cả ROADS_DT/SL/alias, cờ candidate, nguồn explicit/context, null/rỗng, round-trip/gộp trùng và không mutate caller. Hai test đều trượt trên base trước khi sửa input (`base-red.log`).

**Xung đột ràng buộc chưa thể khép:** spec vừa yêu cầu lọc mặc định vừa yêu cầu 24 test cũ đạt không đổi. Test `XB5b3BFU real OSM tree positions become optional sorted frozen anchors without collision inference` tại bản gốc tính `expected` từ toàn bộ TREES (211 điểm), bắt ba adapter mặc định khớp đúng danh sách đó. Bộ lọc đúng phải chỉ còn 201 điểm. Thân 24 test và fixture/pin cũ được giữ nguyên, không sửa assertion hoặc thay nguồn fixture để che xung đột. Vì vậy đây là lỗi assertion mới so với base, không ghi thành lỗi kế thừa. Muốn cả suite đạt cần đổi duy nhất expectation của test này sang cùng bộ lọc; đó vượt ràng buộc “unchanged” hiện tại.

Kiểm thử contract bắt buộc (`timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b3_contract.test.mjs`) hoàn tất sau 62 s, exit 1: **25 pass / 1 fail / 0 skip / 0 todo**. Trong đó 2/2 test mới đạt, 23/24 test cũ đạt; failure duy nhất là assertion tập raw nêu trên. Các pin field cũ và pass 1/2 vẫn đạt, full-plan tree qua worker 1/2/4 giữ SHA256 `5087d948809b49948ab6b1b5cfe159c5a303fab60529a5b9c7e0f3e20a890d59`. `base-red.log`: 0 pass / 2 fail / 0 skip / 0 todo, xác nhận hai test mới phát hiện đúng thiếu sót trên base. Chi tiết ở `candidate-contract.log`, `candidate-contract-result.json`.

Selector bắt buộc (`timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run`) hoàn tất, exit 1, chọn 54/1205 tệp, full=false:

```text
TEST_SELECT pass=448 fail=4 files=54 ms=433075 skip=17
```

Có 3 lỗi kế thừa và 1 lỗi assertion BFU mới. Ba failure kế thừa được chạy riêng cùng tên trên base sạch và candidate (`inherited-{base,candidate}.tap`, `inherited-comparison.json`), cùng exit 1 và cùng nội dung lỗi:

1. `E10 every pinned Git, host or box input declares its environment contract`: cùng 12 input chưa khai báo môi trường.
2. `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng cạnh `js/gfx/street/input.js -> js/gfx/kits/plan.js` đã có sẵn.
3. `immutable authored provenance, pass1/2 bytes, source words and no caller mutation`: pin wires kỳ vọng `95aa1c45…`, thực tế base/candidate `010f8a84…`; không sửa dây hoặc pin.

Failure BFU raw-anchors là **mới so với base** và được ghi riêng, không gộp vào ba lỗi kế thừa. Không sửa test ngoài phạm vi. Các skip môi trường không được coi là PASS.

`scope-check.json` xác nhận đúng 5 tệp thay đổi; KNOWLEDGE/report giữ nguyên toàn bộ prefix base; world/terrain/mapdata/stalls và cả ba fixture giữ nguyên SHA256. Thân 24 test gốc có cùng SHA256 `e0fa1af8959df1e814cceef6333399b323d7b4e663d10684bb92cdcaa9d9d834`. `baseline.json` và `candidate-anchors.json` lưu đủ tập điểm và lý do loại. Syntax checks và `git diff --check` đạt. Chỉ producer input inactive thay đổi; không chạy game/diag/tour hoặc suy kết luận GPU/hiệu năng trong hộp. Không cài dependency, tạo agent, push hoặc sửa đường dẫn cấm.

Bằng chứng ở `/work/evidence/xb5b3bfufu/`. Kiểm nghiệm thu được chạy sau commit với `node /work/attach/primer/accept_check.mjs --tag XB5b3BFUFU --report docs/XB5b3_REPORT.md --spec /in/task.md --tests-timeout-sec 1200 --out /work/evidence/xb5b3bfufu/accept.json`; log/kết quả lưu `accept.log`/`accept.json`. Trạng thái PARTIAL phản ánh xung đột assertion; không tuyên bố các gate GO đã đạt.

STATUS: PARTIAL — đã lọc đúng và đánh dấu candidate; assertion BFU cũ đòi tập raw xung đột yêu cầu lọc mặc định.
