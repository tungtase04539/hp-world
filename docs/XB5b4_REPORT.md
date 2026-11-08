# XB5b4 — hàng xe đỗ pass 6 và kit adapter

Cập nhật XB5b4FU: contract **17/17**, hash main/1/2/4 worker giữ nguyên; probe browser chạy lại **5/5 profile PASS**, 54 tile bake có hình, ownership về primed baseline và không có program mới sau warm. Đo 6 đường × 3 giờ giải thích zero ở Quang Trung theo half-bay/lane; Lạch Tray 12h có 2 row hợp lệ. Fit đã đổi sang đồng đều, mũ near thêm vành/gờ, ba variant tự dựng công khai `needsLookApproval:true`. Xem `docs/XB5b4FU_REPORT.md` và `/work/evidence/xb5b4fu/`. Planner/visual factory vẫn **inactive**; world/golden/Gate B thuộc composition/host. Diag thiếu audit là artefact box, không là acceptance item của follow-up; lỗi lexer KNOWLEDGE thuộc host.

Các mục dưới giữ số đo và lỗi **lịch sử XB5b4** trừ chỗ ghi cập nhật FU; các commit/provenance cũ không dùng làm tiền điều kiện follow-up.

## Base, đầu vào và phạm vi

- `BASE=$(git rev-list --max-parents=0 HEAD)` = `23a60c11ccb5eb1bd6cceb0e7900f61a325ab8bb`. Đây là snapshot gốc của box, không có noibo history. FACTS pin `noibo/e0509617455658afc03999eab206c68284b02186` chỉ là provenance đầu vào.
- Đã đọc primer trước exploration, COMMON, XD3_SPEC, FACTS, CONTRACTS; SHA256SUMS 5/5 và REQUIRES 12/12 trên dispatch base trước sửa. Không thực hiện upstream split theo API dự đoán.
- Manifest SHA-256 `ac39a58d1952d98b9d3a132c0a4a88b01d764b167d500a04defc9c190e17fa57`; COMMON `6fed0c69614d076ad14f9510c4f2604fdd660f14fd1499e9786d25ca117c74b0`; CONTRACTS `5cf08715a2d8f75574a242272c0e3c33ce313e525eea27b2d590a150b68a3ac5`; FACTS `17aba21dc07df8ebcb40cf05547c95a5b7966daedc5b90963f5a94b267d12ede`; XD3_SPEC `a6bff0170d0c4ad9902f2ef057cf2348401f5e2dff630a7281d9ef7d575c171e`; checker `5a410138ea4f0d0621d8c993b3c6b53227455cf18fd0456d9e801dffecdb906e`.
- Source JSON nguyên byte: street_kit `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`; street_rules `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`; sign_system `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`. Test assert pins và danh sách 67 kit item nguyên vẹn.
- Các file thay đổi: hai module `js/gfx/street/parked.js`, `parked_render.js`; test `tests/gfx_xb5b4_contract.test.mjs`; bốn fixture nhỏ `input.mjs`, `worker.mjs`, `visual.html`, `visual.mjs`; report này, `docs/gfx/XB5b4_API.md`; một section EOF trong KNOWLEDGE. Không đổi file ngoài allowlist, generated data, asset, dependency, hook, flag hoặc vehicle template. Không game hook, collider thế giới, install, subagent, push/deploy.
- Evidence nằm tại `/work/evidence/xb5b4/`. `source-pins.sha256` giữ pins actual dispatch của context/layout/seed/street_data/models_kit/vehicles/props/viewev/diag/launch. Các lần thử thất bại được giữ nguyên, không ghi đè thành PASS.

## 1. Planner pass 6

`parkedPass={id:6,name:'bikes',run(state)}` và helper `prepareParkedInput` dùng ABI actual XB5b1. Planner thuần, không import Three/DOM/producer kerb hoặc seating. Nó đọc normalized bays, canonical choices, explicit hour/weather, prior reservations và measured view evidence. Density là source class × use × family/overlay × hour × night × `rho/0.5` (hoặc fallback=1 có đếm), chặn 1,3/m. Không nhân thêm 0,5; zero giữ zero. Raw SL `vb` cần được giữ qua helper trước normalization, hoặc inject lại callback từ SL gốc; helper mặc định có đường `evDensity` thật.

