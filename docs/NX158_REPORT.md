# NX158: bounded voice fixture lifetime

Pinned base: `650d82970c16fa174c973dec3b5bd1255a3d68ce`. Implementation commit: `8e104ed07f3189539076672aef8ddfaa03d22ff2` on `mac/NYGb`. The following documentation commit records this report. Native evidence: `/Users/macstudio/hp-world-work/jobs-out/NYGb`.

Native host: darwin/arm64, Node v24.22.2. Synthetic WAVs and injected adapters only. The original 23 host titles and their assertions remain; the final file passes 25/25 with zero skips, TODOs or cancellations. All nine other helper consumers retain their original source and were included in the guarded selector.

Transport SHA-256:

- `NYGb-in.tar`: `d11ee29ad82bb76eb1d89ffd7eef12e9a4f28fa0bd1f220d504b04e45d6d7cc2` (184320 bytes).
- `NYGb-in.tar.sha256`: `7c53c8b28792539cdc9b02ac6cd4fe90b97f4eee3272f3728472f0b546fc6e88` (78 bytes).

The 60 s bootstrap verified the adjacent checksum and rejected absolute/traversal entries, links, special files and unexpected roots before extraction. Only this input TAR was extracted outside the repo. `setup.json`, `inputs.json` and `identity-and-coverage.json` retain the listing, packet checks and all 14 pinned source hashes. `CLAUDE.md`, relevant H2Qa lessons in `KNOWLEDGE.md`, all six requested packet references and the consumer inventory were read. Lessons below are ready to append; KNOWLEDGE.md is read-only for this job.

The packet supplies this dependency log record; Git independently confirms the merge is an ancestor of the pinned base (`dependency-check.json`, exit 0):

```text
NOIBO_MERGED H2Qa 97228ee9 03:01
```

**Implementation and preserved policy**

`tests/voice_qa/fixtures/nx158/lifetime.mjs` owns cancellation, tracked setup/body promises, timers, IPC observers, child groups, exit cleanup and verified roots. Root ownership is registered synchronously before setup awaits. Cleanup terminates and reaps children, drains pending work, closes streams/observers/timers, and removes roots only after inode/device/token verification. A cleanup failure is attached to the original error. Completed groups are released promptly to avoid signaling recycled PIDs. A verified EOF/death release message also removes completed probe groups from the supervising process registry; a separate control proves later cleanup never signals the retired identity.

POSIX children use detached groups, exact negative-PID SIGTERM, 400 ms grace and SIGKILL when needed, followed by bounded reap checks. The synchronous exit registry uses immediate best-effort SIGKILL. Reaping requires descendant-held pipe EOF, child close/exit and ESRCH from kill(pid,0); only Linux may additionally accept a directly observed owned-PID /proc stat Z. No process-table scans or name kills are used. Every authored fixture executable installs a 250 ms parent watchdog; wrappers also terminate their owned groups. Windows has deadline-bounded taskkill /pid /T /F with windowsHide and bounded verification; it was implemented and reviewed but is not certified by this Mac run.

Mutex readiness and release now use cancellation-linked gates. All three original dead-lock recovery calls start concurrently. An owned, restored mkdir observer confirms EEXIST while the first holder remains inside; mutex-contended events record the handshake. Reserve expiry uses a controlled clock advanced after the task-scan handshake, rather than a sleep. The real nonterminating mastering import is ready-handshaken in an owned wrapper; the callable is never invoked. Product probes are observed and registered without changing production files or pipe encoding. The CPU-heavy fresh-calibration callback stays in host.test.mjs and executes with all its original assertions in an owned child, so cancellation can stop synchronous analysis. Child assertion propagation has a separate intentional-red control.

Shared helpers add optional lifetime parameters and preserve default keys, return shapes and synthetic bytes. The per-process cache contains private immutable strings; callers receive fresh Buffers and index rows. Each test keeps its own writable roots, takes, journals, reservations, margin scopes, call lists and outputs. `default-compatibility.json` compares original-base defaults against the candidate, including all calibration file bytes/hashes, take hashes, adapter keys and default master source. The new isolation test mutates returned bytes, rows and writable state and verifies a fresh fixture remains correct.

