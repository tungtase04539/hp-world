# TRJAMS — anti-gridlock safety net

NO-GO. No runtime candidate was built. The unchanged production replay has a
vehicle–walker body and swept overlap before the permitted rescue threshold.
A rescue that makes zero changes before 45 seconds cannot satisfy the required
absolute-zero oracle from t0. Admission, geometry, density and controller rules
remain unchanged. The traffic jams are not fixed by this branch.

Branch: `mac/TRJAMS`.
Pinned BASE: `7b0a9ffce026c19d9e98711dca8bd7bd0aedf922`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TRJAMS`.
Started: 2026-11-14T04:52:07Z (UTC; Asia/Ho_Chi_Minh UTC+7).
Only this report is retained. The new assertion-red tests and their small
fixtures are exported under OUT, then removed from both owned trees.

## A0 — inputs, contracts and scope

All ten required anchors pass against the pinned BASE (`requires.json`). The
worktree began clean at that exact SHA. Read CLAUDE.md, relevant traffic/§8e
KNOWLEDGE, TRJAM/R/R2/E/D/W reports, their attached specs/reviews, DIAGNOSIS and
the frozen approach/rejection notes. Historical TRJAMW is REVERTED and supplies
no M1 behavior or gate credit.

All three supplied archive hashes match:

| Input | SHA-256 |
| --- | --- |
| Repacked TRJAM-in.tar | ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea |
| cand1-tests.tar | 3d44687c2cf7ddabf6d8d33287987087ed404823cf69ddc2bec504d10448bef3 |
| cand3-tests.tar | 78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed |

TRJAM-in contains only safe relative regular files; all 1,770 payload checksums
pass. The test archives contain safe
directories/regular members; only required regular source/JSON members were
read. No links, traversal or nested evidence archive was extracted.
`input-verification.json` and the three member manifests retain the checks.

`scope.json` was dispatched before feature-test edits, with BASE hashes,
allowed paths/carves and attached job scopes. Open-job intersection is empty;
the six earlier TRJAM scopes are historical, reverted work. NPCQBpin3's
`js/npc4.js` remains untouched. `ownership-table.json` maps ambient traffic
against the separate player-vehicle fleet and cosmetic NPC4 riders; no invented
occupancy flags were added.

Two fresh BASE matrices use the frozen runner, observer, plan, seeds and stubs,
dt=.05 and 36,000 ticks, sequentially with at most four simulation workers.
An OUT launcher injects passive imports into child argv because the original
launcher overwrites NODE_OPTIONS. Production and existing QA tools are
unchanged. Tick membership, initial/new/removed IDs, closed/open episodes and
rescue/debt evidence are written outside the raw-data glob.

The job-local deadline checks live ancestry and owned cwd before any signal;
it replaces the supplied deadline's unverified process-group kill. No timeout
signal has been needed. Bootstrap's initial Python-3.9 hashing incompatibility
and the launcher's initial import-order error were corrected before any cell
ran; their original failures remain in OUT.

The launcher delegates to the unchanged port with TRJAM_SIDECAR=1, the
run_piece.py behavior. Actual commands use `python3 "$OUT/deadline.py"` with
the following seconds/arguments, cwd TREE, explicit pinned BASE/INPUT/OUT:

| Seconds | Command after deadline | Exit | Wall seconds |
| ---: | --- | ---: | ---: |
| 1800 | python3 "$OUT/launch.py" run base1 --revision "$BASE" --kind full --workers 4 | 0 | 227.05 |
| 1800 | python3 "$OUT/launch.py" run base2 --revision "$BASE" --kind full --workers 4 | 0 | 220.28 |
| 180 | python3 tools/qa/trjam/port.py analyze compare base1 base2 | 0 | 7.95 |
| 180 | python3 tools/qa/trjam/metrics.py --out "$OUT" --base base1 --repeat base2 | 0 | 19.05 |
| 1800 | python3 "$OUT/control.py" run observer-off --revision "$BASE" --kind full --cells "$P;15,1,1;15,3,3" --workers 3 | 0 | 90.28 |

Both BASE runs complete 66/66 jobs with exit 0: 54 harness cells and 12 headline
jobs/36 rows. base1 starts T+3.87 and completes T+7.40; base2 starts T+8.80 and
completes T+12.22. No completed cell was rerun in either label. Original
maxima/episodes and all 36 headline rows match. The unchanged comparator gives
changes=0, gateWorse=0, DMeanFailures=0. All 66 normalized raw payloads match;
all 138 envelope values are 0. Only wallS and fleet.ms are normalized inside
simulation payloads; source metadata is checked separately.

Envelope SHA-256:
`eb6148226b0bc8a9dc8db6cacbf1e75b87b6aea62886eebf377c8c67c160d740`.
`envelope-freeze.json` precedes any candidate construction (none followed).
The metrics tool's historical retireCap10min=2 is explicitly ignored.

Observer-on/off controls match all 12 P cells and both headline jobs/six rows.
All 14 import closures include the actual traffic module, Three and device
stub. Temporary headline traffic_instr modules are rebuilt exactly from the
sealed source and frozen instrumenter, matching their load-time SHA-256;
their expected normal deletion is not missing evidence. `observer-noninterference.json`
retains the raw/control hashes and reconstruction proof. All 52 frozen runner,
observer and OUT-launcher hashes remain unchanged (`runner-seal-recheck.json`).

Each BASE has 2,916,000 ledger ticks across 54 sampled harness fleets and 36
headline fleets. Auxiliary enumeration fleets receive zero updates and are
excluded from sampled counts. Every observed initial/add/
remove/live/open counter reconciles; missing endings=0, overflow=0. All 288
ledger files were losslessly gzip-compressed, with original and round-trip
hash checks: 4,016,670,448 bytes become 383,607,455 bytes. `ledger-compression.json`
maps audit paths to stored files. The ledger retains native progressAt/
stationary episodes; final raw k46 certification was not attempted without a
candidate. Frozen raw maxima, including removed/open episodes, supply the BASE
table below.

| P cell | BASE raw max seconds | BASE episodes >120s | Candidate |
| --- | ---: | ---: | --- |
| T1 b1 | 1772.80 | 472 | Unmeasured |
| T1 b10 | 1234.20 | 94 | Unmeasured |
| T1 b14 | 1797.15 | 85 | Unmeasured |
| T1 b22 | 1753.40 | 28 | Unmeasured |
| T1 b25 | 1145.35 | 40 | Unmeasured |
| T3 b1 | 1753.35 | 1021 | Unmeasured |
| T3 b9 | 1788.20 | 329 | Unmeasured |
| T3 b11 | 1361.85 | 35 | Unmeasured |
| T3 b14 | 1799.95 | 226 | Unmeasured |
| T3 b22 | 1789.00 | 40 | Unmeasured |
| T3 b25 | 1707.75 | 169 | Unmeasured |
| T3 b26 | 1733.00 | 107 | Unmeasured |

BASE k=0/12 and k46=0/12; maxima sum=19,636.00s. T1=0/5 and T3=0/7 for both
gates, including b11. These use summary.harness.max/raw maxStationaryAnywhere,
never native or cycle maxima. Full-tier >120s episode sums are 963/3676;
mean bubble speeds 4.289989/3.808777 m/s and stopped>10s shares 18.731696%/26.568536%
for T1/T3. Centre T1 seed3 headline max is 807.20s at 15min and 1707.20s at 30min.
These are BASE measurements, not a retained improvement or candidate flow gate.

## A1 — real assertion-red regressions and blocking safety proof

New files were `traffic_trjams_rescue.test.mjs`,
`traffic_trjams_policy.test.mjs` and two fixtures under fixtures/trjams.
Both tests self-load register as their first statement and dynamically import
repository modules afterward. Fixture payload is 2,838 bytes. The inherited
bodyOverlap/sweptOverlap suffix is byte-identical:
`93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e`.

Tests ran in the actual detached pinned-BASE tree, plain and with register
preloaded, T1 and T3. Each invocation finishes two tests with two assertion
failures, no setup/API failures, skips or timeout. Production signals and the
frozen harness's enumeration/context-consumption sequence are preserved:
507 nodes, 690 edges. Historical OWNER_SIGNALS:[] fixtures are separate inputs.
Each command has a 900s deadline, cwd the detached BASE; T=1/3 and plain/preload
produce four admitted exit 1 logs:

```text
HP_TIER="$T" python3 "$OUT/deadline.py" 900 node [--import ./tests/net/register.mjs] --test --test-concurrency=1 tests/net/traffic_trjams_rescue.test.mjs tests/net/traffic_trjams_policy.test.mjs
```

The brackets denote the preload variant; exact argv/exits are preserved in
the four red-base-t*-{plain,preload}.log files.

The b14 regression selects a naturally aged blocked source and requires its
removal by stationary age 46 seconds. T1 bike199 remains on e411, exitFull,
at age 46.1 (sim 48.9); T3 bike286 remains on one-way e217 at age 46.1 (sim 46.1).
Both plain/preload runs agree. These are duration/source-remains assertion reds,
not missing-API failures.

The real b26 oracle observes every 50 ms from t0 through 46 seconds, with all
nearby vehicles and walkers and eight swept subdivisions. It separately
records vehicle-involving hits so walker–walker contacts cannot supply the
rejection reason. T3 first vehicle-involving hit is at tick 775, sim 38.75:
bike322 (underbone, e321 dir0) and walker496 (e321 dir1). The instantaneous and
swept tests both hit; their ages are 1.6 and 38.7 seconds. The maximum age of
ANY observed agent so far is 38.75, below 45. Through 46 seconds the replay counts
16 vehicle body pair-steps and 17 swept pair-steps. T1 b26 has zero
vehicle-involving body/swept hits in this interval. Full poses and the preceding
poses are in `prethreshold-proof.json`; plain/preload values match exactly.

This is a required absolute-safety failure on BASE, not an environment-only
test failure. Binding TASK 7 requires zero writes/reordering/RNG/render changes
before eligibility. Consequently every conforming implementation preserves the
unsafe prefix through 38.75 seconds. TASK1's 45-second threshold cannot repair
it, and A1/A4 explicitly disallow inherited absolute-oracle waivers. No admission
repair, earlier trigger, smaller body, late-start oracle or dropped assertion
was attempted. Runtime construction stopped at this contradiction.

The original 900s dormancy control also runs before runtime edits: centre
(-892,1039), trafficContext:null, OWNER_SIGNALS:[], independent controllers,
18,000 ticks at .05s per tier. Two independently instrumented BASE instances
match every state hash and RNG seed/call count. Natural maxima are 9.3s (T1)
and 14.1s (T3), both <45; rescues 0 and loader use are explicit. Graph 505/688 is
recorded separately from the production 507/690 replay. `dormancy-fixture.json`
and the complete per-tick records retain the proof. No threshold, clock or
trigger override is used. Candidate carve/instance-buffer parity is unmeasured.

## A2–A7 — decision and remaining certification

No candidate SHA or final P/full matrix exists. Candidate k/k46, rolling rescue
rate R/N, density/debt replacement, floor/flow/headline comparisons, rendering
bindings, lifecycle/fade/clearance policy, CPU pairs and GPU frames/diag are
unmeasured. No zero, pass or exemption is inferred from their absence.
The missing required gates prohibit GO. There is no retained rescue module and
its two runtime Provides are intentionally unsatisfied after NO_CANDIDATE.

The rolling/fixed 600s R,N,percentage and worst window are unmeasured; the
required rate is <=1%, with initial BASE vehicle IDs counted once. Same-type
debt, replacements and retained density are likewise uncertified. CPU would
require six interleaved pairs at each of T1/T3, alone, median <=BASE+registered
noise AND ratio <=1.05; no such measurement ran. A6 natural 45–46s vehicle/rider/
shadow/LOD frames, real-asset sites and final diag did not run; no GPU lease,
render approval, page-error-zero or CPU-performance claim is made.

All new feature tests are exported as `trjams-tests.tar` and
`trjams-tests.patch`; `git apply --check` passes on the pinned BASE tree.
`trjams-runtime.patch` is empty because runtime was never edited.
`rejected-artifacts.json` records member and artifact SHA-256 values.

| Export | Bytes | SHA-256 |
| --- | ---: | --- |
| trjams-tests.tar | 10240 | 537aec51bbf0b27e8b63cbc30b48e40940e3d28baa7971cb81e01d3ab960c9ed |
| trjams-tests.patch | 7476 | ecf608a504e2201dfda94190e73dce77f7b925def13d10ee8fe639b02140e29c |
| trjams-runtime.patch (empty) | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |

## A5 — delivered-tree regression selection

Attached and host selectors have identical SHA-256:
`b787c706c256b349470c836de819baa09b98d29c7464513dee1170555298c01a`.
Both JSON selection and --run have a 5400s outer deadline, including the allowed
Mac-wide slot wait. The original selector chooses 39/1777 files, full=false,
for the single changed path docs/TRJAMS_REPORT.md. Its unchanged Darwin
quarantine removes tests/fix2fu_watchdog.test.mjs, leaving 38 files. This is
base/env for Linux CI; the 5 reporter skips below are separate.

Actual required host run, cwd TREE:

```text
TMPDIR="$OUT/tmp" python3 "$OUT/deadline.py" 5400 node --import "$OUT/process-guard.mjs" /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 7b0a9ffce026c19d9e98711dca8bd7bd0aedf922 --run --no-cache --concurrency 1
TEST_SELECT pass=629 fail=12 files=38 ms=452275 skip=5
```

The original changed set, Darwin quarantine, serial policy, semaphore,
fixed-port exclusivity and runTests are preserved. FULL was not selected;
SELECTOR_FULL_SKIPPED is not applicable. No full repository suite or blanket
traffic glob ran. Existing selected consumers execute in their original modes;
no selected-browser result is used as A6 certification.

Eight raw failures came from the OUT cleanup guard reporting EPERM when a
cleanup targeted an already-exited process. The same initial guard on exact
BASE reproduces all 12 primary errors:

`TEST_SELECT pass=39 fail=12 files=3 ms=233493`

The helper was corrected to return native no-process behavior without sending
a signal, and both trees replay the same three files. Ownership checks still
require live ancestry and an owned cwd before every actual signal. No
repository source/test/assertion was changed. Corrected final:

`TEST_SELECT pass=47 fail=4 files=3 ms=252804`

The corrected BASE replay finishes:

`TEST_SELECT pass=47 fail=4 files=3 ms=254617`

All four corrected failure payloads match BASE, with zero unmatched failures
(`selector-failure-comparison.json`). Normalization covers worktree/OUT paths,
ISO timestamps, PIDs, observed semaphore wait/held durations and spec-reporter
durations; other assertion values are preserved. The initial helper's eight
errors disappear on both trees. Its raw comparison retains five differences
in optional Node task-queue stack frames; only primary-error equality is
claimed for that discarded helper.

| Corrected inherited location | Matching cause |
| --- | --- |
| tests/pages/build_pages.test.mjs:175 | Existing source-text build refusals |
| tests/pages/build_pages.test.mjs:449 | Same refusal returns 1 rather than the stubbed dry-run expected 2 |
| tests/tools/tsport_test_select.test.mjs:136 | Owned TMPDIR yields job=TRJAMS while fixture expects job=- |
| tests/tools/tsport_test_select.test.mjs:157 | Same outer job metadata prevents the synthetic CRIT1 slot; null.slot |

These are base/env, not this job's safety rejection. No source-text/build tool,
existing test, inventory or assertion was edited to suppress them.
The raw 12-failure line is retained; corrected supplemental runs do not
rewrite it. The corrected final slot wait was 40.165s; BASE
waited 108.425s. Neither wait is a rejection reason. Every selector/replay outer
deadline is 5400s. Only the affected files were repeated after the helper fix.

## A7 — restoration and final scope

The complete traffic runtime was never edited. `runtime-identity.json` proves
13 protected files byte-identical to pinned BASE, including traffic/controller,
NPC4, models, main/world, graph/rules/lanes/path/pose and KNOWLEDGE. traffic.js
SHA-256 remains
`ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`;
traffic_control.js remains
`5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e`.
There are no changed traffic hunks, and all 13 protected hashes match.
Activities, Board API v1, fishing/kite, data, assets and disjoint task files
remain unchanged. Incidental: none.

The own BASE worktree was clean and had no live process cwd inside it. Only
the two dependency symlinks created by this job were unlinked, then ordinary
`git worktree remove` succeeded without force. `base-worktree-cleanup.json`
records the checks; the tree is absent before final export. No shared
dependency or foreign temporary file was removed.

Final diff is docs/TRJAMS_REPORT.md only, inside WRITE_SET. Changed-file brand
grep has zero findings, diff --check passes, and report mirrors match. Final
scope/hashes, process audit and commit details are in `scope-final.json`,
`process-audit.json` and `final-verification.json`. All permitted signals had
live ancestry and owned-cwd checks; no deadline timed out. No push, deployment, restart,
installation, download, paid API, secret/auth-home access, sudo, child agent
or foreign-process signal is used.

Requirement-by-requirement PASS/FAIL review: OUT/self_review.md. Runtime TASK 1–7,
candidate matrix/rate/density/CPU/GPU and the two runtime Provides remain
uncertified, with required FAILs. No PARTIAL or GO is claimed. The report commit
is local to mac/TRJAMS and uses the required Vietnamese message/co-author.

## Lesson

Before implementing a delayed safety net, replay the absolute oracle during
the mandatory dormant interval. An existing collision before the earliest
legal activation makes an absolute-from-t0 safety promise incompatible with
that scope. A follow-up needs an explicitly owned prevention change or a
revised acceptance contract; this job does not approve either.

TRJAMS_DECIDED: NO_CANDIDATE
MERGE_ADVICE: HOLD prethreshold-absolute-safety

STATUS: NO-GO: vehicle/walker absolute body and swept overlap at 38.75s precedes 45s rescue eligibility
