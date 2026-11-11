# NX63 — Huỷ lệnh mua đang chờ trước khi gọi nhà cung cấp

- Dispatch HEAD và BASE lưu một lần trước sửa: `9d4b2ad1dd0057e3ea34a817d77b0c981711931d` (bản lưu trữ phẳng, không dùng ancestry thay hợp đồng).
- Đầu vào: `/work/attach/NXOe-in`; primer: `/work/attach/primer/PROJECT_PRIMER.md`; bằng chứng: `/work/evidence/nxoe/`.
- Facts tham chiếu noibo `4f22ee02d0958ba811df963efac24cf5301adaed`; hành vi đã kiểm lại trên dispatch thật.
- Dependency proposal giữ nguyên: `NXOe: ["G15cF","I1cF"]`; gate `^DEPS_OK NXOe `; hai mốc bắt buộc `^NOIBO_MERGED G15cF\s`, `^NOIBO_MERGED I1cF\s` thuộc trusted host precheck/depsd. Hộp chỉ được giao source/inputs, không có host merge log hoặc draft; không tự tạo mốc. Năm hợp đồng nguồn được kiểm lại bằng A1. Không thêm dependency NXO khác.

## Lỗi, cách sửa và hợp đồng kết quả

Mã dispatch xếp `ctx.buy` và `provider.refill` vào microtask rồi gọi thẳng. `dispose()` chỉ xoá request ID; thay hoặc bỏ provider không làm lệnh đã xếp hàng mất hiệu lực. Cả đăng ký lại cùng object cũng thiếu số phiên đăng ký để phân biệt.

- `use` kiểm tra lại `disposed` ngay trước lời gọi `ctx.buy`, trả `{ok:false,code:'world_disposed'}` khi chưa gửi. Chỉ xoá request ID thành công khi instance còn sống.
- Mỗi lần `registerFuelTank` hợp lệ tăng `fuelSerial`, gồm `null` và cùng object. Đăng ký lỗi không tăng serial. Hàm unregister trả về vẫn chỉ bỏ provider có cùng identity.
- `refill` chụp provider và serial đồng bộ trước khi đọc km; microtask chỉ gọi khi instance còn sống và cả provider/serial còn khớp. Nếu hết hiệu lực, trả `{ok:false,code:'fuel_unavailable'}`.
- Cả hai nhánh chỉ xoá `running[key]` nếu entry còn đúng task đang kết thúc. Map giữ trong từng instance như trước.
- Khi đã gọi authority/provider, trả nguyên kết quả thật kể cả dispose, đổi provider hoặc instance mới xuất hiện. Không tự gửi lại; exception/rejection giữ envelope cũ (`world_unavailable` hoặc `fuel_unavailable`). Retry do người gọi khi còn sống giữ `reqId` sau thất bại hoặc phản hồi chưa chắc chắn; success làm lần mua tiếp theo nhận ID mới.

Giữ nguyên DTO, exports, km và receiver của provider. Không thêm refund, timer, replay store toàn cục hoặc authority thứ hai.

## A1 và A2 — nguồn và hồi quy

Chạy tại `/work/repo`, với `INPUT=/work/attach/NXOe-in`, `OUT=/work/evidence/nxoe`, `BASE` như trên:

```bash
node "$INPUT/deadline.mjs" 60 node "$INPUT/check.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" requires "$BASE"
node "$INPUT/deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx63_world_action_dispose.test.mjs
```

A1: exit 0, `INPUTS_OK NXOe 5` và đủ 5 `REQUIRES_OK`; xem `inputs.log/.exit`, `requires.log/.exit`, `dependency-gate.json`, `dispatch.txt`.

A2 được viết trước production, import thật `createObjectActions/registerFuelTank` trực tiếp, không loader/fixture thay code. So sánh byte với source dispatch trước chạy base. Source SHA-256 gốc: `e81b5732456fb8e6c969b6892a0bf4941698b415528db3c87046413fcda2795f`; Git blob `3eaf6959648db4f6cf6d66946568dc54a1be6460`.

