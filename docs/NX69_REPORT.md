# NX69 — Bind the photo countdown to its owning overlay

NXQa is GO for the owned deliverable. The new regression passes 21/21 and the unchanged G16d core/view tests pass 50/50. The selected run has 16 inherited `base/env` outcomes in 7 unchanged files; their evidence and native variability remain visible below.

## Source, result and admission

- Dispatch/worktree: `NXQa`, `/Users/macstudio/hp-world-work/macq/wt/NXQa`, branch `mac/NXQa`; native `darwin/arm64`, Node `v24.22.2`, CPU lane, GPU=0.
- Pinned dispatch source/base: `ecdbef7d36c5d8f77ef90c174ec63075f58a217f`.
- Historical facts source: `4086f6d160fbf68dad3c782334b84e17abaf2f8b`; specification revalidation: `a4e24dac265285d2ceb3507b4b8fc94fd50a1465`.
- Result source commit (production and regression): `a7e2a9bc28c5dbab3c0f05c1b62284da80cc819d`. This report is committed afterward; the final branch tip is recorded in the external dispatch report and `final-git.log`.
- Base production SHA256: `8ade6a2c3238a5e58c13248f7ad6e6ff7798c6925a653d9a07abfe11e4b18bdf`; result production SHA256: `95b05c74c471092f20aa41f2fcb0f553d42b0c05f167197cf8267cde80d30151`.
- Evidence root (`OUT`): `/Users/macstudio/hp-world-work/jobs-out/NXQa`; inputs (`INPUT`): `OUT/inputs`. Raw commands, timestamps, source SHAs and every verification exit code are retained in `commands.jsonl` and the individual logs.
- Archive SHA256 and its uploaded companion match `d97a2c849a5c3959df397abbe2123cb1edf6a0333cd0853d9911ec0915a05d81`; all six manifest entries pass. See `base-source-integrity.log` and `inputs.log`, both exit 0. No evidence archive was unpacked.
- All five REQUIRES exports pass on the pinned base (`contracts-before.log`, exit 0). G16c admission uses the input checker's host-verified `^NOIBO_MERGED G16c\s` gate, not export presence alone. Merge `deabf9003555e7b95e0eced79c114c018d6269bb` is also an ancestor of the base (`g16c-ancestor.log`, exit 0).
- Read `CLAUDE.md`, attached `FACTS.md` and `PLAN_SCOPE.md`, the current overlay/Photo4/shared DOM code, and relevant `KNOWLEDGE.md` guidance including sections 1, 8, 8e and G16c/G16d/G16dFU. KNOWLEDGE remains read-only under the exact write set.

## Change and ownership behavior

Only `js/v2/so_overlay.js`, `tests/v2/nx69_shutter_root_lifetime.test.mjs` and this report are changed. No optional fixtures or dependencies were needed.

`createShutterTimer` accepts optional `capture()` and `isCurrent(snap)`. A successful arm takes one snapshot, rejects an explicit null capture, and creates an object ticket separate from the timer id. A callback first verifies its ticket before touching pending state. Cancellation invalidates the ticket, so an old callback cannot click or clear a later arm, including when every timer id is 1. Existing zero-argument shutter consumers retain their behavior.

The overlay captures `{root, photoMode, camera}`. Expiry requires an undisposed overlay, the same root, a connected and visible captured root, the same photoMode object and the same camera. The shutter is resolved inside the captured root at expiry. `attach()` cancels a changed root before listener removal; `update()` cancels photoMode or camera identity changes. The existing intercept, off/3/10 cycle, bypass and one click inside try/finally remain in place. There is no polling or additional photo capture path.

Explicit `{capture:true}` listener options preserve capture behavior and allow native EventTarget to remove the listener correctly. The first candidate run was 20/21: the fresh-overlay assertion exposed this Node version retaining a listener when removal uses a boolean option. `eventtarget-capture.log` reproduces that native distinction; `regression-initial.log` retains the failure. The production listener cleanup was corrected; no shared helper or test assertion was weakened.

Mission selection/scoring, result text, shot transport and Photo4 are unchanged. Hiding the photo root retires the arm; hiding guides or decorative UI leaves the same camera owner valid. The new tests cover both camera replacement and a new photoMode with the same camera, with and without update, plus root removal, close/reopen, repeated cancellation, disposal and a fresh overlay.

## Red/green and selected verification

`base-source-integrity.log` proves the production file still matched the pinned base before the regression ran. `base-red.log` records the actual consumer regression, command, SHA and exit 1: A is armed through the real delay control and capture listener, B replaces A, and A's retained callback clicks B once. The first failing assertion is `root B must not receive root A countdown`, actual 1, expected 0. This is a behavioral failure, not an infrastructure error.

