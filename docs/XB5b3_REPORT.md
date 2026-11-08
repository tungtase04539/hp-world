# XB5b3 — pass 4 kerb và pass 5 quán

Đã triển khai hai producer thuần, chưa activation, cùng toàn bộ bốn bộ quán. Focused test đạt 20/20; red trên BASE lỗi đúng vì thiếu pass objects. Trạng thái tổng thể PARTIAL vì gate brands không phân tích được historical KNOWLEDGE và selector còn hai lỗi đã tái hiện trên BASE. Công việc này không đóng các gate composition, activation, world budget hay Gate B.

BASE archive root: `e83298fd255f501b5209319e25566a49eb5a2338`; FACTS source tip: `e0509617455658afc03999eab206c68284b02186`. Commit red proof: `9c7c55e`; commit implementation: `4562259`; correction T0: `21ec3f5`. Repo hộp không có nhánh/lịch sử noibo của host. Primer được đọc trước khám phá mã; không cài dependency, không tải mạng, không subagent, không push.

Đầu vào `/work/attach/XB5b3-in/SHA256SUMS` đã kiểm 5/5 trước edits, `check.mjs requires` đạt 6/6 trên dispatch thật. Input SHA256:

| Tệp | SHA256 |
| --- | --- |
| COMMON.md | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |
| CONTRACTS.json | `d762fefae1a3542c5fac9a01762b697ee932ee44da10c13cd1c122072076f65f` |
| FACTS.json | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| XD3_SPEC.md | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| check.mjs | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |

Dispatch khác FACTS cũ ở KNOWLEDGE và generator do prerequisite XB5b1. Ba XD3 JSON giữ byte pins; mọi FACTS source ngoài phần KNOWLEDGE append của việc này giữ nguyên so với dispatch. Chi tiết trong `provenance.json` (snapshot trước append) và `audit-final.json` (candidate cuối) dưới `/work/evidence/xb5b3/`.

Đúng tám đường dẫn thay đổi: `js/gfx/street/kerb.js`, `seating.js`, `stalls.js`; `tests/gfx_xb5b3_contract.test.mjs`; fixture mới `tests/fixtures/gfx_xb5b3/scenes.mjs`; báo cáo này; `docs/gfx/XB5b3_API.md`; một section EOF `## XB5b3 (2026-11-08)` trong KNOWLEDGE. Fixture 2.382 byte, dưới 64 KiB. Không sửa renderer, registry, legacy, generated data, flags, asset, NPC hoặc file source ngoài allowlist.

Các mục acceptance và bằng chứng hành vi:

1. **ABI và ownership — PASS.** Exact callable objects `{id:4,name:'kerb',run}` và `{id:5,name:'seating',run}` chỉ tiêu thụ ABI XB5b1. Helper private không import producer của job song song. Mọi dù, kể cả extra của quán trà và canopy tích hợp của stall, thuộc pass 4 và common group identity; một group có tối đa một dù. Full-T3 occupancy không được nhả khi trim profile; chỉ finish gán seq bằng stable-ID sort. Focused cases 1, 3, 8, 9, 14 và 20; T0 không giữ cart/table tích hợp dưới bucket dù.
2. **Kerb và cart source coverage — PASS trong phạm vi dữ liệu/clearance.** Bin candidate pitch 60–90 m P/S/T; bollard 1,5 m; cart facts thưa ít nhất 40 m độc lập accepted placements; MARKET pitch 2,5–3,5 m. Tám cart/stall IDs và bốn umbrella IDs đều reachable trong fixture chọn bằng source RNG, không inject item choices. Các điểm park gate có tọa độ; corner từ evidence hoặc intersection của canonical road segments, không từ đầu đoạn cô lập. Scoped PARK rule dùng bay gần từng fact. Focused cases 5, 12, 15; danh sách IDs trong `XB5b3_COVERAGE` của TAP.
3. **Bốn quán, giờ và seat descriptors — PASS.** Exact offsets/repeats/pitch/extras, tea kit đặt trên table top +0,45 m; cafe hai hàng từ 3,5 m và quay ra street/water. Parent-times-child transform và đổi degrees một lần được kiểm độc lập. `seat.parentGroupId` dành cho consumer sau, không spawn/move NPC. Closed curve chỉ stack theo p=0,5 hoặc không có; thiếu hour bỏ scheduled pieces. Cart trong shop.spill dùng shop.hours: cùng seafood basin dùng dinner_late tại quán hải sản, morning_market tại sạp chợ. Replan bằng state mới, static bins/bollards không đổi seed. Focused cases 4, 6, 7, 16–19.
4. **Atomic footprint, profile và restrictions — PASS.** Reserve hoàn chỉnh theo declared footprint, repeats và mọi part/extras, giữ group khi trim và tính từng piece vào cell cap. Low stool/basin có body-band clearance; source wheels/handles/cards/14° tilt/canopy lift đều nằm trong bounds đã test từng geometry vertex. Tight sidewalk, non-shop door, pole, tree, pano, walk, carriageway, low canopy và canopy-only pano đều bị loại nguyên nhóm. Warehouse không dù; villa không có yard facts thì không invent quán; civic chỉ gate/giờ nguồn; không invent pagoda/calendar facts. T giữ lane theo COMMON, R giữ gap 0,8 m mỗi 10 m. Focused cases 8–14, 17–19.
5. **Determinism và legacy preservation — PASS.** Hai lần chạy, đảo bay/canonical-cell order và shard cùng cells qua 1/2/4 worker_threads cho cùng canonical plan hash; coordinator reduce raw proposals trên full-T3 state trước finish. Neighbour rules đọc canonical input. Không mutation caller; pass-1/2 stream có span/wires thật giữ nguyên; rerun idempotent. Focused cases 3, 14, 20. Hash mixed: `2d5514ee487a0ad4403ba8a6296b79aa36e8fc19e0dc8596cd257dcc5869588d`; MARKET: `a6d27eebed719db7d4a6cde587fede4f8a4187b7e67bcd6537a61777b6366992`.
6. **MARKET accounting — PASS.** Báo riêng free/target/candidate/geometry-admissible/admissible/placed/rejected/shortfall metres trên full-T3 trước trim. Không chặn walkway để đạt target. Focused case 13, `measurements.json` và compressed plans:

