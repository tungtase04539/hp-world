# GBRe report — 2026-11-12

Focused Node checks pass. Native A3 is NO-GO: the unchanged renderer rejected the resident resource budget before first readiness or strict settlement. No GPU retry was made.

First accepted street plans can activate during a coalesced refresh. Planning ignores dry weather metadata and echoed dates, while the scheduler gives idle planning a 20 ms budget and recent input an 8 ms budget.

BASE: `af4a3f1fd73c693e81b0b4277290446dc6f9218c`. Final code SHA: `45803462dba37477766abf76cc046a7123bc7eda` on `mac/GBRe`. The delivery commit SHA is recorded in [FINAL_SHA](/Users/macstudio/hp-world-work/jobs-out/GBRe/FINAL_SHA) after the report commit. Runtime/test bytes are fixed by the code commit; the final commit adds this report.

The binding design path supplied in the task was absent on this host; the complete requirements restated in the task were used. The pinned base includes the GBRbF merge. No `NOIBO_MERGED` marker was synthesized; that external orchestration marker was not present in Git commit text.

## Acceptance

| Gate | Result | Evidence |
| --- | --- | --- |
| A1 | PASS | [a1-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a1-reviewed.log) |
| A2 | PASS | [a2-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-reviewed.log) |
| A3 | FAIL | [live_gbre.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.json) |
| A4 | PASS | [a4-selector-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a4-selector-reviewed.log) |
| A5 | PASS | [scope-brand-i18n.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/scope-brand-i18n.json) |

## Implementation and focused tests

The launch gate drops only the planning condition. The existing retained-owner replacement and stale first-launch restart paths remain. Waiters carry strict/first-ready mode; strict result shape and QA, validation, limit, timeout, failure and disposal gates remain.

The trigger key contains floored hour, positive wet/rain, events and lunar. Full fact keys still feed boot diagnostics. Refresh causes compare the replaced plan input with new facts and retain at most 32 rows. First-plan duration/slices survive later refresh resets; busy time sums current-plan onSlice measurements. GBRb query loading and its successful completion path remain in place.

The scheduler installs passive capture input listeners when available, removes them on disposal, checks pending input every 32 slices and retains MessageChannel/timer and held-clock behavior. Advancing clocks have no slice cap; held/backward elapsed time keeps the 64-slice cap.

A1: {'tests': 115, 'pass': 115, 'fail': 0, 'skipped': 0}; A2 candidate: {'tests': 37, 'pass': 37, 'fail': 0, 'skipped': 0}; A2 pinned base: {'tests': 37, 'pass': 37, 'fail': 0, 'skipped': 0}. Evidence: [a1-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a1-reviewed.log), [a2-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-reviewed.log), [a2-base.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-base.log).

Failing-first evidence: [base-red-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-red-reviewed.log). T1 fails the activation-before-refresh assertion, T2 reports two plans instead of one, and both transports fail the idle-budget and pending-input assertions. All nine base failures are ERR_ASSERTION, with no import/setup error. Wet/hour coalescing, source-consumer, cold visual, held-clock and disposal guards pass on base. Only the three new test files were copied into the detached pinned-base worktree.

The first development run exposed test cleanup order: global event methods were restored before scheduler disposal. The test harness now disposes before restoring globals; runtime code needed no change. The first scope script used the default subprocess buffer on the large knowledge file; its corrected read uses an explicit buffer and passes. Both failed development commands remain in the command ledger.

### T6 and T4b

| Proof | Result |
| --- | --- |
| T6 | in-process second worldSource sync oracle |
| profile | T1 |
| asyncBytes | 86799029 |
| syncBytes | 86799029 |
| asyncSha256 | 67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213 |
| syncSha256 | 67b3b8968af3db0ca02ae72a7685452bea90900524f7ed2b35d8fd6cd0fa1213 |
| slices | 6298408 |
| busyMs | 61374.86461900185 |
| yieldTasks | 3303 |
| maxTaskMs | 1270.0013749999998 |
| idleTasks | 3303 |
| activeTasks | 0 |
| inputPendingYields | 0 |

