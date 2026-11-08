# XB5b2 — Pass 3 facade placement

Ngày 2026-11-08. Deliverable là producer pass 3 bất hoạt: biển hiệu generic, sáu mái hiên và kit tầng trên từ wall/bay canonical XB5b1. `facadePass` được import và chạy thật trong kiểm thử; registry vẫn chỉ có pass 1/2. Không làm renderer/atlas, D8 player plate, activation hoặc thay đổi game/world.

## Base và provenance

- Archive BASE (`git rev-list --max-parents=0 HEAD`): `e63523b6c4b607c161e289c1449f589f40a1ff9c`; archive không có nhánh/history `noibo`.
- FACTS inspected tip: `e0509617455658afc03999eab206c68284b02186`. BASE là dispatch snapshot đã chứa ABI XB5b1; kiểm REQUIRES thực trên BASE trước chỉnh sửa, 7/7.
- Đã đọc primer trước khám phá mã, cùng COMMON/XD3_SPEC/FACTS/CONTRACTS và luật repo. SHA256SUMS 5/5 và checker inputs 5/5 đạt trước edit: `sha256sums.log`, `inputs-base.log`, `requires-base.log` trong `/work/evidence/xb5b2/`.
- `provenance.json` đối chiếu mọi FACTS source với BASE và candidate: chỉ KNOWLEDGE/generator của BASE đã khác FACTS do dependency XB5b1; XB5b2 không sửa generator. Ba JSON source, generated runtime data, pass1/2, scanner và toàn bộ source ngoài allowlist giữ byte BASE. KNOWLEDGE chỉ append một section tại EOF.

| Nguồn bất biến | SHA-256 |
|---|---|
| `content/gfx/street_kit.json` | `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d` |
| `content/gfx/street_rules.json` | `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7` |
| `content/gfx/sign_system.json` | `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b` |
| `js/gfx/street/street_data.js` | `802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693` |
| `tools/ci_brand_grep.mjs` | `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43` |

Input attachment pins kiểm trực tiếp trước edit:

| Input | SHA-256 |
|---|---|
| `COMMON.md` | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |
| `CONTRACTS.json` | `1e1162b57b993bd2be71de7983eb6ec270ca5afe52b4279201fbc2ed1389d996` |
| `FACTS.json` | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| `XD3_SPEC.md` | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| `check.mjs` | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |

## Files và hành vi

Final allowlist diff gồm chín tệp: `js/gfx/street/{facade,signs,awnings}.js`, `tests/gfx_xb5b2_contract.test.mjs`, `tests/fixtures/gfx_xb5b2/{frontages,threads}.mjs`, `docs/XB5b2_REPORT.md`, `docs/gfx/XB5b2_API.md`, `KNOWLEDGE.md`. Fixture tự viết, regular files, dưới 64 KiB; không thêm asset/dependency hoặc sửa test/pin cũ. API và schema đầy đủ ở `docs/gfx/XB5b2_API.md`.

