NXQc / NX71 phone listener lifetime

The phone view now owns listener removal through its existing cleanup stack. Manual unsubscribe removes its entry once; retry retires the old generation; a retired view cannot subscribe. Mount captures the client signal once and honors either pre-aborted owner signal before readiness starts.

| Identity | Value |
| --- | --- |
| Source facts SHA | 4086f6d160fbf68dad3c782334b84e17abaf2f8b |
| Source revalidation SHA | a4e24dac265285d2ceb3507b4b8fc94fd50a1465 |
| Dispatch/base SHA, pinned before edits | ecdbef7d36c5d8f77ef90c174ec63075f58a217f |
| Result implementation SHA, code and regression | f9e3d26d4e274f22bea3d2bfc8eba75341641a9a |
| Assigned branch | mac/NXQc |
| Final report commit | Recorded separately in the external NXQc report after committing this report |
| Native execution | darwin arm64, Node v24.22.2; selected test concurrency 1; GPU 0 |

Evidence is in `/Users/macstudio/hp-world-work/jobs-out/NXQc`. `OUT` below means that directory and `INPUT` means `$OUT/inputs`. Temporary test fixtures used `$OUT/tmp`. `job-metadata.json`, `commands.jsonl` and each `*.command.json` retain deadlines, exact argv, working directories, SHAs and actual exit codes. Source was temporarily restored to BASE only during bounded inherited-failure comparisons; both comparison state files prove every tracked file matched BASE, then prove restoration to the fixed source hash.

Started 2026-11-11 01:51:59 UTC. Implementation and regression were frozen by 01:58:18 UTC. Report generated 2026-11-11T02:54:56.788Z, 63.0 minutes after start. Feature deadline 04:21:59 UTC and hard deadline 04:51:59 UTC were respected; remaining work after the early feature freeze was verification and reporting.

Archive SHA256 is `f0599a3255ef4e766884d1de6330fa11b5ad99c6af5c358a8208311c052ad890`. The uploaded digest matches; safe extraction retained 7 entries and all six manifest digests pass. The staged selector and the required host primer both hash to `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`. See `input-integrity.json`, `admission.log`, and command I.

All five REQUIRES exports pass command C. The attached checker records the host-verified admission gate `^NOIBO_MERGED I1dFUFU\s`; a local commit-message search did not contain that marker, so this report relies on the supplied host admission attestation, not a source-presence inference. The exact Provides checks validate the report and the three lifecycle exports. Command L separately checks all four required literals, including `function paint(parent,fn,`.

Owned changes are `js/v2/phone/lifecycle.js`, `tests/v2/nx71_phone_listener_lifetime.test.mjs`, and this repository report `docs/NX71_REPORT.md`. The regression uses the unchanged `withTestDOM`, genuine `mountI1Phone`, native EventTarget registrations and add/remove wrappers on the document and its default view. No fixtures or dependencies were added. Existing tests, QA support, kit, CSS, sibling views, integration, assets and KNOWLEDGE.md remain unchanged. Lessons are recorded here under the exact write-set exception.

The base regression is substantive: 6 passed and 16 failed, with no skipped or cancelled tests. It was added and executed before the production edit; `base-red.log` includes the BASE SHA, exact command, exit 1, assertions and raw counters. The unchanged regression then passes 22/22 with no skips, cancellations, unhandled rejection or owned resource leak in `regression.log`, and is included again in both selected runs.

| Observation | Untouched BASE | Fixed source |
| --- | --- | --- |
| Window/document baseline | 1 / 1 | 1 / 1 |
| After failed initialization | 2 / 2 | 2 / 2 |
| After retry | 3 / 3 | 2 / 2 |
| After close twice | 3 / 3 | 1 / 1 |
| Retry callbacks | Both generations | Only generation 2 |
| Pre-aborted client readiness / initialize calls | 1 / 1 | 0 / 0 |
| Pre-aborted client host / head children | 1 / 2 | 0 / 0 |
| Captured signal removes after client replacement | Original 0, replacement 1 | Original 1, replacement 0 |
| Removals per target for 32 manual unsubscribe cycles | 64 | 32 |