T6 used an in-process sync placeStreet call on a second independent worldSource(), with the same T1 legacy-only seeding as the no-facts street oracle. It proves exact Node JSON bytes, not browser or GPU equivalence.

T4b is report-only: visual keys are equal; cold SHA `486218ac375fba8ef31d01b77158def2283d174174d508566e77edfafb8a7f8f`, static-origin refresh SHA `486218ac375fba8ef31d01b77158def2283d174174d508566e77edfafb8a7f8f`. Fixture equality does not certify a real-world static-origin refresh.

## A3 — one native live attempt

The unchanged copied harness SHA-256 is `29cb38f5a5d544fdeb570c0e5788e2cf36863d9ba005a11a76a10f23078162b8`; [live-readiness.mjs](/Users/macstudio/hp-world-work/jobs-out/GBRe/live-readiness.mjs) was copied byte-for-byte. [derive_live.py](/Users/macstudio/hp-world-work/jobs-out/GBRe/derive_live.py) derives [live_gbre.mjs](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.mjs) with the same Chromium arguments, URL, viewport and Start click. It adds first-ready then strict settlement, a 20 s pointer sample 60 s after planning starts, 30 s progress rows and rAF intervals. Only this step held gpulock, with no other heavy job running.

| Measurement | Value |
| --- | --- |
| Browser | 157.0.8103.51 |
| Renderer string | [live_gbre.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.json) — verbatim `renderer.renderer` (native Metal M5 Ultra; asserted in harness) |
| Tier / GPU | 1 / [live_gbre.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.json) `renderer.gpu` |
| Viewport / DPR | {'width': 1280, 'height': 720} / 1 |
| First ready from navigation (ms) | not reached |
| First-ready waiter resolved from navigation (ms) | rejected during activation |
| Strict settled from navigation (ms) | unavailable; first-ready wait rejected |
| Plan wall / busy (ms) | 196299 / 79119.69999951124 |
| Busy / plan wall share | 40.31% |
| First plan ms / slices | 196299 / 4680899 |
| Slices / yields | 4680899 / 4358 |
| Yield stats | {"yieldTasks": 4358, "maxTaskMs": 6609, "idleTasks": 3785, "activeTasks": 573, "inputPendingYields": 0} |
| Replans / coalesced / cancelled / builds | 1 / 0 / 0 / 1 |
| Activations while planning | not captured in error snapshot |
| Refresh causes | [] |
| Boot fact changes | [] |
| Pass counts | {"1": 3068, "2": 17181, "3": 7155, "4": 1781, "5": 21, "6": 17, "7": 320, "8": 3216} |
| Failure | {'message': 'Street dressing resident resources exceed whole-profile budget', 'phase': 'activation'} |
| Page / console / HTTP / failed request errors | 0 / 43 / 44 / 3 |
| ACTIVE sample | 274 mouse moves |
| Cleanup | {"browserClosed": true, "serverClosed": true, "leaseReleased": true} |
| A3 gates | {"nativeGPU": true, "firstReadyBound": false, "strictBound": false, "replans": true, "coalescedRefreshes": true, "cancelledPlans": true, "builds": true, "passes": true, "failure": false, "pageErrors": true} |

| Frame sample | n | p95 ms | max ms |
| --- | --- | --- | --- |
| planning idle | unextracted | UNMEASURED | UNMEASURED |
| planning ACTIVE | unextracted | UNMEASURED | UNMEASURED |
| 30s after strict settlement | not reached | UNMEASURED | UNMEASURED |

A3 failed with `Street dressing resident resources exceed whole-profile budget` at unchanged `js/gfx/street/render.js:257`. The plan ended at 207755.3 ms from navigation; first readiness remained null beyond both bounds, and activation rejected before either settlement waiter completed. The in-page rAF recorder was not extracted on that failure path, so all three p95 rows are UNMEASURED; no post-strict window exists. No retry was made.

