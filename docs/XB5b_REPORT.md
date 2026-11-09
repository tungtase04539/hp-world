# XB5b — Golden street acceptance and handoff

Kết quả **PARTIAL**. Runner, test và handoff đã được tạo; các gate budget, diag, glyph và ma trận chưa đủ vẫn là FAIL. Street giữ OFF mặc định. Các báo cáo cũ chỉ là snapshot, không đóng gate.

Dispatch BASE/root: `fc38d7935efdd4c83c0c646bcf2d4b1465157bee`; FACTS upstream `e0509617455658afc03999eab206c68284b02186` chỉ là provenance. Pristine runtime base là `/work/base-red`, tạo bằng git archive root; `/work/base-check` là detached base riêng chỉ để so tên lỗi test kế thừa, đã gỡ sau khi lưu TAP/provenance để giải phóng scratch. Chỉ chép test/fixture mới vào base-red; không chép runner. Không cài dependencies, thêm assets hay sửa source runtime.

Đã đọc primer trước exploration, cùng CLAUDE, COMMON, XD3_SPEC, FACTS, CONTRACTS và FINAL_ACCEPTANCE. SHA256SUMS đã xác minh trước sửa (6 tệp OK, exit0). Inputs và REQUIRES cũng đạt trước sửa, lần lượt6/6 và9/9. Input pins thực dùng:

| Input | SHA-256 |
| --- | --- |
| `COMMON.md` | `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0` |
| `XD3_SPEC.md` | `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e` |
| `FACTS.json` | `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede` |
| `CONTRACTS.json` | `838c1849e0c436968237fcc71b4091a0617cd4a9f43b5c689eb1d846b225280b` |
| `FINAL_ACCEPTANCE.md` | `62e514113dc0a6fda4eb6215aada9e51c1f576a7f5aa487f6f0bb59da47c903a` |
| `SHA256SUMS` | `e3828843906677ccc9e4b888496c5e6ce8f169e75463a2b9226e7f40330aa5ba` |
| `check.mjs` | `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e` |

Base manifest `72ea84ac2ac7b3f23a44993fa89e2aa223bc965dfeb57397c15c22ebf3114869`; plan `e00c19525c0685a117e782fcf9c09069c8300fc81b9c1f0674301a7a883a8fcc`. Map source đầy đủ ở `acceptance/source-pins.json` (SHA-256 `f680e28f0aba1f1eafd6f0e1c61ca854d6276c2abda4bb223589401e20bff053`). Manifest bằng chứng ở `acceptance/evidence-manifest.json`; pin `48061528c4bfd7fd25856972da2a990d141def12d015b8cbaa20facbc9600688`. Nguồn QA lúc khởi động, từng binding update, nguồn candidate và kết quả cài (kể cả lỗi) được giữ ở `acceptance/runner-source*`, `acceptance/qa-*`, `acceptance/install-qa-*`; handoff ghi rõ không có replay sạch một phiên bản cuối.

Các tệp thay đổi (8), đúng allowlist:

- `KNOWLEDGE.md`
- `docs/XB5b_REPORT.md`
- `docs/gfx/XB5b_API.md`
- `docs/gfx/XB5b_HANDOFF.md`
- `tests/fixtures/gfx_xb5b/identity.rgba.br`
- `tests/fixtures/gfx_xb5b/recorded.json`
- `tests/gfx_xb5b_accept.test.mjs`
- `tools/qa/gfx/xb5b_accept.mjs`

`KNOWLEDGE.md` giữ nguyên prefix của BASE và chỉ thêm một section EOF `## XB5b (2026-11-08)`. Không sửa registry, flags/profile/budget/stats/golden hook, source golden cameras/projection/conditions, XB10b hoặc generated data.

`runStreetAcceptance(options)` là async callable đã thực sự được gọi bởi CLI, đồng thời test gọi invalid-base để chứng minh reject trước launcher. Các helper import trực tiếp `foldVerdicts`, `excessOverNoise`, `visibilityPolicy`, `diagVerdict`, `buildHandoff` và `validateHandoff`; test không chép implementation. API đầy đủ và giới hạn nguồn ở `docs/gfx/XB5b_API.md`.