Both selection JSON files were inspected and validated as `full=false`, 93/1294 files, before their run. The exact selected file sets match. No full suite was run. The required host primer ran against the committed implementation. The five unchanged `i1d_apps`, `i1d_followup`, `i1d_lifecycle`, `i1d_online`, and `i1d_swap` files pass, protecting readiness, paint, kit, identity, focus and integrated caller behavior; the selector also exercised dependent phone views.

Literal staged selector result (exit 1, inherited failures retained):

```text
TEST_SELECT pass=1541 fail=18 files=93 ms=709088 skip=11
```

Literal required host-primer result (exit 1, inherited failures retained):

```text
TEST_SELECT pass=1539 fail=20 files=93 ms=634469 skip=11
```

The first selected run has 18 failures, all with substantive BASE-red reproductions. The host-primer run has 20 failures: 17 are base/env, and three additional native checkout errors recovered in paired focused and full four-file context reruns. The three were not reproduced as failures on BASE; their passing BASE/result observations are recorded explicitly rather than claiming a BASE-red. The final audit has no unresolved case. Packaging source-context diagnostics match in full, including duplicates and order. Raw timings, temporary paths, ports, nonzero exits and recovered errors are retained in base-env.json, base-env-primer.json and the logs below.

| Exact failing test name | Classification / substantive failure | BASE or recovery evidence |
| --- | --- | --- |
| 1280 px day | base/env: Flag-off snapshot differs after cups CSS loads; intermittent SVG use bounds | `cups-snapshot-1-base.log` (exit 1) |
| 390 px day | base/env: Flag-off snapshot differs after cups CSS loads; intermittent SVG use bounds | `cups-snapshot-1-base.log` (exit 1) |
| 390 px night | base/env: Flag-off snapshot differs after cups CSS loads; intermittent SVG use bounds | `cups-snapshot-1-base.log` (exit 1) |
| buildPages với một repo git tạm: chia phần đúng byte, sha256 khớp, marker liệt kê phần | native transient; recovered: unavailable external builder checkout reported by native tooling; focused/full-context reruns pass | `native-fixtures-base.log` (exit 0) |
| deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản | base/env: Unchanged source-context policy refusals | `inherited-pages-base.log` (exit 1) |
| E10 every pinned Git, host or box input declares its environment contract | base/env: Ungated tests/npc5/nk1b.test.mjs host-path input | `inherited-root-base.log` (exit 1) |
| G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity | base/env: Flag-off snapshot differs after cups CSS loads; intermittent SVG use bounds | `cups-snapshot-1-base.log` (exit 1) |
| I1e smoke timeout cleans a real detached grandchild before returning | base/env: ENOENT scandir /proc on macOS | `inherited-v2-base.log` (exit 1) |
| kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB | base/env: Unchanged source-context policy refusals | `inherited-pages-base.log` (exit 1) |
| kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD | base/env: Unchanged source-context policy refusals | `inherited-pages-base.log` (exit 1) |
| NX17 line hash exceptions stay exact, stale, scoped and shrink-only | native transient; recovered: unavailable external builder checkout reported by native tooling; focused/full-context reruns pass | `native-fixtures-base.log` (exit 0) |
| NX17 selected commit A and B own catalogues; dirty source and catalogues cannot change either plan | native transient; recovered: unavailable external builder checkout reported by native tooling; focused/full-context reruns pass | `native-fixtures-base.log` (exit 0) |
| NX76 real authority dispose fault is asserted and all owned disposers run | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 real authority setup fault is asserted and all owned disposers run | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 runChild cancellation awaits the resistant detached descendant without timing out | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 runChild spawn error is bounded and leaves the borrowed owner available | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| NX76 runChild timeout reaps a TERM-resistant detached descendant | base/env: NX08 session startup failed, code 1, in the shared before hook | `inherited-v2-base.log` (exit 1) |
| SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | base/env: Unchanged js/jobs4/port/crane.js pin hash | `inherited-root-base.log` (exit 1) |