Raw evidence: [live_gbre.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.json), [live_gbre-progress.jsonl](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre-progress.jsonl), [live_gbre-analysis.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre-analysis.json), [a3-live.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a3-live.log). Asset HTTP/console diagnostics are retained, including missing local asset 404s; they are not used as a street stop. maxTaskMs includes the scheduler lifetime before its first checkpoint (boot/world setup), so it is an observed checkpoint interval rather than a pure planner CPU slice. Frame p95, refresh causes, boot changes and maxTaskMs are report-only.

After A3, review changed only the refresh-cause diagnostic condition so cancellation/restore continues recording rows after the first completed plan. [live-final-source-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/live-final-source-comparison.json) proves the exact prior source reconstruction and unchanged scheduler/planner/atlas bytes. The one-plan, no-restore A3 path is unaffected; the final diagnostic correction has Node regression coverage. The selector was stopped for this correction and restarted against the final source.

## A4 — selected tests and pinned-base comparison

`TEST_SELECT pass=5309 fail=36 files=459 ms=3300487 skip=17`

The selector was run against the pinned base, never the stale local noibo ref. All 36 failing results (including the parent of the DOM subtest) reproduce by exact name and failure cause on base: zero new failures. Exact names, paired error messages and the comparison method are in [base-env-comparison.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-comparison.json). No whole-suite run was requested.

After every I1e case had reported, its failed Linux cleanup left two idle fixture descendants alive on macOS. The existing approach in `tests/v2/fixtures/nx34b/checks.mjs` was applied only to identity-verified descendants of this job. The reported failure was retained. Evidence: [a4-selector-reviewed-fixture-cleanup.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/a4-selector-reviewed-fixture-cleanup.json) and the cleanup command logs; no test fixture or repository tool was edited. The same hygiene is applied to a base replay if it stalls at that completed test.

The clean base checkout initially lacked the candidate worktree dependency links. Existing `server/node_modules` and `tools/qa/node_modules` were linked into the temporary base tree, with no installation; [base-dependencies.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-dependencies.json) records the pinned HEAD and zero tracked changes. The affected server cases were rerun with matching dependencies; initial missing-dependency errors are not used as base/env proof.

The cup DOM check passed in the first base batch and reproduced the same `1280 px day` snapshot assertion on the first additional unchanged run: [base-cups-reproduction.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-cups-reproduction.json). NX83 pairs compare the same consumer/mode/false result/issues while retaining variable PID, duration, scratch and digest evidence. The `/proc/self/task` comparison normalizes only the task PID. Those details distinguish failure identity from per-run metadata.

