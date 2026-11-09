# XB5b8 — activation/coverage/world budget, chưa được nghiệm thu

Candidate đăng ký đủ tám pass và thêm coverage có thể khôi phục, nhưng **chưa đủ điều kiện kích hoạt an toàn**. Cổng whole-world trả exit1 vì thiếu số đo/đầu vào và hết thời hạn ở các ô nặng; không có chứng nhận ngân sách toàn thành phố. Cờ mặc định vẫn OFF. Các báo cáo XB5b trước đây chỉ là snapshot, không được dùng làm gate hoàn tất.

BASE của archive là `7f3809b92dc1e9afe096b44791512670c5234b23`; FACTS ghi dispatch noibo `e0509617455658afc03999eab206c68284b02186`. Manifest `/work/attach/XB5b8-in/SHA256SUMS` có SHA256 `a60c07cda1f9956f21b5c6ff70bff54ae2ff8aeefe417845124f240ea0b255d5`. Primer SHA256 `0644e1c3e4ae8f77974e6aa46a1feb7dff6f6356fd810e53e394065f8db0fe2e`. Đã kiểm inputs6/6 và REQUIRES27/27 trên actual BASE trước sửa. `source-provenance.json` ghi đủ48 pin FACTS/base/candidate: KNOWLEDGE, meshes, materials, cull, wires, generator, scanner và wire_material đã khác FACTS ngay tại dispatch. Các nguồn code upstream đó giữ nguyên; KNOWLEDGE chỉ append. `immutable-sources.json` xác nhận14 nguồn renderer/budget/flags/golden/scanner/diag vẫn nguyên byte.

Bằng chứng ở `/work/evidence/xb5b8/`; API tại `docs/gfx/XB5b8_API.md`. Không thêm asset, tải mạng, cài gói, push, sửa generated data hay gọi tác tử con. Các worker_threads là worker tính toán được task yêu cầu, không phải tác tử. NODE_OPTIONS giữ heap1536MiB; world audit dùng một worker1024MiB, không dựng city mesh. Các lệnh dài có timeout. Không suy luận FPS/performance từ SwiftShader.

| Phần | Kết quả và bằng chứng |
|---|---|
| 1. Registry/ABI | PASS phần registry: PASSES chứa actual objects1..8; STREET_PASS_IDS frozen và đối chiếu registry. `placeStreet` dùng createDressingState/finishDressingPlan cùng decal finalizer. `adaptInput` dùng prepareStreetInput, surfaceY, facade/evidence thật. Các Provides đều import/call trong test và check.mjs4/4. |
| 1. Dispatch1/2 | PASS trên tape thật8 pole/12 side/4 span: items/wires/colliders byte-identical đủ5 profile; không đổi producer wires/poles. `dispatch-stream.json`, `green-final.tap`. Chưa có toàn-world raw legacy stream ở Node. |
| 1. Readiness/time | PASS test delayed renderer, reject thiếu decal art, restore failure/dispose/context loss; QA/API được giữ và có ready/pass/frame/resources. DayNight.t, rendered weather và ngày tree thật được đọc khi đứng yên; bỏ bloom-share nội suy khỏi calendar key. Tuy nhiên visual owner vẫn rebuild khi plan đổi: **FAIL yêu cầu giữ static geometry/resources**. |
| 2. Coverage | PASS test slot/category, bins/bikes/stall tables, actual matching colliders, per-ID atlas/null/failure, uncovered basket/road stall/owner faces. Phần props/hook commit riêng. **FAIL placement-prevention**: legacy placement và occupancy vẫn chạy trước readiness; chỉ retained lists, masks và collider được thay có thể đảo ngược. Không nhận đạt toàn §2. |
| 3. World budget | FAIL/incomplete, CLI exit1. Liệt kê19398/19398 ô/profile, không omitted/unexpected; mỗi profile151 ô active đo được,184 ô active thiếu đo,19063 ô không có placement canonical. Không có số đo golden/full pipeline; không có exit0 thế giới thật. |
| 4. Integration | Named test15/15 pass,0 skip/TODO. Red BASE ban đầu0/2, mở rộng1/15. Mutation thực1600 >800 exit1, cost rows/cells thiếu bị từ chối. 1/2/4 worker thật cùng hash520 placement records; **seq cục bộ bị loại khỏi hash**, chưa chứng minh full canonical plan/shard seq. Selector có12 lỗi mới ngoài phạm vi/test pin bất biến, xem dưới. |