The cups snapshot is intermittent: its first bounded BASE run passed. Six additional identical standalone commands per tree reproduce all affected viewport names on BASE and show both passes and failures on fixed code. All attempts and exit codes are retained in `cups-base-reproduction.json` and `cups-snapshot-*-{base,final}.log`; no assertion or fixture was changed. The BASE-only additional viewport failure is retained in `base-env.json` as well.

The three recovered cases reported `git -C /Users/macstudio/hp-world-work/jobs-out/NXJcc/private/dispatch-base rev-parse --verify HEAD^{commit}` and `fatal: not a git repository` during the host-primer run. No external checkout was repaired or inspected. Bounded commands on exact BASE and the committed result pass all three cases, both individually and in the full four-file packaging context. The relevant tests and build tool are byte-for-byte unchanged between commits. The precise transient native root-path cause was not diagnosed outside the write scope; the original failures remain visible, and this is not a claim that the original selector run was green. See native-fixture-base-state.json, native-context-base-state.json, native-fixtures-{base,final}.log and native-context-{base,final}.log.

The unchanged I1e `/proc` fixture failed before stopping its detached processes on this Mac. `env-intervention.log` records the first cleanup; later `*.fixture-cleanup.json` files record the same ownership-checked cleanup after the assertion had already failed. Only that test's descendants whose argv identified the disposable fixture under OUT/tmp were stopped. Failures and nonzero test exits remain visible. No shared QA tool was changed.

Acceptance and final self-review mapping:

| Requirement | Verdict | Exact command reference and evidence |
| --- | --- | --- |
| TASK 1: current check before add; late listen no-op | PASS | R, late own/listen and five invalidation cases; source self-review |
| TASK 1: own idempotent remover; manual splice avoids retained cleanup growth | PASS | R, 32 cycles per target, unsubscribe twice and after close; `owned.indexOf/remove` splice reviewed |
| TASK 1: reverse cleanup and exception isolation | PASS | R, returned/last/window/throw/document/first order; release unchanged |
| TASK 2: capture clientSignal; subscribe and remove original object | PASS | R, replacement followed by close and original abort; original removes 1, replacement 0 |
| TASK 2: both pre-abort checks before ready; no DOM creation move or disabled-path change | PASS | B then R; readiness/initializer/host/head counters above; source diff reviewed |
| TASK 2: synchronous disposer, ready Promise, focus, shared kit and identity | PASS | R and unchanged I1d files in S/P; no sibling or kit changes |
| TASK 2: four literal gates | PASS | L: `mountI1Phone(`, `paint(parent,fn,`, `phoneRequest(`, `unwrapPhoneResult(` |
| TASK 3: synthetic initialize in real mount, document/window native counters, retry/close baseline | PASS | B then R; callback and registration counts above |
| TASK 3: pre-aborted client is red on BASE and green after fix | PASS | B exit 1 assertion, R exit 0; captured signal cases also pass |
| TASK 3: no production view.listen consumer | PASS | L, `no-production-listen.log`: git grep exit 1 means no matches; only owned regression introduces consumers |
| TASK 4: manual unsubscribe twice, retry then close twice | PASS | R, retry and manual ownership cases |
| TASK 4: abort before/during readiness, late resolve and rejection | PASS | R, client/params pre-abort, four pending-readiness cases, ready signal pre-abort and active abort |
| TASK 4: identity invalidation and late own/listen | PASS | R, account/online/enabled/ready-current/params-current and retired ownership cases |
| TASK 4: delayed returned cleanup and reopen | PASS | R, returned cleanup exactly once, old listeners zero, reopened view remains current, shared adapter never disposed |
| TASK 4: focus inside retiring view and owned by another live view | PASS | R, both focus cases, shared style lease count and unchanged I1d paint/focus case |
| A1: red before production edit, raw before/after retained | PASS | B exit 1; R exit 0; `admission.log` source hash and both raw logs |
| A2: lifecycle/compatibility/state, no weakened existing tests | PASS | R 22/22; S/P dependent callers; `base-env*.json` accounts for inherited failures and recovered native transients |
| A3: real Node DOM/EventTarget counts; no browser/GPU needed for owned proof | PASS | R native registration counts and initializer diagnostics; `native.log` |
| A4: impacted tests only, JSON inspected before run, exact TEST_SELECT lines | PASS | SJ/SC/S and PJ/PC/P; full=false; raw nonzero exits retained, BASE-red failures reproduced and three native transients verified passing in paired focused/full-context reruns |
| A5: reread TASK/A1-A5, map verdicts, complete reports and gates | PASS | This mapping, `self_review.md`, command ledger, report Provides and repeated scope checks |
| Input integrity and REQUIRES/Provides | PASS | I/C/L/V; `input-integrity.json`, `admission.log`, checks and exact four literals |
| Changed-file brand review | PASS | BG; unchanged allowlist; production/test hits and new hits 0; report prose reviewed |
| Allowlist/diff and existing-test integrity | PASS | A/D/DS; exactly three owned paths, no bad entries, no whitespace errors |
| Diagnostic scope | PASS, N/A | tools/diag.mjs is N/A: shared phone lifecycle changes no world/render behavior. No GPU, performance, artwork or world visual claim is made |
| Host/time/scope constraints | PASS | `job-metadata.json`; own branch only, no push/deploy/download/child agents or secret/auth-home reads; native CPU tests |