| Exact failing name | File / mode | Classification | Base evidence |
| --- | --- | --- | --- |
| immutable authored provenance, pass1/2 bytes, source words and no caller mutation | tests/gfx_xb5b5_contract.test.mjs | base/env | base-events-0.jsonl |
| XB5bSLFU pass1 and pass2 yield inside gradual callbacks with exact dispatch tapes | tests/gfx_xb5bsl_slices.test.mjs | base/env | base-events-0.jsonl |
| NX86 actual original consumer passes inside a three-slot outer environment | tests/nx86_mackit_negative_fixture.test.mjs | base/env | base-events-0.jsonl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on failure | tests/nx86_mackit_negative_fixture.test.mjs | base/env | base-events-0.jsonl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on abort | tests/nx86_mackit_negative_fixture.test.mjs | base/env | base-events-0.jsonl |
| NX86 supervisor reaps detached descendants and removes owned fixtures on deadline | tests/nx86_mackit_negative_fixture.test.mjs | base/env | base-events-0.jsonl |
| 1280 px day | tests/v2/g17b_cups_tab_dom.test.mjs | base/env | base-cups-events-1.jsonl |
| I1e smoke timeout cleans a real detached grandchild before returning | tests/v2/i1e_activation.test.mjs | base/env | base-events-1.jsonl |
| NX07 migration scope: migration 220 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base/env | base-events-1.jsonl |
| NX07 migration scope: G9r migration 240 target accepts current catch-up | tests/v2/nx07_migration_scope.test.mjs | base/env | base-events-1.jsonl |
| NX75 lifetime: actual NX07 target cancellation drains startup before the next target | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | base-events-1.jsonl |
| NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | base-events-1.jsonl |
| NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | base-events-1.jsonl |
| NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal | tests/v2/nx75_migration_fixture_lifetime.test.mjs | base/env | base-events-1.jsonl |
| NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 runChild timeout reaps a TERM-resistant detached descendant | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 real authority setup fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 real authority dispose fault is asserted and all owned disposers run | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 runChild cancellation awaits the resistant detached descendant without timing out | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| NX76 runChild spawn error is bounded and leaves the borrowed owner available | tests/v2/nx76_phone_fixture_ownership.test.mjs | base/env | base-events-1.jsonl |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | tests/pages/build_pages.test.mjs | base/env | base-events-2.jsonl |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | tests/pages/build_pages.test.mjs | base/env | base-events-2.jsonl |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | tests/pages/glb_parts.test.mjs | base/env | base-events-2.jsonl |
| NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | base-events-2.jsonl |
| NX83 independent real build outputs clean success, refusal and error siblings | tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | base-events-2.jsonl |
| NX83 interruption fails the owned child and reaps descendants before scratch deletion | tests/pages/nx83_release_fixture_lifetime.test.mjs | base/env | base-events-2.jsonl |
| actual js inventory is byte deterministic, complete per-owner, and covered by version:1 baseline | tests/i18n/nx131_js_scan.test.mjs | base/env | base-events-3.jsonl |
| I1a durable reopen across VN midnight preserves fleet remainder, accrual identity and collection replay | server/test/i1a_economy.test.js | base/env | base-events-4.jsonl |
| I1e rejected options and startup timeout leave no generated fixture or child | server/test/i1e_internal.test.js | base/env | base-events-4.jsonl |
| NX140 observes a swallowed synchronous handler throw | server/test/nx140_gateway_seq_fuzz.test.js | base/env | base-server-events.jsonl |
| NX140 observes an asynchronous handler rejection | server/test/nx140_gateway_seq_fuzz.test.js | base/env | base-server-events.jsonl |
| NX140 seeded valid sequences preserve policies, canary and cleaned memory | server/test/nx140_gateway_seq_fuzz.test.js | base/env | base-server-events.jsonl |
| NXZCAP normal FEATURES port route: near-cap receipt survives same submit and forced reconnect once | server/test/nxzcap_port_room.test.js | base/env | base-server-events.jsonl |
| G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | tests/v2/g17b_cups_tab_dom.test.mjs | base/env | base-cups-events-1.jsonl |

## A5 — scope, immutable planner, brands and i18n

place.js Git blob: `999995dda7bf51ed88203227cf298920986b0de3`; expected `999995dda7bf51ed88203227cf298920986b0de3`. Append-only knowledge: `True`. Existing ready test edits exactly match the two authorized policy updates: `True`.

| Changed file | Allowed | New brand hits | New i18n findings |
| --- | --- | --- | --- |
| KNOWLEDGE.md | True | 0 | 0 |
| docs/GBRe_REPORT.md | True | 0 | 0 |
| js/gfx/street/index.js | True | 0 | 0 |
| js/gfx/street/yield.js | True | 0 | 0 |
| tests/gfx_gbre_ready.test.mjs | True | 0 | 0 |
| tests/gfx_gbre_world.test.mjs | True | 0 | 0 |
| tests/gfx_gbre_yield.test.mjs | True | 0 | 0 |
| tests/gfx_xb5brdy_ready.test.mjs | True | 0 | 0 |