Pitch đề xuất 0,68/0,76/0,95 m đo giữa tâm liên tiếp, angle 90/75/60, yaw/lateral jitter 7°/0,12 m; facing run 4–12; gap đo theo mép footprint 0,9–1,4 m sau 6–14 member. Footprint đã quay và envelope gồm lean/extras được đối chiếu door/pole/tree/walk/pano/carriage/prior occupancy. Geometry không vừa thì ghi reject, không thu nhỏ footprint để nhận placement. Non-shop door 1,2 m và nửa phía facade của shop mở được giữ trống. Đêm 22–05 ×0,15 trừ authored night/always; residential chỉ 07–21 theo curve đảo. Thiếu hour skip có diagnostic.

`state.bikes` chứa member count1 thật; `bikeRows` chứa stable member ID và footprint, metadata count0 không ăn thêm cap. Row rỗng không publish. Shared atomic group/trim giữ nested IDs và transforms; private occupancy T3 không bị bỏ khi chọn profile. Không thêm unknown item vào kit67. ABI passCounts đếm descriptor, nên số xe phải đọc `bikes.length`, không đọc `passCounts[6]`.

Hai lần chạy, cell đảo và shard 1/2/4 worker không có loader DOM cho cùng canonical full-plan hash cuối:

`7ba93b1696a5da05e9c72eb19d90a9567ffd4a7e268f1363f32e8d352e8c2b25`.

Test còn chứng minh pass6 không đổi items/wires/colliders/seq sau pass1/2. Seq mới chỉ gán ở finishDressingPlan. Known-zero, .25/.5 density, fallback, sáu street classes và năm overlays đều có assertion hành vi. Main/worker đều dùng seed theo ID, không dùng thứ tự worker placements làm neighbour facts.

Số đo `measurements.json` (Node, candidate cuối): synthetic 240 m có 204 member/34 row sau door/pano rejection. Khoảng hở nhỏ nhất từ footprint: mặt pole 0,867349 m (cần 0,4), mặt tree 0,611976 m (cần 0,5), pano centre 3,105550 m (cần 3), mép walk lane 0,310459 m; khoảng cách ngang tới tâm non-shop door 0,900693 m (half-width cần 0,6). Hai footprint xe gần nhất cách 0,000909 m, không overlap; không nhận khoảng hở rộng giữa mọi xe. Test đo pitch và row gap thật, không chỉ kiểm descriptor.

Mẫu Node `ROADS_DT[0]` có 124 bay, 120 evidence side-slot, 4 fallback, requested29 và **0 xe hợp lệ** do open-shop half/cell-edge. Không coi đó là empty-world budget PASS. Probe riêng bốn road × giờ7/12/20/23 được giữ trong `real-roads.json` (snapshot trước chỉnh pitch, ghi rõ để không nhận là số cuối). Test candidate cuối còn kiểm Phố Lạch Tray (`ROADS_DT[12]`) có member/row hợp lệ và không orphan. Đây là sample, chưa phải EVERY real-world cell scan của composition.

## 2. Visual adapter

`buildParkedRows(plan,options)` trả `{meshes,ready,update,frameStats,dispose}`. Reuse geometry riderless thật: scooter/underbone kit, `motorbikeFarGeometry({rider:false})`, `bikeGeometry(true)`; adapter manual có tank/engine/frame/exhaust tự dựng, ebike có bicycle frame/battery/hub/rack, far bicycle diamond frame tự dựng. Không nhầm G5 truck thành bike. Source mix 52/30/8/7/3 được seed và test mọi đường silhouette. Tất cả source types có adapter code; **look của variant tự dựng chưa được final C2/C3/GPU chấp nhận**.