Commands below show the actual executable argv under `node "$INPUT/deadline.mjs" SECONDS`; per-command JSON preserves full arguments. Exit 1 for B proves the new regression; exit 1 for S/P and inherited comparisons remains a failure classified by the Mac BASE rule. Post-report Provides/scope repetitions are recorded in `provides.log`, `allowlist-final.json` and `commands.jsonl` after report generation.

| ID | Exact bounded command | Exit | Evidence |
| --- | --- | --- | --- |
| I | `node "$INPUT/deadline.mjs" 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'inputs'` | 0 | `inputs-recorded.log` |
| C | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'contracts' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f'` | 0 | `contracts-recorded.log` |
| L | `node "$INPUT/deadline.mjs" 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/verify-contracts.mjs'` | 0 | `contracts-final.log` |
| B | `node "$INPUT/deadline.mjs" 300 'node' '--import' './tests/net/register.mjs' '--test' 'tests/v2/nx71_phone_listener_lifetime.test.mjs'` | 1 | `base-red.log` |
| R | `node "$INPUT/deadline.mjs" 300 'node' '--import' './tests/net/register.mjs' '--test' 'tests/v2/nx71_phone_listener_lifetime.test.mjs'` | 0 | `regression.log` |
| SJ | `node "$INPUT/deadline.mjs" 120 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/test_select.mjs' '--base' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' '--json'` | 0 | `selection.json` |
| SC | `node "$INPUT/deadline.mjs" 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'selection' '/Users/macstudio/hp-world-work/jobs-out/NXQc/selection.json'` | 0 | `selection-check.log` |
| S | `node "$INPUT/deadline.mjs" 1800 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/test_select.mjs' '--base' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' '--run' '--concurrency' '1'` | 1 | `test-select.log` |
| PJ | `node "$INPUT/deadline.mjs" 120 'node' '/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs' '--base' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' '--json'` | 0 | `selection-primer.json` |
| PC | `node "$INPUT/deadline.mjs" 30 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'selection' '/Users/macstudio/hp-world-work/jobs-out/NXQc/selection-primer.json'` | 0 | `selection-primer-check.log` |
| P | `node "$INPUT/deadline.mjs" 1800 'node' '/Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs' '--base' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f' '--run' '--concurrency' '1'` | 1 | `test-select-primer.log` |
| E | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/compare-failures.mjs'` | 0 | `base-env-compare.log` |
| PE | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/audit-primer.mjs'` | 0 | `primer-audit.log` |
| V | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'provides'` | 0 | `provides-initial.log` |
| BG | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'brand' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f'` | 0 | `brand-final.json` |
| A | `node "$INPUT/deadline.mjs" 60 'node' '/Users/macstudio/hp-world-work/jobs-out/NXQc/inputs/check.mjs' 'scope' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f'` | 0 | `allowlist-before-final.json` |
| D | `node "$INPUT/deadline.mjs" 30 'git' 'diff' '--check' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f'` | 0 | `diff-check-final.log` |
| DS | `node "$INPUT/deadline.mjs" 30 'git' 'diff' '--stat' 'ecdbef7d36c5d8f77ef90c174ec63075f58a217f'` | 0 | `diff-stat.txt` |