Một Chromium browser process PID1586 (156.0.8078.73), contexts/pages tuần tự, service workers block. Diag, actual atlas và selected E9 font raster test đều mượn browser này, không nested launcher. `selected/browser-borrow.jsonl` giữ launch options, borrow/release; selector có beforeContexts=0, afterContexts=0 và newBrowserProcesses=0. PC640×360, phone195×422 giữ aspect nguồn390×844, DPR1, CPU scale0,5. ON ready path gọi source configureSession với software=true (yêu cầu MSAA0), cũng được gọi sau screenshot; return của override chưa được giữ, không chứng nhận host pipeline settings. OFF giữ cấu hình boot nguồn. Art lite được cấp: máy chủ QA phục vụ byte assets_lite sẵn có cho request assets/assets_lite tương ứng, giữ mapping fallback/missing trong summary và handoff. Không rewrite JS/CSS/camera/conditions. Không chứng nhận full art hoặc GPU. Kiểm kê /proc revision2 xác nhận một browser; parser audit đầu nhầm child argv đã được sửa và giữ riêng ở browser-process-audit-invalid-parser.jsonl, không ảnh hưởng capture.

Ma trận OFF yêu cầu9 boots ×40 poses (C1–C8 main/variant walk +24 std views). Kết quả theo đúng ID gốc:

| Boot | Recorded/required | PNG | Settled | Complete state audits | Unmeasured records |
| --- | --- | --- | --- | --- | --- |
| `base_T3_absent` | 0/40 | 0 | 0 | 0 | 0 |
| `base_T3_0` | 40/40 | 12 | 11 | 0 | 22 |
| `base_T1_absent` | 40/40 | 16 | 16 | 16 | 24 |
| `base-repeat_T3_absent` | 40/40 | 6 | 6 | 6 | 34 |
| `base-repeat_T3_0` | 40/40 | 6 | 6 | 6 | 34 |
| `base-repeat_T1_absent` | 40/40 | 19 | 19 | 19 | 21 |
| `final_T3_absent` | 40/40 | 5 | 5 | 5 | 35 |
| `final_T3_0` | 40/40 | 5 | 5 | 5 | 35 |
| `final_T1_absent` | 40/40 | 17 | 17 | 17 | 23 |

Identity cần120 triples: attempted=120, valid noise comparisons=7, passed=7, decoded raw pairs=16, noisy valid pairs=0, raw noisy pairs=0, nonzero excess=0. Có9 cặp raw deltas đều0 nhưng scene/draw hashes mismatch (ví dụ T1|absent|C1/main/walk, T1|absent|C2/variant/walk, T1|absent|C3/main/walk); vẫn FAIL và khác phiên bản observer QA nên chưa quy lỗi runtime. Raw decoded deltas được giữ riêng khi camera/state validation reject; chúng không cấp noise allowance. Missing data/camera/projection/profile/viewport/pose/hide-policy mismatch fail trước phép trừ. Không có tuyên bố pixel-identical từ cặp noisy hoặc invalid. Chi tiết issues từng pose ở `acceptance/handoff.json → identity` và `acceptance-analysis.json`. Diagnostic canonical-first T1 có2552 scene objects/21447 colliders/311 draw entries và cùng keysets ở cả ba capture. Indexed comparison thấy0 collider differences; legacy real_shop_signs_streamed geometry khác trong base-repeat, final còn có object/bone matrix và legacy draw-uniform differences. Đây là diagnostic theo index, không là aligned world proof hoặc normalization; xem identity-state-shape-diagnostic.json. Không bỏ qua mismatch để cấp identity PASS.

Deadline capture600000ms/OFF boot giữ nguyên pose chưa đo dưới FAIL. Boot base T3 absent đầu tiên thiếu horizon trong QA lite adapter; không retry để thay baseline. Base T1 có pageerror từ QA observer import lúc about:blank; giữ lỗi đó. Adapter/observer đã sửa trong phạm vi QA, không rewrite response source game/camera/conditions. Các binding QA được cập nhật trong process đang chạy để giữ duy nhất một browser; đây là giới hạn tính tái lập của lượt thu, không phải một clean replay của source cuối. Trường programBaseline cũ ở outer row ban đầu là unique-source count; raw linked-program baseline đúng được lưu ở `street.programBaseline` và dùng cho verdict. Không suy raw count từ SHA set.

Ma trận ON yêu cầu48 source poses ×5 profiles, một boot/profile:

| Profile | Recorded/required | Actual count windows | Passed rows | Warm60s | Boot failure |
| --- | --- | --- | --- | --- | --- |
| T3 | 48/48 | 0 | 0 | FAIL | Error: enabled street factory deadline (600000 ms) |
| T2 | 48/48 | 0 | 0 | FAIL | Error: enabled street factory deadline (600000 ms) |
| T2M | 48/48 | 0 | 0 | FAIL | Error: enabled street factory deadline (600000 ms) |
| T1 | 48/48 | 0 | 0 | FAIL | Error: enabled street factory deadline (600000 ms) |
| T0 | 48/48 | 0 | 0 | FAIL | Error: enabled street factory deadline (600000 ms) |