All original checks remain: zero-submit preflight; sealed/write-once scopes, allowance and descriptors; live/dead/concurrent mutexes; torn journals; protected inputs; reserve/no-paid; fingerprint and all 150 inputs/15 corruption classes; independent missing-row audit; 105 rows/random100; primary 150 plus one secondary benchmark call; failure checkpoints; owner retake/replay/priority and first-take hashes. Product tools, thresholds, all-lines QA, opening/random sampling, prior 150-clip approval, owner decisions and world/render code are unchanged. No recognizer/provider, real clips, production mastering, GPU/browser action, installation, push, deployment or remote rerun was performed. The selected deployment-related tests use their existing local stubs. Diag is not applicable.

NX158_LIFETIME_PROOF: PASS on native Mac. The following evidence separates observed lifetime behavior from CI-performance claims.

**Baseline and final executing-process profiles**

Both measurements include --cpu-prof, ready/exit records and process.cpuUsage. Baseline stage enqueue/dequeue/pass events are in baseline.log; final exact PID/EOF/root events are in release-timeline.ndjson. profile-comparison.json verifies samples from host.test.mjs itself, including the isolated calibration process, rather than only a test-runner/controller profile.

| Run | Host tests | Elapsed seconds | Executing-process CPU seconds |
|---|---:|---:|---:|
| Original pinned base | 23 pass | 38.210404 | 36.777388 |
| Final candidate | 25 pass | 41.519628 | 36.264975 |

The profile analysis follows sampled call-stack ancestors, so time in a called scoring function still proves the host callback executed. The isolated process has sampled f.adapters.recognize body stacks even when its direct self samples are zero. All development profiles remain available. CPU is summed across the candidate controller and isolated executing test process; elapsed time is the controller wall time. The candidate adds isolation, cold-process setup and lifetime controls. These measurements establish bounded successful execution and CPU-bound synthetic calibration; they establish no speedup and identify no faulty product worker.

| Profile process | PID | Wall seconds | User CPU seconds | System CPU seconds |
|---|---:|---:|---:|---:|
| base | 68901 | 38.210404 | 31.552299 | 5.225089 |
| candidate | 60560 | 29.001004 | 27.036482 | 3.159797 |
| candidate | 59900 | 41.519628 | 4.151305 | 1.917391 |

Raw profiles:
- `profiles-base/CPU.20261112.004659.68901.0.001.cpuprofile`: 104 sampled host-body stacks (8 direct self samples); 26294 samples total.
- `profiles-release/CPU.20261112.024203.59900.0.001.cpuprofile`: 79 sampled host-body stacks (4 direct self samples); 28747 samples total.
- `profiles-release/CPU.20261112.024214.60560.0.001.cpuprofile`: 41 sampled host-body stacks (0 direct self samples); 20703 samples total.

The original baseline entered fresh calibration after the bounded mastering probe, matching the retained historical log stop point. The packet history recomputation gives voice median 106292 ms at concurrency 8 (n=14) and 270167 ms at 16 (n=20), with max 900116 ms. Concurrency and imageId changed together on 2026-11-10, with later drift within concurrency 16; this is correlation. CI_CONCURRENCY, serialOnly and host changes remain orchestrator proposals. Post-merge Linux CI is required for a CI-fix claim. The existing 900 s CI deadline is preserved; the fixture uses the supplied 750 s whole-file bound plus bounded cleanup. 780 s is a diagnostic headroom target, not a new hardware-dependent assertion.

**Native controls and exact lifetime timeline**

`lifetime-proof-current.json`, `regression-release-timeline.ndjson` and `regression.tap` retain every announced PID, signal, exit, EOF, root and closed timer/observer state. All listed roots were checked absent after cleanup. Each child-bearing control checks every exact PID dead, descendant-held EOF and closed observers/timers. The unrelated sentinel remained alive until its own final cleanup.