1. **Implement pass 3:** export frozen `{id:3,name:'facade',run(state)}`. Dùng canonical choices/descriptor upstream và RNG keyed stable bay/anchor. Source presence, frame/substrate/age/palette/word joins và neighbour rules được giữ. Residential/gated/market không biển đúng sign=0; MARKET tarp .5. French arch, villa/warehouse/civic gate, waterfront/PARK_EDGE, LANDMARK multipliers và pagoda exclusions được kiểm. Không tạo lịch, nhà, upper slot hoặc cart thay thế khi thiếu fact.
2. **Sign ownership và giờ:** descriptor frozen đúng 15 trường COMMON; word primary/secondary là authored joins, banner là explicit event word nguyên văn, spacing >=40 m cả qua cell boundary. Blade có pose vuông góc thật. `replacementId` liên kết face với ownership `ready:false`; chỉ factory downstream được xác nhận readiness rồi XB5b8 mới ẩn đúng legacy ID. Cart/kiosk face dùng actual owner cùng bay, pose/scale và face authored, cùng atomic group của owner để trim theo profile không để face mồ côi; thiếu owner được diagnostic. Closed/unknown clock bỏ floor signs và scheduled banner/flag; biển cố định còn đó, night lit chỉ theo nguồn.
3. **Mái hiên và upper kit:** cả sáu type reach được từ source weights. Width/depth thành scale thật; Y/Z proportional giữ tilt, bounds tính sag. Tarp tách hai grounded supports trong group atomic. Upper AC/laundry/plants/cage thử đúng .35/.25/.30/.06 × family ở real slot; holiday flag cần event + flag anchor; tank cần roof anchor. Chẩn đoán anchor/floor/pose/host/event/space thiếu hoặc sai.
4. **Proof:** wide/tight có footprint wall, real bay/door/upper facts, source-seeded; thêm ROADS_DT/RB road 0 và roads 3/4 chạy production adapter. Kiểm actual vertices từ `buildItemGeometry` read-only sau instance scale/pose, mặt tiền xoay/nền dốc, clearance, caps, serializable/frozen output, caller/source không bị mutation. Dense một cell cắt đúng cap 554/554/500/250/0. Runtime không import renderer/atlas/producer sibling.
5. **Determinism:** main, cell order đảo, và 1/2/4 worker_threads cho complete canonical plan hash như nhau. Worker giữ full input/choices, chỉ shard `state.bays`; gộp tất cả proposals trước global reserve/finish. `seq` chỉ do finish sort stable ID. Full-T3 blocker giữ khi trim; lower profiles là ID/transform subsets.

## Red/green và TEST_SELECT

Commit đỏ `a9634d3` tạo test trước implementation. Final test/fixtures cũng được chép riêng vào pristine `git archive BASE` tại `/work/base-red`; không chép candidate modules. `red-fixture-copy.json` ghi hash chính xác và xác nhận facade.js vắng mặt.

```sh
# cwd=/work/base-red; NODE_OPTIONS=--max-old-space-size=1536
timeout 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5b2_contract.test.mjs
```

Exit 1 có chủ đích, TAP `Missing facadePass: the dispatch base has no pass-3 producer`, 0 pass/1 fail/0 skip/0 TODO (`red-final.log/json`). Không lấy environment error làm đỏ.

```sh
# cwd=/work/repo; cùng NODE_OPTIONS, affinity 0–3
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b2_contract.test.mjs
timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b1_contract.test.mjs
```

Green candidate cuối: **20 pass, 0 fail, 0 skip, 0 TODO**, exit 0, 23,006 s (`green-owner-final.log/json`), gồm owner/face atomic trim trên cả năm profile. Upstream ABI test bổ sung: **10 pass, 0 fail, 0 skip, 0 TODO**, exit 0 (`xb5b1-abi.log/json`); selector không tự chọn tệp này. Max RSS lượt contract cuối 733.736 KiB, trong giới hạn; thời gian là Node test, không phải FPS/GPU.

Selector đã preflight JSON `full:false`; không chạy full suite/fallback. Lượt đầu 59 files: `TEST_SELECT pass=420 fail=2 files=59 ms=349429 skip=24` (exit 1, `selector-candidate.log/json`). Hai failure được tái hiện nguyên tên/nguyên nhân trên archive BASE với Git object/index tách riêng (`inherited-base-git.log/json`, exit 1, 3 pass/2 fail):

- `E10 every pinned Git, host or box input declares its environment contract`: 11 input cũ thiếu env gate, cùng danh sách ở BASE và candidate.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cạnh cũ `js/gfx/street/input.js -> js/gfx/kits/plan.js`.

Không sửa hai failure ngoài scope. Attempt baseline không có Git context (`inherited-base.log`) được giữ để audit, không dùng làm inherited comparison. Final preflight chọn 55/1192 files, `full:false` (`selector-plan-owner.json`), sau đó chạy đúng lệnh:

```sh
timeout 1200s node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run
```

```text
TEST_SELECT pass=427 fail=2 files=55 ms=379616 skip=18
```

