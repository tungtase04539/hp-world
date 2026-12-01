# NX61 / NXOc — service hold cancellation

Dispatch: `01fd161dfe8a5a272bcb9d5a369b71ca93060f0c`, branch `mac/NXOc`.
Reference facts were inspected upstream at `4f22ee02d0958ba811df963efac24cf5301adaed`; acceptance uses the captured dispatch code.
Evidence root: `/Users/macstudio/hp-world-work/jobs-out/NXOc`.

Dependency proposal: `NXOc -> [G6fFUFU]`; no sibling dependency. The task assigns merge-log / `DEPS_OK NXOc` gating to trusted host precheck/depsd, with `REQUIRES_LOG: ^NOIBO_MERGED G6fFUFU\s`. This checkout does not contain the host gate log; no ancestry result substitutes for that gate. All five source contracts are independently rechecked at dispatch and final verification. No queue, dependency or host controls are edited. See `dependency-proposal.json`.

## Defect, fix and result contract

`createServiceFrame().bindHold()` previously tracked a nullable pointer, accepted foreign pointer endings, and had no lost-capture, window-focus, keyboard-target-focus or document-hidden cancellation. A missing up event could leave a hold active indefinitely.

Each binding now has a separate `owning` boolean and `ownerId`, so omitted structural pointer IDs remain valid. Another down cannot replace the owner. Up, cancel and lost capture match only the owner. Normal up clears ownership before capture loss and preserves a tap latch; non-toggle up still releases. Cancellation clears both held state and ownership before callbacks and capture release, making repeated cancellation and `onRelease -> frame.cancel()` safe.

Listeners use the frame `listen` lifecycle and owning-document targets. Window blur, separate keyboard-target blur, and either exact hidden indicator cancel pointer, keyboard and latched holds. Visible changes do nothing. No unconditional button-blur listener is added; the mechanic keeps its existing local handler. Missing document event methods/default views are guarded. The owned cleanup clears hold/capture without generating an extra gameplay action during disposal, preserving disposal semantics. Existing exports and DTOs stay compatible; scoring and elapsed-clock conversion are untouched.

## Regression and TASK coverage

`tests/v2/nx61_service_hold_cancel.test.mjs` drives the real frame API using an EventTarget-capable document/default view, actual dispatch, capture simulation and a controlled monotonic elapsed clock. Input event timestamps deliberately differ from that clock. It contains 47 tests, with no skips or TODOs:

- Lost capture without up releases exactly once; owner, foreign, zero and missing IDs; duplicate downs; normal up and automatic capture loss; tap latches and repeated cancellation.
- Window/default and separate/default-frame keyboard-target blur; both hidden indicators; visible visibility changes; pointer, keyboard and keyboard/pointer latches; key repeat, unrelated keys and keyboard toggle behavior.
- Dispose while pointer/keyboard/latch is held, synchronous capture-loss dispatch, no later callbacks, listener totals restored to the host baseline and idempotent cleanup.
- Release callbacks cancelling the frame during seven event paths, cancellation from press, and reopening on the same document/host without old callbacks.
- Real mechanic mount checks for overlapping frame/local focus handlers, button blur and the same-timestamp cancellation path; release count and injected timestamps are asserted.

Before production edits, the first fixture run exposed test-driver issues in mechanic setup; that run is retained as `base-red.initial.tap`. The fixture was corrected while production remained unchanged. The authoritative `base-red.tap` then reports 47 tests: 10 pass, 37 behavioral failures, no skips/TODOs. The first assertion is `lost capture must release once even when no pointerup arrives`, expected 1, actual 0. No module failure or timeout supplies this red. `base-production.diff` is empty and `base-red-source-sha256.json` records source hashes.

The same command after the production fix reports 47/47 passing in `final.tap`; the regression source hash is unchanged between authoritative red and green. Exact command (from checkout root):

```sh
node "$INPUT/deadline.mjs" 180 node --test --test-reporter=tap --test-concurrency=1 tests/v2/nx61_service_hold_cancel.test.mjs
```

