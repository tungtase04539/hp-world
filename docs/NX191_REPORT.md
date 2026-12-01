# NX191 QUALITY-15 report

Source SHA / pinned diff base: `28411bc9bc8d6b14d0f7099afba574d743a927f6`.
Branch: `mac/NX191`. Host: darwin arm64, Node 24.22.2, availableParallelism 30.
Started 2026-11-12 00:38:25 UTC. No child agents, installs, downloads, Docker, GPU work, push or deployment.

## Verdict

The changed tests pass the positive perturbations and all six files pass 5/5 final load runs. Acceptance is **NO-GO** because the base and final load phases consumed **842.832 seconds combined**, exceeding the required 720 seconds by 122.832 seconds. The original raw records are retained. The load cap is not reinterpreted as a per-phase cap, and no replacement run erases this failure.

The historical nx162 Linux child-exit cause also remains unconfirmed: its logs are unavailable here and the failure did not reproduce. This is explicitly incomplete under TASK 3's cause-identification requirement; the new diagnostics and unchanged measured assertions are verified. It is not presented as a newly introduced test failure.

## Evidence and method

Dispatch CI evidence: the supplied census of 37 Linux CI runs, up to 16 files in a 5 GB container, at noibo 7716a928c and later c1d08989d. Reported failures: road build CPU 152.0–378.3 ms in 11/74 file-runs; chat p99 1.030–4.770 ms in 7/370; nx87 3/14 parent cancellations/empty startup stdout; nx33 2/24 real-clock retry timeouts; nx162 3/5 quiet child failures around 2.7 seconds. Those Linux run directories are unavailable in this worktree. This job uses the pinned base above throughout, without consulting the stale local noibo ref.

Repository guidance read: CLAUDE.md; relevant KNOWLEDGE.md testing, steady-performance, CIFIX21 and NYHb entries; docs/NX162_REPORT.md. KNOWLEDGE.md remains read-only; the append-ready lesson is below.

- `tests/net/roadprobe.test.mjs`: three fixed full-data warm calls, synchronous compileSteady, then exactly five CPU samples. Select the minimum, print every CPU/wall sample, retain `buildMs <= 150` and every vertex assertion. Query and pothole gates remain unchanged: neither the supplied CI evidence nor the Mac runs shows those blocks flaking.
- `server/test/safety_filter.test.js`: charge each message's thread CPU, including real work and GC, with the same five corpus passes and 200 junk messages. Print each pass's raw percentiles and the combined distribution; retain p99 < 1 ms and mean < 0.3 ms.
- `tests/nx87_overlap_fixture_contract.test.mjs` and its harness: await a complete readiness line before arming the 300 ms active deadline/abort. Startup has its own 2 s bound. Await supervisor close before removing scratch. The two cleanup modes have a combined 9300 ms worst-case ownership envelope inside the unchanged 10000 ms parent (700 ms margin). Consumer margins are 8000 ms for a single pristine run, 6000 ms for the two missing-input runs, and 3000 ms per mutation subtest. The unchanged 100000 ms mutation parent owns a 90000 ms abort and two concurrent independent scratch trees, awaiting all 32 mutation checks. No samples, mutations or inventories change.
- `tests/fixtures/nx87/supervise.py`: Linux keeps its prctl subreaper and /proc listing. Darwin uses `ps -axo pid,ppid,pgid,stat,rss`, excluding the exact ps child; wait4 RSS bytes are normalized to KiB. Darwin lacks a subreaper: the probe's native parent waits for its descendant and reports the real exit, while the supervisor waits for the probe. The assertion requires at least two distinct observed/waited PIDs and no remaining processes. Linux retains orphan adoption and wait4 reaping.
- `tests/v2/nx33_photo_prepare.test.mjs`: mock the readiness setTimeout clock, advance its initial 25 ms timeout, and keep the clock still during retry I/O. Advancing another 25 ms after success verifies that cleared timeouts cannot change readiness. Production clocks and Photo code remain unchanged.
- `tests/v2/nx162_boundary_audit.test.mjs`: wrap the existing awaited execFile call so failures include stdout, stderr, numeric exit/status, signal and killed state. Retain every audit/checker assertion, the exact three scenarios, 80000 ms audit deadline, 90000 ms child deadline and 110000 ms parent. Record the 15000 ms total lifetime margin. Add a real child-exit-7 diagnostic check. The audit tool is unchanged.