Paint resolve từ BIKE_PAINT; PARKED bit qua optWord tắt lamp, không rider limb. Mũ/áo mưa/cover được seed từ source extras; không brand/livery/font/asset mới. Geometry sau lean/accessory fit trong envelope chung 0,66×1,9×1,5 m. XB5b4FU đã thay fit từng trục bằng một hệ số đồng đều; footprint planner không đổi. Tests đo vertex thật, finite bounds và nested pitch/roll/scale, giữ caller plan/source geometry nguyên vẹn.

Mỗi cell tối đa hai batch/draw: near và mid/card chung. Near stream theo tập member đang gần; mid resident; không material/draw mỗi xe, không concatenation 67 variants. DrawRange loại nhau theo identity. Near 40/40/25/20/0 m, profile cap vẫn binding; far >120 m chỉ T3/T2/T2M, T1 dừng <=80 m, T0 chỉ mid. Whole row chỉ chuyển card khi mọi member ở band phù hợp; những row trên boundary tiếp tục mid để không mất member.

Row card bake actual far geometry qua injected renderer, hai hướng nhìn/row, render-target atlas bounded, không file asset. Restore renderer state trong finally; async lỗi/early dispose/context loss dọn ownership, restore rebake, idempotent disposal gỡ listener/warm registry. Shared kit material/source library không dispose. Failed build và LOD memory overflow dọn mesh trước khi trả lỗi. API chi tiết ở `docs/gfx/XB5b4_API.md`.

Bảng dưới là Node geometry accounting **cuối của XB5b4, trước FU** (số browser mới trong báo cáo FU), scene synthetic wet60 m có53 member/9 row, camera gần9 m; recording renderer không phải chứng nhận raster/GPU:

| Profile | Near/mid/far identities | Calls | Active tris | Submitted tris | Owned GPU upper B | CPU backing B |
| --- | --- | --- | --- | --- | --- | --- |
| T3 | 53/0/0 | 1 | 56.044 | 58.388 | 11.597.564 | 8.793.808 |
| T2 | 53/0/0 | 1 | 56.044 | 58.388 | 11.597.564 | 8.793.808 |
| T2M | 42/11/0 | 2 | 45.708 | 47.492 | 7.172.640 | 7.366.052 |
| T1 | 33/20/0 | 2 | 37.810 | 39.266 | 4.760.432 | 5.668.580 |
| T0 | 0/53/0 | 1 | 7.674 | 7.674 | 1.069.580 | 1.205.936 |

60 m: cả năm profile một mid draw/7.674 tris. 150 m: T3/T2/T2M một draw/18 card tris đại diện53 member; T1/T0 zero. 301 m: tất cả zero. Counts gồm cả optional vertices bị shader collapse, không tráo active/submitted. Shadow mặc định off; bật cần explicit shadowPasses, tests gate cả shadow calls/submitted triangles.

Limits derive từ imports thực: session2 calls29/24/14/11/6, street total57/48/27/21/12; triangle allowance420k/280k/126k/70k/null. T0 giữ null street share và gate pipeline400k. Tests kiểm exact cap boundaries mọi profile, +1 vượt từng world budget field, memory overflow, cell2-call và identity uniqueness tại các mốc LOD. `budget.complete=false` nếu thiếu measured other-producer/world totals; reservation pass1/2 không thay được admission toàn thế giới. Không dùng việc ẩn nội dung để tuyên bố ngân sách cuối đạt.

GPU upper báo geometry buffer + RGBA/depth RT; CPU báo backing/range copies/variant cache riêng. Upper bound không vượt whole-profile384/256/96/48/16 MiB, maxBufferBytes chỉ giảm được ngưỡng. Atlas/material/buffers phải tính cùng các producer khác lúc composition. Node disposal về0 geometry/buffer/variant/texture/RT/canvas/warm/GPU/CPU và0 listener, không dispose shared resources. `bakePeakBytes` là peak lịch sử317.952 B, không phải resident leak.

## 3. Red/green và gate box

Red commit `beeeef4` đi trước implementation `6e0f6fc`; refinement `9f393d4` sửa planner thuần, pitch/geometry checks và resource failure handling. Commit docs riêng có trailer co-author yêu cầu. Không sửa immutable existing tests/pins để đổi lỗi nền thành green.