`INPUT=/Users/macstudio/hp-world-work/jobs-out/NXOc/input/NXOc-in`.
For every command, stdout, stderr, exit code, argv and timing metadata are retained beside its evidence file.

## A1–A5 verification

- A1: archive SHA-256 verified, safe regular/directory entries listed, no links/traversal, extracted only this archive with a 60-second subprocess deadline. Input manifest passes 6 hashes and all five dispatch source contracts pass. Evidence: `input-sha256.txt`, `input-entries.txt`, `input-extract.exit`, `a1-inputs.stdout`, `a1-requires.stdout` and their exit/metadata files. No nested evidence archive was unpacked.
- A2: authoritative behavioral red and unchanged-regression green above; `base-red-assertion.txt`, `base-red-source-sha256.json`, `final-source-sha256.json`, `base-red.tap`, `final.tap`.
- A3: bounded plan selects 177/1291 files with `full=false`; the complete list is in `selected-list.txt`, with reasons in `selected-plan.json`. Both selectors complete every group. Staged: 2347 pass, 16 reported failures, 12 inherited skips. Primer: 2345 pass, 18 reported failures, 12 inherited skips. All 47 NX61 tests pass inside both selected runs as well. Every failure name from both runs reproduces on base. No full suite is run.
- A4: no world/render changes; browser, diagnostic and GPU evidence are not required for this input-lifecycle change. No GPU claim is made.
- A5: final source contracts, report Provides, complete changed/untracked allowlist, validated changed-file brand scan and diff stat are checked by `check.mjs final BASE`. Acceptance requires exit 0 and `FINAL_CHECK_OK NXOc`; evidence is `a5-final.stdout` and a post-commit recheck in `a5-post-commit.stdout`. Only three files change: the frame, the owned regression and this report. Exact full diff stat is retained in `diff-stat.txt` and `self_review.md`; whitespace validation is retained in `diff-check.stdout`. No contract, scope or changed-file brand failure is waived.

## Inherited failures on this host

Affected files are rerun on captured base code in a separate disposable local scratch clone at `OUT/base-scratch`, using the same loader mode as each selected group, without resetting this checkout or changing an existing worktree. The first four-file base TAP reports 119 tests, 113 pass, 6 fail, zero skips/TODOs. All 17 relevant test/fixture/source files checked against that base have identical hashes (`inherited-source-parity.json`). A separate NX76 base run reproduces all eight startup failures. The two-file page base run has 41 tests, 38 pass and the same three failures. The additional exact cups-file base run has 96 tests, 91 pass, 5 failures counting its parent and all four viewport/theme children; it checks the extra modes observed in the primer. Classification follows the task rule: identical base failures are `base/env`, outside the owned deliverable. Scratch provenance, hashes and all TAP/command metadata are retained; the disposable clone is removed after validation.