After the fix, B receives zero stale clicks, A's capture listener is absent, eager cancellation leaves zero active timers, and B can arm a new capture. `regression.log` and the restored-candidate `regression-final.log` both exit 0, 21 pass, zero failures/cancellations/skips/TODOs. Each overlay harness restores globals in finally and asserts no active fake timers. Traces record root/owner identities, timer ids, delays, pending counts, intercepted events and shutter counts.

| Check | Command (all run from the assigned worktree) | Exit / evidence |
| --- | --- | --- |
| Base red | `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-name-pattern='NX69 retired root A cannot trigger the replacement root B shutter' tests/v2/nx69_shutter_root_lifetime.test.mjs` | 1 expected; `base-red.log` |
| Owned final regression | `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test tests/v2/nx69_shutter_root_lifetime.test.mjs` | 0; `regression-final.log`, 21/21 |
| Unchanged compatibility/scoring | `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g16d_core.test.mjs tests/v2/g16d_view.test.mjs` | 0; `g16d-focused.log`, 50/50 |
| Inspect selection | `node "$INPUT/deadline.mjs" 120 node "$INPUT/test_select.mjs" --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --json` | 0; `selection-with-report.json`, full=false, 170/1294 |
| Validate selection | `node "$INPUT/deadline.mjs" 30 node "$INPUT/check.mjs" selection "$OUT/selection-with-report.json"` | 0; `selection-with-report-check.log` |
| Required host selector | `node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base ecdbef7d36c5d8f77ef90c174ec63075f58a217f --run --concurrency 1 --test-timeout 120000` | 1; `test-select.log`, inherited cases below |
| Bounded paired reproductions | `node "$INPUT/deadline.mjs" 1800 node "$OUT/replay-pair.mjs"` | 0 for completed replay/restore; each failing child command exits 1, recorded in `paired-replays.json` |
| Compare inherited diagnostics | `node "$INPUT/deadline.mjs" 60 node "$OUT/compare-replays.mjs"` | 0; `replay-comparison.json`, 14/14 non-viewport diagnostics match |

The staged selector is byte-identical to the required host primer (`primer-identity.log`, exit 0). Both inspected JSON selections have full=false and select the same 170 files; adding the report adds no selected files. The selector uses one worker and explicit deadlines. No full suite was run. The literal result is:

```text
TEST_SELECT pass=2415 fail=16 files=170 ms=794812 skip=11
```

## Inherited `base/env` outcomes

The bounded replay restores only the owned production file to its exact base blob, verifies `git diff --quiet BASE` for all tracked files, runs the same test commands on base and candidate, and restores the selected candidate in finally. `base-replay-source.json`, `candidate-replay-source.json` and `paired-replays.json` pin those states. Existing tests are unchanged. Temp-directory names and loopback ports alone are normalized when comparing diagnostics; raw outputs remain intact.

| Existing file / classification | Exact failing test names and cause | Bounded base/candidate evidence |
| --- | --- | --- |
| `tests/e10_hermetic_census.test.mjs` — base/env | `E10 every pinned Git, host or box input declares its environment contract`: unchanged `tests/npc5/nk1b.test.mjs` is flagged for a host path. | `base-root.tap`, `candidate-root.tap`; both exit 1 |
| `tests/sensitive_sites.test.mjs` — base/env | `SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base`: unchanged `js/jobs4/port/crane.js` differs from its historical pin. | Same root replay logs; identical hash assertion |
| `tests/v2/i1e_activation.test.mjs` — base/env | `I1e smoke timeout cleans a real detached grandchild before returning`: native `ENOENT`, scandir `/proc`. The existing helper also emits asynchronous errors after the test ends. | `base-i1e.tap`, `candidate-i1e.tap`; both exit 1; cleanup retained separately |
| `tests/v2/nx76_phone_fixture_ownership.test.mjs` — base/env | All eight exact names below fail the unchanged shared before hook: `NX08 session startup failed: {"code":1,"signal":null}`. | `base-v2.tap`, `candidate-v2.tap`; both exit 1; all eight diagnostics match |
| `tests/pages/build_pages.test.mjs` — base/env | `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản`. Unchanged source-context refusals affect the plan and the stubbed dry-run status. | `base-pages-build.tap`, `candidate-pages-build.tap`; both exit 1, both exact diagnostics match |
| `tests/pages/glb_parts.test.mjs` — base/env | `kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB`: same inherited plan refusals. | `base-pages-glb.tap`, `candidate-pages-glb.tap`; both exit 1, exact diagnostic matches |
| `tests/v2/g17b_cups_tab_dom.test.mjs` — base/env, variable | `G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity` and its `390 px night` child: `flag off stays identical after cups CSS has loaded`, SVG use geometry 0 versus 18. | Exact selected child/assertion reproduced in `base-g17b-repeat2.tap`, exit 1; candidate also reproduces it. All fixed repeats and focused attempts are retained. |

