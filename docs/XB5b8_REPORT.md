# XB5b8BF — một vòng sửa, chưa đạt world budget

Đã sửa isolation/ABI, giữ static owner, chặn live placement/occupancy legacy và chứng minh global seq. World audit hoàn tất **509,42 s**, đủ **19.398 ô × 5 profile**, 335 ô active/profile, **0 missing rows**; exit 1 do **vi phạm thực**, không do timeout hay thiếu cost model. `?gfx2` mặc định vẫn OFF. Không đổi DRESSING_LIMITS, scanner, producer pass 1/2, asset hay pin lỗi kế thừa.

Snapshot đầu vào: `fb203ae7847a7e1bc201609ee9371984351db387` (một root commit; kiểm precondition bằng nội dung). Bằng chứng: `/work/evidence/xb5b8bf/`; API: `docs/gfx/XB5b8_API.md`. Commit import/ABI `40533e3`, core `63a6448`, **props+hook riêng `b59bf77`**, model bounds/fixtures `1ab24a3`, URL `.href` `4b0b6e7`. Không cài gói, dùng mạng, tác tử con hoặc push.

| Việc | Đỏ → kết quả / bằng chứng |
|---|---|
| 1. G4/I1 isolation |3 unknown imports làm 3.643 JS reachable → `import(new URL(literal, import.meta.url).href)`, 621 file, 0 unknown/missing/guard hỏng. `before/offgraph-explain.json`, `after/offgraph-explain.json`, `offgraph-summary.json`. G4a–e và I1 siblings đã chạy; xem kết quả dưới. render/decal_render chỉ đổi biểu thức import. |
| 2. ABI migration |7 assertion/replay lỗi ở base → registry 8 pass và projection dispatch 1/2. Callback normalization không gọi ngoài tape. `before/abi.tap`, `after/abi.tap` (56 pass/1 CPU-pin inherited), `dispatch-expectations.json`, `dispatch-stream.json`. Không sửa pin wires/meshes. |
| 3. Budget |920 measurement thiếu ở lượt B → mọi ô đều có cost/counts; 4 worker, cache legacy stream/wire profile và reuse state/cell cho 5 profile. `world-budget.json.gz`, `world-budget-summary.json`, `world-budget.run.json`. **FAIL thực**: atlas 229 rows, kitCalls 129, session2 calls 88, whole-street calls 50; wire clearance 87 point violations. |
| 4. Static owner |Probe trên base thất bại khi mesh bị thay; candidate giữ owner/mesh/geometry/material. Cảnh T0 static nonempty có 3 mesh, stationary 07→23 + date/wet refresh tạo **0 geometry/0 material**. `static-owner-red.log`, `static-owner-allocations.json`; timed parts chỉ thay khi nội dung đổi. |
| 5. Legacy |Snapshot coverage category/slot trước generator; private proposal giữ nguyên quyết định người/xe. Live commit bỏ covered rows/occupancy/obstacles/colliders; fallback buffers giữ dữ liệu phục hồi. 7 category tests và mixed-slot/abort tests đạt. Probe dùng **original props placement block** giữ hash người/xe/hydrant `a091d2ce…f8ebc1`, phục hồi đúng 12.345 collider. `legacy-placement-categories.json`, `legacy-world.json`. Hook 10 exact substitutions, SHA legacy vẫn `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`. |
| 6a. Seq |Main/shuffle/1/2/4 worker so cả 520 records gồm global seq; từng shard đối chiếu bảng full T3. Hash `8b2935f92855cc20c0ca27fad222d71bb682b9a4f5f7a287bcdab0462a522ef3`; `worker-hashes.json`. |
| 6b. Clearance |Sweep mọi active cell đủ 5 profile, actual transformed awning vertices LOD 0/1/2; pole feet và wire centreline world coordinates. Mái hiên đạt; **T2M wire fail**. `world-budget-summary.json` có minima, ID, point/cell; raw JSON giữ từng row/offender. |

Các test cũ được phép sửa (không xóa/skip):