| Classification | Exact failing test | Observed cause |
| --- | --- | --- |
| base/env | E10 every pinned Git, host or box input declares its environment contract | Existing census flags `tests/npc5/nk1b.test.mjs: host path`. |
| base/env | SENS1: ports, cargo jobs, scenery, labels and generated footprints stay identical to the approved base | Existing `js/jobs4/port/crane.js` hash drift: actual `9f95d248ec605aae188783ef0a72074bdd1b845782a3b9e588c20a64591f9a5e`, expected `1464f6d59caaa31125509325cd9dda35415d1831f81f685e78ef8d567c6a31e4`. |
| base/env | G17bF DOM: 390/1280 px, readable controls, named relay teams and flag-off parity; children `390 px day`, `390 px night`, `1280 px night` | Staged fails desktop night; primer also fails both phone modes. All those modes reproduce on base with the same flag-off comparison after cups CSS loads, including zero-sized SVG use geometry. Base also fails `1280 px day`. The varying per-mode counts and all base observations are retained in `inherited-base.tap` / `inherited-g17-base-repeat.tap`. |
| base/env | I1e smoke timeout cleans a real detached grandchild before returning | Identical `ENOENT` while scanning `/proc` on this host; the interval and detached fixture prevent normal worker exit. |
| base/env | Eight NX76 tests in `tests/v2/nx76_phone_fixture_ownership.test.mjs` | Both trees fail the shared NX08 startup hook with code 1. That unchanged fixture starts the Linux path `/opt/box/game-shot.mjs`. Exact test names and hook error are retained in `inherited-nx76-base.tap`. |
| base/env | `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | Existing release source-context errors in `tests/pages/build_pages.test.mjs`; the authentication check uses the committed stub. No actual deployment or account access is performed. |
| base/env | `kế hoạch dựng từ HEAD: bản gốc OVERSIZE được phát hành = các phần (không còn tệp nguyên), lite nguyên tệp, mọi tệp ≤ 25 MiB` | Same existing release source-context errors in `tests/pages/glb_parts.test.mjs`. |

The 16 staged and 18 primer failure names all appear in the 19 distinct base failure names, with no unexplained name (`inherited-failures.json`). The extra base mode is the desktop day DOM comparison noted above. All 1458 unique release source-context diagnostic strings match base exactly: SHA-256 `1ff78a26f0aef1e671dc22bd11878c69b132319c3d050f035b6a1f07e6740e98` (`inherited-pages-diagnostics.json`). Full raw assertions remain in `inherited-pages-base.tap` and the selected logs. No inherited failure is represented as a passing test.

Every named I1e test had emitted its result before cleanup. Only the identified owned I1e worker and its descendants were terminated, after verifying the single test-file argument and owning working directory. This preserves the failure and lets the selector reach subsequent files; it does not convert the test to a pass. The same cleanup was applied to the base worker and required primer run. Evidence: `base-env-worker-cleanup.json`, `primer-tests-base-env-worker-cleanup.json`, `inherited-base.tap` and command/exit metadata. The selected and base logs retain the asynchronous `/proc` errors. No shared test, fixture, threshold or serial policy was changed.

The extra compatibility command runs only the two paths absent from the selected list, and passes 17/17:

```sh
node "$INPUT/deadline.mjs" 300 node --test --test-reporter=tap --test-concurrency=1 tests/v2/g6c_guide.test.mjs tests/v2/g6d_mechanic.test.mjs
```

See `compatibility.tap` and `compatibility-plan.json`.

## Selected commands and literal result

The one-worker flag caps CPU concurrency without changing selection or adding any serial policy. All temporary test outputs use `TMPDIR=OUT/tmp`. The staged selector and the required primer have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` (`selector-sha256.json`), so the inspected bounded plan applies to both commands.

```sh
node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --json --no-cache
node "$INPUT/deadline.mjs" 1800 node "$INPUT/test_select.mjs" --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 01fd161dfe8a5a272bcb9d5a369b71ca93060f0c --run --no-cache --concurrency 1
```

The staged run exits 1 for inherited failures, preserved in `selected-tests.stdout` / `.stderr` / `.exit` and `TEST_SELECT.txt`:

```text
TEST_SELECT pass=2347 fail=16 files=177 ms=905524 skip=12
```

The separately required primer also exits 1 for the same base/env failure categories; its exact result is retained in `primer-tests.stdout` / `.stderr` / `.exit` and `PRIMER_TEST_SELECT.txt`:

```text
TEST_SELECT pass=2345 fail=18 files=177 ms=703804 skip=12
```

The selected compatibility paths `tests/v2/g6a_client.test.mjs` and `tests/v2/g6d_mounts.test.mjs` pass. Only the two missing exact compatibility paths are run separately as shown above. The guide mount replay and hobby/service mount coverage selected through the frame dependency also pass.

## Limitations and append-ready lessons

Tests establish input lifecycle behavior and cleanup through real mount/frame code, using a structural event DOM. They do not establish layout, rendering or GPU performance. Host merge-log gating remains owned by trusted precheck/depsd as specified at dispatch.

Handbook-ready lessons: represent pointer ownership separately from its ID when structural events can omit that ID. Clear held state and ownership before any capture release or application callback. Automatic capture loss after a normal tap must not cancel its latch. Scope focus handling to the owning document/window and keyboard target; mounts retain button-specific behavior. Verify listener cleanup and reopening against existing host listeners.

STATUS: GO