Lần base đầy đủ: 20 tests, 11 pass, 9 fail, exit 1. Chín assertion hành vi đều `actual:1 / expected:0`: dispose trước buy, dispose trước refill, replacement, null unregister, returned unregister, cùng-object re-register, replace rồi restore, null rồi restore, re-register trong missingKm. Không có lỗi môi trường, timeout hoặc module thiếu. Bằng chứng `base-red.tap/.exit/.sha256`, source nguyên `world_objects.dispatch.js`. Lần red đầu 10 tests được giữ riêng `base-red.initial.*`.

Sau sửa chạy đúng cùng lệnh và cùng test source: `final.tap/.exit/.sha256` có 20 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo, exit 0. Các Promise đều được await; deferred được settle trong finally; mọi test dọn provider bằng `registerFuelTank(null)`.

| TASK | Test/bằng chứng |
| --- | --- |
| Huỷ trước invoke; không gọi provider lỗi thời hoặc chuyển lệnh sang provider mới | Tests 1–8, 11; mọi kết quả unavailable được await |
| Trùng intent đang sống, exception/rejection, ID giữ qua retry chưa chắc chắn | Tests 9, 12; lời gọi trùng chỉ gửi một lần |
| Idempotent authority cho receipt bị mất | Test 9: đã debit trước reject, retry cùng ID trả receipt đã lưu; đúng 1 debit, lần mua mới sau success là debit thứ 2 |
| Refusal/null/undefined giữ ID, success thay ID cho lần mua tiếp | Test 10 |
| Km đồng bộ, receiver, registration không hợp lệ | Tests 11–12 |
| Replacement/null/same-object sau invoke vẫn trả nguyên success/refusal | Tests 13–18 |
| Dispose và instance/provider mới khi công việc cũ còn pending | Tests 19–20: ID khác giữa instance, đúng 1 buy/refill mỗi instance; duplicate mới trước và sau old finally vẫn gộp |

Tests 9–10, 12–20 là compatibility guards, đã đạt trên base. Guard instance mới không được tính thành base-red. Identity check trong finally còn được kiểm bằng review diff; map vẫn closure-local, API không cho chèn trực tiếp entry vào map.

## A3 — tập test ảnh hưởng

```bash
node "$INPUT/deadline.mjs" 180 node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --json --no-cache
node "$INPUT/deadline.mjs" 1800 node /work/attach/primer/test_select.mjs --base "$(git rev-list --max-parents=0 HEAD)" --run --no-cache
```

Plan exit 0, `full=false`, 170/1291 tệp. Giữ nguyên đầu ra `selection.json` và `selection.stderr`; danh sách đủ trong `selected.txt`, tóm tắt trong `selection.summary.json`. Tập có cả regression NX63 và `tests/v2/g15c_runtime.test.mjs`. Không bỏ test ảnh hưởng, không whole suite hoặc broad glob. G15c đạt 7/7 trong chính lượt selector; không chạy lại riêng, kết quả trích tại `g15c-results.txt`.

Lượt selected exit 1: 2405 pass, 13 fail, 23 skip trên 170 tệp. Không có lỗi owned/new; 13 lỗi dưới đây đều tái hiện trên source dispatch. 23 skip thuộc test có sẵn (G23 D3, Git asset storage, môi trường trình duyệt, Python/Pillow và host platform); nguyên tên/lý do ở `selected-run.log`, không chứng nhận các phần thiếu input là đạt. Regression NX63 không skip/TODO.

Giữ nguyên stdout/stderr tại `selected-run.log`, exit tại `selected-run.exit`. Dòng literal:

```text
TEST_SELECT pass=2405 fail=13 files=170 ms=1082839 skip=23
```