| Mẫu 180 m lúc 07h | Free | Target | Candidate | Admissible/placed | Rejected | Shortfall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sidewalk 8 m | 180 | 90 | 109,8 | 109,8 | 0 | 0 |
| Sidewalk 1,5 m | 180 | 90 | 109,8 | 0 | 109,8 | 90 |

PARK_EDGE chỉ cho cart trong dải kerb 0,7 m. Fruit/sugarcane nguồn vượt dải này nên candidate bị reject có reason, không dịch lấn lane hoặc spill. Hai ID vẫn reachable ở corner ngoài PARK_EDGE. Tree/corner facts qua `bay.evidence.anchors` và gate qua `side.parkGate` là consumer convention trên trường ABI sẵn có; chưa có world tree/gate adapter mới.

Lệnh và kết quả, tất cả Node dùng `NODE_OPTIONS=--max-old-space-size=1536`, timeout hữu hạn; một heavy process, tối đa ba workers đồng thời bên cạnh root:

| Command | Exit | Bằng chứng |
| --- | ---: | --- |
| `timeout 30s node /work/attach/XB5b3-in/check.mjs inputs` | 0 | `inputs-final.log`, 5/5 |
| `timeout 30s node /work/attach/XB5b3-in/check.mjs requires` | 0 | `requires-final.log`, 6/6 |
| BASE: `timeout 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5b3_contract.test.mjs` | 1 | `red-final-20.tap`: 1 pass/19 missing-pass failures, 0 skip/TODO |
| Candidate: cùng lệnh TAP | 0 | `green-final-20.tap`: 20/20, 0 skip/TODO |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b3_contract.test.mjs` | 0 | `green-exact-20.log`: 20/20, 0 skip/TODO |
| `timeout 120s node /work/attach/primer/test_select.mjs --base "$BASE" --json` | 0 | `selector-final-20.json`: full=false, 52/1192 |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 1 | `test-select-final-20.log` |
| `timeout 30s node /work/attach/XB5b3-in/check.mjs provides` | 0 | `provides-final.log`, 2/2 và behavioral import proof case 1 |
| `timeout 30s node /work/attach/XB5b3-in/check.mjs scope --base "$BASE"` | 0 | `scope-final.log`, append-only/allowlist/fixture size |
| `timeout 30s node /work/attach/XB5b3-in/check.mjs brands --base "$BASE"` | 1 | `brands-final.log`, inherited parser exception |
| `timeout 30s git diff --check` | 0 | `diff-check-final.log` |

```text
TEST_SELECT pass=394 fail=2 files=52 ms=440068 skip=17
```

Exit 1; chỉ hai failed files dưới đây, không có failure mới. Các skip là thiếu Git storage/asset, dữ liệu host hoặc công cụ môi trường của test kế thừa; không phải skip/TODO trong test mới.

Pristine `/work/base-red` là git-archive BASE chỉ thêm chính test mới và fixture nhỏ. Missing pass assertions là intended red; không dùng environment error làm red. Các lượt trung gian thất bại được giữ nguyên trong `green-attempt-*`; hai selector bị chủ động dừng exit 143 để sửa lịch cart và bucket T0 đã được ghi riêng, không tính làm gate cuối. Exact commands/exits trong `commands.txt`, `final-gates.tsv`; self-review trong `self_review.md`.

Hai selector failures đã chạy lại trên pristine BASE với index riêng chỉ trỏ BASE (`base-rerun.sh`, `base-inherited.tap`, exit 1; 3 pass/2 fail). `inherited-comparison.json` xác nhận tên và error details khớp hoàn toàn giữa BASE/candidate. Không sửa test kế thừa:

- `E10 every pinned Git, host or box input declares its environment contract`: cùng 11 input thiếu environment gate; không có fixture/code mới trong danh sách.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cùng lỗi `js/gfx/street/input.js -> js/gfx/kits/plan.js` của prerequisite.

Gate brands thất bại vì scanner hiện hành ném `KNOWLEDGE.md: Unterminated string at 2397377`. Chính hàm `scanBrandText` không đổi cũng lỗi cùng offset trên BASE và candidate; section append và bảy tệp khác không có hit mới, SVG/network/emoji guard đều sạch. Scanner SHA256 `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43`. `brand-audit-final.json` lưu từng kết quả; không thay scanner, historical KNOWLEDGE hay scan wrapper để né gate. Host cần sửa parser Markdown/census/allowlist trong owner scope rồi chạy lại.

Số đo thật của planning/source geometry (`timeout 300s node --import ./tests/net/register.mjs /work/evidence/xb5b3/measure.mjs`, exit 0): 13 trường hợp × 5 profile đều giữ nested subsets và caller immutability; max RSS 213.676 KiB. Source triangle sum được tính bằng unchanged buildItemGeometry từng ID và dispose ngay; đây là LOD0 source cost, không phải submitted/main/shadow/GPU counts.

| Mẫu T3 | Pieces | Groups | Seat descriptors | Source LOD0 tris | Plan JSON / gzip byte |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mixed 07h, hai sides 96 m | 69 | 13 | 44 | 4.606 | 80.418 / 6.341 |
| WATERFRONT 07h, hai sides 96 m | 86 | 14 | 56 | 5.706 | 97.321 / 7.112 |
| MARKET rộng 180 m | 90 | 64 | 0 | 6.768 | 84.687 / 6.263 |
| MARKET hẹp 180 m | 3 | 3 | 0 | 264 | 33.607 / 2.867 |
| ROADS_DT road 0, 12h | 14 | 9 | 0 | 656 | 295.774 / 37.338 |

MARKET rộng T1 giữ 90 pieces/6.768 source tris; T0 bỏ nguyên group stall/cart, kể cả dù tích hợp, còn 0 piece và không seating/clutter. Có red/green regression riêng trong `t0-regression-{red,green}.tap`. Cap tính piece, không set. Mẫu road 0 có 6 sides/95 frontages/124 bays từ RB/core plan, `complete=true` theo ABI nhưng diagnostics vẫn có 137 incompatible kits, cùng omissions events/park gates/claim facts; tree/corner/gate facts của mẫu đều 0. Không có seat được accept ở mẫu đường này vì full footprint/walk/carriage/building clearance; bốn layouts đã được chứng minh ở fixture, không gọi đó là world-wide coverage. Full plans gzip và raw diagnostics được lưu trong `plans/`.

Producer tạo 0 geometry/material/texture/canvas/program/warm registration, không timer/listener/collider/NPC. Private state/facts caches dùng WeakMap; catalogue bounds cache bị chặn bởi 67 IDs. Replan theo hour tạo state mới; consumer về sau chịu lifecycle renderer/NPC. `proposedGroups` lưu raw proposals phục vụ reduction nên CPU backing lớn hơn plan (mẫu road 0: 361.502 byte proposals); số này được công bố, không coi là GPU memory.

Diag: **N/A, pure inactive planning/data**, không đổi world rendering hoặc consumer; không chạy browser/GPU hay dùng loader stubs làm chứng nhận render. XB5b6/8 vẫn phải đo actual submitted/main/shadow/full-pipeline calls/tris/programs/textures/all-world-cell budgets, kiểm factory readiness/disposal, lower-profile policy và visibility tại source hours sau composition. XB5b9 phải precede composition; XB5b8 activation và LAST XB5b golden/handoff còn riêng. Real-GPU wire/flag-off T3+T1, colour/night appearance, combined gfx2=1 qua XB10b+XB2cH, 48×5 ON/OFF matrices, 4060+890M/phone và thiết bị di động theo COMMON với OLED Care off và owner review trong 24h đều deferredToGateB hoặc integration owner, **chưa chạy/không PASS**. Old reports chỉ là snapshots.

STATUS: PARTIAL: triển khai/red-green đạt; brands bị parser KNOWLEDGE kế thừa chặn và selector có hai failure kế thừa trên BASE.
