# G0c — đăng ký tính năng máy chủ v2

Ngày: 2026-11-06. BASE: `b3c00999ae8a4db4808bdf0285cec2ac24ddefef`.
Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi kiểm tra repo.
Không có ref noibo; mọi đối chiếu dùng commit BASE trên, worktree `/work/base`.
Bằng chứng: `/work/evidence/g0c/`.

## Phạm vi và API

Registry nạp adapter sau bind → push → provide v2bus → đăng ký stop hook.
Không có tệp gameplay mới trong features/; chỉ có README.md (38 dòng).

| API | Vị trí | Hợp đồng |
|---|---|---|
| `V2_FEATURE_FILE` | `server/src/game/v2/registry.js:7` | Chỉ tệp thường có tên hợp lệ; thứ tự so chuỗi thuần. |
| `v2FeatureDir(app)` | `server/src/game/v2/registry.js:8` | serverRoot/src/game/v2/features; thiếu serverRoot dạng string trả null. |
| `loadV2Features(app, {features, dir} = {})` | `server/src/game/v2/registry.js:12` | Danh sách tường minh thắng directory; path/file URL; kết quả đóng băng; ctx đóng băng; lỗi có tên tính năng và cause. |
| `register(app, opts = {})` | `server/src/game/v2/registry.js:46` | Giữ enable rule, nhánh tắt và kết quả undefined; nhả bus khi feature lỗi. |
| `assertShopLots(tables)` | `tests/v2/fixtures/shop_lots_check.mjs:4` | Schema/ID/zone/kind/đếm/ownership thay ghim mảng rỗng. |

`docs/v2/CONTRACTS.md` và KNOWLEDGE.md chỉ nối cuối. Hai dòng JOB_DAILY_CAP
chốt nguồn jobs3/G2/G8 và quest phố theo ngày VN. quest3_engine.js chỉ đổi một
dòng SQL, thêm `shop4_counter`; không sửa cách đọc quest key hay các test G18.

Tệp APPROACH ở đường dẫn máy Windows không có trong inputs của hộp; thư mục
primer chỉ chứa PROJECT_PRIMER.md. Thực hiện theo phần §3/API được chép trong
nhiệm vụ, không suy diễn một bản APPROACH khác và không khẳng định đã đối chiếu
tệp không được cung cấp.

## Kiểm trên bản gốc

`node --test tests/v2/contracts.test.mjs` trước mọi sửa đổi: 11 test, 11 đạt,
0 lỗi/skip/cancelled. Bộ quét purity đã đi đệ quy trên BASE; không gặp EISDIR,
không dùng ngoại lệ sửa scan của item 2.3. Log: `contracts_base.txt`.

`node /work/evidence/g0c/check_contract_gate.mjs`: cả 8 REQUIRES đạt trên BASE;
chi tiết regex và đường dẫn tại `contract_gate_base.txt`.

Ba tệp test mới được chép vào `/work/base` bằng `git worktree add --detach
/work/base "$BASE"`; server/node_modules là symlink tới bộ dependency chỉ đọc
đã có sẵn. Không chép helper mới sang base; không đổi runtime base.

```sh
cd /work/base
node --test tests/v2/g0c_features.test.mjs
node --test tests/v2/g0c_shop_lots.test.mjs
cd /work/base/server
node --test --test-concurrency=1 test/v2_features.test.js
```

Các dòng lỗi trên BASE (log `new_features_base.txt`, `new_shop_lots_base.txt`,
`new_server_features_base.txt`; mỗi lệnh exit 1):

```text
TypeError: registry.v2FeatureDir is not a function
TypeError: registry.loadV2Features is not a function
AssertionError [ERR_ASSERTION]: missing JOB_DAILY_CAP_SOURCES contract
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/work/base/tests/v2/fixtures/shop_lots_check.mjs' imported from /work/base/tests/v2/g0c_shop_lots.test.mjs
G0c flag on installs probe route and one timer, then cancels it before releasing bus
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
404 !== 200
```

## Kiểm nghiệm thu

```sh
node --test tests/v2/g0c_features.test.mjs tests/v2/g0c_shop_lots.test.mjs tests/v2/server_registry.test.mjs tests/v2/g0c_bindings.test.mjs tests/v2/contracts.test.mjs
cd server && node --test --test-concurrency=1 test/v2_features.test.js test/v2_g0b_hooks.test.js test/needs_v2.test.js test/fleet_v2_tier.test.js test/g18_story.test.js
```

