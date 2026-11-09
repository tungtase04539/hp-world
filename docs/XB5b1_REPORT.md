# Báo cáo XB5b1 — ABI placement dùng chung và dữ liệu mặt tiền thật

## Kết quả và phạm vi

XB5b1 đã thêm producer thuần cho dữ liệu trang trí phố. Các module mới không bật cờ phố, không sửa `place.js`/`index.js`, không dựng mesh và không đọc JSON lúc chạy. Công việc được thực hiện trên base `6bd1620dff3a1ee21314876fd5d08c90351acc09`; FACTS pin là `e0509617455658afc03999eab206c68284b02186`, với 48/48 nguồn và 22/22 REQUIRES trước khi sửa. Nguồn XD3 giữ nguyên các SHA256 sau:

- `content/gfx/street_kit.json`: `cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d`
- `content/gfx/street_rules.json`: `60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7`
- `content/gfx/sign_system.json`: `464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b`

Các source JSON có provenance `XD3`, `STREET_KIT` và `STREET_RULES` giữ parsed values cùng thứ tự `material_classes`. Generator nay sinh thêm `STREET_SIGN_SYSTEM`; output là 87,030 byte, dưới giới hạn 120 KiB, và không có runtime JSON fetch.

## Files thay đổi

- `tools/gfx/street_rules.mjs`: sinh và kiểm tra `STREET_SIGN_SYSTEM` từ source chuẩn hóa.
- `js/gfx/street/street_data.js`: generated export mới.
- `js/gfx/street/input.js`: chuẩn hóa SL/supplied sides hoặc `ROADS_DT`, RB/core-plan frontage, stable IDs, 3 m bays, spatial indexes, callbacks và completeness diagnostics.
- `js/gfx/street/context.js`: canonical full-T3 state, choices, sign descriptors, immutable serializable plan và stable sequence assignment.
- `js/gfx/street/layout.js`: transformed footprints, wall/ground clearance, private occupancy, rejection reasons, atomic profile trim và per-cell caps.
- `tests/gfx_xb5b1_contract.test.mjs`: red/green contract proof gồm RB/core-plan/road/worker fixtures.
- `tests/fixtures/gfx_xb5b1/abi.json`: fixture nhỏ cho supplied XD2 slots, doors, overlays, sign constraints và profiles.
- `docs/gfx/XB5b1_API.md`: API handoff cho các producer sau.
- `docs/XB5b1_REPORT.md`, `KNOWLEDGE.md`: evidence và knowledge append-only.

## Provides và hành vi đã chứng minh

`STREET_SIGN_SYSTEM` được exact-regex và imported-callable test xác nhận. Mọi word runtime bằng word authored trong `content/gfx/sign_system.json` và qua `scanBrandText` không có hit. Frame có đủ 9 layout; descriptor được deep-freeze với đúng toàn bộ key, `words.secondary` nullable, kích thước/pose hữu hạn.

`prepareStreetInput(input, ctx)` ưu tiên supplied SL/sides và XD2 slots, nhưng khi không có SL vẫn nhận `ROADS_DT`, pure terrain/water/elevated facts, RB và core plan. Nó tạo stable road/segment/side IDs, bay 3 m, lọc cầu nâng/đoạn nước/địa hình không phù hợp, và trả `completeness`, `omissions`, `diagnostics`, `essentialMissing`. RB chỉ dùng building sống và cạnh `EDGE.FRONT` nối được với side; cạnh back/side/party, dead building, record ID không tương thích và family lạ đều bị chẩn đoán. Chỉ mục side/frontage/door được xây một lần để tránh tìm all-buildings × all-cells.

`createDressingState` giữ canonical choices cho toàn bộ pass 1–8 trong full-T3 state: ground use, shop type, frame, palette, overlays và hour decision. Use/shop chỉ lấy từ `ground_uses`, `use_mix` và `STREET_SIGN_SYSTEM`; alias family/use là bảng tường minh, fallback deterministic khi palette/type hết lựa chọn. `finishDressingPlan` mới gán `seq` theo stable ID sort, giữ private occupancy và rejection/cap reasons qua trimming, deep-copy và freeze output serializable.

`reservePlacement` sao chép candidate, không mutate input/RB/SL/callback, rồi biến đổi footprint theo pose/scale/yaw/pitch/roll/lean/sag. Wall attachment được xét riêng với ground obstacle. Body và canopy giữ kiểm tra terrain, carriageway, walkway, pano 3 m, non-shop door 1.2 m, building và canopy bottom; footprint transformed và canopy bounds đều được dùng. Rejection có reason cụ thể, bao gồm invalid pose, private occupancy, walk lane, pano, non-shop door, canopy-low và obstacle.

`trimDressing` dùng cap authored theo cell 300 m và profile, group trim nguyên tử, bucket priority ổn định, zero-cap T0 và count theo piece. `Map`, `Set`, callback, cycle và non-finite number không lọt vào plan cuối. Private occupancy tồn tại độc lập với profile nên trim không làm mất blocker của full-T3.