| Tệp | Kỳ vọng cũ → mới |
|---|---|
| `tests/gfx_street_place.test.mjs` |PASSES `[1,2]` → `[1,2,3,4,5,6,7,8]`. |
| `tests/gfx_xb5b2_contract.test.mjs` |Regex registry `poles,wires` → tám actual pass objects đúng thứ tự. |
| `tests/gfx_xb5b6_contract.test.mjs` |Registry 2→8; hash/replay toàn plan → `{items(pass≤2),wires,colliders}`. 5 hash projection lưu trong evidence; optional base comparison dùng cùng projection. |
| `tests/gfx_xb5b9_contract.test.mjs` |Item hash chỉ pass1/2; whole-plan candidateHash và main/worker hash → cùng projection dispatch. Các hash old wires, old colliders và CPU source pin giữ nguyên. |

Node model gọi `dressingCosts` cho kit/legacy, topology xe thật, atlas first-fit bằng dimensions thật và sign bounds/LOD của composition; không khởi tạo GPU atlas. Decal dùng 6 material rows authored trong STREET_KIT và RGBA quad 2 tri/1 batch; T0/T1 policy-disabled. Đây là chi phí **cần có** cho nội dung, không phải draw calls đã render khi atlas readiness thất bại. T1/T0 fixture với 8 sign khớp actual renderer: 3 calls/66 tri và 1 call/16 tri (`node-renderer-cost-parity.json`). Live XD3 art publication không được chứng nhận.

| Profile | Max session2 calls / cap | Max street calls / cap | Max session2 submitted / cap | Max street submitted / cap | Required atlas pages / max |
|---|---:|---:|---:|---:|---:|
| T3 | 22/29 | 28/57 | 5130/420000 | 89564/900000 | 20/4 |
| T2 | 22/24 | 28/48 | 4524/280000 | 76786/600000 | 20/4 |
| T2M | 8/14 | 13/27 | 2642/126000 | 40866/270000 | 5/4 |
| T1 | 46/11 | 50/21 | 1804/70000 | 22680/150000 | 79/4 |
| T0 | 17/6 | 20/12 | 566/— | 36018/— | 16/4 |

Max calls, street triangles và atlas đều ở **-3:0**; max session2 triangles ở **-3:-2** (T0 ở -3:0). T0 không có street triangle share; full-world ceiling vẫn 400000. Shadow session2 maxima T3/T2/T2M/T1/T0 = 4040/3392/1328/0/0, báo riêng. Không clamp nội dung, bỏ cell hay nâng cap để nhận PASS.

Max kit calls/cell T3/T2/T2M/T1/T0 = **27/27/12/50/20**, so với trần **13** (`batch-maxima.json`); decal calls tối đa 1/1/1/0/0, trần 1. Đây là các batch do `dressingCosts` báo, gồm legacy kit.

Clearance minima: awning cloth **2,600099869 m** (cả 5 profile, cell -6:-2, `rb:183:-15633:-5027/e2/b0/awning`), pole foot **0 m** (cả 5). Wire body T3/T2 **2,650008055**, T2M **2,228092025**, T1/T0 **2,650075154 m**. T2M offender cell **-5:-1**, ID `113:1:-1/0/1~113:2:-1/0/1/strand/9`; resampling 10 segments khác mẫu 16 segments ở producer. Cross-wire minima T3/T2 **5,502109745**, T2M **5,504267271**, T1 **5,532616979**, T0 **5,522222243 m**; kiểm threshold 5,5 m hay 6 m theo carriage. Không đổi stream 1/2 để giấu lỗi.

Canonical Node input dùng rbData/rbGrid/core plan/terrain + original props prefix cho pole/span, hour 18; không bịa dynamic world claims/calendar/events. Golden 480 rows và full-world renderer metrics đều có `applicability: not-applicable` + reason trong schema 2 theo phép của BF; không silently drop, không coi là GPU PASS. Fixture omission vẫn required/fail-closed. CLI mutation caps 1600>800, omitted cells, omitted cost rows đều exit 1 (`budget-cli-mutation.json`, `budget-cli-omissions.json`).

Kiểm thử chọn lọc, không chạy toàn suite:

- Selector: `NODE_OPTIONS=--import=/work/repo/tests/v2/fixtures/nx07/wasm.mjs timeout 1800s node /work/attach/primer/test_select.mjs --base fb203ae7847a7e1bc201609ee9371984351db387 --run`; chọn 134/1227 tệp, `full=no`. Log `selector.log`, thông số và exit ở `selector.run.json`.
- `TEST_SELECT pass=1281 fail=4 files=134 ms=1489210 skip=25` — exit 1 chỉ do **4 lỗi kế thừa, 0 NEW failures**. Root/net 398 pass, v2 674 pass, Pages 68 pass, other 76 pass, server 65 pass; mọi nhóm ngoài root/net đều 0 fail. 25 skip theo điều kiện sẵn có về asset/input pins, Pillow và môi trường host, không phải PASS. Không thêm skip/TODO.
- Contract XB5b8 + hook riêng: `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs tests/gfx_street_hook.test.mjs` — **28/28**, 0 skip/TODO (`contract-final.tap`); selector kiểm lại cùng các assertion này.
- G4/I1 siblings riêng: 160 assertion đạt trước OOM của I1d_online; chạy lại I1d_online **5/5**, đủ **165 assertion đạt** (`isolation-i1.tap`, `i1d-online-retry.*`). Selector cuối kiểm lại G4a–e và các I1 bị ảnh hưởng.
- Bốn lỗi kế thừa giữ nguyên: E10 census (`tests/e10_hermetic_census.test.mjs`); XB2a isolation (`tests/gfx_xb2a_provides.test.mjs`, cạnh ao_geometry→dialects); XB5b5 pin wires (`tests/gfx_xb5b5_contract.test.mjs`); XB5b9 CPU mesh pin (`tests/gfx_xb5b9_contract.test.mjs`). Đối chiếu nội dung 19 nguồn/assertion với root snapshot đều không đổi (`inherited-failures.json`).

Lượt audit chạy chung với I1 bị OOM; raw logs `world-budget-oom.*` giữ riêng. I1d_online bị ảnh hưởng chạy lại riêng 5/5. Lượt trước bounds correction được dừng và giữ log; chỉ `world-budget.run.json` 509,42 s là số cuối. Budget và selector cuối chạy tuần tự; không dùng FPS/SwiftShader làm perf.

Selector đầu phát hiện direct literal imports làm XB3 static gate trượt; đã sửa bằng URL `.href` mà scanner I1 hỗ trợ. Lượt đó dừng sau nhóm root (397 pass/5 fail/3 skip), giữ `selector-before-href.*`; kết quả nghiệm thu lấy từ lượt selector cuối trên biểu thức đã sửa.

Lượt kế tiếp đạt root 398 pass/4 fail và G4a–e, rồi Node/V8 crash khi hủy Wasm trong I1d swap sau 10/12 test đạt; hai test còn lại chưa chạy (`selector-native-wasm.*`). Đây là lỗi `jit_page_->allocations_.erase(addr)` đã ghi trong KNOWLEDGE. Selector cuối dùng preload QA sẵn có `tests/v2/fixtures/nx07/wasm.mjs` để biên dịch Wasm tuần tự và giữ compiled code tới khi process thoát; không đổi production flags hay assertion.

Brands official vẫn lỗi kế thừa `KNOWLEDGE.md: Unterminated string at 2407439`. Supplemental gọi **scanBrandText nguyên bản** trên code đổi và đúng phần KNOWLEDGE mới: 0 new hits/0 forbidden, append-only (`brand-supplement.json`). Check inputs 6/6, requires 27/27, provides 4/4. Scope audit áp dụng allowlist BF mở rộng và chỉ extend existing XB5b8 section; không sửa check/scanner.

Không chụp ON-state GPU trong vòng này; golden matrix/glyph quality/GPU wire alias/OFF pixel parity thuộc XB5b/GateB. Cần owner sign atlas giải quyết residency/batching và owner wires sửa clearance T2M trước nghiệm thu; không có quyền đổi các chính sách/stream đó tại đây. Self review: `/work/evidence/xb5b8bf/self_review.md`.

STATUS: PARTIAL: audit đủ dữ liệu nhưng atlas/calls vượt giới hạn và wire clearance T2M trượt; giữ nguyên cap/stream, chưa đạt world-budget exit0.