Client: 41/41 đạt, exit 0 (`acceptance_client.txt`). Server: 31/31 đạt,
exit 0, không skip/cancelled (`acceptance_server.txt`, `acceptance_server.exit`).
Các test có sẵn giữ nguyên byte. Test probe mới chờ callback startup after(0)
trước snapshot để số timer của origin được chụp ở cùng trạng thái; lần đầu
so sau HTTP đã bắt lỗi lệch 53/54 do thời điểm, lưu `acceptance_server_initial.txt`.
Không thay runtime để xử lý sai lệch test.

Đối chiếu cờ tắt, đã đạt:

```text
flag-off unset: snapshots deepEqual; routes=116, adminRoutes=5, timerCount=51; probe=404
flag-off 0: snapshots deepEqual; routes=116, adminRoutes=5, timerCount=51; probe=404
flag-on: probe=200 {ok:true}; timerCount=53 = baseline 52 + 1
after stop: probe timer cancelled while bus alive; timerCount=0; v2bus.size()=0
shipped directory vs features:[]: snapshots deepEqual; routes=118, adminRoutes=5, timerCount=52
```

## Toàn bộ suite và đối chiếu lỗi

Hai commit item 1/2 đã có trước khi chạy suite. Chạy song song các lệnh:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/*.test.mjs > /work/evidence/g0c/tests_final.txt
node --test tests/v2/*.test.mjs > /work/evidence/g0c/v2_final.txt
cd server && npm test > /work/evidence/g0c/server_final.txt
```

Runner cũng lưu stderr và exit code. Lần khởi động nohup đầu bị môi trường
đóng sau khi exec trả về, cả ba log 0 byte và chưa có kết quả; chuyển sang
exec session giữ parent/wait sống. Chi tiết: `suite_launcher_notes.txt`.
Dùng đúng một lệnh chờ `timeout 1500 bash -c 'while …; do sleep 30; done'`.
Lệnh chờ hết hạn, exit 124 (`suite_wait.exit`); tiến trình suite vẫn tiếp tục
trong exec session ban đầu, không khởi động lại suite. Cả ba suite đã kết thúc;
mọi tệp lỗi đều đã chạy trên BASE, đối chiếu đúng tên test. Suite bắt đầu
03:31:48Z, kết thúc 04:15:26Z, trong hạn 75 phút của nhiệm vụ.

| Suite | Test | Đạt | Lỗi | Skip | TODO | Cancelled | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
| Client tổng | 2125 | 2014 | 5 kế thừa | 105 | 1 | 0 | 1 |
| v2 | 582 | 558 | 18 kế thừa | 6 | 0 | 0 | 1 |
| Server tổng | 1512 | 1493 | 1 kế thừa + 2 chưa tái hiện BASE | 16 | 0 | 0 | 1 |

Tổng đối chiếu: 24 tên lỗi kế thừa, 2 tên lỗi mới/chưa tái hiện BASE; không
nhận GO. `suite_summary.json` và `base_comparison.json` ghi đủ tên, lệnh,
cwd, exit code và đường dẫn log từng tệp. Các test G0c mới đều đạt trong các
suite tổng, gồm cả ba test server probe.

Client tổng đã hoàn tất: 2.125 test, 2.014 đạt, 5 lỗi, 105 skip, 1 TODO,
0 cancelled, exit 1. Tái chạy năm tệp trên BASE bằng cùng preload net và
concurrency=1: cả năm tên lỗi lặp lại, 0 lỗi mới:

| Tệp | Tên test lỗi trên cả candidate và BASE |
|---|---|
| tests/d5_brand.test.mjs | all shipped VI/EN keys and text are complete and intact |
| tests/e10_hermetic_census.test.mjs | E10 every pinned Git, host or box input declares its environment contract |
| tests/e15_vehicle_lamps.test.mjs | E15 allowed shader statements are pinned; interfaces and texture reads equal base |
| tests/gfx_capture_gate.test.mjs | X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures |
| tests/j11_phone_fit.test.mjs | every J11 CSS rule excludes the desktop HUD |

v2 đã hoàn tất: 582 test, 558 đạt, 18 lỗi, 6 skip, 0 cancelled/TODO, exit 1.
Tái chạy đủ 17 tệp lỗi trên BASE: cả 18 tên lỗi lặp lại, 0 lỗi mới.
`suite_summary.json`, `base_comparison.json`, `base_recheck_progress.txt` và
`base_rechecks/` giữ từng lệnh/log/tên test. Các tên lỗi v2:

```text
tests/v2/g16a_catalog.test.mjs
tests/v2/g16b_content.test.mjs
tests/v2/g1_clock.test.mjs
tests/v2/g3a_props.test.mjs
tests/v2/g3b_mount.test.mjs
tests/v2/g3b_props.test.mjs
G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap
tests/v2/g3d_mount.test.mjs
tests/v2/g3e_mount.test.mjs
G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root
tests/v2/g5b_geometry.test.mjs
tests/v2/g5b_integration.test.mjs
tests/v2/g5b_trailer.test.mjs
tests/v2/g5f_geometry.test.mjs
tests/v2/g5f_isolation.test.mjs
tests/v2/g5f_resources.test.mjs
migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS
migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS
```

15 lỗi liên quan dependency client `three` không có ở gốc; lỗi bố cục G3c
lặp nguyên thông báo `portrait-controls corner-1 clipped outside stage`;
hai lỗi migration220 vẫn ghim 220 trong khi migration mới đã có trên BASE.
Không cài hay chép dependency, không sửa các test ngoài phạm vi.

Server tổng đã xong. Kiểm `/probe answers PING, closes on anything else,
enforces the per-socket limits` của `test/ops_netprobe.test.js` lỗi trên cả
candidate và BASE (`base_ops_netprobe.txt`, assertion `1 !== 0` tại dòng 62):
xác nhận thêm 1 lỗi kế thừa. Hiện có hai abort native trong `test/age_band.test.js`
và `test/integ.test.js`:
`Check failed: jit_page_->allocations_.erase(addr) == 1` khi huỷ Wasm của PGlite.
Chạy riêng file trên BASE sáu lượt đều đạt 7/7; chạy riêng trên candidate cũng
đạt 7/7 (`base_age_band.txt`, `base_age_band_repeat_*.txt`,
`candidate_age_band.txt`). Chạy riêng integ trên BASE đạt 4/4 (`base_integ.txt`).
Vì chưa tái hiện trên BASE, không xếp hai lỗi native này vào nhóm kế thừa.
Theo quy tắc nghiệm thu, đây là hai lỗi mới/chưa giải quyết, chặn GO. Không
thay runtime/test legacy hay cờ V8 để che lỗi full-suite. Dòng lỗi của cả hai:

```text
test/age_band.test.js — native abort, jit_page_->allocations_.erase(addr) == 1
test/integ.test.js — native abort, jit_page_->allocations_.erase(addr) == 1
```

Đối chiếu các file này dùng nguyên lệnh:

```sh
cd /work/base/server
node --test --test-concurrency=1 test/age_band.test.js
node --test --test-concurrency=1 test/integ.test.js
node --test --test-concurrency=1 test/ops_netprobe.test.js
```

Kết quả lần lượt: 7/7 đạt (exit 0), 4/4 đạt (exit 0), lỗi `/probe` cùng tên
(exit 1). Năm lần lặp thêm age_band trên BASE cũng exit 0; chạy riêng trên
candidate đạt 7/7. Đây là giới hạn kiểm chứng của lượt này, không phải bằng
chứng cho phép bỏ hai abort khỏi bảng lỗi.

## Diff và Provides

`git diff --name-status "$BASE"` (5 sửa + 6 mới, đúng allowlist):

```text
M KNOWLEDGE.md
A docs/G0c_REPORT.md
M docs/v2/CONTRACTS.md
M server/src/game/quest3_engine.js
A server/src/game/v2/features/README.md
M server/src/game/v2/registry.js
A server/test/v2_features.test.js
M tests/v2/contracts.test.mjs
A tests/v2/fixtures/shop_lots_check.mjs
A tests/v2/g0c_features.test.mjs
A tests/v2/g0c_shop_lots.test.mjs
```

`node /work/evidence/g0c/check_scope.mjs` đối chiếu byte với BASE: đạt cho
append-only CONTRACTS/KNOWLEDGE, đúng hai chỗ đổi contracts.test, đúng một token
SQL của quest3_engine; features/ chỉ có README, không symlink/asset/dependency.
`git diff -U0 "$BASE" -- tests/v2/contracts.test.mjs`:

```diff
@@ -7,0 +8 @@
+import { assertShopLots } from './fixtures/shop_lots_check.mjs';
@@ -30 +31 @@
-  assert.deepEqual(tables.shops.lots,[]);assert.equal(tables.shops.rowOwners.lots,'G8/R1');assert.equal(tables.shops.types.length,10);
+  assertShopLots(tables);assert.equal(tables.shops.rowOwners.lots,'G8/R1');assert.equal(tables.shops.types.length,10);
```

`git diff -U0 "$BASE" -- server/src/game/quest3_engine.js`:

```diff
@@ -234 +234 @@
-          AND (source IN ('job_wage','job4_wage') OR source='quest' AND idempotency_key LIKE $4)`,
+          AND (source IN ('job_wage','job4_wage','shop4_counter') OR source='quest' AND idempotency_key LIKE $4)`,
```

Provides: chạy nguyên các lệnh sau, output tại `provides.txt`;
`node /work/evidence/g0c/provides_check.mjs` cũng kiểm đủ 8 Provides bằng regex.

```sh
git grep -n -E "export const V2_FEATURE_FILE|export function v2FeatureDir|export async function loadV2Features|export async function register" -- server/src/game/v2/registry.js
git grep -n "^# v2 server features" -- server/src/game/v2/features/README.md
git grep -n "^JOB_DAILY_CAP_SOURCES: job_wage, job4_wage, shop4_counter$" -- docs/v2/CONTRACTS.md
git grep -n -F "JOB_DAILY_CAP_QUEST_KEY: quest:<accountId>:v2vp.%" -- docs/v2/CONTRACTS.md
git grep -n -F "source IN ('job_wage','job4_wage','shop4_counter')" -- server/src/game/quest3_engine.js
git grep -n "export function assertShopLots" -- tests/v2/fixtures/shop_lots_check.mjs
```

```text
server/src/game/v2/registry.js:7:export const V2_FEATURE_FILE = /^[a-z][a-z0-9_]{0,40}\.js$/;
server/src/game/v2/registry.js:8:export function v2FeatureDir(app) {
server/src/game/v2/registry.js:12:export async function loadV2Features(app,{features,dir}={}) {
server/src/game/v2/registry.js:46:export async function register(app,opts={}) {
server/src/game/v2/features/README.md:1:# v2 server features
docs/v2/CONTRACTS.md:526:JOB_DAILY_CAP_SOURCES: job_wage, job4_wage, shop4_counter
docs/v2/CONTRACTS.md:527:JOB_DAILY_CAP_QUEST_KEY: quest:<accountId>:v2vp.%
server/src/game/quest3_engine.js:234:          AND (source IN ('job_wage','job4_wage','shop4_counter') OR source='quest' AND idempotency_key LIKE $4)`,
tests/v2/fixtures/shop_lots_check.mjs:4:export function assertShopLots(tables) {
```

`node /work/evidence/g0c/brand_changed.mjs` dùng brand scanner của repo:
11 tệp thay đổi, 0 hit (JS/MJS đọc nguyên tệp; tài liệu chỉ kiểm phần thêm mới
để không nhập lỗi lịch sử). CLI `node tools/ci_brand_grep.mjs` quét toàn js/
còn 1 hit ở `js/gfx/profile.js:4`, lặp lại trên BASE; tệp này không đổi.
Log CLI: `brand_cli.txt`, `brand_cli_base.txt`; gate trên phần thay đổi đạt.

Self-review bắt buộc lưu tại `/work/evidence/g0c/self_review.md`: item 1,
3, 4, 5, REQUIRES, Provides và giới hạn bằng chứng đạt; item 2/server FAIL
vì hai abort chưa tái hiện trên BASE. Vì vậy báo cáo giữ PARTIAL.

## Follow-up

- I1: thêm adapter cho fleet/needs/services/origin; G0c không nối các module này.
- G17a/G17b/G12 có thể thêm tệp feature riêng theo README và hợp đồng mới.
- G2/G2B/G8 có thể tự đăng ký qua features/; giữ bản nguồn daily-cap đóng băng
  và test đối chiếu đúng hai dòng JOB_DAILY_CAP của CONTRACTS.md.
- Host/toolchain: điều tra hai abort Wasm native ở age_band/integ và chạy lại
  gate server; thay đổi V8/dependency/test legacy nằm ngoài allowlist G0c.
- Không cần tools/diag.mjs: không đổi client/world/assets; không thực hiện QA world/GPU.

STATUS: PARTIAL: hoàn tất G0c và kiểm tập trung / còn 2 abort native server chưa tái hiện trên BASE
