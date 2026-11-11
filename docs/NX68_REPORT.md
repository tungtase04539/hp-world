# NX68 / NXPe: kite feature abort drainage

Immutable dispatch base: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`.
Branch: `mac/NXPe`; initial worktree status: clean. Native CPU lane: `darwin/arm64`.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NXPe`.
Input: `NXPe-in.tar.gz`, validated as regular files/directories under `NXPe-in/`;
`check-inputs.mjs` returned `INPUTS_OK NXPe files=13`, exit 0. No nested evidence archive was unpacked.

The supplied facts refer to source SHA `a4e24dac265285d2ceb3507b4b8fc94fd50a1465`
and approach SHA `644e388b3f4bf1904f9191feb35c60cfccfa2ab4`. Before editing, the cited
production file and lifecycle test matched the supplied SHA-256 pins; current
source, solo authority, client handoff, repository guidance and relevant handbook
entries were read. Original pins and initial status are recorded in
`source_pins.json` and `baseline.txt` in the evidence directory.

## Root cause and change

Offline startup awaited So readiness directly. A dependency that never settled
kept `service.ready` pending, so begin, reconcile, whenIdle and dispose could not
drain after cancellation. Successful end/reconcile could also remain pending on
So readiness or refresh after their authority result had arrived.

One local `untilAbort(p)` now observes only those five So waits. It settles on
the controller abort or dependency settlement, removes its abort listener, and
observes fulfillment and rejection even when already aborted. `service.ready`
settles through its existing flow; begin/reconcile/whenIdle still await it.

Authority request, solo begin/end/state and late abort receipt promises remain
awaited. Current/attempt checks, expectedIdentity, same-account/mode receipt
authorization and existing lifecycle cancellation entry points are preserved.
No self-disposal, transport rewrite, production helper file, production polling
or timer was added. Recorder quantization/cap, terminal reasons, partner cadence, persistence,
receipt handling, hobby integration and hold behavior remain unchanged.

## Regression evidence

The new repository-only test was written and run before the production edit.
`base_fail.txt` contains the exact command and exit 1. Its named behavioral
assertion is:

`NX68_ABORT_DRAIN: never-ready offline/dispose must settle before the 250 ms sentinel`

The real offline service had valid policy/catalog/identity and a So readiness
promise that never settles. Begin, ready, reconcile, dispose and whenIdle were
raced against a 250 ms sentinel. The failure was an assertion, not a timeout,
missing import or dependency. Every test has a 2 s backstop; sentinel timers
are cleared in finally. A preliminary test iteration is retained separately in
`base_initial.txt`; the finalized test is pinned in `regression_pin.txt` and
is unchanged between `base_fail.txt` and `regression_green.txt`.

The finalized base run has 30 pass / 33 fail / 0 cancelled / 0 skipped / 0 todo.
Candidate: 63 pass / 0 fail / 0 cancelled / 0 skipped / 0 todo, exit 0.
Coverage includes pre-abort, account signal, pagehide, game teardown, explicit
dispose, identity/mode/current invalidation, flag-off replacement, replacement
account isolation and same-owner reuse. It also checks late dependency rejection,
listener/partner removal, live dependency completion, missing/resolved/rejected
dependencies, real solo/G20 recording with injected storage, and deferred authority replies.
Late accepted begin closes once only for the same account and mode, retains
expectedIdentity and awaits the cleanup receipt. Deferred failures and repeated
dispose do not duplicate it.

## Verification

Required verification commands use the supplied deadline runner. Candidate runs
use the assigned worktree; baseline probes use the allocated detached base under
OUT. Bootstrap tar/Git observations also have native subprocess timeouts.
Raw test/check logs retain exact commands and true exits through pipefail/tee.