Read-only CDP quan sát T3 đã vào game nhưng planning=true, needsInitialPlan=true, builds=0 ở thời điểm kiểm tra; current-readiness.jsonl/current-readiness-note.md giữ nguyên dữ liệu và phạm vi. Quan sát này không tạo count window hoặc visibility PASS. Các row không đo giữ null + lý do, không là zero/cap exemption. Count windows giữ native source dynamics; chỉ phase screenshot freeze. Gates có caps literal, batches13+2+1, session2/whole-street calls, submitted/shadow/per-pass counts, C4 triangles và toàn-pipeline budget.js programs/textures. Source camera/conditions/phone overrides không dịch để cứu visibility. T2/T2M/T0 và các pose không có same-profile absent OFF baseline không được vay baseline tier/pose khác. Warm drive chỉ được nhận khi đủ48 paths và60s native drive không tăng source SHA/raw program/link count.

Đã xem các PNG OFF C2 noon/C3 morning/T1 C2 night nguyên pose; world-image-review.json giữ SHA và nhận xét cảnh đã dựng. Đây là supplemental OFF imagery, không cấp machine identity/ON visibility hoặc GPU certificate. Machine visibility C2/C3/C5/C8, legacy coverage, planned/eligible/rendered/policy-disabled và authored reasons nằm trong handoff. Quan đóng giờ, literal zero caps và upstream T1-decal được tách policy; crop inspection không thay thế count. Nếu factory/world không ready thì đây là missing FAIL, không tự biến thành closed/zero-cap.

World budget chạy đúng một lần `timeout 1200s node tools/gfx/street_budget.mjs --profile all --json`: exit1, complete=false, ok=false. Duyệt19504 cells,19348 empty,156 active ×5 =780 costs,0 missing-cost rows;240 golden Node rows N/A có lý do, không là phép đo renderer. Còn268 lỗi tuyệt đối:135 batch.kitCalls,89 session2 calls,44 callsStreetTotal. Ví dụ T3 cell-1:-1 kitCalls23>13; không nâng caps và không bỏ inherited excess. Full JSON gốc gzip SHA-256 `9126f557a177741404db0b4b2e86576df3516270587ae49e8c189c27ab068f9f`, decoded SHA-256 `de881613a8a8450a5bebbcad3c2b7e3ff6a048191f39bf4c56c3eb0401791316`, được nhúng đủ trong machine handoff `worldBudget.data`.

| Profile | Node failures | Max session2 calls | Max whole-street calls | Max session2 submitted tris | Max street submitted tris | Max kit batch |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 37 | 25 | 31 | 4970 | 42840 | 29 |
| T2 | 39 | 25 | 31 | 4580 | 33798 | 29 |
| T2M | 0 | 10 | 15 | 3452 | 16866 | 13 |
| T1 | 137 | 47 | 51 | 1566 | 9216 | 51 |
| T0 | 55 | 17 | 20 | 474 | 17070 | 20 |

Các maxima là từng row Node, không cộng khác cell thành một frame; pass counts là tổng published cell rows, không là world identities dedupe. Node shadow=0 do shadowPasses=0; runtime main/shadow/world rows được giữ riêng hoặc null nếu thiếu. Triangle budget session2/whole-street T3=420k/900k, T2=280k/600k, T2M=126k/270k, T1=70k/150k; T0 street share null và whole-world400k. Full profile/world limits, instanceCaps nguyên văn (giữ chuỗi LOD/all, T0 umbrellas20/bikes_mid300, T1 decals80 là cap) và toàn bộ cost rows ở handoff.

Clearance Node dùng transformed bounds: canopy min2,60010001476793m, cross-wire min5,565694273355264m;0 offenders theo thresholds checker nguồn (2,6/5,5m). Không diễn giải thành6m carriageway clearance hoặc runtime landmark/tree collider proof. Input ghi rõ events và park gates unavailable, không tạo lịch/lễ hội/vị trí thay thế. Lượt này chưa có full-world proof cross-profile nested IDs/transforms hoặc world lifecycle/context restore; các ON windows còn thiếu, không cấp certificate từ Node counts hay atlas disposal riêng.

Actual final atlas trong cùng browser: thử52 types/9 frames,50 types có kết quả (gồm `sap_cho` policy không biển),51 uploads; `spa` (MỸ PHẨM - SPA) và `bia_billiard` (BI-A) bị unchanged factory reject “Actual glyph bounds are required”. Chưa cô lập nguyên nhân ở từng ký tự; không kết luận do dấu nối. `kiosk`/`plate` là factory-only generic exemplars, không có production join/world coverage. Gate glyph vẫn FAIL.