| Control | Stage / expected outcome | Exact owned PIDs | Root |
|---|---|---|---|
| readiness-timeout | TIMEOUT at fixture:ready | 43631, 43636 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-84Ckqd` |
| hang | TIMEOUT at fixture:exit | 43653, 43659 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-jH8Ujc` |
| abort | ABORT at fixture:abort | 43710, 43715 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-INEXF8` |
| setup | SETUP at fixture:setup | 43733, 43740 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-ucqujC` |
| assertion | ERR_ASSERTION at fixture:assertion | 43747, 43749 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-bBgE99` |
| deadline | DEADLINE at fixture:exit | 43754, 43755 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-ZbUPk6` |
| partial-setup | TypeError before return | none | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-j3Gu8T` |
| abort-during-setup | ABORT at generation:setup; body drained first | none | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-tMu0SI` |
| primary-error-preserved | SETUP at fixture:primary; injected cleanup error attached | none | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-Oz2oOg` |
| successful-replacement | normal exit 0 | 43767, 43772 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-AIY5WD` |
| completed-group-release | verified child EOF/death; identity retired before abort | 43792 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-1ZezCT` |
| orphan-self-exit | parent killed alone; watchdog self-exit | 43799, 43802, 43805 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-orphan-d3IFgn` |
| synchronous-exit | parent exit 89; synchronous registry kills | 43831, 43834, 43837 | `/Users/macstudio/hp-world-work/jobs-out/NYGb/tmp/voice-qa-exit-XF1Quf` |

Sentinel PID: 43624; alive during controls, dead after its own cleanup. The hang control exercised SIGKILL escalation. Orphan and synchronous-exit controls reached EOF/death before the outer owner sent any termination signal, so they did not rely on rescue.

`base-red-proof.json` transplants the same current regression fixture code onto byte-identical original helpers (SHA-256 e0b8f2aa0a84aab52bf96124518e9cf80501bdd46b7b1cb5aaaa0fd70ad0858f). Its compatibility adapter only forwards optional arguments and reports the returned root; it adds no cleanup. The original helper leaves that root after the readiness-timeout control: regression exit 1 with a missing-expected-rejection filesystem assertion. No missing import/helper is accepted as red proof. An independent owner verifies child death/EOF, records rescueNeeded=true, then removes its verified scratch parent. The rescue control exits 0; candidate controls need no rescue.

**Commands, selection and environment classification**

`INPUT=/Users/macstudio/hp-world-work/jobs-out/NYGb/input/NYGb-in`, `EVIDENCE=/Users/macstudio/hp-world-work/jobs-out/NYGb`, `BASE=650d82970c16fa174c973dec3b5bd1255a3d68ce`. Every post-bootstrap command uses `node "$INPUT/run-deadline.mjs" N ...` (N <= 1800); no GNU timeout is assumed. commands.ndjson preserves actual argv, cwd, UTC start, elapsed time and exits. record.mjs records the inner command; the deadline and evidence destinations are shown below.

| Check | Deadline seconds | Recorded command / label | Exit | Evidence |
|---|---:|---|---:|---|
| Inputs before edits | 60 | acceptance.mjs --repo . --base BASE --mode inputs | 0 | inputs.json |
| REQUIRES before edits | 60 | acceptance.mjs --repo . --base BASE --mode requires | 0 | requires.json |
| Original profile | 780 | baseline: node --cpu-prof --cpu-prof-dir=profiles-base --import profile-preload.mjs --test --test-concurrency=1 --test-timeout=750000 --test-reporter=stage-reporter.mjs tests/voice_qa/host.test.mjs | 0 | baseline.log; baseline-cpu.ndjson |
| Final profile/focused | 780 | focused-release-profile: node --cpu-prof --cpu-prof-dir=profiles-release --import profile-preload.mjs --test --test-concurrency=1 --test-timeout=750000 tests/voice_qa/host.test.mjs | 0 | focused.tap; release-cpu.ndjson |
| Regression | 45 | regression-release: node --test --test-concurrency=1 --test-name-pattern=NX158: tests/voice_qa/host.test.mjs | 0 | regression.tap |
| Original-helper rescue control | 45 | base-red-release: node base-red-control.mjs (inner regression expected 1) | 0 | base-red-release.log; base-red-proof.json |
| Child assertion control | 20 | node host-case-failure-control.mjs | 1 expected | host-case-failure-control.log contains NX158_CASE_FAILURE_PROPAGATED |
| Default compatibility | 45 | node default-compatibility.mjs | 0 | default-compatibility.json |
| Attached selector | 1800 | INPUT/primer/test_select.mjs --base BASE --run --no-cache --concurrency 1 --test-timeout 780000 | 1 | selected.log |
| Native required selector | 1800 | /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base BASE --run --no-cache --concurrency 1 --test-timeout 780000 | 1 | selected-native-primer.log |
| Exact-base failed consumers | 1800 | node base-env-run.mjs; only the eight selected failing files, original grouping/preloads | 1 | base-env.log; base-env-plan.json |
| Final contracts / scope / brands | 90 | acceptance.mjs --repo . --base BASE --mode final | 0 | contracts-scope-brands.json |
| Whitespace / diff stat | 30 each | git diff --check BASE; git diff --stat BASE | 0 | diff-check.log; diff-stat.txt |