Exit 1 (`selector-owner-final.log/json`), 0 failure mới; hai failure vẫn đúng tên/nguyên nhân BASE. 18 skip là môi trường/host inputs trong tests cũ; test mới không skip/TODO. Không chạy full suite. Peak RSS selector 1.302.980 KiB, toàn bộ lệnh có timeout và affinity 0–3.

## Số đo placement, clearance và lifecycle

`measure-final2.log/json` ghi exact command/exit 0 trên implementation cuối; `measurements.json` giữ raw kết quả/hash/profile/cost, kind counts và source pins gồm ba module mới. Đo bằng unmodified kit geometry LOD0, không dùng `tris_lod0` ước lượng. Số triangle kit chưa gồm sign frame factory; sign face tối thiểu hai tam giác ghi cột riêng.

| Fixture T3 | Bays | Biển | Main awning / supports | Upper | Actual kit tris / vertices | Face tris | Serialized toàn plan bytes |
|---|---:|---:|---:|---:|---:|---:|---:|
| Wide, sidewalk 6 m | 144 | 135 | 115 / 16 | 115 | 7.034 / 21.102 | 270 | 814.431 |
| Tight, sidewalk 2,2 m | 144 | 114 | 78 / 4 | 116 | 5.410 / 16.230 | 228 | 748.763 |
| ROADS_DT road 0 / RB | 124 | 91 | 50 / 6 | 0 | 2.330 / 6.990 | 182 | 493.223 |
| Explicit banner event | 120 | 9 | 25 / 0 | 122 | 3.610 / 10.830 | 18 | 467.919 |

Width/depth dùng actual scale, body/canopy envelopes cùng transform được reserve. Wide/tight actual awning part clearance thấp nhất 2,60001978/2,60001985 m; support root error <4,72e−8 m. Test độc lập kiểm vertices trên nền dốc và yaw .61 rad. Private occupancy loại geometry xung đột, walk lane, door 1,2 m, pano 3 m, carriageway body band và obstacle; colliders mới luôn 0. Caps cắt nguyên group, giữ full blockers và stable transforms. Literal `all`/baked/planes được giữ làm policy, không đặt cap tự chế.

RB road 0 thực có 95 frontages/124 bays; missing upper anchors 124, roof anchors 95, cart hosts 4 được diagnostic. Không có upper/roof slot thật thì không sinh kit tầng trên/tank tại đó. Supplied real slots chứng minh categories/rates reach được. Cart/kiosk test có actual owner; registry numeric 3 trước 4 chưa cung cấp owner tương lai, nên composer phải bind với host thật và kiểm coverage tại integration, không được coi lượt này đã đóng gate đó.

| Scenario | Main/shuffle/1/2/4 worker cùng SHA-256 |
|---|---|
| Wide | `9e95a31b2249be4c2f808ff94a87ad066f7860c1f5f9d98e262461bd91b0b086` |
| Tight | `02f69e01173eb690d07ad04368bf44735b7dd4cfd5714e05d9cd3f02864ea349` |
| RB road 0 | `77fe235e4739f9ea521bbfa5c129c51e386201a7708b9c375e03d61ff4176f77` |
| Banner qua biên cell | `59c1690c5ee886b4311da64122fc028e8c3d5b4da7ce28070713a14e6f776e2e` |

Đây là producer dữ liệu bất hoạt; cache envelope bounded theo source kit, WeakMap theo state, không canvas/texture/material/GL lease, collider hoặc worker nền để dispose. Geometry chỉ được tạo trong test/measurement và dispose tại đó. Serialized bytes là payload CPU, không phải GPU resident memory. Actual submitted/shadow/main calls, full-pipeline triangles, texture/font/warm/context-loss budgets chưa được đo hoặc chứng nhận; XB5b6/7/8 phải đo sau composition.

## Gate box và handoff

Mọi lệnh dưới chạy từ repo, `NODE_OPTIONS=--max-old-space-size=1536`; wrapper `/work/evidence/xb5b2/run.py` lưu exact command, exit, thời gian/RSS vào từng cặp `.log/.json`.

