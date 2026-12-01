# NX290 assignment worker lifecycle

BASE: `d00553c031b2c0d19d21107dccf67de86ca6781e`, captured from initial HEAD on `mac/NX290`. All comparisons use this pinned commit. The planning snapshot was `eec0c7e31f3e9e9b6665557da8b978e5d43e251d`.

Native host: macOS arm64, Node v24.22.2. OUT is `/Users/macstudio/hp-world-work/jobs-out/NX290`; evidence names below are relative to OUT. No network access, installation, deployment, browser capture, real GPU work or AI child agents were used. Publication scripts exercised by existing tests use their fixtures and refusal paths.

## Behavior and API

The original helper resolved on the first worker message, so a later error or exit 23 could not reject the settled promise. Exit 0 without a message remained pending. Rejection of one promise did not cancel its peers.

`assignSharded(buildings,kits,threads=2,options={})` retains the three-argument API. Invalid thread counts reject with RangeError before construction. Sparse numeric buckets retain the hash, shard order and input order, with exactly one worker per non-empty shard and no upper thread cap. Empty input calls `finishAssignment([],kits,[])` without workers.

A successful worker supplies exactly one dense array with the expected cardinality and assignment-row shape, then exits 0. The result is retained until exit. Errors, missing/duplicate/malformed results and nonzero exits reject. The first failure retains its reason, stops further construction, terminates remaining owned peers, and awaits termination promises and exit events. Finally removes assignment/abort listeners and the deadline handle. Successful cleanup precedes `finishAssignment`; there is no failure-to-default path.

The optional fourth argument is `{timeoutMs,signal}`. `timeoutMs` defaults to 120000 ms and must be finite and positive. It supervises worker execution; long finite durations are chained to avoid timer overflow. Pre-abort starts zero workers; later abort rejects with `signal.reason` after reaping. Timeout rejects with name `TimeoutError` after cleanup. Synchronous final-assignment processing retains its existing semantics.

Production changes are confined to `assignSharded` and its private validator in assignment.mjs. The live builtin import remains at line 2 and **Worker construction at line 53**. A native test patches the builtin through `syncBuiltinESMExports` after assignment import, observing two starts and two exits. The read-only NX82 observer and its worker-URL contract remain supported; NX82 retains six Linux-only skips on this host.

## A0: inputs and contracts

`bootstrap_command.sh` records the executed bootstrap: tar SHA256 verified, regular entries required, and only MANIFEST.json, facts.json, references.md, deadline.mjs, audit.mjs and test_select.mjs staged. Exit 0; `bootstrap.json` records the initial pinned HEAD. No nested evidence archive was unpacked.

With `INPUT="$OUT/input"`, these commands exited 0:

```sh
node "$INPUT/deadline.mjs" 60 node "$INPUT/audit.mjs" inputs
node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" contracts "$BASE"
```

`inputs.log` and `contracts.log` verify all three BASE REQUIRES expressions: exported assignSharded, worker parentPort.postMessage and exported finishAssignment. The final exported async assignSharded matches Provides.

Verified input facts cite the existing records `NOIBO_MERGED XB1R f716c422 02:19` and `NOIBO_MERGED NXSd ecdbef7d36 08:22`. Both anchored dependency regexes match (`artifact-audit.json`). These cite supplied evidence; admission remains owned by the trusted precheck.

## A1/A2: native red, green and controls

Tests and local loader fixtures were written first. `base-production.diff` is empty; `base-red.initial.tap` retains the initial primary-worktree witness. After strengthening cleanup assertions, all six final test/fixture files were copied byte-for-byte into an owned detached BASE checkout in OUT and rerun. `test-parity.json` verifies identical baseline/final tests.

```sh
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx290_assignment_lifecycle.test.mjs > "$OUT/base-red.tap" 2>&1
node "$INPUT/deadline.mjs" 300 node --test --test-concurrency=1 tests/qa/nx290_assignment_lifecycle.test.mjs > "$OUT/final.tap" 2>&1
```

The first command runs in detached BASE, the second in the implementation checkout. Only these standalone captures append the TAP reporter to inherited Node options.

| Evidence | Exit | Pass | Fail | Skip / TODO / cancelled |
|---|---:|---:|---:|---:|
| base-red.tap | 1 | 0 | 19 | 0 / 0 / 0 |
| final.tap | 0 | 19 | 0 | 0 / 0 / 0 |

The named witness **a valid message followed by exit 23 must reject** fails on BASE because actual state is `resolved`, expected `rejected`. It uses the existing API and a correctly shaped assignPass1 result, not a missing export, import failure, skip or timeout. No-result exit and parked-peer assertions also fail behaviorally. Two BASE abort controls reach their supervisory deadline because cancellation is ignored; they are not the primary witness.

