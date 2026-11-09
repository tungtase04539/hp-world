# XB5b4FU — yield đường thật và vòng đời xe đỗ

Theo phạm vi follow-up, đã đối chiếu yield với XD3, chạy thành công browser probe cuối, sửa uniform fit/chi tiết mũ và công bố variant tự dựng. Planner giữ nguyên; không thay hash đã ghim. Báo cáo gốc giữ lịch sử và trạng thái tổng thể PARTIAL; dòng trạng thái đã cập nhật để đóng đúng gate browser mà follow-up xác nhận.

Ngày hộp: 2026-11-08 UTC, tương ứng 2026-11-09 tại Việt Nam. Base là snapshot một commit, được nhận diện bằng nội dung: `export const parkedPass` và `export function buildParkedRows` đều xuất hiện đúng một lần. Không dùng lịch sử/ancestry để suy diễn precondition. Inputs `COMMON.md`, `XD3_SPEC.md`, `FACTS.json`, `CONTRACTS.json` đã đọc sau primer; checker inputs 5/5, requires 12/12 và provides 2/2 đạt. Chỉ dùng root snapshot theo lệnh test/scope được yêu cầu.

Bằng chứng ở `/work/evidence/xb5b4fu/`. Thay đổi đúng tám tệp: `parked_render.js`, contract test, `real_roads.mjs`, `visual.mjs`, hai report, API và một section EOF `## XB5b4FU (2026-11-09)` trong KNOWLEDGE. Không đổi planner, exported names/common visual ABI, dữ liệu nguồn hoặc activation.

## Yield đường thật và kết luận quy tắc

Lệnh đo có thể chạy lại, không cần loader Three/DOM:

```sh
node tests/fixtures/gfx_xb5b4/real_roads.mjs
```

Fixture dùng tám đường khác nhau thuộc P/S/T/R, RB/core frontages, terrain, pano spots canonical và mật độ `evDensity` thật. Không override width/density/clearance; không có dependency ngoài. Đo giờ 7/12/20 trên state mới, sau đó finish T3. JSON thô: `real-roads.json`; các lượt trước sửa visual: `real-roads-before.json` (panoSpots rỗng, như mẫu XB5b4 gốc) và `real-roads-before-default-pano.json` (pano canonical). Hai cấu hình pano cho cùng counts trong census này. Planner không đổi nên số trước/sau giống nhau.

| Road index | Class | Hè (m) | Giờ | Bays | Requested | Bikes | Rows | Rejections theo lý do |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | S | 3.5 | 7 | 124 | 20 | 0 | 0 | cell-edge: 1, open-shop-half: 39 |
| 0 | S | 3.5 | 12 | 124 | 29 | 0 | 0 | cell-edge: 1, open-shop-half: 68 |
| 0 | S | 3.5 | 20 | 124 | 43 | 0 | 0 | open-shop-half: 84 |
| 2 | P | 5 | 7 | 77 | 0 | 0 | 0 | 0 |
| 2 | P | 5 | 12 | 77 | 0 | 0 | 0 | 0 |
| 2 | P | 5 | 20 | 77 | 2 | 0 | 0 | open-shop-half: 3 |
| 3 | R | 2 | 7 | 29 | 6 | 0 | 0 | open-shop-half: 6, sidewalk: 2 |
| 3 | R | 2 | 12 | 29 | 3 | 0 | 0 | open-shop-half: 3, sidewalk: 2 |
| 3 | R | 2 | 20 | 29 | 2 | 0 | 0 | open-shop-half: 3 |
| 4 | T | 3 | 7 | 41 | 17 | 0 | 0 | open-shop-half: 27 |
| 4 | T | 3 | 12 | 41 | 23 | 0 | 0 | open-shop-half: 48 |
| 4 | T | 3 | 20 | 41 | 26 | 0 | 0 | open-shop-half: 44 |
| 5 | S | 4.5 | 7 | 106 | 22 | 0 | 0 | open-shop-half: 44 |
| 5 | S | 4.5 | 12 | 106 | 29 | 0 | 0 | open-shop-half: 58 |
| 5 | S | 4.5 | 20 | 106 | 28 | 0 | 0 | open-shop-half: 55 |
| 12 | S | 6.7 | 7 | 126 | 45 | 3 | 3 | cell-edge: 3, non-shop-door: 3, open-shop-half: 83 |
| 12 | S | 6.7 | 12 | 126 | 76 | 2 | 2 | cell-edge: 9, open-shop-half: 150 |
| 12 | S | 6.7 | 20 | 126 | 66 | 0 | 0 | cell-edge: 3, open-shop-half: 85 |
| 22 | T | 4.0 | 7 | 25 | 2 | 1 | 1 | non-shop-door: 3, walk-lane: 1 |
| 22 | T | 4.0 | 12 | 25 | 1 | 1 | 1 | walk-lane: 1 |
| 22 | T | 4.0 | 20 | 25 | 0 | 0 | 0 | 0 |
| 25 | R | 2.8 | 7 | 36 | 11 | 1 | 1 | open-shop-half: 9, sidewalk: 9 |
| 25 | R | 2.8 | 12 | 36 | 11 | 1 | 1 | open-shop-half: 15, sidewalk: 12 |
| 25 | R | 2.8 | 20 | 36 | 16 | 0 | 0 | open-shop-half: 12, sidewalk: 9 |

