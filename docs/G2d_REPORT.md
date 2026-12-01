# G2d — chính sách Jobs4 và ngữ cảnh kiểm chứng

Ngày: 2026-11-06. BASE của snapshot một commit:
15f66800a079a21ce864b8644cc4a04efc2415ad, lấy bằng:

~~~sh
BASE=$(git rev-list --max-parents=0 HEAD)
~~~

Đã đọc /work/attach/primer/PROJECT_PRIMER.md trước khi khảo sát mã. Evidence ở
/work/evidence/g2d/ khoảng 4.9 MB, dưới giới hạn 20 MB.

## Thay đổi và chữ ký

A. Shared host thêm trustedContext, giữ thứ tự kiểm tra hiện có và gọi validate
ngay trước scoreLog. Scorer G0 vẫn nhận đúng hai tham số.

~~~js
export const trustedContext = ruleFunction(ctx => ...)
export const createJobHost = Object.freeze(({tables, plugins = []} = {}) => ...)
evaluate({jobId, task, events, elapsedS, afkMs = 0, ctx} = {})
~~~

trustedContext chỉ giữ position hữu hạn, vehicle theo giới hạn 32 ký tự/512 byte UTF-8
và weather rain boolean; clone/freeze sâu. Ctx thiếu/sai kiểu hoặc getter ném trả cả
ba trường null. Metadata validate/acceptPolicy được kiểm tra; requiresAcceptPolicy
được đóng băng.

B. Server nhận policy theo plugin id, kiểm plain object/khóa/kiểu hook và fail-closed
khi plugin bắt buộc thiếu accept. Map và entry được sao chép rồi đóng băng.

~~~js
export const JOBS4_POLICY_HOOKS = Object.freeze(['offerContext', 'accept'])
export function createJobs4({db, tables, plugins = [], policies = {}, authority = {}, playtime = {}, bus, now = Date.now, flags = {}} = {})
export async function seedLegacyXpSql(q, accountId, jobId, tables, nowMs)
~~~

C. Helper accept dùng cùng transaction handle q, nhận clone frozen của đúng 11 khóa,
chạy sau assertWorkSlot trước UPDATE accepted; replay bỏ qua hook.

~~~js
export async function applyAcceptPolicy(engine, q, input)
export async function acceptTask(engine, account, body, ctx)
{
  account, taskId, jobId, rank, role, groupId, reqId,
  acceptedAt, expiresAt, task, ctx
}
~~~

D. issueTask gọi offerContext trước makeOffer, kiểm plain/structured-cloneable/8192 byte
UTF-8, bỏ gameHour/role/groupId do hook trả về trước merge. Lỗi status số ánh xạ refusal;
lỗi khác được ném tiếp.

~~~js
export async function issueTask(engine, q, account, jobId, rank, ctx, at, group = null)
offerContext(q, {account, jobId, rank, role, groupId, at, ctx})
~~~

E. Group start gọi applyAcceptPolicy sau issueTask và trước UPDATE cho từng member,
tất cả trong cùng một transaction. Một lỗi rollback tiền/đề/nhóm, giữ nhóm open.

F. register truyền policies: opts.policies ?? {} vào service mà các route giữ trong closure.
Thay app.provide sau đăng ký không bypass được policy.

G. Solo kiểm policy như server, hook đồng bộ với store.tx handle, thenable gây
policy_async 500, nested wallet transaction rollback theo transaction ngoài.

~~~js
export const createSoloJobs4 = Object.freeze(({store, tables, plugins = [], policies = {}, now, rng, onEvent, flags = {}} = {}) => ...)
~~~

H. [JOBS4_POLICIES.md](v2/JOBS4_POLICIES.md) ghi đầy đủ signatures, inputs,
ordering, fail-closed, error mapping, trust, unsupported surface và I1 wiring.
G0/jobs_api, finish solo, verify/pay, feature adapter và route set không đổi.

## Đỏ trên BASE

Ba test mới được viết trước runtime, rồi chỉ chép vào /work/base với dependency
được cấp sẵn. Hash bytes: /work/evidence/g2d/base_test_bytes.txt. Lệnh BASE:

~~~sh
cd /work/base
node --test --test-reporter=tap --test-concurrency=1 tests/v2/g2d_host.test.mjs tests/v2/g2d_solo.test.mjs
(cd server && node --test --test-reporter=tap --test-concurrency=1 test/jobs4_policy.test.js)
~~~

Cả hai exit 1. base_fail.txt lưu TAP thật, gồm:

~~~text
not ok 1 - G2d trustedContext projects JSON only, bounds UTF-8 bytes and deep freezes copies
  + 'undefined'
  - 'function'
not ok 5 - G2d plugin metadata is checked and required accept policies are discoverable
  error: 'Missing expected exception (TypeError).'
not ok 1 - G2d construction fails closed for required, unknown and nonfunction policies
  error: 'Missing expected exception (TypeError).'
not ok 3 - G2d accept debits once; same-body replay and eight concurrent accepts stay idempotent
  Expected values to be strictly equal: 0 !== 1
# tests 12
# pass 1
# fail 11
# tests 8
# pass 0
# fail 8
~~~

Witness PGlite/migration/createJobs4/ledger thật ghi BASE: thiếu policy vẫn dựng được,
accept có 0 rental ledger rows và near/far/missing finish đều valid.
final_witness.json ghi jobs4_policy_missing, đúng 1 rental, số dư 100000 → 70000,
far/missing invalid.

## Focused validation

Hai lệnh exact:

~~~sh
node --test --test-concurrency=1 tests/v2/g2d_host.test.mjs tests/v2/g2d_solo.test.mjs tests/v2/g2_host.test.mjs tests/v2/g2_solo.test.mjs tests/v2/g2_client.test.mjs tests/v2/g2_purity.test.mjs
(cd server && node --test --test-concurrency=1 test/jobs4_policy.test.js test/jobs4_core.test.js test/jobs4_groups.test.js test/jobs4_flag.test.js test/g2_group_clubs.test.js)
~~~

client_focused.txt: 31/31 pass, 0 fail/skip; G2 cũ 19/19.
server_focused.txt: 31/31 pass, 0 fail/skip; server cũ 23/23.
server_focused_base_unchanged.txt: BASE server cũ 23/23.
Flag-off 404 và zero app calls giữ nguyên.

Test mới dùng PGlite/ledger và SoloStore/wallet thật: construction errors,
frozen snapshots, concurrent/replay idempotency, debit rollback, group atomicity,
offer context/reserved keys, HTTP route closure, near/far/missing trusted finish và
nhóm một người. Fixture event giữ payload: {x,z} cạnh dummy value; normalizeLog
chấp nhận và giữ payload này.

Online/solo cùng số dư 100000 → 70000 sau accept; near finish done, wage 16250,
jobXp 12, tổng ví 86250. Far/missing finish done, money/jobXp 0, ví 70000.
Short wallet 10000 giữ offered và không đổi tiền. Solo giữ finish pending-wallet
cũ, test áp dụng bridge credit bằng ví thật để so sánh số dư.

## Full suites và đối chiếu theo tên

Các lệnh candidate exact:

~~~sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs > /work/evidence/g2d/client_final.txt 2>&1
(cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js) > /work/evidence/g2d/server_final.txt 2>&1
~~~

Client BASE/candidate đều 3828 named entries. Candidate 3679 pass, 12 fail,
129 skip, 8 TODO; BASE 3666 pass, 25 fail, 129 skip, 8 TODO. Từng lỗi candidate đã
tái chạy riêng trên BASE và cùng lỗi. So sánh name + occurrence không thấy BASE-pass
nào fail hoặc biến mất trên candidate. Chênh lệch là 11 test G2d chuyển xanh và
2 timing/allocation flakes chỉ thấy ở BASE.

Server candidate TAP đầy đủ: 1662 entries, 1644 pass, 2 fail, 16 skip, 0 cancelled.
Hai lỗi là F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops,
và /probe answers PING, closes on anything else, enforces the per-socket limits.
Cả hai được tái hiện riêng trên BASE: f2_base_rerun.txt và
server__test__ops_netprobe.test.js.base.tap. Supervisor bị mất khi API ngắt nên không
khẳng định đã thu riêng shell exit code; TAP footer có đầy đủ trong server_final.txt.

