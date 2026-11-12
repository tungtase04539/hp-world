# CZS1 — NX176 memory outlier

BASE: `68a64a1c6281361cc10f8b5d96b53d89cf637d4e` (initial HEAD and the pinned dispatch base). Branch: `mac/CZS1`. Code commit: `7ccd0ae1dc5faa3f3e7ef0e078557e6d2975e7c5`.

Evidence directory E: `/Users/macstudio/hp-world-work/jobs-out/CZS1`. Native arm64 macOS, Node v24.22.2; existing dependencies, no installs or external network. No push, deployment, service restart, GPU claim, or child agent was used. Only this run's verified fixture descendants were signalled during cleanup of a Linux-only selected-test failure; ownership records are retained.

The supplied CI history reports six NX176 SIGKILL failures around 54–62 seconds under the shared 5 GiB / four-lane Linux server pool, plus occasional concurrent-file kills. This job measured a native memory regression; a passing functional run alone was not acceptance. Both untouched baseline NX176 runs passed 53/53 but failed the declared memory oracle.

## Cause and proof

The dominant retainer was the test's global recording mock at BASE `server/test/nx176_jobs_limits.test.js:193`, rather than an owned product limiter or engine. The Node mock stores every Date.now invocation with arguments, receiver, result, and a new Error stack. Those histories retain request frames and PGlite-backed buffers, including the previous mode after app.stop(). The local runtime source excerpt is saved in `node-mock-call-recording.txt`.

At the third and last “on” route checkpoints, the heap graph contained two MockFunctionContext instances. Their #calls dominator subtrees retained **1352.38 → 1444.42 MiB**. Error objects grew **192993 → 256901**. The current mode's recorded Date.now calls grew **117,756 → 180,712**; the completed off mode had already recorded 74,037. Active resources did not show matching unbounded growth: Timeout counts were 63 → 61, with one active TCP socket at both checkpoints.

With only the recording mock removed, both matching heap snapshots had **zero MockFunctionContext instances**. Errors were 235 → 262; total graph-retained size was 380.28 → 385.77 MiB, a 5.49 MiB increase. These retained sizes include backing stores represented by V8 and are not JS heapUsed or RSS. Constructor aggregate retained sums can double-count nested instances; the two mock dominator subtrees are the direct causal evidence.

Heap snapshots were produced by v8.writeHeapSnapshot() in the external probe at the third and last of the 30 on-mode route checkpoints. `heap-base-on-{3,30}.json`, `heap-clock-on-{3,30}.json`, and `heap-diff.json` preserve constructor counts, self/retained sizes, and mock outgoing retaining edges. Dominators use all non-weak snapshot edges. Raw snapshots exceeded 50 MiB and were removed after summarization; sizes and hashes remain in `heap-raw-manifest.json`.

There was also a real scope defect at BASE `server/test/nx176_jobs_limits.test.js:124`: middleware enterWith left the request store in the surrounding router/transport continuation. The new boundary regression demonstrates the router response observer inheriting both the store and a frozen zero clock on BASE. Scoped handlers remove that escape while preserving their SQL observation and awaited continuations. This was an additional harness defect; scope cleanup alone did not remove the recording outlier.

All A/Bs use the same external probe and /usr/bin/time -l. Each is a throwaway patch preserved as `ab-<name>.patch`, with metrics in `ab-<name>.json` and its own log.

| Experiment | M1 | M2 off MiB | M2 on MiB | Peak RSS MiB |
| --- | ---: | ---: | ---: | ---: |
| H1: context.run only | 1.37 | 6.55 | 219.70 | 2480.09 |
| H2: release off-app observers/references | 1.37 | 12.55 | 216.83 | 2470.12 |
| H3: clear closed independent registrations | 1.36 | 6.52 | 213.25 | 2455.22 |
| Clock without call recording | 0.97 | 5.83 | 131.04 | 1749.88 |
| Clock + H2 cleanup | 0.95 | 5.72 | 129.13 | 1708.77 |
| Clock + scoped handlers (chosen) | 0.92 | 5.92 | 120.18 | 1664.63 |

H2/H3 cleanup did not remove the outlier while call histories remained. H4 was not established: no product file was changed, and removing harness recording eliminated the large retained graph. No claim is made that every possible product leak was exhaustively excluded. An exploratory response-end observer replacement was rejected because it replaced the production anticheat observer; `ab-h1`, `ab-clock-h1`, and `ab-clock-all` are not acceptance evidence. A snapshot-as-JSONB-text experiment was also discarded; the original snapshot mechanism remains byte-identical. `measurement-notes.txt` identifies early overlapping attempts; authoritative baseline peers and the A/B matrix above were rerun sequentially.

## Final change and assertion strength

Only `server/test/nx176_jobs_limits.test.js` changes executable code:

- Lines 123–128 wrap registered handlers with context.run, retaining their request-local clock/SQL tracking while leaving the real response observer installed.
- Lines 193–199 replace the recording spy with a plain Date.now replacement using the identical bucketClock-or-realNow expression. Lines 466–467 restore the original function in finally and disable the AsyncLocalStorage after teardown.
- Lines 431–460 add receiver-retention and router-boundary regressions inside the existing on-mode parent. The receiver test uses v8.queryObjects after yielding one turn; its collection occurs after all route, refill, minor, and adult checks, so it cannot lower any route checkpoint or M2. No probe or route loop forces collection.

The regression-only patch against BASE is `ab-regression.patch`. Both new subtests fail there: a short-lived Date.now receiver stays reachable (1 instead of 0), and the response observer inherits the traced store. All original checks still pass; the parent also reports its child failures. `fails-on-base-regression.tap` and its result JSON record exit 1, 52 pass / 3 fail / 0 skip. The same regressions pass in all three final runs.

Old → new assertion list: **none**. No original assertion was removed, edited, weakened, or replaced. Assertion lines are **64 → 72**. `assertion-strength.json` also proves the entire snapshot function and original burst-case body are byte-identical. Every original top-level test name is preserved; `final-{1,2,3}-names.diff` are empty. All 37 burst+2 cases, exact 429 counts (ride 1, otherwise 2), exact 1000/rate refill, unauthenticated traffic, full refusal snapshots, zero refused writes/events, six over-cap minor rows, identity/ban/playtime checks, and adult create/join/start remain covered. No table list, budget, timeout, limiter grammar, fixture, helper, product module, KNOWLEDGE.md, package, phaseD, or ci file was changed.

## Native memory measurements

The external `rss_probe.mjs` is loaded only through NODE_OPTIONS, preserving the host compatibility preload and propagating into the Node test child. It appends samples every 250 ms on an unref'd timer, records monotonic wall timestamps, and adds route/refill checkpoints with active-resource counts. The authoritative peak is the maximum sampled rss of the process with NODE_TEST_CONTEXT=child-v8 and the test-file argv; the node --test parent is excluded. All measurements use /usr/bin/time -l as a separate descendant-maximum cross-check.

M1 = test-child peak / maximum baseline peer peak (1804.88 MiB). M2 = last route checkpoint RSS minus the third route checkpoint RSS for the mode (7 off / 30 on). M3 is the child peak, reported without a separate absolute gate. Units are MiB (1,048,576 bytes). Raw per-PID samples, child identification, checkpoints, exits, and time data are retained in `rss/`, `time-*.txt`, `memory-base.json`, and `memory-final.json`.

| Run | M1 | M2 off MiB | M2 on MiB | M3 child peak MiB | time -l max MiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| base-nx176-1 | 1.35 | 7.16 | 198.72 | 2445.47 | 2625.73 |
| base-nx176-2 | 1.37 | 11.81 | 219.97 | 2477.36 | 2633.64 |
| final-1 | 0.98 | 5.70 | 113.87 | 1762.74 | 1793.66 |
| final-2 | 1.01 | 6.33 | 109.81 | 1823.32 | 1851.66 |
| final-3 | 0.98 | 6.67 | 122.70 | 1773.40 | 1802.03 |

BASE is red in both runs: M1 > 1.25 and M2(on) > 128. FINAL passes M1 ≤ 1.25 and both M2 values ≤ 128 in all three runs. Maximum observed child peak decreases from 2477.36 to 1823.32 MiB. The final measurements reuse the baseline peer denominator exactly as required.

| Baseline peer | Child peak MiB | Exit |
| --- | ---: | ---: |
| test/jobs3.test.js | 1631.66 | 0 |
| test/jobs4_port_service.test.js | 1408.78 | 0 |
| test/nxzcap_port_room.test.js | 1804.88 | 0 |
| test/world_v2_buy.test.js | 1268.08 | 0 |

## Gate results

Every long command ran under `E/deadline.mjs`, which has a local deadline and verifies descendant ancestry and owned cwd before any group signal. No command deadline fired. The unchanged I1e selected test failed in Linux /proc cleanup and left its two interval fixtures alive on both candidate and detached BASE. Those four exact fixture PIDs received SIGTERM only after fresh ancestry-to-this-run and owned-cwd verification, child before parent. `owned-fixture-signals.ndjson` and `owned-process-*.json` retain the proof. No unrelated/shared-host process was targeted; no process-name, command-line, port, or base-SHA kill was used.