`requested` là tổng floor(len × density) của block đủ điều kiện trước thử footprint. `rejected` đếm các lần thử placement, có thể lớn hơn requested; không được cộng hai trường thành một inventory. `bikes`/`rows` là member/metadata không rỗng sau trim; trong census, số accepted trước trim bằng số cuối, không có reservation rejection bị giấu. Tất cả 24 input complete; peak density không quá 1,3/m.

**Đường 0 có zero theo quy tắc được viết, không phải lý do để thu footprint hoặc lấn làn.** XD3 §7 (`XD3_SPEC.md:68`) quy định row depth 1,9 m, góc 90/75/60 và jitter 7°. §8 (`:78`) xác định walk lane/kerb, đồng thời dẫn sang source JSON để lấy quy tắc pass chính xác. `content/gfx/street_rules.json:1599`, pass `6 bikes`, ghi: “Rows in the spill zone (or kerb zone if spill < 1.9 m)” và “open-front shops keep their door bay half clear (kerb-side half only)”. `zones.walk` (`:1557`) đòi “continuous on P/S/T”; `zones.kerb` (`:1562`) sâu 0,7 m và cấm crossing carriageway trong body band.

Đo từ curb ra facade, đường 0 có hè 3,5 m: nửa kerb kết thúc tại 1,75 m, walk lane S bắt đầu tại 0,7 m và kết thúc tại 1,9 m. Do đó dải sau walk lane nhưng thuộc nửa kerb có bề rộng **−0,15 m**. Dải kerb thay thế chỉ sâu 0,7 m, không chứa được footprint 0,66 × 1,9 m ở các góc nguồn, kể cả jitter. Khi shop đóng, dải spill còn 3,5 − 0,7 − 1,2 − 0,05 = 1,55 m, cũng thiếu chiều sâu. Việc đo depth theo world/footprint hiện tại là đúng; loại cell-edge không thể biến đường 0 thành parkable. Ở trưa, có 68 open-shop-half và một cell-edge attempt; không suy diễn rằng toàn bộ block đã bị cell-edge loại.

Regression mới xác nhận zero cả ba giờ trên đường 0, 124 bays, requested trưa 29, dải half-bay không có bề rộng dương. Với canonical facts nguyên vẹn, đường 12 trưa có **ít nhất N=2 rows / 2 bikes**, đường 22 có **N=1 row / 1 bike**; test đo footprint thật ngoài walk lane/carriageway/building/pano, giữ envelope depth 1,9 m và half-bay nếu shop mở. Các row dương này ở frontage đóng/không phải open-shop; không tuyên bố shop mở ở mọi hè đều đủ chỗ.