Selection is full=false: 54/1387 files, with all ten helper consumers and no missing named consumer. selection.json and selection-guard.json retain the guard; after report edits it is regenerated and the selected set must match the executed set. Both primer copies have identical SHA-256 db096e3529f88c4f4648d8a33f431fbc4798327b79d18441263020d5b96d4d43. No full suite, skips, retries or threshold reductions were added.

Literal selector results:

```text
TEST_SELECT pass=505 fail=22 files=54 ms=802754 skip=16
TEST_SELECT pass=505 fail=22 files=54 ms=917884 skip=16
```

The second line is the required native-primer run. The final attached selector line is appended after its completed delivery run. All 22 candidate failures match the original base error and originating assertion; full messages are compared after only checkout-prefix normalization, and NX83 compares exact issue arrays/consumer identity while retaining PIDs/timings separately. They are base/env under the Mac test rule, with zero candidate-only failures. base-env-final-match.json lists every exact title and comparison. All failing files are unchanged. The owned base clone also has three extra failures with absent installed database dependencies/downstream oracles; these base-only failures are retained and are not used to classify candidate failures.

| Unchanged selected file | base/env failures | Matched cause |
|---|---:|---|
| tests/e10_hermetic_census.test.mjs | 1 | existing ungated-input census list |
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | prctl absent on darwin |
| tests/nx87_overlap_fixture_contract.test.mjs | 5 | prctl absent on darwin |
| tests/pages/build_pages.test.mjs | 2 | existing runtime text-context refusal |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | same event-append barrier/input observations and interruption assertion |
| tests/v2/nx07_migration_scope.test.mjs | 2 | explicit Linux /proc/subreaper requirement |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | same Linux requirement/startup barrier |
| tests/v2/nx81_authority_fixture_lifetime.test.mjs | 1 | same live-allocation barrier assertion |

**Scope, limits and append-ready lessons**

The complete changed/untracked scope is the two permitted voice test/helper files, five files under fixtures/nx158, and this report. Final acceptance checks REQUIRES 8/8, Provides 4/4, all 23 original titles, all eight changed files against WRITE_SET, plain-file ownership and changed-file scanBrandText (including Markdown wrapped as JS comments). Final JSON, whitespace and diff-stat evidence are retained. The native status copy is byte-identical; self_review.md maps every acceptance requirement to commands, exits and evidence.

- A deadline must stop and reap executing work. For synchronous CPU analysis, keep the existing test body/assertions in an owned child and propagate its failures.
- Register root and group ownership before awaits. Track setup and body promises so cancellation cannot remove a root while finally blocks or file writes are still draining.
- Use IPC readiness/exit handshakes. Filesystem watcher installation does not provide a portable readiness event; the development watcher control was removed after an observed Mac timeout.
- Detached groups need both synchronous exit kills and short parent watchdogs. Prove death with exact PIDs plus descendant-held EOF; Linux zombies require a direct owned-PID stat check.
- Cache private immutable preparation; return new bytes/rows and isolate mutable journals, reservations and outputs. Compare old defaults and every shared-helper consumer.
- Verify CPU samples include the executing test bodies. Keep native diagnostic success separate from post-merge CI proof when concurrency and image changes are confounded.


Final attached selector (outer deadline 1050 s to retain reporting time; same selected files and 780000 ms test timeout):

TEST_SELECT pass=505 fail=22 files=54 ms=720415 skip=16

Exit: 1 (22 matched base/env failures); final comparison: base-env-final-match.json.
STATUS: GO