Các command dùng NODE_OPTIONS=--max-old-space-size=1536, timeout; một heavy process/browser mỗi lúc. Red được chạy trong pristine git-archive BASE ở `/work/base-red`, chỉ chép test mới/fixture nhỏ; không chép implementation. Log TAP red cuối là lỗi mục tiêu, không phải lỗi môi trường/dependency.

| Gate / command | Exit, kết quả | Evidence |
| --- | --- | --- |
| `timeout 30s sha256sum -c SHA256SUMS` tại input dir | 0,5/5 | `sha256sums.log` |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs inputs` | 0,5/5 | `final-inputs.log` |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs requires` | 0,12/12 base và candidate | `requires-base.log`, `final-requires.log` |
| BASE `timeout 900s node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5b4_contract.test.mjs` | 1, Missing parkedPass and/or buildParkedRows;0 skip/TODO | `red-final-base.tap`, `.exit` |
| Candidate `timeout 900s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b4_contract.test.mjs` | 0,13pass/0fail/0skip/0TODO | `final-new-test.log`, `final-gates.json` |
| Selector `--json` preflight | 0,full=false,62/1192 | `selector-preflight-complete.json` |
| `timeout 1200s node /work/attach/primer/test_select.mjs --base 23a60c11ccb5eb1bd6cceb0e7900f61a325ab8bb --run` | 1, `TEST_SELECT pass=430 fail=2 files=62 ms=369443 skip=23`; chỉ2lỗi nền | `complete-selector.log`, `.json` |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs provides` | 0,2/2; có imported behavioral proof | `final-provides.log` |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs scope --base "$BASE"` | 0,10/10đường dẫn trong allowlist | `final-scope.log` |
| `timeout 30s node /work/attach/XB5b4-in/check.mjs brands --base "$BASE"` | 1,lexer lỗi trên KNOWLEDGE nền; FAIL | `final-brands.log`, `brands-base-knowledge.log` |
| `timeout 30s git diff --check` | 0,không whitespace error | `final-diff-check.log` |

Selector cuối đủ report/KNOWLEDGE: `TEST_SELECT pass=430 fail=2 files=62 ms=369443 skip=23`, exit1. Lượt60file trước append KNOWLEDGE: `TEST_SELECT pass=407 fail=2 files=60 ms=383354 skip=23`, exit1; cùng hai lỗi nền. Các tệp thêm bởi docs đã được chọn lại, không dùng kết quả lượt trước thay cho chúng.

Selector trước refinement: `TEST_SELECT pass=386 fail=2 files=54 ms=372202 skip=17`, exit1. Hai lỗi được chạy nguyên tên trên BASE bằng `timeout 180s node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs`, exit1 (`inherited-base.log`):

- `E10 every pinned Git, host or box input declares its environment contract`: cùng11 external-input names chưa gate.
- `XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist`: cạnh đã có từ XB5b1 `js/gfx/street/input.js -> js/gfx/kits/plan.js`.

Không được sửa hai file/cạnh upstream trong allowlist này. Contract test cuối và mọi lỗi mới do adapter đều green; inherited skip của selector được tách khỏi test mới (0 skip).

Exact brand gate không thể khép trong allowlist: unchanged `scanBrandText` dùng lexer JavaScript cho toàn KNOWLEDGE Markdown và ném `Unterminated string at 2397377`. Quét chính BASE KNOWLEDGE bằng cùng scanner/allowlist cũng exit1 ở đúng offset (`brands-base-knowledge.log`, `.exit`). Luật chỉ append EOF không cho sửa nội dung đó; không sửa checker/scanner hoặc thêm allowlist. Scanner SHA vẫn `9aa93a10bbb5577a999b0f18f944b22f198147ab8a2f5ea397430f49c59efa43`. Supplementary scan tất cả file mới và riêng EOF fragment dùng **cùng scanBrandText** và nguyên SVG/network/emoji regex trong check.mjs, để chứng minh nội dung mới không thêm hit; kết quả trong `supplemental-brands.json`. Đây không thay thế FAIL của exact command.

## Diag và browser