Ể/Ộ/Ỗ/Ữ có actual bounds/transforms và crops ở bốn style, FontFace ready, không factory error. Đã xem `glyph-marks-contact.png`, `glyph-types-contact.png`, fixture source; mapping và hashes ở `visual-review.json`. Đây không là machine world visibility hoặc colour/night emissive approval. Be Vietnam Pro800 là synthesized từ bundled700.

Atlas trước dispose:4 pages,67108864 texture bytes,68161536 CPU bytes,5 canvases,9 FontFaces; sau dispose các số này về0. Thống kê ghi 26 overBudgetSlices của CPU paint queue; không dùng làm timing/performance gate. Chưa chứng minh world lifecycle/context-loss restore. Bounds JSON ở `acceptance/glyphs/glyph-bounds.json`, JSON/crops/contact sheets đều từ real browser canvas và actual factory, không chỉ recording-canvas tests.

Test mới viết và commit trước implementation (red commit e899a8e). Pristine archive thiếu `xb5b_accept.mjs`, red fail đúng `ERR_MODULE_NOT_FOUND`; lỗi môi trường không được tính làm red proof. Final test hash `e0b0b96ee9426498c412d6a855a47c22a60323c4ba827ebdb2e7581543b93a7e`. Final fixture pin/hash/size ở `fixture-pin.json`, tổng dưới64KiB. RGBA fixture lossless là full decoded ảnh thật base T1 C1/variant/walk; duplicate control chỉ kiểm đại số helper, không là ba capture độc lập. Policy fixtures normalize authored rules, không giả làm measured visibility.

Green9/9,0 skip/TODO. Các counterexamples missing data, camera/projection mismatch, noise khác pose/profile, positive excess, missing eligible category, diag exit1 bị wrapper exit0 che và caller mutation đều bị bắt. Handoff published JSON được parse/assert các APIs, pins,5profile/caps/counts, glyph/identity và deferred/downstream; không chỉ regex Provides.

Selector preflight full=false,30/1229 files; không gọi full-suite fallback. Exact line: `TEST_SELECT pass=257 fail=1 files=30 ms=365438 skip=14`; exit1.14 skips của test sẵn có (thiếu pinned assets/host inputs/Pillow) không là PASS. Lỗi duy nhất `E10 every pinned Git, host or box input declares its environment contract`: cùng tên và cùng11 paths ở candidate/base, source test unchanged, newNames=[], không có failure mới. So sánh trong `selected/result.json`, TAP candidate/base riêng; E10 được chạy lại trên candidate cuối, `e10-final-compare.json` đối chiếu cả tên và11 paths với TAP BASE đã lưu. Các kiểm tra suite DS dùng fixtures giả, không gọi tác tử/API. Source pins của selector được giữ; phần kiểm tra helper/profile bổ sung sau selector được chạy test riêng.

Diag nguyên source, đúng một lần, mượn browser qua adapter tạm: exit1/completed=true/sourceUnchanged=true. Vào game, traffic invariants0; thiếu committed `audit/herokit_keep_v1.json` là failure kế thừa, không N/A hay PASS. Hash source `dfe07784e85aee4fdb2e2a23f063eb3989142a5e02692505005fd2dd61ac9674`. Command/outputs/exit thật ở `acceptance/diag-result.json`; tests chứng minh failure không bị swallowed.

Các lệnh cuối (NODE_OPTIONS=--max-old-space-size=1536, timeout bounded, logs trong evidence):

| Command | Exit | Log |
| --- | --- | --- |
| `timeout 30s node /work/attach/XB5b-in/check.mjs inputs` | 0 | `inputs-final.log` |
| `timeout 30s node /work/attach/XB5b-in/check.mjs requires` | 0 | `requires-final.log` |
| `timeout 14400s node tools/qa/gfx/xb5b_accept.mjs --base /work/base-red --out /work/evidence/xb5b/acceptance` | 1 | `acceptance.log` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b_accept.test.mjs` | 1 | `red-final-current-v2.log` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb5b_accept.test.mjs` | 1 | `red-tap-final-v2.log` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b_accept.test.mjs` | 0 | `green-final.log` |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/gfx_xb5b_accept.test.mjs` | 0 | `green-tap-final.log` |
| `timeout 300s node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/e10_hermetic_census.test.mjs` | 1 | `e10-final.log` |
| `timeout 30s node /work/attach/XB5b-in/check.mjs provides` | 0 | `provides-final.log` |
| `timeout 30s node /work/attach/XB5b-in/check.mjs scope --base fc38d7935efdd4c83c0c646bcf2d4b1465157bee` | 0 | `scope-handoff-final.log` |
| `timeout 30s node /work/attach/XB5b-in/check.mjs brands --base fc38d7935efdd4c83c0c646bcf2d4b1465157bee` | 1 | `brands-handoff-final.log` |
| `timeout 30s node /work/evidence/xb5b/brand-supplement.mjs` | 1 | `brands-supplement-handoff-final.log` |
| `timeout 30s git diff --check` | 0 | `diff-check-handoff-final.log` |