Cả 13 lỗi được chạy lại đúng tên trên bản clone độc lập `/work/nxoe-base`, checkout BASE đã chụp, không reset checkout làm việc hoặc sửa worktree khác. `base-setup.log/.exit`, `base-integrity.log/.exit` và `post-base-check.log/.exit` xác nhận HEAD/source bytes và cây base sạch. Tất cả cùng assertion hoặc hook failure:

| Tệp và tên test | Lỗi y hệt trên candidate và base | Bằng chứng base |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` — E10 every pinned Git, host or box input declares its environment contract | `tests/npc5/nk1b.test.mjs: host path` là input chưa gated | `inherited-base.tap/.exit` |
| `tests/gfx_xb2a_provides.test.mjs` — XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist | Edge `js/gfx/kits/ao_geometry.js -> js/gfx/kits/dialects.js` chưa được admitted | `inherited-base.tap/.exit` |
| `tests/sensitive_sites.test.mjs` — SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | `js/jobs4/port/crane.js`: actual `9f95d248ec605aae188783ef0a72074bdd1b845782a3b9e588c20a64591f9a5e`, expected `1464f6d59caaa31125509325cd9dda35415d1831f81f685e78ef8d567c6a31e4` | `inherited-sens1-base.tap/.exit` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` — NX34b pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs | Thiếu pinned Git source `60351fe1b63ffe550d243cd8e40ca925f8bc1599:js/v2/vehicle_kit.js`; child exit 1 thay vì 0 | `inherited-nx34b-base.tap/.exit` |
| `tests/v2/nx34b_vehicle_templates.test.mjs` — NX34b render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base | Thiếu `60351fe1b63ffe550d243cd8e40ca925f8bc1599:js/vehicles.js`; git exit 128 thay vì 0 | `inherited-nx34b-base.tap/.exit` |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | NX08 session startup failed: `{"code":1,"signal":null}`, before hook | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 runChild timeout reaps a TERM-resistant detached descendant | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 real authority setup fault is asserted and all owned disposers run | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 real authority dispose fault is asserted and all owned disposers run | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 runChild cancellation awaits the resistant detached descendant without timing out | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |
| Cùng tệp — NX76 runChild spawn error is bounded and leaves the borrowed owner available | Cùng lỗi startup NX08 | `inherited-nx76-base.tap/.exit` |

Lệnh base (cwd `/work/nxoe-base`, đều exit 1; 2, 1, 2 và 8 tests tương ứng, không skip):

```bash
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=^(E10 every pinned Git, host or box input declares its environment contract|XB2a static isolation: only admitted kit clients, pure workers, brands and allowlist)$' tests/e10_hermetic_census.test.mjs tests/gfx_xb2a_provides.test.mjs
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=^SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base$' tests/sensitive_sites.test.mjs
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=^(NX34b pinned-base legacy and active transport geometry, materials, handling and sockets are identical excluding UUIDs|NX34b render builders, legacy physics, street shader sharing and import graph stay byte-identical to pinned base)$' tests/v2/nx34b_vehicle_templates.test.mjs
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 '--test-name-pattern=^(NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner|NX76 runChild timeout reaps a TERM-resistant detached descendant|NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity|NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure|NX76 real authority setup fault is asserted and all owned disposers run|NX76 real authority dispose fault is asserted and all owned disposers run|NX76 runChild cancellation awaits the resistant detached descendant without timing out|NX76 runChild spawn error is bounded and leaves the borrowed owner available)$' tests/v2/nx76_phone_fixture_ownership.test.mjs
```

Riêng NX76 có thêm lượt base đặt `NX08_OUT=NX76_OUT=/work/evidence/nxoe/inherited-nx76-session` để giữ log fixture: 8/8 đạt, exit 0, lưu `nx76-base-evidence.tap/.exit` và thư mục đó. Lượt này khác môi trường nên không dùng thay kết quả selector. Lượt base không đặt hai biến này tái hiện đúng 8 startup failures như candidate. Fixture có sẵn tự sở hữu một Chromium và đã dừng trong cleanup (`session-stop.json`); không thêm/sửa loader, bridge hay fixture trong checkout. Các liên kết tạm tới dependency/asset trong scratch đã gỡ; cây base sạch sau đối chiếu.