Real success prepares 24 actual core buildings covering all four hash buckets. Original and shuffled inputs run with 1/2/4 actual workers; all six outputs equal single assign, including by-ID ordering. Starts are **1,2,4,1,2,4**, with 14 clean exits. Sparse input starts one worker; empty/invalid inputs start zero.

Labelled controls use real Node threads with fixture entrypoints, injected through a test-local ESM Worker factory. Schedules cover early error, no-result exit, message then error/23, duplicates, partial/oversized/non-array/sparse/null-row results, constructor failure, abort before/during construction and while active, timeout, and a parked peer. MessageChannel barriers establish order. The 8-second execution timeout and 12/15-second child supervision are failure bounds; success uses no elapsed-time threshold or sleep.

Final traces record 47 observed starts/exits plus two builtin-binding starts/exits, and 16 requested/completed termination promises. There are 29 actual production assignment-worker executions across success/reuse/sparse/binding cases. Settlement must follow every owned exit and requested termination completion; every next invocation requires prior workers to have exited. All 19 scenarios report zero workers, listeners and deadline handles before fallback cleanup and afterward; abort listeners are also checked (`lifecycle-summary.json`, full events in final.tap).

An OUT-only loader mutation removes the await on termination promises. The parked-peer control exits 1 at the specific assertion requiring termination completion before settlement (`termination-mutation.log/.exit`). Production files are unchanged by this control.

```sh
node "$INPUT/deadline.mjs" 2400 node "$INPUT/audit.mjs" regressions > "$OUT/regressions.tap" 2>&1
node "$INPUT/deadline.mjs" 300 node "$INPUT/audit.mjs" references > "$OUT/references.log" 2>&1
```

Six classified regression files yield **138 tests: 129 pass, 2 fail, 7 skip, 0 TODO/cancelled**, exit 1. XB1, XB1R, E10 and script hygiene pass. NX20 G5b and its parent fail; the exact-file BASE control reproduces both with identical floating-point diagnostic values, including -0.7253087079993067 versus -0.7253087079993069. Classification: **base/env** (`base-nx20/summary.json`, `diagnostic-compare.json`). Skips are optional CITYX and six inherited NX82 cases. Eight reference syntax/source checks pass, exit 0.

The first shared-regression capture inherited the standalone TAP option and collided with NX20 nested reporters. It remains in `regressions.reporter-conflict.tap`. The corrected run removed that option; these harness errors are not attributed to BASE.

The read-only caller was also executed:

```sh
node "$INPUT/deadline.mjs" 300 node --import ./tests/net/register.mjs tools/gfx/type_buildings.mjs --core --threads 2 --out "$OUT/caller-core"
```

Exit 0: **44056 buildings, G1=0, G2=0, hardFailures=[]**. Typed core bytes retain SHA256 `1a6000ac0d27ed536028e3848f24782ffba6bb071c99b1bcd9264fd79e739a0c` (`caller-core/report.json`). Raw timings are descriptive, with no performance claim.

## A3: selector and failure attribution

Staged and host canonical selectors have identical SHA256 `db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43` (`selector-identity.json`). The inspected plan selects **57/1515, full=false**.

```sh
node "$INPUT/deadline.mjs" 180 node "$SELECTOR" --base "$BASE" --json --no-cache > "$OUT/test-select-plan.json"
node "$INPUT/deadline.mjs" 1800 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base d00553c031b2c0d19d21107dccf67de86ca6781e --run --no-cache --concurrency 1 --test-timeout 900000 > "$OUT/test-select.log" 2>&1
```

Exit 1; literal result:

```text
TEST_SELECT pass=713 fail=17 files=57 ms=1563179 skip=11
```

All 19 NX290 cases also pass here; all selected files were retained. An OUT-only browser-launch guard enforces GPU=0/no captures. Native UI assertions remain failed rather than gaining skips. Candidate and BASE use the same guard. No browser launches or captures occurred.

Exact-file BASE controls use primer planRuns, original loader/cwd, concurrency 1 and a 900-second child bound (`exact_controls.mjs`). Commands, per-child exits/counts and failed names remain in `base-pages/summary.json`, `base-selected/summary.json` and `base-nx20/summary.json`. Managers exit 0; failed test children exit 1. Every selected failure has a matching BASE name and diagnostic anchor (`failure-attribution.json`, `diagnostic-compare.json`).