| Check | Result | Evidence |
|---|---|---|
| New regression, deadline 180 s | 63/63, exit 0 | `regression_green.txt` |
| Unchanged focused tests on dispatch base, deadline 300 s | 19/19, exit 0 | `focused_base.txt` |
| Unchanged focused tests on candidate, deadline 300 s | 19/19, exit 0; same names/outcomes as base | `focused_green.txt` |
| Staged and host selector JSON, deadline 120 s each | 170/1294, full=false, no top-level reason, exit 0 | `selection.json`, `selection_host.json`, `selection_host_review.txt` |
| Staged selected tests, deadline 1800 s | 2454 pass / 19 inherited fail / 11 skip, exit 1 | `selected_run.txt`, `TEST_SELECT.txt` |
| Initial host-path selected tests, deadline 1800 s | 2455 pass / 18 fail / 11 skip, exit 1; two transient Git-view fixture errors resolved below | `host_selected_run.txt` |
| Final host-path selected tests, deadline 1800 s | 2457 pass / 16 inherited fail / 11 skip, exit 1 | `host_selected_final.txt` |
| Two temporary build fixtures on base/candidate, deadline 120 s each | 2/2 on each, exit 0 | `pages_fixture_base.txt`, `pages_fixture_green.txt` |
| Runtime brand scan, deadline 120 s | 0 hits / 77 allowed / 0 stale, exit 0 | `runtime_brand.txt` |
| REQUIRES/Provides, changed-file brand and write set, deadline 60 s | Pass, exit 0; zero prose candidates | `report_precheck.txt`, final `scope_check.txt` |
| Diff/status review, deadlines 30 s | Exactly 3 allowed paths; whitespace check and status exit 0 | `diff_stat.txt`, `diff_check.txt`, `status_before_commit.txt` |

Literal staged selector result:

`TEST_SELECT pass=2454 fail=19 files=170 ms=677530 skip=11`

Initial host-path result (including the two resolved fixture setup errors):

`TEST_SELECT pass=2455 fail=18 files=170 ms=509569 skip=11`

Final host-path result:

`TEST_SELECT pass=2457 fail=16 files=170 ms=584599 skip=11`

