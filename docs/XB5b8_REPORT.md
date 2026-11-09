# XB5b8 — kích hoạt street passes, coverage và ngân sách toàn thế giới

Candidate này hoàn thành registry/adapter và các kiểm tra Node, nhưng **chưa đủ
điều kiện nhận activation toàn phần**. Budget world vẫn fail closed; legacy
coverage còn chạy sau placement và renderer thật thiếu XD3 decal art. Các báo
cáo upstream được dùng làm bối cảnh, không được tính là gate đã đạt.

## Đầu vào và phạm vi

Root archive `BASE=22cb354b9621df31da0ff73536f91e178e238d60`; FACTS host tip
`e0509617455658afc03999eab206c68284b02186`. Không có nhánh/history noibo trong
hộp. Trước khi sửa, `SHA256SUMS` được kiểm 6/6 và REQUIRES 27/27
(`sha256.log`, `inputs.log`, `requires-base.log`). Candidate kiểm lại inputs
6/6, REQUIRES 27/27 và Provides 4/4, đều exit 0. FACTS mô tả tree trước split;
pass1/2 được so với dispatch sau XB5b9, không dùng wire pin cũ của FACTS làm
baseline mới.

15 tệp thay đổi, đều trong allowlist:

- `js/gfx/street/place.js`, `js/gfx/street/index.js`;
- `js/props.js`, `js/shopsign_atlas.js`;
- `tools/gfx/street_budget.mjs`;
- `tests/gfx_xb5b8_contract.test.mjs`, `tests/gfx_street_hook.test.mjs`;
- năm fixture mới `captured.mjs`, `dispatch.mjs`, `integration.mjs`,
  `off_three.mjs`, `worker.mjs` dưới `tests/fixtures/gfx_xb5b8/`;
- `docs/XB5b8_REPORT.md`, `docs/gfx/XB5b8_API.md`, một mục EOF trong KNOWLEDGE.

Fixture mới tổng 6.089 byte, nhỏ hơn 64 KiB. `source-manifest.json` ghim hash
candidate và xác nhận 89 tệp liên quan được bảo vệ giữ nguyên byte, gồm
producers/render/cull/rules, source JSON, budgets, flags, scanner và golden
source. Không thêm asset, attachment, dependency, symlink, secret hoặc sửa
main/world/generated data. `props.js`/hook đã ở commit riêng `a420892`; red test
ở `09cef31`; implementation ở `19cdd37`. Original unhooked props SHA vẫn là
`22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`.

## 1. Complete pipeline — PARTIAL

`PASSES` chứa đúng tám object imported, frozen, thứ tự `[1..8]`; assertion so với
`STREET_PASS_IDS` thật. Planner dùng `createDressingState` và
`finishStreetDecalPlan` (gọi `finishDressingPlan`, trim cha trước/join decal sau),
rồi phục hồi order/seq/item/wire của legacy boundary. Các pass3–8 đều có output
dương trên fixture tích hợp gồm các producer scene thực của dispatch; điều này
không chứng minh mọi category có mặt tại mọi vị trí thực trong world.

`adaptInput` gọi prepareStreetInput/prepareParkedInput, dùng footprints/RB/core
plan, surfaceY, evidence và frontage thật, giữ callbacks riêng cho pass1/2.
QA/API cũ được giữ, chỉ gán `__hp.gfx.street`; thêm readiness, passIds/passCounts,
frame/asset/resource metrics. Renderer import và GPU work bắt đầu ở enabled
path khi có renderer. Thiếu clock lúc boot không bịa giờ; late dayNight.t mở
scheduled seating, real weather/date/event facts refresh ngay cả camera đứng.

Test so byte với body dispatch độc lập được ghim SHA, qua cả năm profile;
recorded real streets giữ số wire T3/T2/T2M/T1/T0 = 93/87/71/48/36, items,
coordinates, IDs, order/seq và colliders bằng nhau. Hash canonical stream main,
shuffled cell emission và 1/2/4-worker là
`b3a926a51a17e37f0b8b44480fa9740a49714aa6c20835440299b129f67eafb6`.
Mỗi worker dựng cùng full canonical plan rồi chia **emission**, không phải proof
chia planner theo mọi cell boundary. Hai real-cell windows `0:0`, `-1:-1` được
so với canonical context ở `context-proof.log`; snapshot finalization so đủ năm
profile ở `snapshot-proof.log`. Không khái quát hai ô thành toàn thế giới.

Test còn kiểm finite JSON, nested profile subsets, actual caps, parent/row joins,
no caller mutation, transformed clearance/carriageway và canopy, stationary
hour/date/weather, holiday/mobile faces và late runtime owners. Fact key không
đổi thì không replan/rebuild. Permanent facade IDs/poses/scale giữ nguyên qua
refresh đã kiểm. Tuy nhiên thay geometry key hiện dựng lại **cả visual owner**,
bao gồm resource tĩnh; chưa đáp ứng đầy đủ yêu cầu retain static resources.
Không có chứng nhận WebGL restore/warm/program/resource trên runtime ON.