| Failure file | Candidate | BASE | Shared cause / classification |
|---|---:|---:|---|
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | 4 | Missing prctl symbol; base/env |
| tests/pages/build_pages.test.mjs | 2 | 5 | Existing source-context and publication refusals; base/env |
| tests/v2/fixtures/nxjc/rendered.test.mjs | 2 | 2 | CPU-only boundary and missing measured rows; base/env |
| tests/v2/g16a_ingestion.test.mjs | 1 | 1 | Current generated art.json check; base/env |
| tests/v2/i1e_activation.test.mjs | 1 | 1 | Missing Linux /proc; base/env |
| tests/v2/nx07_migration_scope.test.mjs | 2 | 3 | Linux supervisor requirement; base/env |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | 1 | Current generated art.json check; base/env |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | 4 | Linux startup/supervisor requirement; base/env |

BASE additionally fails three publication/catalog cases and one NX07 negative-control case that pass in candidate. They remain in raw control logs and are not claimed as fixes.

The I1e Linux fixture left a detached child/grandchild after its /proc failure on both checkouts. Only explicitly owned fixture PIDs were stopped/reaped after fresh identity, parent-ancestry and cwd checks. `candidate-fixture-reap.json`, `base-control-processes.json` and `base-fixture-reap.json` record proof and signals. Failures remain recorded. No foreign process or fixture source was changed.

Eleven inherited selector skips comprise one optional CITYX case, two R0 attachment cases and eight Python/Pillow cases. Exact names/reasons remain in failure-attribution.json and provide no task coverage. Neither shared command ran the full suite.

## A4: scope and source checks

```sh
node "$INPUT/deadline.mjs" 120 node "$INPUT/audit.mjs" final "$BASE"
node "$INPUT/deadline.mjs" 30 git diff --stat "$BASE"
node "$INPUT/deadline.mjs" 120 node "$OUT/reference_audit.mjs"
node "$INPUT/deadline.mjs" 120 node "$OUT/verify_artifacts.mjs"
```

Scope/Provides, syntax and whitespace checks pass. Eight changes: assignment.mjs, the new QA test, five NX290 loader/control fixtures and this report. Untracked paths outside WRITE_SET: zero; incidental/census-allowance edits: zero. Fourteen protected files, including assign_worker.mjs, signature.js, type_buildings.mjs, existing XB1 tests and every NX82 fixture file, retain BASE hashes (`artifact-audit.json`). Existing names/counts and fixture inventories remain intact.

Direct BASE grep is retained in base-references.txt. Additional functions/methods, source strings and new paths were searched with `git -c grep.threads=1 grep -n -F -f "$OUT/reference-terms.txt" "$BASE" -- 'tests/**' 'server/test/**' 'tools/**'`: **178 terms, 49101 lexical hits, 3792 files**. Full output and grouped classification remain in additional-references.txt/json.

Classification: direct consumers/worker-URL observer are read-only regressions; private validator/new fixture paths have no existing public callers; shared Node/event strings and private names have unrelated lexical uses. The added finishAssignment search reaches the already classified XB1R assertions and read-only caller/helper. No source parser, literal contract, protocol or fixture enumeration needs an extra edit. Checks are the six-file regression runner, eight-file reference audit and actual caller above.

`scanBrandText` and `brandHits`, with the repository allowlist validated by validateAllowlist, find **8 files, 0 contextual hits, 0 raw hits** (brand-scan.json). E10 has zero owned/new misses; script hygiene has zero unallowlisted hits/stale allowances. Report copies are identical. Final plan retains the selected set and full=false. The final task-by-task audit is self_review.md.

The commit contains only these WRITE_SET files on mac/NX290, with the required Vietnamese subject and co-author trailer. A per-command empty hooks directory prevents shared hooks outside allowed paths from running; signing is disabled for that command. Requested checks run explicitly. No push/release/deployment occurs.

## Limits

GO applies to this helper and its new native tests. Shared failures remain red and are attributed above. Linux integration and blocked UI coverage need their normal environment. This reproduces the dispatch lifecycle defect without proving historical CI_FLAKY root cause or replacing NXSd fixture evidence. World/render/diag/GPU evidence is N/A. No scene speedup, memory improvement or hardware-rendering claim is made.

## NX290 (2026-11-12)

Append-ready lesson: retain worker messages as intermediate data; publish success after exactly one valid result and exit 0. On first failure, stop construction, terminate/await owned peers, then remove listeners and deadlines. Keep the builtin Worker binding live for lifetime observers. Validate counts before spawning, use sparse buckets without an upper thread cap, and avoid empty-shard workers. Combine real-worker equivalence with explicit scheduling barriers and event-order assertions. A delayed termination-promise control catches consumers that await only exit. Preserve native environment failures and verify process ownership before cleanup on shared hosts. KNOWLEDGE.md stays read-only for this package.

STATUS: GO