The unchanged brand helpers scan changed source/test files and compare existing hits with base; raw brandHits handles the report and knowledge prose. JS literals are checked with the reviewed i18n baseline proper names and compared with pinned-base findings. Full evidence: [scope-brand-i18n.json](/Users/macstudio/hp-world-work/jobs-out/GBRe/scope-brand-i18n.json). Final stat and clean status are recorded in [final-diff-stat.txt](/Users/macstudio/hp-world-work/jobs-out/GBRe/final-diff-stat.txt) and [final-status.txt](/Users/macstudio/hp-world-work/jobs-out/GBRe/final-status.txt).

```text
 KNOWLEDGE.md                     |   8 ++
 docs/GBRe_REPORT.md              | 250 +++++++++++++++++++++++++++++++++++++++
 js/gfx/street/index.js           |  54 ++++++---
 js/gfx/street/yield.js           |  20 +++-
 tests/gfx_gbre_ready.test.mjs    | 171 ++++++++++++++++++++++++++
 tests/gfx_gbre_world.test.mjs    |  25 ++++
 tests/gfx_gbre_yield.test.mjs    |  65 ++++++++++
 tests/gfx_xb5brdy_ready.test.mjs |  12 +-
 8 files changed, 575 insertions(+), 30 deletions(-)
```

Untracked paths at the scan (also checked against WRITE_SET): none.

## Knowledge appended at EOF

## GBRe (2026-11-12)
- First activation may launch while a coalesced plan runs; retained owners and strict settlement still wait for their existing lifecycle conditions.
- `whenSettled({firstReady:true})` observes the first visible owner independently; default settlement still includes all planning and pending facts.
- Planning triggers use floored hour, the planner's wet predicate, events and lunar; full fact diagnostics retain weather state and date echoes, with up to 32 refresh causes.
- Before Start, weather can remain null until the real three-second boot fallback; null to dry clear metadata no longer wastes a second plan.
- Advancing clocks use 20 ms IDLE / 8 ms ACTIVE tasks; input stays active for 1000 ms, pending input is checked every 32 slices, and held clocks keep 64 slices.
- Worker planning remains out of scope: live inputs close over world callbacks and differ from the topology oracle; a worker spike needs separate lifecycle and byte-equivalence proof.

## Commands and exits

Each long command is bounded by [run.py](/Users/macstudio/hp-world-work/jobs-out/GBRe/run.py). The full argv, cwd, timeout, exit and elapsed time are in [commands.jsonl](/Users/macstudio/hp-world-work/jobs-out/GBRe/commands.jsonl). Inspections included repository guidance/source reads, pinned-base status/history, syntax/diff checks and the missing design-path check; they made no writes outside the authorized worktree/output paths.