Full actual producer readiness reject vì thiếu XD3 decal catalogue/art, đúng
fail-closed contract. Test dùng renderer/library/font doubles chỉ chứng minh
lifecycle và failure, không thay thế art hay browser readiness thật. Không
remap sang XD5 và không bỏ category bắt buộc để làm xanh.

## 2. Owned legacy coverage — PARTIAL

Coverage category/3m-slot chỉ được công bố sau ready + successful view update.
Legacy bike/stall masks và colliders khớp slot được retire; lỗi readiness/view,
context loss/dispose phục hồi. Regression mới tái hiện collider bị
`props.inst` loại ở final support emission: coverage giờ chỉ nhận circle chưa
bị thay đổi và chỉ phục hồi detached coordinates do chính nó sở hữu, nên không
làm sống lại invisible blocker. Red bổ sung ở `collider-red.log`, green ở
`integration-complete-final.log`.

`shopsign_atlas` có returned `setStreetCoverage(predicateOrNull)`, dùng per-ID
ready path sẵn có. Null giữ old behavior, zero allocation mới; predicate chỉ ẩn
ID matched và null phục hồi. Test kiểm không tạo thêm atlas/canvas/texture,
không hide whole mesh. Catalogue/anchors/XB2/G8 faces không sửa. Production join
chỉ dùng `legacyIds` supplied bởi upstream sign-face anchors; nơi không có ID
join, coverage giữ legacy và có thể rỗng. Không tự suy ID từ bay. Chưa có chứng
minh overlap baked facade sign trên runtime ON.

**Yêu cầu suppress placement chưa đạt.** `buildProps` vẫn tạo legacy arrays và
colliders trước async renderer readiness; GS hiện bind cull masks/collider
records sau placement. Không thể tính visibility masking là pre-placement
suppression. Test không chứng minh bỏ toàn bộ legacy generation hay nguyên
trạng people anchors trong mọi production join. Người/market NPC, cars, moving
actors, hydrants, cabinets, lamps và pools nằm ngoài category map. Hook extension
chỉ là exact reversible GS substitutions; hook test giữ pin gốc, exit 0 (1/1).

## 3. Whole-world Node budget — FAIL CLOSED, chưa đạt exit 0

Callable `checkStreetBudget` và CLI mặc định cover đủ năm profile, real
WORLD_BOUNDS với mọi ô 300m. Input dùng rbData/rbGrid/core plan tương thích:
44.056 RB buildings / 44.056 plan rows, 2.556 sides, 9.098 frontages, 11.982 bays.
Placement input giữ bán kính legacy mặc định1.600m như buildProps; grid kiểm
bao toàn WORLD_BOUNDS, các ô ngoài miền placement được ghi empty.
Worker giữ canonical callback/choices/parents, chỉ giới hạn ownership; tối đa
ba worker + coordinator, từng plan được release sau đo. Không dựng thành phố
mesh hoặc mở browser trong budget tool.

Lệnh chính và JSON bàn giao:

```sh
NODE_OPTIONS=--max-old-space-size=1536 timeout 1200s node tools/gfx/street_budget.mjs --profile all --json > /work/evidence/xb5b8/world-budget.json
```

Kết quả final trên source chốt: exit 1, 131,798 s;
19.504/19.504 cells, 19.348 empty, 156 active × 5 = 780 plans,
240 golden rows, 5.993 failures. Command/exit/thời gian được ghi ở
`commands.jsonl` và self-review. Không có giá trị thiếu nào được thay bằng zero.
`dressingCosts` thật đo được 335/780 cell/profile rows; 445 rows thiếu model
atlas/card/decal đã ready. Các golden rows hiện là **missing measurements**,
chưa gọi được mô hình full-view cho mỗi golden source camera. Đó là thiếu chức
năng/gate thực tế, không phải world certificate.

Các row có cost là kit-only local subsets. Maxima đo được một phần, không phải
worst full camera/whole world:

| Profile | Ô có submitted cao nhất trong phần đo được | Session2 calls | Active/submitted tris | Shadow submitted |
| --- | --- | ---: | ---: | ---: |
| T3 | `0:-6` | 1 | 280 / 280 | 0 |
| T2 | `-1:-4` | 1 | 196 / 196 | 0 |
| T2M | `-1:-4` | 1 | 56 / 56 | 0 |
| T1 | `0:-4` | 1 | 2 / 2 | 0 |
| T0 | `-1:-4` | 0 | 0 / 0 | 0 |