Giữ nguyên `parked.js` từng byte và mọi pinned hash literal. Canonical full-plan hash vẫn:

`7ba93b1696a5da05e9c72eb19d90a9567ffd4a7e268f1363f32e8d352e8c2b25`

Main, hai lần chạy, cell đảo và shard worker 1/2/4 cùng hash; pass 1/2 items/wires/colliders/seq nguyên vẹn. Planner/worker không import Three hoặc DOM. Các assertions cũ về door 1,2 m, pole 0,4 m, tree 0,5 m, pano 3 m, lane, pitch, density peak và footprint overlap vẫn đạt.

## Visual, geometry ownership và disclosure

- Fit sau lean/extras dùng một factor `min(1,(width-.02)/size.x,(height-.02)/size.y,(depth-.02)/size.z)` cho X/Y/Z. `fitScale` giữ ABI array ba số bằng nhau. Ví dụ realization đầu trong probe: scooter near `[0.8343146650,0.8343146650,0.8343146650]`, underbone/manual near `[0.8133692978,0.8133692978,0.8133692978]`; trước đây Y/Z thường còn 1. Source bounds/fit của cả 10 type/LOD lưu trong probe JSON. Render scale không thay footprint vật lý.
- Helmet mirror/seat có brim/visor 12 tam giác và ridge 6 tam giác tại LOD0, tổng tối đa **36 extra tris/bike ≤ 40**. Chi tiết gắn theo shell kit ở mirror, dùng `CH.HELM` và kit material hiện có. LOD1 không thêm các chi tiết này. Test đếm triangles theo channel cho cả năm semantic type, kiểm same material và uniform fit.
- Test mới gọi liên tiếp `motorbikeGeometry('scooter')` và `motorbikeFarGeometry({rider:false})`, đòi object/attribute buffers/index độc lập. Sau build/update/dispose, source đang giữ và một `motorbikeGeometry('scooter')` gọi mới có attributes, index count và hash nội dung nguyên vẹn. Đây là guard cho thay đổi memoisation tương lai trong source kit.
- `frameStats().missingSourceVariants` có ba mục `{type,part,lods,needsLookApproval:true}`: manual_sport/body/0+1, ebike/body/0+1, bicycle/far_geometry/1. Danh sách trả bản sao riêng, tiếp tục công bố tới final C2/C3 approval. API đã mô tả rõ geometry runtime có đủ nhưng source look chưa được duyệt.

Baseline 13/13 tests đạt trước sửa. Hai red tests mới bắt đúng per-axis fit và disclosure rỗng (`red-new-tests.tap`); lần red tiếp theo bắt thêm chi tiết mũ vượt giới hạn (`red-new-tests-2.tap`). Candidate giữ đủ 13 tên cũ, tổng **17/17 pass, 0 fail/skip/TODO** (`final-contract.tap`), gồm canonical hash main/1/2/4.

## Browser probe thực sự chạy lại

Chạy **đúng một Chromium process và một lần visual fixture**, không cần sửa/rerun adapter sau đó. `/opt/box/game-shot.mjs` chụp game lite trước, preload evidence-only đóng game context rồi mượn browser đó để mở `tests/fixtures/gfx_xb5b4/visual.html`. Probe không gọi `tools/diag.mjs`, không phụ thuộc `--exclude audit`. Preload chờ probe khi game-shot kết thúc capture; watchdog ngoài chặn toàn bộ lệnh ở 600 s.

```sh
NODE_OPTIONS='--max-old-space-size=1536 --import /work/evidence/xb5b4fu/browser_adapter.mjs' \
  timeout 600s node /opt/box/game-shot.mjs --name capture \
  --out /work/evidence/xb5b4fu --root /work/repo --port 18279 \
  --path '/index.html?quality=lite&aq=0&labels=0' --time 12 \
  --shots 1 --frames 0 --w 640 --h 360 --settle-s 1 --title-shot off \
  --ready-timeout-s 360 --timeout-s 590
```

