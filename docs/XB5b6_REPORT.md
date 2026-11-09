# XB5b6 — renderer phiên hai có giới hạn và chi phí từng profile

Renderer đã được ghép và giữ inactive. Ba Provides có kiểm thử hành vi; geometry mới dùng batch theo cell/material/LOD, không mở rộng variant collapse cũ sang toàn bộ kit. Bàn giao là PARTIAL: dispatch thiếu art decal XD3, diag và brand gate còn lỗi kế thừa, hai pin SHA XB5b9 xung đột với việc mở rộng các tệp được phép sửa, và browser cuối không được chứng nhận đầy đủ. Không bật pass3..8 hoặc đổi flag.

## Base và input

- Archive root `BASE=d48304ae2bf2ce8e9bbfce76b2e168544f1cf3be`; không có noibo history. FACTS tham chiếu noibo `e0509617455658afc03999eab206c68284b02186`, là pin trước các dependency đã có trong dispatch. Không dùng FACTS cũ để ghi đè wire mới.
- Primer `/work/attach/primer/PROJECT_PRIMER.md` đọc trước khi khám phá; COMMON, XD3_SPEC, CONTRACTS và FACTS được đọc. `sha256sum -c SHA256SUMS`:5/5; `check.mjs inputs`:5/5; REQUIRES trên dispatch trước edit:25/25. Logs: `input-sha.log`, `inputs.log`, `requires-base.log` trong `/work/evidence/xb5b6/`.
- SHA256 COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `4618a240bd5051324095dd5896e55bb3450d4d70353e9dbc4e10dd0514750e0b`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; check.mjs `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- Source provenance đối chiếu FACTS, dispatch và candidate ở `source-provenance.json`. Bản thân `scanBrandText`, budget, warmup, source kit/rules/sign words, assets/fonts và toàn bộ file ngoài allowlist giữ nguyên. Không install, không asset mới, không subagent/push.

## Tệp và hành vi

Bốn tệp runtime được phép thay đổi: `render.js`, `meshes.js`, `materials.js`, `cull.js` dưới `js/gfx/street/`. Thêm `tests/gfx_xb5b6_contract.test.mjs`, ba fixture regular16.502byte, API `docs/gfx/XB5b6_API.md`, báo cáo này và đúng một mục EOF KNOWLEDGE. Không thay test/pin hiện hữu.

`buildStreetVisuals(plan,options)` trả COMMON ABI, chờ font/atlas/material lease/bike row-card bake. Nó gọi factory thật `buildStreetSigns`, `buildParkedRows`, `buildStreetDecals`; kit dùng `buildItemGeometry` và transform của producer. Mặt chữ/bike row/decal/clearance metadata được phân role trước lookup kit. T0 category0 và T1 baked glyph/awning plane được kiểm. Height/scale/yaw/pitch/roll, `partIndices`, `partTransforms`, canopy/support và sag/scallop được giữ. Không tạo material theo prop.

Batches kit phiên hai là cell × opaque/emit × shadow eligibility; index chỉ submit range LOD đang chọn. Bộ đệm dựng hình bị chặn theo bytes thật: source + merged copy + Uint32 index trước khi giữ part tiếp theo. Resident resource gate tổng hợp atlas/card/library và CPU backing riêng. Sign vẫn dùng atlas/material/buffers của factory thật; blade producer có yaw thật nên adapter không quay lần hai. Full transformed bounds kiểm cull/LOD kit/sign/decal; bike giữ center-distance policy của factory dispatch, vì vậy chưa chứng nhận full-bounds bike transition theo yêu cầu rộng nhất. API ghi rõ giới hạn này.

`buildKitMeshes` và `buildWireMeshes` giữ nguyên thân hàm từng byte (hash ở `legacy-functions.json`); pole/wire producers/material và stream không đổi. Thân `streetMaterials` và dòng `SESSION_LIMITS` cũng byte-identical (`legacy-material-limits.json`); cache vẫn lazy/caller-owned. Thêm cache session2 theo vai trò; emit clone tối đa một lần/role/owner để sibling night không ghi đè. Shared library chỉ được lấy async khi inject renderer, cùng singleton identity; không dispose library hoặc tài nguyên sibling.

Lit/depth/point-distance warm nhận material/object đồng bộ sau ready, không truyền Promise factory vào warmAll. Cleanup release owned geometry/material/lease/canvas/warm; cancellation/failure không publish stale mesh. Context loss/restore ownership được kiểm bằng renderer recorder; chưa chứng nhận restore qua WebGL thật.

Rà soát cuối sửa phân bổ batch pole chung cho từng cell có thành viên; trước đó street total đúng nhưng cell subtotal thiếu pole. Cả offline/live nay trả tổng cell triangle/shadow bằng street, với shared calls là participation không cộng thẳng. Test đặt pole hai bên biên300m và kiểm equality toàn bảng cell; camera Three thật cũng được so direction/frustum giữa offline và live. Lỗi ready/update tháo listener của owner ngay trước dispose; explicit restore đăng ký lại, giữ tài nguyên sibling.

## Chi phí và cap

DRESSING_LIMITS frozen derive bằng imported budgetFor/BUDGET/SHARES/STREET_RULES/SESSION_LIMITS. SESSION_LIMITS giữ nguyên. Các cap sau không được nới:

| Profile | Session2 calls | Street calls | Session2 triangles | Street triangles |
| --- | ---: | ---: | ---: | ---: |
| T3 | 29 | 57 | 420000 | 900000 |
| T2 | 24 | 48 | 280000 | 600000 |
| T2M | 14 | 27 | 126000 | 270000 |
| T1 | 11 | 21 | 70000 | 150000 |
| T0 | 6 | 12 | null | null |

Gate là submitted main triangles. Shadow active/submitted/calls được báo riêng và cộng pipeline; whole-world dùng `evaluate`, bao gồm programs/textures. Thiếu worldSample thì `budget.complete=false`, luôn báo ceiling T0=400000, không nhận street subtotal là whole-world. Mỗi cell≤13kit +2bike +1decal; shared atlas page ghi participation ở từng cell, một call thật ở street. Per-pass calls dùng chung batch không cộng được thành tổng. Wire active là topology theo reservation cũ, không đo pixel coverage hoặc bỏ degenerate authored records.

Fixture Node `mixed()` gọi các factory thật nhưng dùng canvas/renderer/library recorder và một published descriptor XD5 để kiểm decal. Nó có pass3/4/5/6/7/8 đều nonzero ở T3. Bảng view near,6shadow faces; không phải golden/actual-world:

| Profile | Main calls | Active triangles | Submitted triangles | Shadow calls | Shadow submitted | Owned atlas/card MiB | CPU backing MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| T3 | 4 | 3502 | 3638 | 12 | 21792 | 16.25000 | 17.92350 |
| T2 | 4 | 3502 | 3638 | 12 | 21792 | 16.25000 | 17.92350 |
| T2M | 4 | 3502 | 3638 | 12 | 21792 | 16.06250 | 17.17643 |
| T1 | 3 | 3448 | 3584 | 0 | 0 | 2.00000 | 3.16529 |
| T0 | 3 | 600 | 600 | 0 | 0 | 1.00000 | 1.49757 |

`profile-costs.json` giữ20profile/view samples với6faces, actual draw ranges và diagnostics, không hide136tri bị collapse trong parked near. `source-geometry.json` ghi201item/LOD rows, raw source cost đủ67items, finite real geometry/bounds cho54session2items ở mọi LOD; unknown cost throw. Kit mới active=submitted; legacy variant submitted vẫn được tính. Bài kiểm offline whole-street so cả legacy shadow6faces; over-cap fixture bị reject ổn định, không loại category để PASS.

T3 mixed pass contributions:3=94,4=88,5=120,6=3206submitted,7=128,8=2. Canopy tilt/part ownership kiểm grounded post và fabric≥2.6m trên geometry thật; scale/height/yaw và full extents có kiểm riêng. Đây là fixture clearance, chưa là actual-world clearance sweep. `real-stream.json` replay4span nguồn thật P/R/S/T,5profiles, hai run và dispatch module: toàn plan byte-identical và khớp pins hiện hữu. Số wire93/87/71/48/36,12items mỗi profile. Không dùng hash fixture này làm hash toàn world; geometry/wire source bất biến được kiểm riêng.

Resource report tách geometry/typed backing, atlas CPU pixel/canvas, bike source cache/range indices, target colour+depth, bake peak và shared library allocation. T3 mixed có2canvases,1render target,1decal lease; sau dispose owned GPU bytes/leases/warm về0, sibling shared materials không bị dispose. Không có atlas pages không giới hạn; upstream≤4pages và row-card capacity giữ nguyên. Bytes object JS không bịa, chỉ báo rangeMetadataRows.

## Red/green và selector

Test được viết/commit trước implementation (`7c51c58`). Base pristine lấy bằng git-archive root ở `/work/base-red`, chỉ chép test/fixture mới; initial red3fail đúng missing Provides,0skip/TODO (`red.tap`, exit1). Final red20fail đúng missing Provides (`red-proof.tap`, actual TAP13, exit1); không dùng SyntaxError hoặc thiếu môi trường làm red proof. Candidate required command `green-final.tap` và actual TAP13 `green-proof.tap`:20pass/0fail/0skip/TODO, exit0; exact argv/env/exit trong `test-gates-final.json` và `tap-proofs-final.json`. Test imports/calls cả ba Provides và assert schema/giá trị thật. Test cuối `fbb13fa78e8cddcf4f9349c70c17251c9b368a35` không khóa catalogue vào lỗi thiếu art: khi catalogue đủ thì fault-inject manifest rỗng để vẫn kiểm admission failure; dispatch hiện dùng manifest thật (`injectedMissingManifest=false`).

Lệnh chung luôn `NODE_OPTIONS=--max-old-space-size=1536`, timeout900s cho named test,1200s cho selector. Preflight JSON `full=false`; không chạy whole suite. Run đầu theo môi trường sẵn có bị dừng: test inherited XB2c tự launch browser sau diag, vi phạm yêu cầu sole browser session. Cây PID owned đã bị terminate; `selector-run.log`, `selector-abort.json` giữ sự việc. Không xóa failure hoặc nhận đủ one-session certificate.

Selector bounded lần đầu đặt `CHROME_PATH=/missing-xb5b6-selector-browser` để không mở thêm Chromium: `TEST_SELECT pass=1127 fail=9 files=129 ms=811279 skip=21`, exit1. Nó thấy một lỗi test mới đã được sửa, lỗi XB3 import boundary đã được sửa bằng async material boundary, hai pin SHA XB5b9 và các lỗi nền/môi trường bên dưới. Không dùng summary cũ làm gate candidate cuối.

Checkpoint selector có docs/API: `TEST_SELECT pass=1153 fail=7 files=131 ms=795864 skip=22`, exit1, `selector-final-run.log`; hai lỗi đã sửa không còn. Một lần selector sau đó được dừng có chủ đích khi self-review tìm ra thiếu phân bổ pole theo cell (`selector-locked-abort.json`), không dùng run dở làm gate. Runtime cuối đã commit tại `29a9e0f489ac06a708dacaacf04ce21bf9f05c89`; preflight `selector-release.json` vẫn `full=false`,131/1226. Checkpoint selector sau khóa runtime (trước sửa test fault-injection): `TEST_SELECT pass=1153 fail=7 files=131 ms=843538 skip=22`, exit1, `selector-release-run.log` (runtime khóa trước khi chạy, không browser launch).

Selector bàn giao sau test commit `fbb13fa78e8cddcf4f9349c70c17251c9b368a35`: `TEST_SELECT pass=1153 fail=7 files=131 ms=815638 skip=22`, exit1, `selector-handoff-run.log`; preflight `selector-handoff.json`:full=false,131/1226. Đây là kết quả candidate cuối; `selector-handoff-result.json` lưu command/env và đối chiếu tên lỗi. Không mở thêm browser.

Base đối chiếu cùng browser-disabled env, sau khi gắn metadata Git root vào cây archive (source tracked không đổi): checkpoint `base-inherited-final.tap`,38pass/5fail/0skip/TODO, exit1. Lần đối chiếu đúng năm tệp fail cuối (`base-release.tap`) đạt37pass/5fail/0skip/TODO, exit1; `failure-comparison-final.json` so từng tên:5trùng base,2failure mới XB5b9,0base-only. E10 lỗi11external inputs, XB2a edge `ao_geometry.js -> dialects.js`, XB5b5 stale wires pin và hai G9 browser failures đều tái hiện đúng tên. Run archive không có Git ban đầu không hợp lệ cho census/isolation, giữ log riêng và không dùng nó làm bằng chứng inherited.

Hai XB5b9 tests `all real wire batches and collapsed kit geometry fit immutable submitted reservations` và `CPU fixed-state alias and coverage both pass at the same source camera` đạt ở base nhưng pin hash cả meshes/cull nên trượt khi thêm renderer hợp lệ. Đây là failure mới chưa giải quyết, không gắn nhãn inherited. Không sửa immutable pins hoặc hoàn nguyên phần ghép để che lỗi; cần integrator rebase evidence theo cơ chế provenance phù hợp. Thân factory wire và stream đã được kiểm độc lập, không thay hai gate này thành PASS.

## Diag và browser

Unmodified `tools/diag.mjs` được chạy qua adapter ngoài repo (root no-sandbox, block service worker,640×360; close hook mượn cùng browser cho fixture composed):

```sh
CHROME_PATH=/usr/bin/chromium timeout 600s node --import /work/evidence/xb5b6/diag_adapter.mjs tools/diag.mjs --software --quality lite --port 18279
```

Owned static server đóng trong finally. Diag exit1: `audit/herokit_keep_v1.json` không tồn tại trong HEAD (cũng không ở archive). Game boot tier1 SwiftShader, traffic invariants0, không ghi game JS error. Không sửa audit ngoài allowlist. `diag.log`, `diag.exit`, `diag-command.txt`, `run_diag.py` giữ command/cleanup. Lỗi sole-session phát sinh sau đó từ selector đã được khai ở trên, nên không nhận đạt yêu cầu browser duy nhất.

Probe mượn phiên diag dùng real WebGL geometry/factories, actual `renderer.info`: T3/T2=4calls7610tri, T2M=5/1884,T1=3/1308,T0=3/974. Mọi count khớp model;0shader error,0program mới qua LOD/night sau warm, một shared-library identity. Probe tổng `ok=false` vì console404 favicon (server log ghi đúng `/favicon.ico`); không bỏ failure. `browser.json`, `composed.png`, `diag-server.log` giữ raw results. Ảnh đã xem là fixture nhỏ, không phải golden. Capture là checkpoint trước các sửa cuối về frustum/resource/night; code cuối chỉ có Node proof. Không launch lại để nhận bằng chứng giả.

## Phần chưa đóng và host actions

1. Dispatch không publish sáu `xd3_d_*` rows/art trong catalogue/manifest (đã được XB5b5 API chẩn đoán). Full real-producer fixture có passCounts1..8=6/1/26/32/26/175/12/22,158bikes,7signs,22decals; readiness reject vì4rows thực cần: pole_base,quan_spill,wet_wash,market_litter. `source-art-blocker.json` giữ descriptor counts. Không map sang XD5 hoặc bỏ source category. Owner art/material publication phải bổ sung rồi rerun composition.
2. Cần xử lý hai pin SHA XB5b9 bằng owner evidence; diag audit source và inherited census/isolation thuộc owner tương ứng. Browser G9 không chạy trong policy này; không nhận ENV fail là gameplay regression. Official brand gate bị parser KNOWLEDGE kế thừa chặn; cần owner sửa scanner theo đúng phạm vi, supplemental guard không thay gate này.
3. Full-bounds bike transitions vẫn là giới hạn dispatch adapter; point-shadow rendering và context restore WebGL thật chưa đo. Node kiểm ownership/count/material variants không thay raster certificate.
4. XB5b8 activation/legacy coverage/world samples vẫn chưa chạy; final XB5b giữ actual-world cost/clearance/glyph/golden C2/C3 và48views×5profiles. Registry chỉ[1,2].
5. GPU frame time/VRAM, wire alias/look và flag-off T3/T1, combined XB10b+XB2cH,4060+890Mphone, bench điện thoại theo COMMON với OLED Care off và owner review≤24h đều deferredToGateB; không phải box PASS. Software timing/FPS không dùng để tối ưu hoặc chứng nhận.

## Lệnh và kết quả gate

Mọi Node gate dùng `NODE_OPTIONS=--max-old-space-size=1536`. `BASE` là root pin ở đầu báo cáo. Lệnh/argv/cwd/env/exit thô giữ trong `test-gates-final.json`, `tap-proofs-final.json`, `gates-final.json`, `failure-comparison-final.json` và log tương ứng trong `/work/evidence/xb5b6/`.

| Gate | Lệnh chính | Exit / kết quả |
| --- | --- | --- |
| Input SHA | `timeout 30s sha256sum -c SHA256SUMS` tại attach | 0;5/5 |
| Inputs | `timeout 30s node /work/attach/XB5b6-in/check.mjs inputs` | 0;5/5 |
| Requires | `timeout 30s node /work/attach/XB5b6-in/check.mjs requires` | 0;25/25 |
| Provides | `timeout 30s node /work/attach/XB5b6-in/check.mjs provides` | 0;3/3, cộng imported behavioral proof |
| Named green | `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b6_contract.test.mjs` | 0;20/0,0skip/TODO |
| Named red | Cùng named test thêm `--test-reporter=tap` tại `/work/base-red` | 1;0/20,20ERR_ASSERTION do thiếu Provides,0skip/TODO; test copies cùng SHA |
| Selector | `CHROME_PATH=/missing-xb5b6-selector-browser timeout 1200s node /work/attach/primer/test_select.mjs --base "$BASE" --run` | 1;1153pass/7fail/131files,22skip; chi tiết ở trên |
| Diag | Lệnh đầy đủ trong phần Diag ở trên, timeout600s | 1;thiếu audit source kế thừa; sole-browser gate FAIL |
| Scope | `timeout 30s node /work/attach/XB5b6-in/check.mjs scope --base "$BASE"` | 0;11files,fixture16.502byte,append-only KNOWLEDGE |
| Brands chính thức | `timeout 30s node /work/attach/XB5b6-in/check.mjs brands --base "$BASE"` | 1;`KNOWLEDGE.md: Unterminated string at 2406622` tái hiện trên base |
| Brand bổ sung | `timeout 30s node /work/evidence/xb5b6/brand_supplement.mjs` | 0;unchanged scanBrandText,0new hits, exact street SVG/network/emoji guard, prefix/heading đúng; không thay official FAIL |
| Whitespace | `timeout 30s git diff --check` | 0 |

`self_review.md` đối chiếu từng mục acceptance PASS/FAIL, diff-stat với allowlist, REQUIRES/Provides, append-only KNOWLEDGE, red/green, selector và diag. `candidate-files.json` giữ SHA/bytes của11tệp thay đổi; `source-provenance.json` giữ riêng FACTS/dispatch/candidate, gồm hash mới của suffix KNOWLEDGE. Các lỗi còn lại thuộc PARTIAL và host actions ở trên; không nhận old reports là completed gate. Structural `accept_check --no-tests` sau commit chỉ kiểm handoff/report/clean tree; không thay selector, diag hoặc browser certificate.

STATUS: PARTIAL: thiếu art decal XD3; diag/audit, brand và sole-browser gate chưa đạt; hai pin SHA XB5b9 mới trượt; world/GPU/golden và full-bounds bike chưa đóng.