Mỗi profile có 67 ô đo được/89 ô thiếu cost. Worst IDs nằm trong JSON đầy đủ và
`partial-costs.json`. Shadow 0 ở đây chỉ do offline view đặt shadowPasses=0,
không phải phép đo shadow của full pipeline. T0 luôn
`triangles=null`, `trianglesStreetTotal=null`; whole-world ceiling là400.000.
Calls session2 29/24/14/11/6, whole street57/48/27/21/12 và triangles
420k/280k/126k/70k/null, street900k/600k/270k/150k/null derive từ imports.

Missing source includes runtime pole/spans, SL market/clearance occupancy,
ready atlas/card/decal model, correlated world samples và full-view/golden
model. Required world rows callsTotal/callsMain/trisTotal/gfx2TexMiB/
programsOverBase và positive n được gate qua budget.js. Local costs không được
cộng percentile độc lập hoặc coi như correlated world sample.

Fixture chứng minh gate hai chiều: complete measured fixture exit 0; caps×2
actual240 với unchanged limit120 exit 1; cost calls actual22/limit11, missing
submitted/per-pass rows, missing/duplicate batch rows, omitted cells và n=0 đều
fail. Limits batch giữ13kit +2bike +1decal. Fixture scope được gắn nhãn rõ,
không chứng nhận real world. Yêu cầu **real-world CLI exit0 chưa đạt**.

## 4. Red/green, selector và regression

Red test được viết/commit trước implementation, chỉ copy test mới vào pristine
`git archive BASE` tại `/work/base-red`. `base-red.tap` exit1,0pass/2fail,
0skip/TODO, đúng registry `[1,2]` và budget callable absent. Không dùng lỗi môi
trường làm proof đỏ.

Green cuối đúng command checklist: `timeout 900s node --import
./tests/net/register.mjs --test --test-concurrency=1
tests/gfx_xb5b8_contract.test.mjs`, exit0,19pass/0fail/0skip/TODO
(`integration-exact-final.log`,29,188s). TAP bổ sung ở
`integration-complete-final.log` cũng19/19,0skip/TODO.
Provides được import/call và schema/data được assert, cùng check.mjs4/4.
Hook1/1; waterbfs5/5, exit0. Syntax và diff checks exit0.

Selector preflight `full=false`,138/1227 files,15changed, không gọi full-suite
fallback. Lượt cuối trên source chốt (exit1,742,124s):
`TEST_SELECT pass=1179 fail=18 files=138 ms=740980 skip=35`.
Đây là selector FAIL; exact log ở `selector-run.log` và tên so BASE ở
`failure-comparison.json`.
Browser-reservation environment chặn mọi phiên browser ngoài diag; vì vậy G9
browser failures/skips là ENV, không phải browser PASS. Lượt so BASE cùng13file
failure dùng cùng ENV và external bare Git:108pass/6fail/0skip/TODO,
exit1,97,204s (`selector-base-failures.tap`). So **đúng tên**:

| Failure | BASE cùng tên | Candidate |
| --- | --- | --- |
| E10 every pinned Git, host or box input declares its environment contract | FAIL | FAIL; cùng11violation |
| XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist | FAIL | FAIL |
| immutable authored provenance, pass1/2 bytes, source words and no caller mutation | FAIL | FAIL; wire pin trước XB5b9 |
| CPU fixed-state alias and coverage both pass at the same source camera | FAIL | FAIL; protected meshes/cull SHA cũ |
| Hai G9FU/G9 real Chromium Fleet phone cases | FAIL ENV | FAIL ENV; browser chỉ dành diag |
| profile sets only trim; every kept item has identical transform and order | PASS | NEW FAIL; registry expected[1,2] |
| XB5b2 imported facadePass is callable, behavioural and registry remains inert | PASS | NEW FAIL; source regex inert |
| real producer composition refuses absent XD3 decal art, preserves all required categories and inert registry | PASS | NEW FAIL; registry expected[1,2] |
| measured post-XB5b9 real span fixture stays byte-identical across all profiles and repeated runs | PASS | NEW FAIL; sparse captured callback/full-plan pin |
| recorded real streets retain every existing ID, pose, item and seeded stream | PASS | NEW FAIL; sparse crossSection callback |
| real class strands, overlay ranges, weak caps and nested IDs use authored data | PASS | NEW FAIL; same callback boundary |
| same seeded real input is deterministic with 1, 2 and 4 workers | PASS | NEW FAIL; same callback boundary |
| G4a/G4B/G4C/G4D/G4E I1 incoming edges stay behind verified off graph | PASS | FIVE NEW FAIL; immutable computed imports |