The eight NX76 names are:

- `NX76 runChild close waits for delayed descendant checks before releasing the borrowed owner`
- `NX76 runChild timeout reaps a TERM-resistant detached descendant`
- `NX76 real G8 QueueCard requires the captured readiness account and keeps leave receipt identity`
- `NX76 resource cleanup is awaited, idempotent and exposes every body/disposal failure`
- `NX76 real authority setup fault is asserted and all owned disposers run`
- `NX76 real authority dispose fault is asserted and all owned disposers run`
- `NX76 runChild cancellation awaits the resistant detached descendant without timing out`
- `NX76 runChild spawn error is bounded and leaves the borrowed owner available`

Viewport variability is not hidden: the initial base replay fails `390 px day` and `1280 px night`; fixed base repeats fail day cases and then the exact selected `390 px night`. Fixed candidate repeats fail several viewports and then pass 96/96. The focused night command passes on base and fails on candidate. These outcomes establish native variability, not a stable green baseline or a claimed fix. The two fixed repeats per source use identical commands; see `base-g17b-repeats.log`, `candidate-g17b-repeats.log`, their TAP files and both `*-g17b-night.tap` files. No further repeat was used to select a favorable result.

The inherited `/proc` helper leaves detached fixture processes on this Mac. Only task-path-matched processes and descendants, verified by parentage/start time, were terminated after the failure was recorded. Base/candidate replays apply the same cleanup after observing the error. `fixture-process-final.log` exits 0 with `live: []`; no unrelated process was stopped. The owned fake-clock tests have no asynchronous activity or live resources.

## Acceptance, review and limits

| Item | Verdict | Evidence |
| --- | --- | --- |
| A1 substantive base red / result green | PASS | `base-red.log` (1), `base-source-integrity.log` (0), `regression-final.log` (0) |
| A2 lifecycle, compatibility, state and cleanup | PASS for the deliverable | 21 owned tests and 50 unchanged G16d tests pass; all specified owner/cycle/bypass/stale-id/disposal cases are asserted; inherited failures are listed above |
| A3 DOM/fake-clock evidence | PASS | Real overlay + shared bare EventTarget fixture, explicit root-targeted click events, id-aware Map and owner/pending traces; no second capture path |
| A4 impacted selection and base comparisons | PASS under the Mac base/env rule | full=false, literal selector result retained, 7 unchanged failing files reproduced, 14 exact non-viewport diagnostics plus the exact variable viewport assertion accounted for |
| A5 final self-review and delivery gates | PASS | `self_review.md` maps every TASK/A1–A5 requirement to commands/exits/evidence; `provides.log`, `brand.json`, `allowlist.json`, `diff-stat.txt` and final repeated scope check |

Changed-file brand review uses the repository's unchanged scanner and allowlist. No new user-visible text or brand/shop name is added; code hits, new hits and report prose matches are zero. Scope contains only the three allowed files; existing tests/shared tools/KNOWLEDGE and every sibling target remain unchanged. Provides checks retain both exported functions and the final report status contract. All commands and their exit codes are in the evidence ledger; no failing test output is masked by a pipeline.

`tools/diag.mjs` is N/A because no world/render code changes. No runtime assets, browser capture, GPU measurement, download, dependency change, push, deployment, release, credential access or child agent was needed for the deliverable. The selector's existing G17b browser test disables GPU/WebGL and supplies only DOM parity evidence; it does not certify rendering or performance. This GO does not claim that the broader selected tests are all green. Linux CI remains responsible for its normal post-merge rerun.

Final checkout review exposed 12,441 absent audit entries in the native thin checkout after the documentation commit. Every entry was verified unchanged from the pinned base. Only this worktree's index skip flags were restored; no audit file was materialized or changed. `thin-index-before.json`, `thin-index-repair.log` (exit 0), `native-clean-check.log` (0) and `normal-clean-check.log` (0) retain the evidence. The first finalizer's dirty-tree failure is retained in `final-git-initial.log` (exit 1); the owned files continued to match their committed hashes. The checkout gate was resolved before delivery.

Timing: work began `2026-11-11T01:50:43Z`; feature source was frozen by `02:01:25Z` (minute 10.7), well before the minute-150 cutoff. Subsequent work was verification, base comparisons and reports. Completion/branch-tip timestamps are retained in `final-git.log`, within the 180-minute limit.

Lessons stay in this owned report: cancellation needs a per-arm object identity, not a timer id; fake DOM capture events must be dispatched explicitly at the root; timer defaults must be stubbed before factory invocation; explicit capture options make native listener cleanup reviewable. None of these require changing shared QA infrastructure.

STATUS: GO