BASE server continuation chạy từ test/core_auth.test.js sau head hoàn tất qua
core_aoi.test.js, lưu server_base_head.txt + server_base_tail.txt; danh sách exact
ở server_base_remaining_files.txt. Khi viết bản nháp này continuation vẫn đang chạy.
Parser cộng named results, không dùng footer tail làm số liệu toàn bộ. Evidence
đối chiếu là suite_comparison.json và suite_comparison.txt.

Lần thử ban đầu chạy đồng thời 4 suite gây 17 cgroup OOM kills; lần chạy tuần tự
không có OOM mới. Interior lifecycle cũ hang cả hai cây >5 phút; lần full sau đó chỉ
dừng child của file đó sau 90 giây để tiếp tục suite. Chẩn đoán riêng timeout 15 giây
cho cả hai cây cùng 0 pass/3 fail/1 cancelled. Các can thiệp và log cũ được giữ trong
suite_interventions.txt; không tuyên bố toàn suite xanh hoặc file hang tự kết thúc.

## Provides, scope và các gate

Provides loop yêu cầu đạt 12/12; literal output ở đây và provides.txt:

~~~text
PASS js/shared/v2/jobs/host.js :: export\s+const\s+trustedContext\b
PASS js/shared/v2/jobs/host.js :: export\s+(?:const|function)\s+createJobHost\b
PASS js/shared/v2/jobs/host.js :: export\s+(?:const|function)\s+settle\b
PASS server/src/game/jobs4/index.js :: export\s+const\s+JOBS4_POLICY_HOOKS\b
PASS server/src/game/jobs4/index.js :: export\s+(?:const|function)\s+createJobs4\b
PASS server/src/game/jobs4/task.js :: export\s+async\s+function\s+applyAcceptPolicy\b
PASS server/src/game/jobs4/task.js :: export\s+async\s+function\s+acceptTask\b
PASS server/src/game/jobs4/verify.js :: export\s+function\s+verifyTask\b
PASS js/v2/solo/jobs4.js :: \bpolicies\b
PASS js/v2/solo/jobs4.js :: export\s+(?:const|function)\s+createSoloJobs4\b
PASS server/src/api/jobs4.js :: export\s+async\s+function\s+register\b
PASS docs/v2/JOBS4_POLICIES.md :: ^## jobs4 accept policy \(G2d\)
~~~

BASE diff đúng 13 path: M của 7 source + KNOWLEDGE; A của 5 file mới.
diff_stat.txt và name_status.txt lưu git diff --stat/--name-status so với BASE.
existing_tests_unchanged.txt chỉ có 3 test A; denied_paths_diff.txt rỗng.
check_scope.mjs kiểm allowlist, KNOWLEDGE prefix, solo finish byte-identical,
changed-file brand scan và git diff --check. Không sửa G0, content, migrations,
world/render, package/lockfiles, dependency hoặc feature adapter.

node tools/waterbfs.mjs exit 0, cả 5 đích reachable; ảnh water_debug.png.
Không đổi world/render nên tools/diag.mjs không bắt buộc.
node tools/ci_brand_grep.mjs exit 1 giống hệt BASE/candidate do hit kế thừa
js/gfx/profile.js:4. Changed-file scan có 0 hit; không sửa ngoài allowlist.
self_review.md ghi từng contract/acceptance item với lệnh exact và evidence.

## I1 và giới hạn

~~~js
await registerJobs4(app, {enabled: true, bus: ctx.bus, plugins, policies});
~~~

Online trusted position đến từ live session entity; solo lấy caller ctx.
Không hỗ trợ score ba tham số, finish-time DB hooks, boot-time policy discovery
hoặc nguồn weather mới.

Runtime/test commits: afa938b, 4c0492c, d859cd8, ac074f6, đều Vietnamese style với
Co-Authored-By: gpt-6.1-sol <noreply@openai.com>. Checkpoint runtime/tests đã commit
09:32 UTC, trước mốc 75 phút; phần feature hoàn tất trước 160 phút.
Commit cuối chứa KNOWLEDGE append và báo cáo. Không install/network/push.

STATUS: PARTIAL: repository-wide brand gate có lỗi kế thừa; shell exit của server candidate không được thu riêng; BASE server continuation chưa kết thúc khi viết bản nháp. Focused G2d đều đạt và mọi lỗi full-suite candidate đã tái hiện trên BASE.