Không sửa test nền, threshold, hash pin hoặc serial/flaky policy.

## A4 — phạm vi, hợp đồng và bàn giao

```bash
node "$INPUT/deadline.mjs" 120 node "$INPUT/check.mjs" final "$BASE"
```

Kết quả cuối lưu `final-check.log/.exit`: đủ 5 REQUIRES, Provides của báo cáo, đúng 3 tệp trong allowlist, `brandHits: []`, `FINAL_CHECK_OK NXOe`, exit 0. Scanner dùng `scanBrandText` và allowlist qua `validateAllowlist` của repo, không đổi policy. Diff stat đầy đủ cũng nằm trong log này.

Phạm vi production: 7 insertions / 5 deletions, chỉ serial declaration, `registerFuelTank` và `createObjectActions`. `scope-check.log/.exit` so sánh byte ngoài ba vùng này với source dispatch; SHA-256 phần còn lại `3f95d58f772416a346a4c08e40570b0d244ef296b193c56db23c015e7b0cf0b0`. Test source ở final có cùng SHA-256 với lần base-red 20 tests. UI, seating, render, geometry, price/quote, server, content/assets, Activities/chess/fishing/kite, feature flags và owner numbers không đổi.

Chỉ commit `js/v2/world_objects.js`, `tests/v2/nx63_world_action_dispose.test.mjs`, `docs/NX63_REPORT.md`, với thông điệp tiếng Việt và Co-Authored-By theo task. Không push/deploy hoặc cài dependency. Tự rà soát từng mục ở `/work/evidence/nxoe/self_review.md`.

Kiểm primer bổ sung sau commit:

```bash
node "$INPUT/deadline.mjs" 120 node /work/attach/primer/accept_check.mjs --tag NXOe --spec /in/task.md --report docs/NX63_REPORT.md --no-tests --out "$OUT/accept.json"
```

Giữ kết quả `accept.log/.exit`. `--no-tests` chỉ dành cho lượt kiểm cấu trúc sau commit: A3 đã chạy đúng selector, và 13 lỗi được đối chiếu đúng tên bằng clone độc lập; không dùng cơ chế auto-rerun tạo worktree khác. Không coi cảnh báo bỏ lượt selector lặp lại là bằng chứng test đạt.

## Giới hạn và bài học sẵn để nhập sổ tay

- Không chạy diagnostic trình duyệt tuỳ chọn: thay đổi chỉ vòng đời lệnh, đã kiểm bằng Node với thứ tự microtask xác định. Không có ảnh, phép đo GPU hoặc kết luận hiệu năng. Host chạy diag/waterbfs/tour trước push theo quy trình.
- Regression chạy client module thật với port authority/provider được tiêm để điều khiển Promise và đếm receipt/debit. Không chứng nhận DB transaction hoặc môi trường multiplayer thật.
- Merge-log/dependency gates do trusted dispatcher kiểm; A1 xác nhận source API thực sự có mặt. Không suy mốc merge từ ancestry của snapshot phẳng.
- Kiểm tra dispose cần nằm tại ranh giới invoke microtask; kiểm tra khi tạo task chưa đủ. Provider cùng identity vẫn cần serial để vô hiệu queued work qua các lần đăng ký.
- Huỷ trước invoke và bảo toàn kết quả sau invoke là hai hợp đồng khác nhau. Receipt chưa chắc chắn cần giữ cùng request ID để authority xử lý idempotent; client không tự retry hoặc hoàn tiền.
- Cleanup task cần kiểm identity trước xoá entry. Khi chứng minh lỗi trên base, tách rõ đường gọi thừa với compatibility guard instance mới.

STATUS: GO
