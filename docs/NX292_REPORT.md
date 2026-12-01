# NX292 — Street placement test lifecycle

BASE: `d00553c031b2c0d19d21107dccf67de86ca6781e` (immutable dispatch HEAD).
Branch: `mac/NX292`. Native arm64 macOS; CPU Node and existing Three/canvas/world/device test fixtures only.
Evidence directory: `/Users/macstudio/hp-world-work/jobs-out/NX292` (OUT).
Project guidance read: CLAUDE.md and the relevant test, street, and brand sections of KNOWLEDGE.md. KNOWLEDGE.md remains read-only; the append-ready lesson appears below.

## Behavior and scope

The determinism promise previously resolved on the worker's first message. A correct scene hash followed by exit 23 therefore passed the existing named subtest. `runPlacementWorker` now accepts exactly one result and exit 0, and joins worker exit before resolving. It rejects an early error, deserialization error, missing or duplicate result, nonzero exit, abort, and finite deadline expiration. Its default deadline is 60 seconds; the caller supplies the Node test's AbortSignal. Failure cleanup terminates a worker that has not exited, awaits exit, and then removes its listeners, abort listener and deadline. Worker and timer observations are optional test-only runtime seams; no global ownership registry or platform process inspection is used.

The worker entry remains the existing test file's URL and its `isMainThread` branch computes the same T3 scene hash. `sceneInput`, the hash comparison, 7 existing test names, all five profiles, five views and every existing placement/profile/clearance/wire/collider/call/triangle assertion remain. Each profile's batch geometry disposal is in `finally`, deduplicated by geometry identity. Production street placement, geometry, culling, data, renderer, and shared fixtures are unchanged.

## A0 — Inputs and contract gate

The supplied regular-file-only tar bootstrap verified SHA-256 `acff0dd0eeab900135231b3c699471ffb0f4ae9d6dca63d0658ad18fe7284e2c` and extracted only the six manifested inputs into OUT/input. `BASE=$(git rev-parse HEAD)` matched the pinned SHA; OUT is outside the implementation worktree. All acceptance commands use `set -o pipefail` and the supplied `deadline.mjs` wrapper. No network, installs, browser/GPU capture, push or deploy was used. Tests that exercise publishing guards use their existing inert fixtures.