Exit 0. Chromium 156.0.8078.73, tier1, ANGLE/Vulkan SwiftShader, WebGL2, 640×360. Game capture vào được, 0 pageerror/console error/request JS-GLB cùng origin hỏng; một N1 request abort ban đầu nhưng lần tải cuối thành công, `assetFetch.failedCount=0`. Probe `ok=true`, đủ T3/T2/T2M/T1/T0, 0 browser/page/request errors. Số đo chức năng, không dùng CPU frame time/FPS để kết luận hiệu năng.

| Profile | Near/mid/far tại 9 m | Calls | Active tris | Submitted tris | Programs sau warm | Memory sau dispose |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 53/0/0 | 1 | 56458 | 58802 | 3 | 0 geometry / 1 shared texture |
| T2 | 53/0/0 | 1 | 56458 | 58802 | 3 | 0 geometry / 1 shared texture |
| T2M | 42/11/0 | 2 | 46032 | 47816 | 3 | 0 geometry / 1 shared texture |
| T1 | 33/20/0 | 2 | 38098 | 39554 | 3 | 0 geometry / 1 shared texture |
| T0 | 0/53/0 | 1 | 7674 | 7674 | 3 | 0 geometry / 1 shared texture |

Mỗi frame ở 9/60/150/301 m đều có `renderer.info.render.calls == frameStats.calls` và triangles bằng `submittedTriangles`. Cả năm profile ở 60 m: một call, 7.674 tris/53 mid member. 150 m: T3/T2/T2M một call, 18 tris từ 9 row cards/53 member; T1/T0 không vẽ. 301 m: tất cả zero. T0 không near ở mọi frame; T1 không có draw ngoài 80 m. Node test bổ sung các boundary 80/80,01 m. Không identity duplication, không có cache key/program mới sau warm ở bất kỳ frame/profile nào.

54 tile bakes (18 mỗi T3/T2/T2M) đều có opaque pixels, nhỏ nhất 627; T1/T0 không dùng atlas theo policy. Trước đo ownership đã prime renderer DFG_LUT: baseline `{geometries:0,textures:1}`. Sau mỗi profile, actual renderer memory trở về đúng baseline, warm registry về mức gốc, owned geometry/buffer/variant/texture/RT/canvas/GPU/CPU đều zero. `bakePeakBytes` là high-water lịch sử, không tính là resident leak.

`probe.json` lưu đầy đủ frame/bake/geometry/disclosure; `probe-summary.json` là bảng gọn. `near.png` là ảnh near lấy ngay ở frame T3/9m, đã xem và có bike silhouettes rõ; `capture/01.png` là capture game. Synthetic near view không thay golden C2/C3. Dispose được chứng minh trong browser; context restore vẫn có Node proof, không gán browser restore PASS.

## Kiểm tra cuối và phạm vi

