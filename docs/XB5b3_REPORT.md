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