## Red/green và kiểm thử hành vi

Test mới được đặt vào base pristine trước khi implementation. Red proof `/work/evidence/xb5b1/red-initial.tap` exit 1 vì thiếu sáu export ABI, không phải do lỗi môi trường. Candidate contract:

```text
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b1_contract.test.mjs
```

exit 0, evidence `/work/evidence/xb5b1/green-final-contract.tap`: 10 pass, 0 fail, 0 skip, 0 todo. Test này chứng minh source byte identity, generator chạy hai lần và `--check`, RB immutable với live FRONT/dead/back/party, reversed input stable bay IDs, wall pose/normal, family bridge, empty side không sinh facade, surfaceY dốc, supplied XD2 precedence, non-shop door/pano/walk/body/canopy clearance, atomic quán trimming, per-cell cap, zero T0 bucket, nested profiles, finite serialization và không caller mutation. Nó còn dùng real `rbData`/`rbGrid`, `loadPlanTable`/`recordFromPlan`, `ROADS_DT`, `groundHeightNoDeck`, `isWater`, `ELEVATED_RI`, cùng worker_threads 1/2/4 và shuffled cells; hash canonical giống main thread.

## Gate evidence

Các gate đầu vào đã đạt theo `/work/evidence/xb5b1/inputs.log` và `/work/evidence/xb5b1/requires-base.log`:

```text
node /work/attach/XB5b1-in/check.mjs inputs   -> exit 0, checks=5 failed=0
node /work/attach/XB5b1-in/check.mjs requires -> exit 0, checks=22 failed=0
```

Generator `node tools/gfx/street_rules.mjs --in content/gfx --check` đạt deterministic. Contract test đạt như trên. Selector dùng đúng preflight `/work/evidence/xb5b1/select-final2.json`: `full=false`, 155/1190 test được chọn, không fallback full. Lần chạy cuối `/work/evidence/xb5b1/test-select-final.log` ghi:

```text
TEST_SELECT pass=1081 fail=11 files=155 ms=686211 skip=19
TEST_SELECT_EXIT=1
```

11 failure chỉ nằm trong `tests/e10_hermetic_census.test.mjs`, `tests/gfx_xb2a_provides.test.mjs`, `tests/v2/g17b_cups_tab_dom.test.mjs`, `tests/v2/g3c_layout.test.mjs`, `tests/v2/g9_phone.test.mjs`. `/work/evidence/xb5b1/inherited-base-git.tap` tái hiện cùng nhóm failure trên base; không có failure mới thuộc contract XB5b1. Đây là lý do status cuối là PARTIAL.

`check.mjs provides`, `scope` và `git diff --check` đạt exit 0; output gốc được lưu trong `/work/evidence/xb5b1/final-gates.log`. `check.mjs brands` exit 1 vì `scanBrandText` hiện tại không lex được historical Markdown trong `KNOWLEDGE.md` sau khi file được append (`Unterminated string at 2395191`); base scan cũng phát sinh đúng parser error, còn scanner cũ chỉ bắt lỗi đó ở phía old text. Các file street mới tự scan không có hit và không có `<text>`, `createElementNS`, `.svg`, `fetch(` hoặc emoji. Đây là gate kế thừa ngoài allowlist nên giữ PARTIAL. Không có asset, secret, symlink hay node_modules mới.

## Chi phí, clearance và lifecycle

Spatial indexes dùng bucket 48 m cho sides/frontages/doors/pano; bay canonical và sort stable giới hạn công việc theo dữ liệu lân cận. Occupancy geometry dùng bucket 8 m và transformed AABB/vertices; profile chỉ làm bản sao selection từ state đầy đủ. Không có claim hiệu năng FPS/draw-call. Callback và shared RB/SL được đọc qua snapshot/call boundary, không bị mutate. `completeness.complete=false` khi thiếu essential source facts, vì vậy world-budget consumer phải fail closed thay vì coi world rỗng là hợp lệ.

Đây là planning/data ABI thuần, chưa activation. Browser/diag/GPU capture là N/A theo phạm vi; không đưa ra chứng nhận WebGL, FPS, memory hoặc appearance. Các gate host/GPU và composition thuộc XB5b9/XB5b8 hoặc các job sau và vẫn deferred.

## Self-review handoff

Self-review chi tiết theo từng acceptance, command/exit/evidence, scope allowlist, REQUIRES/Provides, append-only knowledge, red/green, selector và deferred diag nằm tại `/work/evidence/xb5b1/self_review.md`. Base và candidate đã commit theo subject tiếng Việt, có `Co-Authored-By: gpt-6.1-sol <noreply@openai.com>`.

STATUS: PARTIAL: selector có 11 inherited failures trên 5 test files; red/green XB5b1 contract và các gate ABI đều đạt.