| Lệnh / gate | Kết quả | Evidence |
| --- | --- | --- |
| `node /work/attach/XB5b4-in/check.mjs inputs` | exit0, 5/5 | inputs.log |
| `node /work/attach/XB5b4-in/check.mjs requires` / `provides` | exit0, 12/12 và 2/2 | requires.log / final-gates.log |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b4_contract.test.mjs` | exit0, 17/17, 0 skip/TODO | final-contract.tap |
| `test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json` | full=false, 56/1200 files | selector-preflight-final.json |
| Selector `--run` cùng base | exit1; `TEST_SELECT pass=461 fail=3 files=56 ms=508390 skip=17`; ba lỗi kế thừa | selector.log |
| Chromium capture + borrowed visual probe | exit0, tất cả assertions đạt | browser-capture.log, probe.json, near.png |
| `check.mjs scope` nguyên attachment | exit1 do contract còn tag/allowlist XB5b4 cũ | scope-exact.log |
| Cùng checker, contract follow-up bên evidence | exit0, 8/8 paths và append-only đạt | scope-task.log, scope-contract/ |
| `git diff --check` | exit0 | diff-check.log |
| `check.mjs brands` nguyên attachment | exit1, inherited KNOWLEDGE lexer | brands-exact.log |
| Scanner riêng phần mới + forbidden guard | exit0, 8 files/EOF fragment 0 hit | supplemental-checks.json |
| Post-commit accept_check | chạy sau commit theo primer; kết quả được lưu ngoài repo | accept-check.json, accept-check.log |

Attachment `CONTRACTS.json` chỉ cho `docs/XB5b4_REPORT.md`, `docs/gfx/XB5b4_API.md`, và EOF header `XB5b4`. Vì task FU cho thêm report FU và header `XB5b4FU`, nguyên scope check đương nhiên nêu đúng hai chênh lệch đó. Không sửa attachment/checker; bản checker bên evidence giống từng byte, chỉ contract data đổi `tag=XB5b4FU` và thêm đúng report FU vào allow. Đây là áp dụng task thắng contract cũ, không tăng phạm vi code.

Brand scanner nguyên bản ném `KNOWLEDGE.md: Unterminated string at 2398300`; chạy chính scanner trên full snapshot KNOWLEDGE trước thay đổi cũng ném cùng lỗi/offset. Prefix byte gốc giữ nguyên, chỉ một section EOF mới. Quét supplemental dùng cùng scanner và denylist, toàn bộ code/fixtures/docs mới cùng EOF fragment không có hit/construct cấm. Không chỉnh scanner hay nội dung KNOWLEDGE kế thừa; supplemental không biến full brand gate thành PASS.

Selector giữ 17 ENV skips tách khỏi test của việc này (17/17, không skip). Đối chiếu ba failure theo đúng tên:

- `E10 every pinned Git, host or box input declares its environment contract`: 12 external-input entries chưa gate trong snapshot hiện tại (báo cáo XB5b4 cũ có 11). Test và các entry không được sửa trong follow-up.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: vẫn là cạnh `js/gfx/street/input.js -> js/gfx/kits/plan.js`; input và test nguyên byte.
- `immutable authored provenance, pass1/2 bytes, source words and no caller mutation` trong `tests/gfx_xb5b5_contract.test.mjs`: pin `wires.js` cũ `95aa1c4525d85b35102cc42763d0baa6e462835c7f5b8366da150e12bc0e081c` khác source snapshot `010f8a84528734201248aed80ec94fda1ff0b03cce8651bb0ec523c7c963477b`. Cả wire source và test nguyên byte so với snapshot cung cấp; chạy độc lập cũng lỗi đúng tên/pin (`xb5b5-current.tap`, 23 pass/1 fail). Không repin test hoặc sửa wire ngoài allowlist.

`inherited-content.json` ghi so sánh byte và SHA-256 của năm tệp gây/ghi nhận lỗi với snapshot trước commit. Các failure mới từ implementation follow-up: **0**; post-commit acceptance còn chạy lại các tệp lỗi trên base để xác nhận phân loại. Không sửa hoặc che inherited failures để biến tổng selector thành xanh.

Không nhận GPU/look/world-budget PASS từ box. `budget.complete=false` trong probe vì thiếu actual other-producer/world totals. Composition EVERY-cell, golden C2/C3, look approval ba variant, browser context restore và GPU/Gate B vẫn thuộc chủ tích hợp/host. `tools/diag.mjs` không là điều kiện acceptance của việc này.

STATUS: GO — hoàn tất phạm vi XB5b4FU; 17/17 tests và browser 5/5 PASS, hash giữ nguyên; ba lỗi selector/brand lexer kế thừa và các gate world/look/GPU của host được công bố riêng.