- `node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs`: exit 0, `INPUTS_OK NX292`, `a0-inputs.log`.
- `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"`: exit 0, `REQUIRES_OK NX292`, `a0-contracts.log`; all three source regexes checked against BASE.
- Supplied dependency evidence records `NOIBO_MERGED XB5F 30e69360 23:49` in facts.json. Admission remains the trusted precheck's responsibility; no merge marker was generated or written to a gate log.
- Staged SELECTOR and the host canonical primer have identical SHA-256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43`.

## A1 — Behavioral red witness

The QA file was written before changing the existing test. The worker shim imports the real test module in a real worker, sends its actual hash, and then exits 23. The outer behavioral assertion expects the original named determinism subtest to reject.

`node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx292_street_worker.test.mjs > "$OUT/base-red.tap" 2>&1`: exit 1, 0 pass / 1 fail / 0 skip. The named assertion failed with `0 !== 1`, not an import, timeout or setup error. Nested TAP says `ok 1 - placement deterministic across runs and worker threads`, followed by `NX292_WORKER_EXIT 23`. The actual hash was `5cda7488eb788a34e367ea1cdc3125816412e14bd87bb3db21e129aafe6cf1a6`. `base-untouched.diff` is empty and `base-source.sha256` records the untouched existing source. This witness's test body remains unchanged when the additional lifecycle cases are appended.

For a second control, the complete final QA file and its test-only fixtures were copied into an owned detached checkout of BASE, leaving the existing test unchanged. The QA SHA-256 is identical on both sides: `7db6e04ef8eda36f2b647ba5416568055099b950743ddf7b7969067ef0a205e6`. The identical command on this checkout (`base-final-regression.tap`) exits 1 with 14 pass / 6 fail / 0 skip: the exit-23 witness and all five assertion-failure geometry controls fail behaviorally. Each failing profile leaves its final 5 batch geometries undisposed on the original test. The helper is part of this test-only overlay for its independent lifecycle probes; the original BASE test does not import it. Overlay/source identity is recorded in `base-final-regression-overlay.json`.

## A2 — Native regressions and caller classification

`node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx292_street_worker.test.mjs > "$OUT/final.tap" 2>&1`: exit 0, 20 pass / 0 fail / 0 skip / 0 cancelled / 0 TODO. The original exit-23 witness is now green: nested TAP rejects the determinism subtest with `Placement worker exited with code 23`, after its actual exit trace.

The cases cover real clean success with a message/exit barrier; early error; silent clean exit; hash then exit 23; duplicate hash while held alive; error after a result; a real never-finishing worker deadline; abort before and after result; pre-abort; abort during construction; timer setup failure; the unchanged real scene; all profile/view cost assertions; and intentional cost-assertion failure independently at every profile. Worker/timer/listener counts are checked after each invocation and before the next. The success barrier observes a result while one worker and one deadline remain owned, then releases the worker to exit 0. Failure/abort/deadline checks see its exit before rejection, zero owned workers/deadlines, no worker listeners and no abort listeners.

The actual mesh success trace has 5 profiles, 25 built / 25 disposed / 0 live / 0 repeated geometries, and 10 budget assertions per profile (call and triangle assertions at each of five views). The five intentional assertion failures have respectively 5, 10, 15, 20 and 25 built/disposed geometries, always 0 live / 0 repeated. Previous profiles are already disposed exactly once at the next profile's assertion.

`node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions > "$OUT/regressions.tap" 2>&1` runs the four classified files through the supplied `planRuns` loader/cwd, concurrency 1 and 900-second per-child deadline. The final run after staging the new QA file exits 1: 34 pass / 2 raw failures in the root group and 87 pass / 0 fail for script hygiene, with 0 skips. E10 passes all 3 cases, the original street test passes all 7, and script hygiene passes all 87. The 2 failures are the G5b subtest plus its parent in NX20: actual `-0.7253087079993067` versus fixture `-0.7253087079993069` (other tiny float differences retained). Exact-file pinned-base control `node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs --test --test-concurrency=1 --test-reporter=tap tests/nx20_hermetic_inputs.test.mjs` has exit 1, 24 pass / 2 fail / 0 skip and the same named G5b assertion and values (`base-nx20.tap`). Classification: base/env, not an NX292 failure. The initial audit is retained separately as `regressions-initial.tap`.

`node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references > "$OUT/references.log" 2>&1`: exit 0, `REFERENCES_OK NX292 files=4`. The supplied classifications remain: existing source is WRITE_SET; `tests/fixtures/nx87/samples.json` is read-only historical enumeration; E10, NX20 and script hygiene are read-only regressions. No incidental edit is required.

Extended `git grep -n -F` checks on BASE cover every new file, named function/method and string literal across `tests/**`, `server/test/**`, `tools/**`: 181 patterns and 116442 matched lines. The exact argument list, every hit, per-pattern file lists and classification are retained in `references-extended.log` and `references-extended.json`. The new helper/QA function names, NX292 labels and fixture paths have no BASE callers. Existing test names, profile/view strings and Node event/timer/worker/geometry APIs have read-only generic uses; their interfaces and existing literals are unchanged. Targeted checks are the new QA file, the four supplied classified regressions, source/reference syntax checks, and the exact selector plan. `source-invariants.json` proves all 7 original names and 36 assertion call sites, the entire `sceneInput`, worker branch, profiles and five-view literal are unchanged.

An initial harness run exposed a readiness-port close observer registered too late. The observer now starts when the port is created. The bounded initial attempt is retained as `final-initial-port-hang.tap` (exit 124); the exact success control (`port-control.tap`, 1 pass / 0 skip) and the complete corrected/final runs (20 pass / 0 skip each) pass. This initial harness issue is resolved. Synchronization uses actual message, exit, close and abort events; no arbitrary sleep serves as a barrier.

## A3 — Selected tests

`node "$INPUT/deadline.mjs" 180 node "$INPUT/test_select.mjs" --base "$BASE" --json --no-cache > "$OUT/test-select-plan.json"`: exit 0, full=false, 42/1515 files selected. The plan was inspected before execution (`test-select-plan-review.log`); no full suite was run.

`node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base "$BASE" --run --no-cache --concurrency 1 > "$OUT/test-select.log" 2>&1`: exit 1. The explicit concurrency cap honors the shared Mac CPU limit, and TMPDIR is OUT/tmp with `UV_THREADPOOL_SIZE=4`. No selected file was dropped. Literal footer:

```text
TEST_SELECT pass=575 fail=15 files=42 ms=1221397 skip=10
```

All 15 failures are base/env. Every failed file is byte-identical to BASE. The 7 exact-file controls through the same `planRuns` loader/cwd execute 63 cases: 48 pass / 15 fail / 0 skip, each child exit 1. The complete error messages and assertion values match after only normalizing checkout/temp prefixes and removing stack frames. `base-failure-comparison.json` and `base-comparison.log` record 15/15 matched messages, zero differences; `selected-summary.json` verifies that every selected failed file and assertion has a counterpart. The supplied Mac rule allows GO for the NX292 deliverable with these inherited failures; no allowance or skip was added to source.

Failed file | Every failing case (same on BASE) | Cause and raw base counts (pass/fail)
---|---|---
`tests/nx86_mackit_negative_fixture.test.mjs` | `NX86 actual original consumer passes inside a three-slot outer environment`; `NX86 supervisor reaps detached descendants and removes owned fixtures on failure`; same title ending `on abort`; same title ending `on deadline` | Missing native `prctl` symbol; 2/4.
`tests/j12b_spots.test.mjs` | `two generator runs produce byte-identical checked-in outputs` | Existing output digest mismatch, actual second digest `e6838525…` versus `cf047380…`; 3/1.
`tests/v2/g16a_ingestion.test.mjs` | `G16a generator: all182 exact outputs reproducible with ICN1,196 symbols,198 IDs and0 gaps` | Existing `content/v2/so16/art.json` mismatch; 2/1.
`tests/v2/nx07_migration_scope.test.mjs` | `NX07 migration scope: migration 220 target accepts current catch-up`; `NX07 migration scope: G9r migration 240 target accepts current catch-up` | Existing supervisor explicitly requires Linux; 1/2.
`tests/v2/nx46_so_release_metadata.test.mjs` | `NX46 portable ICN1-complete generation is deterministic and matches all 182 current outputs` | Same existing art output mismatch; 6/1.
`tests/v2/nx75_migration_fixture_lifetime.test.mjs` | `NX75 lifetime: actual NX07 target cancellation drains startup before the next target`; `NX75 lifetime: actual G7 startup cancellation closes the acquired DB before game mode starts`; `NX75 lifetime: acquisition, assertion and cleanup faults retain ownership and rejection`; `NX75 lifetime: parent exit and deadline both reap detached owners before scratch removal` | Missing Linux supervisor capability and its startup consequence; 2/4.
`tests/pages/build_pages.test.mjs` | `kế hoạch dựng từ HEAD: không lỗi, không tệp cấm, không GLB IP_REMOVED, đủ cặp gốc/lite, version.json = HEAD`; `deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản` | Existing source-context analysis failures and the same build refusal in the inert publishing guard; 32/2.

The exact base control commands, exits, counts, failing titles and log filenames are in `base-selected-results.json`, generated by `node "$OUT/base_controls.mjs" "$OUT/base-control" "$OUT" "$BASE" <exact failed files>` under owned outer deadlines and a per-file bound (900 seconds for the long page-build control). Selector attribution replayed these 7 files. The detached checkout shared the existing preinstalled dependency directories through owned symlinks (`base-dependency-links.json`), with no install or download. All controls settled before the owned links and detached checkout were removed; cleanup exit 0 (`base-cleanup.log`, `base-cleanup.exit`).

The 10 inherited skips remain visible in `selected-summary.json`: two ring input guards (`R0_OV` and `R0_ATTACH` absent) and eight Python/Pillow-gated image-tool cases (`make_triptych`, `splitTriptych`, four `runAb` cases, `ab_select CLI`, `fb_probe`). They are not counted as NX292 coverage. Every new case runs natively with 0 skip / 0 TODO. The original street fixture also has 0 skip.

## A4 — Scope, contracts and hygiene

The final scope is exactly 7 files: the original street test, this report, the new QA file, and four fixtures (`worker_result.mjs`, `worker_cases.mjs`, `worker_driver.mjs`, `test_hooks.mjs`) under `tests/fixtures/nx292/`. There are no out-of-scope changes or untracked implementation paths. No production renderer, street data, generated data, config, shared fixture, census allowance or hygiene source was edited.

- `node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"`: exit 0, `SCOPE_PROVIDES_OK NX292`; both Provides regexes and every changed module's syntax pass (`final-scope.log`). REQUIRES was rechecked against BASE, exit 0.
- `node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"`: exit 0, 7 files (`diff-stat.log`). `git diff --check "$BASE"`: exit 0, no whitespace errors (`diff-check.log`).
- `node "$INPUT/deadline.mjs" 180 node "$OUT/review.mjs" "$BASE"`: exit 0; 7 files, validated 60-row allowlist, 0 context / 0 raw brand hits / 0 exemptions. This calls `scanBrandText` and `brandHits`; Markdown is scanned as quoted prose (`brand-scan.json`, `review.log`). Source invariants and the extended reference checks pass in the same command.
- The new QA file was staged before the final real E10 run; `git ls-files --error-unmatch tests/qa/nx292_street_worker.test.mjs` exits 0 (`census-tracked.log`). E10 3/3 and script hygiene 87/87 pass. Hygiene scans 1774 tracked files, 0 unallowlisted hits and 0 stale rows; no new allowance was added.
- The final report-path selector plan is full=false, still 42/1515 and identical to the executed plan (`test-select-plan-final-review.log`). The two requested report copies are byte-identical, and both end with the status below.

Rendering diagnostics and GPU evidence: N/A. The final self-review is OUT/self_review.md. The completed WRITE_SET is committed on the original branch with the required Vietnamese message and co-author trailer; the post-commit check records the commit ID and clean worktree.

## Limits and risks

This proves functional worker/result and test-resource lifecycle behavior under native CPU Node fixtures. It does not identify every historical CI SIGKILL cause, certify renderer output or GPU behavior, or establish a scene speedup. The finite worker deadline is a failure bound, not a performance target. No assertions, budgets, existing names, enumerations or platform gates are relaxed.

## NX292 (2026-11-12)

A worker's result message is not its completion boundary. Test success must join exit and validate the complete result stream. Keep error and exit listeners attached through termination, and release the deadline only after joining the owned worker. Geometry ownership belongs in `finally` around the assertions, with identity-based disposal. Register close observers when creating readiness ports so cleanup can await events that may occur before assertions finish. Use messages and lifecycle events as barriers and keep all worker/timer/resource bookkeeping local to the test.

STATUS: GO