Các tệp thay đổi chỉ trong allowlist: `js/gfx/street/{place,index}.js`, `js/{props,shopsign_atlas}.js`, `tools/gfx/street_budget.mjs`, test mới, bốn fixture nhỏ dưới `tests/fixtures/gfx_xb5b8/`, hook test được phép, báo cáo/API và đúng một section `## XB5b8 (2026-11-08)` ở EOF KNOWLEDGE. Hook tái dựng nguyên bản giữ SHA `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`; không repin/giảm assertion. Không sửa các test cũ khác để làm xanh.

Các commit triển khai: `62da6f3` chứng minh đỏ; `1d609a7` registry/adapter/atlas/budget; `e80924a` **riêng props + exact hook**; `af42b33` integration và sửa import sớm tạo geometry ở OFF. Commit sau ghi mở rộng chứng cứ/lifecycle và tài liệu. Mỗi commit có trailer Co-Authored-By theo yêu cầu.

Lệnh và kết quả chính (cwd `/work/repo`, heap1536MiB; log giữ đầy đủ command/exit):

| Lệnh | Exit | Bằng chứng |
|---|---:|---|
| `timeout 30s node /work/attach/XB5b8-in/check.mjs inputs` | 0 | `inputs-base.log`, `inputs.log`;6/6 |
| `timeout 30s node /work/attach/XB5b8-in/check.mjs requires` | 0 | `requires-base.log`, `requires.log`;27/27 |
| Named test bản đầu, copy vào pristine git-archive BASE | 1 | `red-base.tap`:2 lỗi đúng `[1,2]`/tool absent,0 skip/TODO |
| `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b8_contract.test.mjs` | 0 | `green-exact-final.log`, `green-exact-final-exit.json`:15 pass,0 fail/skip/TODO,16.915s. Bản TAP cùng test: `green-final.tap`. |
| Cùng named test cuối trên `/work/base-red`, thêm `--test-reporter=tap` | 1 | `red-latest-base.tap`, `red-latest-base-exit.json`:1 pass/14 fail,0 skip/TODO; registry/tool vẫn là lỗi mong đợi. Không dùng module absence phát sinh làm bằng chứng đỏ độc lập. SHA test hai cây cùng `0c10147a15c4a1c27e7511c3a5d54ed4762094242de6302a02d1359e17ba40a9`; tracked BASE không đổi. |
| `CHROME_PATH=/usr/bin/chromium timeout 600s node tools/diag.mjs --software --quality lite --port 18279` | 1 | `diag.log`, `diag-exit.json`; owned server đóng trong finally |
| `timeout 1200s node tools/gfx/street_budget.mjs --profile all --json` | 1 | `world-budget.json` (~7.7MB), `world-budget-exit.json`, `world-budget-summary.json`;1082.028s |
| CLI T3 `--fixture tests/fixtures/gfx_xb5b8/budget-cap.mjs --json` | 1 | `budget-cli-mutation.json`:actual1600,unchanged limit800,1600 IDs |
| `timeout 120s node tools/waterbfs.mjs` | 0 | `waterbfs.log`, `water_debug.png`;5 đích tới được |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base 7f3809b92dc1e9afe096b44791512670c5234b23 --run` | 1 | `selector.log`, `selector-exit.json`, preflight full=false136/1227 |
| `timeout 30s node /work/attach/XB5b8-in/check.mjs provides` | 0 | `provides.log`;4/4 |
| `timeout 30s node /work/attach/XB5b8-in/check.mjs scope --base BASE` | 0 | `scope.log`; allowlist/fixtures/append-only |
| `timeout 30s node /work/attach/XB5b8-in/check.mjs brands --base BASE` | 1 | `brands.log`; inherited KNOWLEDGE lexer failure, không sửa scanner |
| `timeout 30s git diff --check` | 0 | `diff-check.log` |
| `timeout 30s node /work/attach/primer/accept_check.mjs --tag XB5b8` sau commit sạch | 0 | `accept-check.log`, `accept-check-exit.json`; `ACCEPT_SUMMARY ok=1 status=PARTIAL fails=-`. Nhánh PARTIAL chỉ kiểm dạng báo cáo, không chạy các gate riêng của GO. |

`TEST_SELECT pass=1178 fail=23 files=136 ms=701804 skip=25` là dòng nguyên văn. Không chạy whole suite hoặc full fallback. Selector chạy với `NODE_OPTIONS=--max-old-space-size=1536 --import=/work/evidence/xb5b8/selector-browser-guard.mjs`: task chỉ cho một browser diag, nên guard từ chối import Playwright, giữ bài bị chặn là FAIL, không skip/làm giả PASS. Các bài phụ thuộc browser E9/XB2c/G17b/G9 thuộc host follow-up. Scanner preflight vẫn full=false. Thay đổi cuối sau selector chỉ tăng assertion/cost evidence của test thị trường; named suite đã chạy lại, production byte không đổi.

`base-comparison.tap` chạy đúng16 tệp fail trên archive BASE có Git object BASE cục bộ và symlink deps sẵn có, cùng browser guard:123 pass/11 fail,0 skip/TODO, exit1. `failure-comparison.json` đối chiếu đủ23 tên:

- **4 inherited**: E10 environment census; XB2a static isolation; XB5b5 pin wires; XB5b9 CPU source pin meshes.
- **7 browser-blocked**: E9 real-font1, XB2c cache2, G17b DOM2, G9 phone2. Không gọi là lỗi runtime đã xác nhận hay PASS.
- **12 new/unresolved**:3 assertion registry inert `[1,2]` (street_place, XB5b2, XB5b6);4 test span/stream XB5b6/XB5b9 đòi callback tape cũ/whole-plan hash;5 G4a–e offGraph. Registry cũ/hash toàn plan không tương thích ABI8pass; callback normalization gọi thêm crossSection ngoài tape. Không repin hoặc phát hiện tên test để né.
- `offgraph-explain.json`: BASE không có unknown edge; candidate làm reachable ba biểu thức `import(new URL(...))` trong render.js/decal_render.js upstream, scanner coi unknown và đưa mọi JS vào offGraph. Các upstream/scanner đó read-only. OFF runtime resource test vẫn0, nhưng các static isolation gate **FAIL mới**, không được che bằng test runtime.

Chi phí thực đo trong fixture T1 có readiness thành công (renderer recorder, không phải GPU): `lifecycle-costs.json`. Buổi sáng07:00 street6 calls,30544 active/32324 submitted triangles; session2 3 calls/31500 submitted.23:00 street5 calls,416 active/1012 submitted; session2 2 calls/188 submitted. Shadow0 trong phép thử này. Geometry bytes5507076→630500; texture3145728; CPU backing9793588→4127048; canvases4; warm registrations19→17. T1 policy disables ground decals hợp đồng, không phải che missing art T3. T3 readiness test reject “decal art unavailable”; `readiness-failure.json`. `buildStreetVisuals` và resource ownership upstream nguyên byte, shared library không dispose. Bài OFF đo constructor geometry/material/atlas và exact boot hook: absent/`gfx2=0` đều0 allocation/0 factory call; không thay thế pixel parity toàn game.

Test clearance dùng actual transformed awning cloth vertices ≥ground+2.6m, bike footprint nằm đúng cell, groundY nhận surfaceY; group/parent joins, nested profile IDs và no caller mutation đều được assertion. Đây là fixture proof, **không phải toàn-world transformed clearance certificate**. Synthetic T3 output có pass counts `[6,1,26,32,26,104,12,22]`, mọi pass nonzero. Hash placement main/shuffled và1/2/4 nonempty worker là `2704d21df675528a26c0884f84b0c9961916fa1e9e21d38571590dd6b70dbfd1` (520 records, seq excluded). Stream dispatch1/2 có5 hash riêng trong `dispatch-stream.json`, byte-equality được kiểm, không suy từ marker.

World budget giữ nguyên DRESSING_LIMITS: calls session2/whole street29/57,24/48,14/27,11/21,6/12; submitted triangles420000/900000,280000/600000,126000/270000,70000/150000,null/null. T0 được báo against whole-world400000, không tạo share. `checkStreetBudget` gọi real dressingCosts cho từng plan có thể xử lý, cap check dùng actual dressingItems/sign/bikes/decals và per-span wire count. Kiểm batch13+2+1, shadow riêng, full evaluate(budget.js) chỉ nhận correlated world sample.

| Profile | Ô lớn nhất **trong tập đã đo**, không phải worst toàn-world | Street submitted | Session2 calls / street calls | Shadow submitted |
|---|---|---:|---:|---:|
| T3 | -1:-10 |1128|2 / 2|176|
| T2 | -1:-7 |840|1 / 1|0|
| T2M | -2:-10 |420|1 / 1|0|
| T1 | -2:-10 |196|1 / 1|0|
| T0 | 0:-4 |2|1 / 1|0|

Các số nhỏ trên chỉ là ô ít nội dung đã đo được, **không phải bằng chứng thành phố nằm trong budget**.920 row measurement thiếu:160 cần live atlas/card/decal;100 profile-cell row timeout;660 row chưa đo trước audit deadline18phút.760 row counts thiếu;480 golden measurement thiếu (48 source scene/condition/camera ×2 pc/phone ×5 profiles);24 full-world rows thiếu;1 legacy-stream thiếu. Canonical input thật4562 side/9321 frontage/12340 bay dùng rbData/rbGrid/core-compatible plan, không thu gọn core1600. Node producer không có legacy pole/span evidence. Golden metadata dùng immutable resolveCamera/conditionToHook và phone overrides, nhưng không có actual cost measurement để nhận gate. Mutation cells/cost rows fail-closed, không double limits hoặc clamp counts.

Diag dùng đúng script nguyên bản, một Chromium process: tier1/lite, SwiftShader; hpReady63773ms, start72256ms; giao thông74 vehicles/10 walkers, mọi wrongSide/offRoad/wrongWay/overlap/outside/...0, không lỗi JS báo. Exit1 do `audit/herokit_keep_v1.json` không có trong HEAD. **Giới hạn thao tác**: unmodified launcher dùng1280×720 và không block SW mặc định, khác hướng dẫn hộp ≤960×540/blockSW; đã ghi, không chạy thêm browser để che. Diag mặc định OFF, không chứng minh ON street/glyph/matrix. Không có ảnh matrix vì nhiệm vụ giao XB5b cuối, không dùng timing diag làm perf.

Brands gate chính thức FAIL sau append KNOWLEDGE: nguyên base và candidate cùng `Unterminated string at 2407439`. `brand-supplement.json` chạy **scanBrandText nguyên bản**, allowlist nguyên bản, so inherited hits và đúng guard SVG/network/emoji của check.mjs trên tất cả thay đổi và phần EOF append:0 hit mới/0 forbidden/0 errors, appendOnly=true. Không sửa kiến thức cũ để né lexer; supplemental PASS không thay thế official FAIL.

Host actions cần thiết trước acceptance: chủ renderer/material cung cấp XD3 decal rows/art và khả năng đo live topology từ Node hoặc port đo tương thích; nguồn legacy poles/spans thật và correlated world samples; xử lý thời gian plan/canonical sharding/seq, retention static owner và placement-time suppression; chủ các test/scanner quyết định migration ABI/known import edges; chạy lại world CLI cho exit0 thực cùng mutated exit1. Cần đủ world/golden visibility, actual glyph bounds/crops, transformed clearance và source inputs missing. Không có quyền sửa producer/assets/scanner/test pins ngoài allowlist trong lượt này.

DeferredToGateB: GPU frame/VRAM, màu/night emissive, wire alias T3/T1, OFF base/base-repeat/final matrix, combined gfx2=1 qua XB10b+XB2cH,48×5 golden và OFF9boot do XB5b nhận,8 cảnh4060+890M phone, bench điện thoại theo spec (OLED Care off), owner review24h. **Không mục deferred nào PASS**. Final self-review ở `/work/evidence/xb5b8/self_review.md`; `scope-audit.json` và `diff-stat-final.txt` đối chiếu14 tệp allowlist, fixture5815byte, KNOWLEDGE append-only; `input-pins.json` lưu6 SHA đầu vào. Candidate này chỉ là bàn giao PARTIAL, không được nhận safe activation/whole-world gate.

STATUS: PARTIAL: thiếu world-budget/readiness data, static retention và placement suppression chưa đạt; còn12 lỗi selector mới, brands/diag gate trượt.