## Failing-first evidence

The fixture runner and registerHooks preload are under `tests/fixtures/nx87/nx191_*`. Base source snapshots in `$OUT/base-source/` come from git show at the pinned SHA; source.json records the capture. Hooks add real CPU work or real scheduler/I/O delays, never fake elapsed values, assertion changes or production replacements. The preload handles both text and byte-array loader sources.

| Case | Base | Final | Evidence |
| --- | --- | --- | --- |
| First measured road build gets a transient real CPU outlier | 5/5 red at the 150 ms assertion | 5/5 green, all five raw samples retained | base-red.tap, final.tap; regress-base/final-road-first-build-*.tap |
| Real 5 ms scheduler wait on every 40th timed chat message | 5/5 red at p99 | 5/5 green with CPU accounting | regress-base/final-safety-scheduler-wait-*.tap |
| 75 ms real I/O delay on the nx33 retry | 5/5 red: retry returns photo_ready_timeout | 5/5 green with injected readiness clock | regress-base/final-nx33-delayed-retry-*.tap |
| 650 ms delayed nx87 child startup | 5/5 red: empty stdout at readiness assertion | 5/5 green after the actual ready line | regress-base/final-nx87-delayed-start-*.tap |
| nx162 child stdout/stderr/exit fields | red: status/output object absent | green: stdout, stderr, exit 7, signal null, scratch empty | base-diagnostic.tap, final-diagnostic.tap |

Base nx87 timing regression uses the final portable supervisor only to bypass unavailable Linux APIs. It uses the original base test and harness, retaining the original launch-time clock; it fails on empty stdout, not on prctl setup. Unadapted base load evidence separately records the genuine base/env failure.

The five natural contention runs did not make either timing gate red on this Mac. Base road CPU samples: 30.049, 32.790, 30.805, 28.518, 38.340 ms. Base chat p99: 0.401209, 0.328625, 0.265834, 0.820958, 0.284083 ms. Accordingly the road fallback is explicitly TRANSIENT: calibration warm CPU samples 10.028, 12.664, 15.697, 12.882, 17.163 ms; clean minimum 10.028 ms; injected CPU `(150 - 10.028) + 10 = 149.972 ms` on only the first measured build. The persistent control uses `max(60, (150 - 10.028) + 10) = 149.972 ms` on every measured build.

Persistent CPU controls are required failures at the original assertions, recorded in cpu-controls.tap. Latest persistent build CPU samples: 168.075, 167.062, 168.859, 163.649, 164.783 ms; even the minimum is above 150 ms. The persistent chat control has combined p99 1.375 ms and mean 1.175565 ms. Chat gets 1.1 ms of real CPU on every timed message. Controls and positive perturbations have no skips. Initial debug attempts exposed a byte-array preload omission and a contended CPU-control outer timeout; those were corrected and rerun with hook event/count verification. The contended timeout is retained under attempts/ and is not counted as an assertion failure control.

Reproduction (all commands run in the worktree; OUT is `/Users/macstudio/hp-world-work/jobs-out/NX191`):

```sh
dl(){ s=$1; shift; perl -e 'alarm shift; exec @ARGV' "$s" "$@"; }
dl 240 node tests/fixtures/nx87/nx191_quality.mjs regress base
dl 240 node tests/fixtures/nx87/nx191_quality.mjs regress final
dl 240 node tests/fixtures/nx87/nx191_quality.mjs regress controls
NX191_OUT="$OUT" NX191_BASE=1 dl 30 node --test --test-reporter=tap tests/fixtures/nx87/nx191_diagnostics.test.mjs
NX191_OUT="$OUT" NX191_BASE=0 dl 30 node --test --test-reporter=tap tests/fixtures/nx87/nx191_diagnostics.test.mjs
```