| Lệnh | Exit / kết quả | Evidence prefix |
|---|---|---|
| `timeout 30s node /work/attach/XB5b2-in/check.mjs inputs` | 0; 5/5 | `inputs-final` |
| `timeout 30s node /work/attach/XB5b2-in/check.mjs requires` | 0; 7/7 | `requires-final` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b2_contract.test.mjs` | 0; 20/20 | `green-owner-final` |
| Selector `--json` rồi `timeout 1200s … --run` như trên | 0 preflight; 1 run, hai inherited | `selector-preflight-owner`, `selector-plan-owner.json`, `selector-owner-final` |
| `timeout 30s node /work/attach/XB5b2-in/check.mjs provides` | 0; 1/1 + imported behavioral proof | `provides-final` |
| `timeout 30s node /work/attach/XB5b2-in/check.mjs scope --base e63523b6c4b607c161e289c1449f589f40a1ff9c` | 0; 9/9 | `scope-final-docs` |
| `timeout 30s node /work/attach/XB5b2-in/check.mjs brands --base e63523b6c4b607c161e289c1449f589f40a1ff9c` | **1; historical Markdown lexer error** | `brands-final-docs` |
| `timeout 30s git diff --check` | 0 | `diffcheck-final-docs` |

**Brands gate chưa đạt:** nguyên bản `scanBrandText` dùng lexer JavaScript cho cả Markdown và ném `KNOWLEDGE.md: Unterminated string at 2397377`. Quét chính bytes BASE bằng cùng scanner có cùng lỗi/vị trí. KNOWLEDGE chỉ được append; scanner/allowlist và prefix cũ ngoài quyền sửa. `brand-audit.json`, `brands-audit-fixed.log/json` chứng minh tệp mới + riêng phần append có 0 hit, ba runtime modules không có construct SVG text/network/emoji cấm; đây là audit phụ, không thay thế/đổi exit của checker bắt buộc. Vì thế tổng trạng thái PARTIAL, dù implementation/pass-3 behavioral proof đạt.

Scope audit ghi 9 regular files, fixture 4.516 bytes và old KNOWLEDGE SHA/prefix-preserved (`scope-audit.json`). Full diff stat và self-review được lưu cùng evidence. Không có cài gói, assets mới, source-tree attachment, subagent, push/deploy hoặc lịch giả. Commits: `a9634d3` red proof; `b65535b` implementation; `10d320e` atomic owner/face trim. Báo cáo/API/KNOWLEDGE được commit riêng bằng subject tiếng Việt và co-author yêu cầu.

Sau docs commit `14a795c`, cây sạch và đã chạy `timeout 1280s node /work/attach/primer/accept_check.mjs --tag XB5b2 --spec /in/task.md --report docs/XB5b2_REPORT.md --tests-timeout-sec 1200 --out /work/evidence/xb5b2/accept.json`: exit 0, `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-` (`accept-final.log/json`, `accept.json`). Với report PARTIAL, checker chỉ kiểm bookkeeping và không chạy lại selector/Provides; các gate đó có bằng chứng riêng ở trên. Kết quả này không phải brands PASS hoặc GO. Sau cập nhật kết quả báo cáo, commit và chạy lại cùng command để ghi final clean state.

Diag **N/A — pure inactive planning/data**: không đổi runtime import graph/registry/world, không tạo mesh trong game. Không dùng browser/SwiftShader làm bằng chứng GPU. Final XB5b giữ raster glyph proof Ể/Ộ/Ỗ/Ữ, 9 frames/52 shop types, golden visibility và OFF/ON capture matrix. XB5b8 giữ real-world caps/coverage/legacy readiness. Sau XB5b9 cần composition so stream pass1/2 trên dispatch mới.

GPU frame/VRAM/colour, wire alias/off identity T3+T1, ma trận thiết bị di động/4060/890M theo COMMON và owner review là `deferredToGateB`, **chưa PASS**. Tệp self-review bắt buộc ở `/work/evidence/xb5b2/self_review.md` đối chiếu từng acceptance với command/exit/evidence.

STATUS: PARTIAL: pass 3 và red/green đạt; checker brands bị historical KNOWLEDGE lexer error kế thừa, selector còn 2 inherited failures ngoài scope.