| Label | Command | Exit | Seconds | Log |
| --- | --- | --- | --- | --- |
| focused-initial | `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_xb5brdy_ready.test.mjs` | 1 | 21.224 | [focused-initial.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/focused-initial.log) |
| base-create | `git worktree add --detach /Users/macstudio/hp-world-work/jobs-out/GBRe/basewt af4a3f1fd73c693e81b0b4277290446dc6f9218c` | 0 | 1.325 | [base-create.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-create.log) |
| focused-corrected | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_xb5brdy_ready.test.mjs` | 0 | 20.413 | [focused-corrected.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/focused-corrected.log) |
| base-red | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs` | 1 | 11.829 | [base-red.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-red.log) |
| a2-final | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs` | 0 | 26.093 | [a2-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-final.log) |
| a2-base | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs` | 0 | 26.286 | [a2-base.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-base.log) |
| a5-initial | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 1 | 0.799 | [a5-initial.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-initial.log) |
| a5-corrected | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 0 | 1.203 | [a5-corrected.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-corrected.log) |
| a1-final | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b7_contract.test.mjs` | 0 | 201.049 | [a1-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a1-final.log) |
| a5-with-report | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 1 | 0.859 | [a5-with-report.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-with-report.log) |
| a5-report-prose | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 0 | 1.16 | [a5-report-prose.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-report-prose.log) |
| a3-live | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/live_gbre.mjs` | 1 | 404.54 | [a3-live.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a3-live.log) |
| a4-selection | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base af4a3f1fd73c693e81b0b4277290446dc6f9218c --json` | 0 | 1.33 | [a4-selection.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a4-selection.log) |
| a3-analysis | `python3 /Users/macstudio/hp-world-work/jobs-out/GBRe/analyze_live.py` | 0 | 0.025 | [a3-analysis.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a3-analysis.log) |
| base-red-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs` | 1 | 12.106 | [base-red-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-red-reviewed.log) |
| a4-selector | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base af4a3f1fd73c693e81b0b4277290446dc6f9218c --run` | -15 | 154.064 | [a4-selector.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a4-selector.log) |
| a2-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_xb5bpln_contract.test.mjs tests/gfx_xb5bpln_injection.test.mjs` | 0 | 23.498 | [a2-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a2-reviewed.log) |
| base-red-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs` | 1 | 12.047 | [base-red-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-red-reviewed.log) |
| focused-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_yield.test.mjs` | 0 | 12.494 | [focused-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/focused-reviewed.log) |
| a1-reviewed | `node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/gfx_gbre_ready.test.mjs tests/gfx_gbre_world.test.mjs tests/gfx_gbre_yield.test.mjs tests/gfx_xb5brdy_boot.test.mjs tests/gfx_xb5brdy_metrics.test.mjs tests/gfx_xb5brdy_ready.test.mjs tests/gfx_xb5b8_contract.test.mjs tests/gfx_xb5b8ffu.test.mjs tests/gfx_street_flag.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_xb5b7_contract.test.mjs` | 0 | 174.164 | [a1-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a1-reviewed.log) |
| code-commit | `git commit -F /Users/macstudio/hp-world-work/jobs-out/GBRe/code-commit.txt` | 0 | 0.083 | [code-commit.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/code-commit.log) |
| a5-reviewed | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 0 | 0.968 | [a5-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-reviewed.log) |
| contract-gate | `python3 /Users/macstudio/hp-world-work/jobs-out/GBRe/contract_gate.py` | 0 | 0.202 | [contract-gate.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/contract-gate.log) |
| base-root-failures | `node --import ./tests/net/register.mjs --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-root-events.jsonl --test-concurrency=1 tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5bsl_slices.test.mjs tests/nx86_mackit_negative_fixture.test.mjs` | 1 | 11.037 | [base-root-failures.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-root-failures.log) |
| selector-fixture-cleanup | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/cleanup_idle.mjs a4-selector-reviewed` | 0 | 0.316 | [selector-fixture-cleanup.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/selector-fixture-cleanup.log) |
| selector-completed-fixture-cleanup | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/cleanup_idle.mjs a4-selector-reviewed` | 0 | 0.198 | [selector-completed-fixture-cleanup.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/selector-completed-fixture-cleanup.log) |
| a4-selector-reviewed | `node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base af4a3f1fd73c693e81b0b4277290446dc6f9218c --run` | 1 | 3301.164 | [a4-selector-reviewed.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a4-selector-reviewed.log) |
| prepare-base-replay | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/prepare_replay.mjs` | 0 | 0.081 | [prepare-base-replay.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/prepare-base-replay.log) |
| base-env-0 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-events-0.jsonl tests/gfx_xb5b5_contract.test.mjs tests/gfx_xb5bsl_slices.test.mjs tests/nx86_mackit_negative_fixture.test.mjs` | 1 | 14.89 | [base-env-0.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-0.log) |
| base-fixture-cleanup | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/cleanup_idle.mjs base-env-replay` | 0 | 0.669 | [base-fixture-cleanup.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-fixture-cleanup.log) |
| base-env-1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-events-1.jsonl tests/v2/g17b_cups_tab_dom.test.mjs tests/v2/i1e_activation.test.mjs tests/v2/nx07_migration_scope.test.mjs tests/v2/nx75_migration_fixture_lifetime.test.mjs tests/v2/nx76_phone_fixture_ownership.test.mjs` | 1 | 135.641 | [base-env-1.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-1.log) |
| base-env-2 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-events-2.jsonl tests/pages/build_pages.test.mjs tests/pages/glb_parts.test.mjs tests/pages/nx83_release_fixture_lifetime.test.mjs` | 1 | 566.822 | [base-env-2.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-2.log) |
| base-env-3 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --test --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-events-3.jsonl tests/i18n/nx131_js_scan.test.mjs` | 1 | 30.137 | [base-env-3.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-3.log) |
| base-env-4 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-events-4.jsonl test/i1a_economy.test.js test/i1e_internal.test.js test/nx140_gateway_seq_fuzz.test.js test/nxzcap_port_room.test.js` | 1 | 2.384 | [base-env-4.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-4.log) |
| base-env-replay | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/replay.mjs base` | 1 | 749.983 | [base-env-replay.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-env-replay.log) |
| compare-base-initial | `python3 /Users/macstudio/hp-world-work/jobs-out/GBRe/compare_env.py` | 1 | 0.143 | [compare-base-initial.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/compare-base-initial.log) |
| base-server-parity | `node --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=/Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-server-events.jsonl test/nx140_gateway_seq_fuzz.test.js test/nxzcap_port_room.test.js` | 1 | 64.032 | [base-server-parity.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-server-parity.log) |
| base-cups-1 | `/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=spec --test-reporter-destination=stdout --test-reporter=file:///Users/macstudio/hp-world-work/jobs-out/GBRe/event_reporter.mjs --test-reporter-destination=/Users/macstudio/hp-world-work/jobs-out/GBRe/base-cups-events-1.jsonl tests/v2/g17b_cups_tab_dom.test.mjs` | 1 | 5.621 | [base-cups-1.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-cups-1.log) |
| base-cups-reproduction | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/reproduce_cups.mjs` | 0 | 5.743 | [base-cups-reproduction.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-cups-reproduction.log) |
| compare-base-final | `python3 /Users/macstudio/hp-world-work/jobs-out/GBRe/compare_env.py` | 0 | 1.252 | [compare-base-final.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/compare-base-final.log) |
| base-final-status | `git -C /Users/macstudio/hp-world-work/jobs-out/GBRe/basewt status --short` | 0 | 1.658 | [base-final-status.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-final-status.log) |
| a5-complete-report | `node /Users/macstudio/hp-world-work/jobs-out/GBRe/check_scope.mjs` | 0 | 3.155 | [a5-complete-report.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/a5-complete-report.log) |
| base-remove | `git worktree remove --force /Users/macstudio/hp-world-work/jobs-out/GBRe/basewt` | 0 | 1.163 | [base-remove.log](/Users/macstudio/hp-world-work/jobs-out/GBRe/base-remove.log) |

## Handoffs and limits

- P3′ / GBRc can choose whenSettled({firstReady:true}) when first visibility is sufficient; strict settlement retains its existing purpose.
- GBRc golden/performance baselines captured before this change must be checked again. Suppressed boot weather-state replanning shows plan(F) instead of a staticPlan refresh. T4b is a fixture observation only.
- A3 needs an owner handoff for the resident resource budget in render/sign/atlas ownership. Those modules and their caps were read-only. Worker planning remains outside this change; A3 missed its bound, so any GBRf worker spike is separate and must account for the activation failure before treating worker offload as a remedy.
- This is one native T1 Mac attempt. It does not certify other tiers/devices, golden images or the complete street budget matrix.
- No push, deployment, release, service restart, dependency installation, child agent or external model spend was performed.

Mandatory item-by-item self-review: [self_review.md](/Users/macstudio/hp-world-work/jobs-out/GBRe/self_review.md).

STATUS: NO-GO: A3 activation rejected the whole-profile resident resource budget; firstReady and strict settlement unavailable