## CI-identical validation

```sh
dl 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/roadprobe.test.mjs tests/nx87_overlap_fixture_contract.test.mjs tests/v2/nx33_photo_prepare.test.mjs tests/v2/nx162_boundary_audit.test.mjs
cd server && dl 300 node --test --test-concurrency=1 test/safety_filter.test.js
```

Both commands exit 0: **93/93** client/fixture tests and **8/8** safety tests, with **0 failures, 0 cancelled, 0 skips**. Evidence: ci-final.tap and ci-safety-final.tap (Node's default spec format despite the suffix). The additional real nx162 diagnostic consumer is 1/1 green in final-diagnostic.tap and in the selector. The earlier contended CI-form check also passed 93/93, recorded in final-ci-initial.tap.

## Load evidence

```sh
dl 710 node tests/fixtures/nx87/nx191_quality.mjs load base
dl 710 node tests/fixtures/nx87/nx191_quality.mjs load final
```

Each phase ran exactly five iterations of the five requested Node test files and a direct supervisor smoke (the sixth file), alongside 30 ready-signalled busy-loop siblings. Siblings were stopped in finally and their close events awaited. Raw rows: load_base.jsonl and load_final.jsonl, 30 rows each, with individual TAP logs. Aggregate raw diagnostics and cleanup records: summary.json, load-base-cleanup.json, load-final-cleanup.json.

| File | Base passes / 5 | Final passes / 5 |
| --- | --- | --- |
| roadprobe | 5 | 5 |
| safety_filter | 5 | 5 |
| nx87 contract | 0 (base/env: Linux prctl unavailable) | 5 |
| nx33 photo preparation | 4 (one real retry timeout) | 5 |
| nx162 audit | 5 | 5 |
| supervise.py smoke | 0 (base/env: Linux prctl unavailable) | 5 |

Final minimum build CPU samples: 10.610, 10.520, 10.070, 11.649, 11.283 ms (all 25 raw samples retained). Final chat combined p99: 0.197, 0.207, 0.210, 0.202, 0.212 ms; means: 0.034394, 0.036872, 0.034944, 0.034500, 0.035884 ms.

The base phase lasted 341.289 s; the final phase lasted 501.543 s. Their **842.832 s sum fails the 720 s total cap**. All 60 busy siblings closed. This budget failure is owned by this job; it is not classified as base/env.

## NX162 verdict and owner follow-up

The first unloaded base run and all five base load runs completed with audit exitCode 0. All five final load runs also completed with audit exitCode 0, all three scenarios measured, and all unchanged trace corruption assertions passing. The quiet approximately-2.7-second Linux child failure did not reproduce on this Mac. Its original cause remains unconfirmed; no tool or measured verdict is changed to claim a fix. The new real exit-7 case proves actual stdout/stderr/numeric status reach the assertion and that scratch is removed after exit.

The read-only audit source already owns and awaits PGlite close; audit/process/parent lifetime nesting was already valid. No speculative lifetime change was made. Linux CI / NX162 owner must rerun with the new diagnostics and identify whether its quiet child exit was a signal/resource event or a tool failure. Separately, the existing full-matrix staggered-expiry 833 overcredit is documented in KNOWLEDGE.md and docs/NX162_REPORT.md; I1/G9 integration owns it. It is outside the unchanged three-scenario test and is not hidden or claimed fixed here.

## Selector and scope

The exact required commands were run, using the captured pinned BASE:

```sh
dl 180 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --json --no-cache > "$OUT/selection.json"
dl 2400 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 28411bc9bc8d6b14d0f7099afba574d743a927f6 --run --no-cache
```

selection.json records `full: false`, 52 selected of 1415. The run exits 1 because of the following 19 pre-existing failures across eight files. All owned tests pass, including the additional diagnostic consumer. selector.log and TEST_SELECT.txt retain the literal line:

```text
TEST_SELECT pass=613 fail=19 files=52 ms=1271574 skip=10
```

| Selected file | Failures | Base/env proof |
| --- | ---: | --- |
| e10_hermetic_census | 1 | Same ungated tests/npc5/nk1b.test.mjs host path; base-selected-e10.tap |
| j12b_spots | 1 | Same expected cf047380… versus actual e6838525… generated hash; base-selected-j12b.tap |
| nx77_traffic_fixture_isolation | 4 | Same ENOENT scandir /proc; base-selected-nx77.tap |
| nx86_mackit_negative_fixture | 4 | Same missing Linux prctl symbol; base-selected-nx86.tap |
| i1e_activation | 1 | Same /proc exception and leaked interval; base-selected-i1e.tap |
| nx07_migration_scope | 2 | Same explicit Darwin unsupported-host errors; base-selected-nx07-nx75.tap |
| nx75_migration_fixture_lifetime | 4 | Same missing startup line / unsupported-host errors; base-selected-nx75.tap |
| pages/build_pages | 2 | Same 1540 unique source-context refusals, including the stub-login check returning build-refusal status; base-selected-pages.tap |

base-env-comparison.json checks identical failure markers in the selected and base runs, including equality of the complete source-context refusal sets. The base comparison uses the pinned snapshots for changed modules; unchanged production/tool/test inputs remain at the pinned SHA. These pre-existing failures and ten existing skips are not alone grounds for this job's NO-GO.

The selected I1e worker remained open after its /proc exception; it was stopped after more than 120 seconds using its exact PID/start-time and verified parent tree. selector-i1e-worker.json and selector-i1e-cleanup.json record identity and zero remaining owned processes. Base I1e and the combined NX07 comparison also required an outer bound after their original assertion failures; bounded_selected.py and *-lifecycle.json retain the exact commands and zero remaining children. Standalone NX75, NX77, NX86, J12b and Pages comparisons completed with their original failures. No process from another worktree was signalled.

The evidence runner additionally stops on TERM/INT/ALRM, refuses to start another child after interruption, and bounds each load command by its remaining phase ownership budget. Its separate cancellation check has zero remaining children and never launches the following safety case: runner-cancel.tap, runner-cancel-lifecycle.json, cancel-check/. This hardening does not retroactively alter the measured combined-budget failure.

Scope evidence: diff-stat.txt and scope-check.json list only the eleven allowed changed files. protected.diff is empty, including all production code, the read-only audit/helper/register files, KNOWLEDGE.md, and nx87 samples/mutations/inventory. limits.txt retains 150 / 1 / 0.3 and the exact three-scenario/80000 ms contract. brand-scan.json uses scanBrandText for JavaScript and raw brandHits for prose/Python, with zero added brand hits; git diff --check passes. Final self_review.md in OUT maps every TASK 1–5 and A1–A5 requirement to its command and evidence, marking the two unresolved requirements FAIL.

No renderer/world files changed; diag/GPU checks are inapplicable. Linux CI confirmation after merge remains OPEN, including the original 5 GB / 16-file contention environment and Linux subreaper behavior.

## NX191 (2026-11-12)

- Performance gates under contention should report every fixed sample and charge thread CPU for CPU work. A steady-state minimum from a fixed warm sample count tolerates a transient outlier; persistent real CPU controls must still fail the unchanged limit. A preload must decode byte-array loader sources as well as strings, and its event counts must prove the perturbation actually ran.
- A fixture's operation deadline starts after a complete readiness line, with separately bounded startup and explicit margins for close/reap. Await process close before removing scratch. Darwin has no Linux prctl subreaper: preserve Linux /proc behavior and use ps plus native-parent wait evidence on Darwin.
- Freeze the readiness timer clock during asynchronous retry I/O; do not race a 25 ms real clock. execFile errors need explicit stdout/stderr/code/signal serialization because Node's test reporter omits the output properties. Retain real measured mismatches and unresolved Linux-only causes for their owner.
- Measure the combined base/final load budget. This job's 842.832 s exceeds its 720 s cap despite all final load runs passing; do not relabel a per-phase timer as satisfying a total budget.

STATUS: NO-GO: combined load exceeded 12 minutes (842.832 s > 720 s); original nx162 Linux child-exit cause remains unconfirmed