| Gate | Result and command | Evidence |
| --- | --- | --- |
| A0 / Task 1 | PASS: six source anchors checked against git show BASE:path with JavaScript RegExp flag m; two merged-log anchors pass. Merge subjects and ancestry generated the explicit NOIBO_MERGED lines. | requires.json, requires.log |
| A1 | PASS ×3: cd server && node --test --test-concurrency=1 test/nx176_jobs_limits.test.js. Each exit 0; 55 pass, 0 fail/skip/todo/cancelled; 37 route + 37 refill lines, 854 burst requests, 72 named burst 429s. | final-{1,2,3}.tap, a1.json, names diffs |
| A2 | PASS ×3: all exact ratios/deltas meet the unchanged gates above. | memory-base.json, memory-final.json |
| A3 | PASS: git diff BASE -- server/test/nx176_jobs_limits.test.js removes zero assert lines; 64 → 72. | assertion-strength.json, final-code.patch |
| A4 | PASS: ten single-file server invocations, each exit 0; assertions unchanged. | neighbours.log, gates-a4-a5.json |
| A5 | PASS: both root census tests (8/8), script hygiene (87/87), each command exit 0; scanBrandText and brandHits have zero hits on changed files; js/ unchanged, no Vietnamese JS literal added. | census.log, brand-scan.json, scope.txt |
| A6 | PASS (base/env only): selector runs after the code commit against the pinned base; full=false; raw run exit 1. Each selected failure must have an identical detached-BASE control below. No full suite. | selection.json, selector.log, TEST_SELECT.txt, base-env-comparisons.json |
| A7 | PASS: only the test and this report differ from BASE; clean final worktree after report commit. | scope.txt, self_review.md |

A4 used one `cd server && node --test --test-concurrency=1 <file>` invocation per row:

| File | Exit | Pass/fail/skip |
| --- | ---: | --- |
| test/nx102_route_census.test.js | 0 | 16/0/0 |
| test/c2b_rate.test.js | 0 | 3/0/0 |
| test/fix1_regress.test.js | 0 | 21/0/0 |
| test/jobs3.test.js | 0 | 11/0/0 |
| test/jobs4_groups.test.js | 0 | 6/0/0 |
| test/jobs4_port_service.test.js | 0 | 27/0/0 |
| test/jobs4_service_tour.test.js | 0 | 21/0/0 |
| test/nx226_fleet_limits.test.js | 0 | 12/0/0 |
| test/nxzcap_port_room.test.js | 0 | 1/0/0 |
| test/world_v2_buy.test.js | 0 | 10/0/0 |

A5 commands from the repository root:

`node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/e10_hermetic_census.test.mjs tests/nx225_hermetic_census.test.mjs`

`node --test --test-concurrency=1 tests/tools/script_hygiene.test.mjs`

A6 commands from the repository root, under the 2700-second run deadline:

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --json --no-cache > "$E/selection.json"`

`node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 68a64a1c6281361cc10f8b5d96b53d89cf637d4e --run --no-cache`

Literal selector result:

```text
TEST_SELECT pass=647 fail=6 files=40 ms=1377104 skip=1
```

Selected failure controls are individual unchanged files in a detached worktree at the pinned BASE. The comparison checks the test file/line/name, error text, and a SHA-256 of the entire rendered error body (including all actual/expected values). Only harness frames, durations, and absolute root prefixes are normalized. These are classified **base/env** under the binding Mac rule; none is used as a blanket waiver for another file. The I1e failure is the missing Linux /proc directory; G16a/NX46 are the same generated-art.json mismatch; NX48 is the same i1_manifest_pin_invalid SHA-256 case; both Pages refusals contain the same unchanged source-context findings. Detached worktree removal is recorded in base-worktree-remove.result.json.

| Selected file | Identical failing cases | Detached BASE evidence |
| --- | ---: | --- |
| tests/v2/g16a_ingestion.test.mjs | 1 | identical; selected-base-g16a_ingestion.tap |
| tests/v2/i1e_activation.test.mjs | 1 | identical; selected-base-i1e_activation.tap |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | identical; selected-base-nx46_so_release_metadata.tap |
| tests/v2/nx48_asset_manifest.test.mjs | 1 | identical; selected-base-nx48_asset_manifest.tap |
| tests/pages/build_pages.test.mjs | 2 | identical; selected-base-build_pages.tap |

For A5, scanBrandText receives raw JavaScript. Markdown is encoded as a single text literal for that JS/HTML lexer and is also checked byte-for-byte by raw brandHits; both return zero hits. Neither scanner nor its allowlist was changed.

## Remaining gaps

No required native deliverable gate remains open. Selected-test base/environment comparisons, if any, are listed with exact file results in self_review.md; no blanket waiver is applied. This native job did not reproduce the Linux 5 GiB container pool or run a full suite. Its acceptance claim is the measured outlier removal and the required native gates, not a container-wide OOM guarantee. v8.queryObjects is experimental in the supplied Node 24 runtime; it is confined to the added reachability regression. Final M2(on) has a smallest observed margin of 5.30 MiB below the fixed gate.

## CZS1 (2026-11-13)

A global node:test function mock is a recording spy: every hot Date.now call can retain an Error stack, its request frames, and large database backing buffers. Restoring the method or stopping the app does not prove that the runner has released its mock history. When call history is unnecessary, use a non-recording replacement with guaranteed finally restoration, and bound AsyncLocalStorage with run around the actual handler. Prove memory fixes using child-PID RSS and retained-object evidence, preserve full refusal/refill assertions, and add a reachability regression that fails on the recording implementation. A green functional run on a larger host is insufficient evidence for a shared-memory CI failure.

STATUS: GO