Official brands check FAIL vì parser KNOWLEDGE “Unterminated string at2407967”; lỗi giống BASE. Supplemental gọi nguyên `scanBrandText`/`validateAllowlist` và cùng SVG/network/emoji regex, không sửa scanner/allowlist hoặc lách từ. Nó còn ghi conflict tên thiết bị bắt buộc trong deferred list của task với scanner ở runner/handoff; đây là hit mới và vẫn FAIL, không gộp nhầm vào inherited parser error. Không có changed `js/gfx/street` files nên SVG/network/emoji guard có0 applicable paths. SHA scanner và so baseline ở `brand-supplement.json`. Chủ điều phối cần giải quyết conflict spec/scanner, không ủy quyền box tự tạo exemption.

Handoff schema `hp.gfx.street.handoff/1` được phát hành tại `docs/gfx/XB5b_HANDOFF.md`, bản đầy đủ trong evidence `acceptance/handoff.json` (SHA-256 `292c3deadc2e0cb86be7ed8f747eae52bbd9b00e3c229ed0d94bdbfa03f2edef`). Bao gồm exact APIs/pass IDs1–8, per-profile pass counts/call/submitted/shadow rows, input/base/source/plan/evidence hashes, world-budget JSON, coverage/rejections, glyph/identity và8 deferredToGateB. Các số chưa đo giữ null/reason. Schema/contract match không cấp acceptance PASS.

Host actions: XB5b6/XB5b8 xử lý batch/call excess và full-world readiness; XB5b7/lettering xử lý hai factory glyph failures; owner audit khôi phục committed keep input cho diag; owner E10 sửa các environment contracts sẵn có; orchestrator xử lý spec/brand conflict và chạy lại clean full matrix sau khi dependencies đạt. QA runner owner phải replay source cuối, đủ OFF noise và ON windows/warm/visibility, không xóa failure cũ. Không sửa các upstream phần này trong allowlist hiện tại.

XB10b phải REQUIRES `STREET_PASS_IDS` + `runStreetAcceptance` + `hp.gfx.street.handoff/1`, thêm dependencies XB5b + XB2cH và đợi **NOIBO_MERGED XB5b** cùng XB2cH trước combined gfx2=1. Không sửa XB10b. Tất cả8 mục GPU/host/owner trong handoff vẫn **DEFERRED**: real-GPU frame time/VRAM; colour/night emissive look; GPU tangle1–3/C2; GPU T3+T1 OFF identity; combined gfx2=1 qua XB10b+XB2cH;8 scenes trên4060+890M phone; bench thiết bị/setting nguyên văn ở handoff; owner review trong24h từ link. Không mục nào được box PASS.


Post-commit validator đầu tiên: `timeout 120s node /work/attach/primer/accept_check.mjs --tag XB5b`, exit 0, log `accept-check.log`. Các box FAIL vẫn giữ nguyên; bản tự soát cuối ghi lần validator sau commit cuối.

Self-review từng acceptance và commands/exits ở `/work/evidence/xb5b/self_review.md`. Scope stat:

```text
KNOWLEDGE.md                             |   10 +
 docs/XB5b_REPORT.md                      |  141 ++
 docs/gfx/XB5b_API.md                     |   69 +
 docs/gfx/XB5b_HANDOFF.md                 | 2098 ++++++++++++++++++++++++++++++
 tests/fixtures/gfx_xb5b/identity.rgba.br |  Bin 0 -> 44321 bytes
 tests/fixtures/gfx_xb5b/recorded.json    |  228 ++++
 tests/gfx_xb5b_accept.test.mjs           |  216 +++
 tools/qa/gfx/xb5b_accept.mjs             |  982 ++++++++++++++
 8 files changed, 3744 insertions(+)
```

STATUS: PARTIAL: world budget268 lỗi, diag kế thừa trượt, glyph thiếu2 types, OFF/ON/identity/visibility/warm và clean replay chưa đủ; brands conflict chưa đóng; GPU/Gate B giữ DEFERRED.