Bounded comparison commands (each BASE/final pair uses identical argv):

`node "$INPUT/deadline.mjs" 300 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--import' './tests/net/register.mjs' '--test' '--test-concurrency=1' '--test-reporter=spec' 'tests/e10_hermetic_census.test.mjs' 'tests/sensitive_sites.test.mjs'`

BASE exit 1 in `inherited-root-base.log`; final exit 1 in `inherited-root-final.log`.

`node "$INPUT/deadline.mjs" 300 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--import' './tests/net/register.mjs' '--test' '--test-concurrency=1' '--test-reporter=spec' 'tests/v2/g17b_cups_tab_dom.test.mjs' 'tests/v2/i1e_activation.test.mjs' 'tests/v2/nx76_phone_fixture_ownership.test.mjs'`

BASE exit 1 in `inherited-v2-base.log`; final exit 1 in `inherited-v2-final.log`.

`node "$INPUT/deadline.mjs" 600 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--test' '--test-concurrency=1' '--test-reporter=spec' '--test-name-pattern=^(kế hoạch dựng từ HEAD: không lỗi|deploy_pages: giữ cổng cấm phát hành|kế hoạch dựng từ HEAD: bản gốc OVERSIZE)' 'tests/pages/build_pages.test.mjs' 'tests/pages/glb_parts.test.mjs'`

BASE exit 1 in `inherited-pages-base.log`; final exit 1 in `inherited-pages-final.log`.

`node "$INPUT/deadline.mjs" 120 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--test' '--test-concurrency=1' '--test-reporter=spec' '--test-name-pattern=^(buildPages với một repo git tạm|NX17 selected commit A and B|NX17 line hash exceptions)' 'tests/pages/glb_parts.test.mjs' 'tests/pages/nx17_text_context.test.mjs'`

Exact BASE exit 0 in `native-fixtures-base.log`; committed result exit 0 in `native-fixtures-final.log`. The three transient cases pass in both logs; context group failures are the identical inherited policy refusals.

`node "$INPUT/deadline.mjs" 600 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--test' '--test-concurrency=1' '--test-reporter=spec' 'tests/pages/build_pages.test.mjs' 'tests/pages/glb_parts.test.mjs' 'tests/pages/nx17_text_context.test.mjs' 'tests/pages/rel2_release_blockers.test.mjs'`

Exact BASE exit 1 in `native-context-base.log`; committed result exit 1 in `native-context-final.log`. The three transient cases pass in both logs; context group failures are the identical inherited policy refusals.

Six identical cups commands per tree, each bounded to 60 seconds:

`node "$INPUT/deadline.mjs" 60 '/opt/homebrew/Cellar/node@24/24.22.2_2/bin/node' '--import' './tests/net/register.mjs' '--test' '--test-concurrency=1' '--test-reporter=spec' 'tests/v2/g17b_cups_tab_dom.test.mjs'`

| Bounded cups attempt | BASE exit | Final exit |
| --- | --- | --- |
| 1 | 1 | 1 |
| 2 | 1 | 0 |
| 3 | 1 | 0 |
| 4 | 1 | 1 |
| 5 | 1 | 1 |
| 6 | 1 | 1 |

Changed-file brand scans use the repository's `scanBrandText` and unchanged validated allowlist. No product text, new brand/shop name, icon, artwork, Vietnamese SVG text or runtime asset changed. The initial literal-check wrapper treated git grep's expected no-match exit 1 as an exception; `literal-contracts.log` retains that tooling failure, and `literal-contracts-final.log` corrects only exit interpretation. All four literal assertions were already passing and remain intact.

Lessons: listener callbacks need a cleanup owner even when guarded. Manual unsubscribe should also release the cleanup-stack reference. Signal subscription and removal must use the same captured object. Native listener counts reveal retention across retry and close; an unchanged BASE comparison separates platform and inherited fixture failures from this deliverable.

STATUS: GO