Both selector implementations have SHA-256
`db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.
All selector JSON files were inspected before their runs; none requested a full run.
The external command uses `/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs`.
Selector/selected runs set TMPDIR under OUT, without downloads or dependency/asset
installation. The full suite was never run.

The 88 unchanged selected v2 files were also run on a detached worktree at the
exact dispatch base, using the existing native dependency directory through a
temporary link. Base: 1636 pass / 14 fail; candidate v2 group: 1699 pass / 14 fail.
All 14 failed names match exactly; the 63 additional passes are the new NX68
tests. See `base_v2_selected.txt` and `v2_failure_comparison.txt`.

All 19 unique failed names in the staged run match the exact dispatch base.
The Pages base group has 70 pass / 3 fail, exit 1; its source-context refusals
match the staged run (1452 distinct diagnostic strings). See `base_pages.txt`
and `inherited_failure_comparison.txt`. No new/changed NX68 test fails.

The initial host-path run additionally reported two temporary Git fixture
errors whose builder root pointed at another job's removed baseline. Current
root, HEAD and branch were reverified. Final verification pins `core.worktree`
only for `mac/NXPe` through a per-command conditional config under OUT; standalone
fixture repositories retain their own roots. No shared Git configuration or
foreign job files were changed. Both affected cases pass unchanged on base and
candidate (2/2 each):

- `buildPages (repo git tạm): tệp nhị phân trong dist TRÙNG TỪNG BYTE blob git; tệp không UTF-8 với đuôi lạ → TỪ CHỐI`
- `buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần`

`git_context_diagnostic.json`, `node_git_context_diagnostic.json`,
`git_view_review.txt` and the two fixture logs retain this setup evidence.
The final JSON was inspected again: full=false, no reason, same 170 files.
The final 16 failed names are a subset of the 19 reproduced on the base; all
63 NX68 cases pass again. The two transient fixture failures are absent.
`final_selected_review.txt` records the comparison. The 11 selected skips belong
to unchanged tests; the new and focused tests have no skips. No unexplained
failure remains. The base/env failures are retained as environment evidence and
do not change the GO decision about this deliverable.

The following failures are inherited, outside the write set. They are reported
separately from the passing deliverable; no foreign runtime or test was edited.

| Exact test name | Classification and same-base evidence |
|---|---|
| E10 every pinned Git, host or box input declares its environment contract | Base/inherited: existing `tests/npc5/nk1b.test.mjs: host path` census entry. Same diagnostic in `base_failures_1.txt`. |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | Base/inherited: existing `js/jobs4/port/crane.js` pin mismatch, same actual/expected SHA-256 in `base_failures_1.txt`. |
| G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | Base/inherited UI fixture: same flag-off SVG bounds assertion and all four failed children (`390 px day`, `390 px night`, `1280 px day`, `1280 px night`) in `base_v2_selected.txt`. Preliminary standalone probes vary; their raw results remain in `base_failures_1.txt` and `base_failures_2.txt`. |
| I1e smoke timeout cleans a real detached grandchild before returning | **base/env**: identical `ENOENT`, `scandir '/proc'` on this host, reproduced in `base_i1e.txt` and the base selected v2 group. |
| NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | **base/env**: installed NX08 session fixture startup exits 1 before the case; identical in `base_failures_2.txt` and `base_v2_selected.txt`. |
| NX76 runChild timeout reaps a TERM-resistant detached descendant | Same NX08 base/env setup failure and evidence. |
| NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | Same NX08 base/env setup failure and evidence. |
| NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | Same NX08 base/env setup failure and evidence. |
| NX76 real authority setup fault is asserted and all owned disposers run | Same NX08 base/env setup failure and evidence. |
| NX76 real authority dispose fault is asserted and all owned disposers run | Same NX08 base/env setup failure and evidence. |
| NX76 runChild cancellation awaits the resistant detached descendant without timing out | Same NX08 base/env setup failure and evidence. |
| NX76 runChild spawn error is bounded and leaves the borrowed owner available | Same NX08 base/env setup failure and evidence. |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | Base/inherited in `base_pages.txt`: same source-context refusal in `js/act3d/textures.js` and other committed sources. |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | Base/inherited in `base_pages.txt`: local stub only; same source-context build refusal. No deployment occurs. |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | Base/inherited in `base_pages.txt`: same committed build plan source-context refusal. |

The supplied checker assigns the `NOIBO_MERGED KF1bF` merge-log gate to host
precheck and does not assume host logs inside this job.

## Cleanup and append-ready lessons

Tests use deferred promises, an injected clock and repository policy/catalog;
there is no attachment runtime dependency. Finally blocks release deferred
fixtures, dispose services and clear sentinel timers. Event listeners and
partner removal are asserted. The Linux-only I1e census leaves its own fixture
running after failure; only verified fixture parent/grandchild groups were
stopped, with cwd, exact command, PID/group and birth-time checks. Cleanup has
separate 30 s deadlines and records zero survivors. Raw logs retain the actual
failure and exit; cleanup is not a passing test result.

The detached base and its native dependency link were removed under deadlines.
At cleanup its status showed 12441 missing audit-only paths; all eight relevant
source pins still matched the immutable base. The initial clean status, raw
base runs, later status and source checks are retained in `base_final_status.txt`,
`base_cleanup_status.txt`, `base_cleanup_review.txt` and `base_cleanup.txt`.
The first conservative cleanup stopped on that status; only the allocated
scratch worktree was then removed. The assigned worktree still has exactly the
three allowed changed paths. Final code/test pins are in `final_source_pins.json`.
The process audit verified all ten recorded fixture identities had exited.
OUT/tmp scratch was removed under a 120 s deadline; raw root logs, input and
review records were retained (`fixture_process_audit.txt`, `scratch_cleanup.txt`).

This deliverable has Node lifecycle evidence. Existing selected UI fixtures also
ran, without a browser, rendering, GPU or diag certification claim. No full suite, download,
installation, push, deployment or release was performed.

Append-ready lesson: let cancellable observational dependencies settle local
startup and tracked work on the existing controller signal. Keep authority
results awaited so late acceptance can receive its original-account abort
receipt; cancellation must not turn a pending authority operation into a
completed one.

STATUS: GO

## Ghi chú reviewer (NXPe)

Một lần chờ `So.ready` / `so.refresh` bị từ chối nay được coi là đã xong (settled) nhờ `untilAbort`: solo vẫn khởi động và trạng thái là `ready`, end/reconcile không còn reject. Bản gốc trả `unavailable`. Đây là hành vi CÓ CHỦ ĐÍCH (test hộp: đỏ trên base, xanh trên nhánh).