Các test cũ yêu cầu registry inert hoặc hash toàn plan trước activation xung đột
Provides/task. Recorded pass1/2 fixture không chứa các surface/crossSection
queries mới của prepareStreetInput; test mới tách preparedInput/legacyInput và
chứng minh stream độc lập. Năm offGraph failure mới do kết nối lazy renderer làm
scanner bất biến gặp `import(new URL(...))` trong render/decal_render; scanner
fail closed kéo toàn bộ JS vào offGraph. Không bọc/giấu import để làm scanner
xanh, không sửa test/pin/scanner ngoài allowlist. **12 failure mới chưa giải
quyết**, nên selector là FAIL và candidate không GO.

## Box/browser, brand và giới hạn quy trình

Diag nguyên bản chạy software/lite, owned static server port18279 đóng trong
finally; external launcher adapter chỉ dùng Chromium156/SwiftShader,640×360,
no-sandbox và block service worker. Game vào scene Nhà hát lớn, tier1, traffic
invariants0, diag không báo JS error; ảnh `diag.png` đã xem. `diag-browser.json`
xác nhận street OFF. Không có riêng request/GLB error collection hoặc ảnh ON.
Diag exit1 do BASE thiếu committed `audit/herokit_keep_v1.json`. Lệnh đầu khi
chưa có server đã lỗi ERR_CONNECTION_REFUSED rồi mới chạy owned lần sau; đó là
retry ngoài quy tắc once, không che giấu. Không mở thêm browser/matrix.

Đã có brief heavy-process overlap khi chạy named tests/budget trong lúc selector
đang chạy. Lượt budget thừa được dừng sau21,253s và không dùng làm evidence;
lượt final exact chạy tuần tự. Các attempt cũ bị dừng/timeout được giữ trong
commands.jsonl. Không dùng số CPU timing/FPS/draw-call trong hộp làm perf
certificate. Tuân thủ không cài gói, không subagent, không network/push/deploy.

`check.mjs scope` exit0. KNOWLEDGE giữ prefix nguyên byte, đúng một
`## XB5b8 (2026-11-08)` ở EOF. Official `check.mjs brands` exit1 vì scanner
nguyên trạng báo `KNOWLEDGE.md: Unterminated string at2407439`; tái hiện giống
hệt với BASE. Scanner không sửa. `brand-supplement.json` dùng đúng
scanBrandText/allowlist, so old hits và SVG/network/emoji guard cho source mới,
riêng đoạn KNOWLEDGE nối thêm:0newhits/0forbidden. Đây là supplemental PASS,
**không thay official brand FAIL**. Source manifest ghi hash scanner nguyên vẹn.

## Commands và evidence

Mọi evidence nằm tại `/work/evidence/xb5b8/`; `commands.jsonl` giữ command/exit/
thời gian cho long runs. Exact final checklist, scope/stat, source manifest và
bảng từng acceptance nằm trong `self_review.md`.

- Pins/contracts: `base.txt`, `sha256.log`, `inputs.log`, `requires-base.log`,
  `check-inputs-final.log`, `check-requires-final.log`, `check-provides-final.log`.
- Red/green: `base-red.tap`, `integration-exact-final.log`,
  `integration-complete-final.log`, `hook-final.log`,
  `collider-red.log`, `batch-cost-red.log`.
- World: `world-budget.json`, `world-budget-final.log`, `partial-costs.json`.
- Regression: `selector-final4.json`, `selector-run.log`,
  `selector-base-failures.tap`.
- Lifecycle/clearance: test TAP, `context-proof.log`, `snapshot-proof.log`.
- Browser/water: `diag.log`, `diag-owned.log`, `diag-browser.json`, `diag.png`,
  `waterbfs.log`.
- Integrity: `source-manifest.json`, `source-verification.log`,
  `brand-supplement.json`, `check-brands-final.log`, `check-scope-final.log`.

## Handoff trước GO

Owner cần hợp nhất XD3 decal rows/art và sign legacy-ID ownership, bổ sung real
pole/market/clearance facts cùng ready cost models, correlated whole-world và
golden measurements; triển khai strict placement/collider suppression với
failure reconstruction và giữ static resource khi scheduled refresh. Sau đó
chạy lại actual world CLI, readiness/visibility/legacy proof và selector. Giải
quyết test registry/full-plan/callback cùng computed-import scanner theo scope
owner, xử lý parser KNOWLEDGE và audit keep file thiếu. Không yêu cầu người dùng
phê duyệt giữa chừng; đây là missing upstream inputs/khả năng ngoài allowlist.

Golden matrix thuộc XB5b; GPU wire/flag-off T3+T1, full resources/program warm,
colour/night review,4060+890M phone8scene, bench điện thoại nêu trong COMMON
với OLED Care off, combined
gfx2=1/XB10b/XB2cH và owner review24h là deferredToGateB/host, chưa PASS.

STATUS: PARTIAL: real-world budget, strict legacy placement coverage, full XD3 readiness, immutable test/scanner conflicts and box gates remain unresolved.