Chạy đúng **một** Chromium qua nguyên `tools/diag.mjs`, software/lite/port18279. Bounded owned static server đóng trong finally; preload ngoài repo chỉ thêm no-sandbox/SW block/viewport640×360 và cho adapter borrow cùng browser sau đóng game context; giữ exit lỗi thật của diag/probe. Source diag/launch giữ SHA pin, không patch chúng.

Command lưu trong `commands.log`/`diag-runner.json`:

```sh
CHROME_PATH=/usr/bin/chromium NODE_OPTIONS="--max-old-space-size=1536 --import /work/evidence/xb5b4/diag_adapter.mjs" timeout 600s node tools/diag.mjs --software --quality lite --port 18279
```

Exit1. Game vào được, tier1 SwiftShader, traffic invariants wrongSide/offRoad/wrongWay/overlap/outside/underwater đều0; log không liệt kê pageerror game. Diag fail vì `git show HEAD:audit/herokit_keep_v1.json` không có. `git cat-file -e BASE:audit/herokit_keep_v1.json` exit128 xác nhận thiếu từ base (`herokit-base.log`), không tự sinh audit ngoài scope. Không lấy boot time/FPS/draw timing trên CPU làm perf/GPU certificate.

Probe adapter cùng browser ở snapshot trước refinement đã render T3: near52 member/57.278 submitted vs55.062 active, mid7.490, far18 tris/9 rows, cull0,1 draw mỗi band; renderer.info trùng accounting.18 tile bake đều nonempty,3 programs và không thêm program sau warm ở đường T3 đã chạy. `adapter-near.png` được xem, có riderless bike silhouettes thực; đây là ảnh synthetic, không golden game.

**Probe lịch sử XB5b4 tổng FAIL**: lifecycle assertion đòi renderer.info.memory tuyệt đối0, trong khi r186 giữ DFG_LUT16×16 RG16F (read-only Three source). Một favicon404 cũng được giữ trong browserErrors. Fixture cuối prime shared LUT rồi so ownership baseline và đặt data favicon; **chưa chạy lại** vì phiên Chromium duy nhất đã đóng. Vì vậy không nhận browser lifecycle/all-profile warm hoặc pixel/paint của candidate cuối PASS. Node proof cuối không thay được browser gate đó.

## Hành động còn lại của host/composition

1. Host xử lý lexer Markdown của brand checker trong scope riêng. Theo XB5b4FU, diag thiếu audit chỉ là artefact `--exclude audit` của box, không dùng làm acceptance item của follow-up; không tạo input audit thay thế.
2. **Đã khép trong FU:** corrected browser fixture chạy một lần trên 5 profile; count parity, ownership sau dispose, shader warm, T0/T1 và row-card bakes đều PASS. Context restore vẫn được test Node; chưa tuyên browser context-loss PASS. Khi composition thay đổi, đo lại các tài nguyên được chia sẻ trong thế giới thật.
3. XB5b9 merge wire mass trước composition; XB5b6/XB5b8 admit actual other-producer totals, EVERY300m real-world cell/caps/worst/golden views, texture residency và readiness. Không dùng sample Node để tuyên street total đã đạt.
4. XB5b8 mới nối pass/factory và legacy suppression theo ID; giữ flag mặc định off. XB5b cuối chụp C2/C3 cùng toàn golden/off matrix, kiểm visibility và bàn giao. Những report XB5 cũ chỉ là snapshot.
5. DeferredToGateB: GPU frame time/VRAM, look màu/đêm/emissive, real-GPU wire và flag-off T3/T1, combined XB10b/XB2cH,8scene4060+890M phone, OLED Care off trên thiết bị thật, owner review24h. Không gate nào trong danh sách này được đánh PASS bởi box.

Self-review từng acceptance, lệnh/exit/evidence và final scope/brand/append-only checks nằm `/work/evidence/xb5b4/self_review.md`. Không có quyền/người dùng action nào đang chờ duyệt.

STATUS: PARTIAL: FU đã khép browser lifecycle/all-profile probe và đạt 17/17 contract; còn activation/world/golden/Gate B và lexer brand checker thuộc composition/host.
