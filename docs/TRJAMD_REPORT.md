# TRJAMD — data, then residual cycles

**NO-GO. The candidate fails the absolute body/swept safety and real-cycle
progress gates. Production, generated data and feature tests are reverted.**
Only this report remains in the delivered diff; the traffic jams are not fixed.

Started: 2026-11-14 01:39:13 UTC / 08:39:13 ICT.
Tree: `/Users/macstudio/hp-world-work/macq/wt/TRJAMD`.
Branch: `mac/TRJAMD`. Pinned BASE: `2b652887a1181cf116d774191edc51c94ac9986f`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TRJAMD`.
Data-only SHA: `448c3256b59262c7a0d29c0898dabc8eb65f77a0`.
Rejected A2 snapshot: `23fc9ce9146032a17411493e767d24f8de35847e`.
Runtime/data restore: `64da45248`; feature-test removal: `1e846f4cc`.
Restoration completed at T+77, before code stop T+85 and rollback T+165.
All commits are on this job's branch, with Vietnamese messages and the requested
co-author trailer. No push, deploy, restart, install, download, paid API, secret
or authentication-home access, sudo, child agent or foreign-process signal.

## A0 — verified inputs, fresh BASE and causes

All seven REQUIRES pass against `git show 2b652887a1181cf116d774191edc51c94ac9986f:<path>` (`requires.json`).
Read CLAUDE.md, relevant traffic KNOWLEDGE, reports TRJAM/R/R2/E/W, diagnosis,
APPROACH_CD12R sections 1–3, REJECTED.md and the attached WLAKER scope contracts.
KNOWLEDGE, mapdata, roadnet/signals/boxes/rules/lanes, existing QA tools, UI,
network, schools and disjoint task files were read-only.

The repacked input archive matches
`ba61c78102fe7d418da11fe668b1ff2412fcbd4d34e86377847bdba2d35e2fea`;
all 1,770 SHA256SUMS entries pass. Extracted members were regular files with safe
relative paths; no links/traversal or nested evidence archive was extracted.
The supplied cand3 test tar matches
`78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed`.
Only its harness/oracles were reused. No locked whole-file BASE runtime copies
were placed in the new fixtures. Fixture payload: 11,623 bytes, below 2 MB.

The mandatory fresh A0 P replay started before T+5 and completed 12/12 jobs,
exit 0, with 12 raw payloads and sidecars, dt=.05 and 36,000 ticks. Commands used
explicit BASE/TREE/OUT/INPUT/CD10_GIT_BASE and the frozen runner, plan, seeds,
observer and sidecar. `a0-base-full.log` then completes the SAME label to 66/66
jobs, skipping already-successful P cells. `a0-repeat-full.log` runs a fresh
same-input repetition: 66/66 jobs, zero failures. One matrix at a time, at most
four workers. Each full run has 54 harness and 36 headline rows.

The unchanged comparator reports changes=0, gateWorse=0, DMeanFailures=0.
All 66 normalized raw payloads match; all 138 metric-unit envelopes are zero.
Only wallS and fleet.ms timing are normalized inside simulation payloads;
source-path metadata is separate. Envelope SHA-256:
`8cf6e273aed0e51b01513c80e598e6bcc6ccbb36afb7e73394ffb6d6b6906b2f`.
`envelope-freeze.json` was written before production edits/candidate results.
Historical X BASE was not reused: B=`a0-base`, repeat=`a0-repeat`.
`reuse-proof.json` records that no cross-base/host difference supplies noise.

`a0-causes.json` was sealed at 02:03:54 UTC (T+24.7), before production edits.
It contains fresh raw episode chains/cycles, geometry, source hashes, legal-exit
filters and cloned-controller route/capacity snapshots for all 11 non-b11 cells.
Production geometry is 507 nodes/690 edges; OWNER_SIGNALS:[] historical geometry
is 505/688. `graph-census.json` maps source/geometry and finds missing connectors
353, 378 and 396. The 7.280109882 m second short store is production e628/ref1256,
OSM 1414688790; production e314 is a different 40.853397369 m edge. The older
“e314/ref628” label is corrected rather than transplanted into production pins.

| Cells | Fresh root attribution | Attempted boundary/repair |
| --- | --- | --- |
| T1/T3 b1 | duplicate Tiên Nga corridors; sinks 218/150 | connected-source normalization; existing terminal filters |
| T1/T3 b22 | node378/e413 lies on e113 without a split | near-vertex insertion and real sub-metre contraction |
| T3 b9 | duplicate alley ladder; sink148 | source/tag/level/connectivity normalization; terminal filter |
| T1/T3 b14 | both short stores, sinks217/487; spur/ring dependencies | extend actual routes; upstream admission at existing lines |
| T1 b10 | ring leader/rollback pair | pending/occupied swept-band admission probe |
| T1/T3 b25 | overlap125/278; e650/node135, opposing e645 and node61 dependencies | shared tail plus upstream band probe |
| T3 b26 | uncontrolled122/123/124, node61/134 | upstream route coverage; later failed safety on internal residents |
| T3 b11 | control only | TRJAMW is REVERTED; no M1 dependency or k credit |

The e645 label is not its physical cause: car585 at s36.799 has stop105.925 m
and no chosen next; its distant “conflict” owner/path does not impose a stopping
speed there. The fresh physical pair is car585/car765, opposing bodies at the
polyline bend. The attempted detector uses intersecting remaining bands; the
unit negative admits opposing traffic that has passed the bend.

The first supplementary T1 shadow batch accidentally loaded T3's cap. Its files
are preserved as `.invalid-tier-setup`; corrected T1 probes set the tier before
imports. The mandatory frozen A0 run was correctly configured. A first detached
red command used the candidate cwd; `.invalid-cwd` retains that non-admitted log.
The admitted detached runs use the actual pinned BASE worktree under OUT/base.
All route/capacity diagnostics operate on clones, without extra simulation RNG.

## Frozen acceptance and A1 data-first result

k counts raw `summary.harness.max` / `maxStationaryAnywhere` strictly below 900 s;
S sums the twelve maxima, including b11. Native maxima/cycle duration earn no k.
GO needs k>=8 and every A0–A7 gate. PARTIAL needs BASE k<k<8, lower S and the SAME
safety/floor/flow/headline/dormancy/data/selector/CPU/GPU gates. No thresholds,
D comparator, episode/flow envelope or safety oracle were relaxed.

A1 repaired endpoint insertions near vertices/quantization boundaries, retained
source/tag/level/direction/branch provenance while normalizing connected
corridors, matched terminal initialization to legal chooseNext profiles before
e.elev assignment, and extended real storage through compound/overlapping
boxes. Route keys distinguish body/kind/rb/lane/direction/box; bounded exhaustion
returns null. Intermediate occupancy remains. exitRoom is byte-identical.

The sealed data-only P replay (`data1-run.log`) completed 12/12, exit 0, before
A2. It clears T1 b22, T3 b22 and T3 b9: k=3/12, S=14,830.15 s, versus BASE
k=0/12, S=19,636.00 s. Residual cycles remain, including the spur, ring,
near-parallel approaches and uncontrolled internals (`data1-residuals.json`).
This is a measured partial probe, not an accepted PARTIAL deliverable.

| P cell | BASE max s | BASE >120 | Data-only max s | Data-only >120 | A2 full P |
| --- | ---: | ---: | ---: | ---: | --- |
| t1-b1 | 1772.80 | 472 | 1756.80 | 461 | not admitted |
| t1-b10 | 1234.20 | 94 | 1762.10 | 145 | not admitted |
| t1-b14 | 1797.15 | 85 | 1792.10 | 77 | not admitted |
| t1-b22 | 1753.40 | 28 | 14.55 | 0 | not admitted |
| t1-b25 | 1145.35 | 40 | 1787.50 | 35 | not admitted |
| t3-b1 | 1753.35 | 1021 | 1589.40 | 358 | not admitted |
| t3-b11 | 1361.85 | 35 | 990.15 | 36 | not admitted |
| t3-b14 | 1799.95 | 226 | 1679.30 | 395 | not admitted |
| t3-b22 | 1789.00 | 40 | 13.95 | 0 | not admitted |
| t3-b25 | 1707.75 | 169 | 1789.90 | 241 | not admitted |
| t3-b26 | 1733.00 | 107 | 1632.65 | 363 | not admitted |
| t3-b9 | 1788.20 | 329 | 21.75 | 0 | not admitted |

The final delivered runtime equals BASE byte for byte, so its source-identity
reference remains k=0/12, S=19,636.00 s. No fresh A2 full-matrix k/S is invented.
The data-only probe's 3/12 is not credited to the reverted delivered tree.

## A2/A3 — narrow attempt and mandatory rejection

One A2 rule was attempted inside limit plus pure helpers: exclude the later
admission when real, pending or swept bands cannot share storage. It holds at
an existing upstream stop, retains committed clearance, reads no new timers
and makes no preactivation state/RNG writes. No recovery, retirement, fade,
teleport, pass, spawn algorithm/density, signal, chooseNext or stepAgent edit.
The old `if(!c)` internal path was not safely solved; no line was invented
inside a conflict zone. That unresolved requirement forbids retention.

The unchanged independent bodyOverlap/sweptOverlap oracle suffix has SHA-256
`93f0910dba9ed4ef1bea0d42d2d4731e521694f9c2eceb628811dff1d442242e`.
It checks every nearby vehicle/walker, with eight subdivisions per 50 ms step,
from t0. No inherited-overlap waiver or dropped zero assertion.

Graph/terminal/route/cache/bounded-search tests fail first by assertions on
BASE, without setup errors/skips/timeouts. Synthetic occupied-prefix, opposing
bend and opposing-past-bend tests pass on A2. The initial b14 500 s diagnostic
saw 4/4 T1 and 6/7 T3 pins reach e660. The formal sub-900 s replay follows all
pins for 18,000 ticks: 4/4 T1 and 7/7 T3 reach mapped e660 ALIVE; last T3 pin
arrives at 699.40 s. Both tiers have zero t0/body/swept overlaps. The earlier
500 s diagnostic remains in evidence; 900 s is the dispatch bound.

The first real-cycle observer counted repeated already-cleared visits; the
corrected observer tracks actual entries, complete target-edge/tail clearance
and ordinary legal alternate exits. Both versions remain. The body/swept oracle
and its zero assertions are unchanged. These real checks still FAIL:

| Real probe | Failed <900 s visits | Body counter | Swept counter | First safety event s |
| --- | ---: | ---: | ---: | ---: |
| T1 b10 | 2 | 6166 | 6176 | 516.10 |
| T1 b25 | 0 | 93 | 95 | 589.40 |
| T3 b25 | 15 | 6 | 9 | 105.40 |
| T3 b26 | 226 | 82729 | 82750 | 3.00 |

The cycle counters are actor-step hits; a vehicle pair can contribute to both
pinned actors. The acceptance value is zero, irrespective of counting duplicates.
At T1 b25 t589.40, bike464 is still on mapped e645 (new e651, dir1, s114.1162)
and overlaps walker213 on e655. At T3 b26 t3.00, bike350/truck441 overlap on
mapped uncontrolled e123 (new e124). The read-only shadow `a2-unsafe-t3-b26.json`
records their spawn/state/control boundary. These internal residents have no
safe existing upstream line for this limit-only rule; changing spawn/admission
coverage outside the carve was not attempted. This corrects the assumption that
upstream checks alone could cover every internal resident.

Final new-test suite, both plain and with preload: **20 tests, 16 pass/4 fail,
zero skips/cancellations/timeouts**. The four real-cycle progress/safety cases
fail. Detached exact BASE: 20 tests, 5 pass/15 assertion failures. Marked output
payloads are identical across candidate plain/preload runs (`a3-results.json`).
Commands enumerate the four traffic_trjamd test files, concurrency=1, 900 s
deadline. All test files self-load the register before dynamic repo imports.
No full repository or wildcard traffic suite was run.

The healthy 900 s repair-negative replay compares 18,000 per-tick state hashes
and RNG counts, contains moving agents and matches a fresh repetition. A direct
actual-BASE/final pair also matches every tick: digest
`40ed1186a3f6d2148b85ad4abee4949c13487753f936bc26b91c9dbf17d6d701`,
RNG `[2515447853,259]`, 7 live agents. This is a synthetic negative, not a
claim of complete city/matrix dormancy or per-cell activation certification.

## A4 — reproducible generated data, no final matrix admission

After all A1 edits and again after A2, the unchanged generator/validator ran
with `--out content/cityx/traffic.json.gz`, then with an absolute OUT repeat.
Each stage matches both compressed and inflated SHA-256. Only traffic.json.gz
was generated inside the checkout; no hand-edited gzip/provenance, mapdata,
CITYX cells or manifest. `generated-files.json` lists commands, inputs, sources,
outputs and stage hashes. No production edit followed the A2 generation except
its required restoration to BASE.

| Stage | Compressed SHA-256 | Inflated SHA-256 |
| --- | --- | --- |
| A1 | 51dbaf4d44a1f110af43dbf7fbadd54a708582b2a4ff0e1199d8748f45a9fd64 | 6bb1df5c8973a3f439e203838d6f61eae46d7fa3862432f9896b9905ab643494 |
| A2 rejected | 1ae45425040a464278f4074a28bcbce40ea3deada858626bd279f1def55b28fc | ee358db651bd85ae3735b1661da0ba31b833ca33c8dd0caf58a9d2466ad12d92 |

A3 failure blocks a final full matrix. No candidate 54+36 floor/flow/headline/D/
DBP/safety/dormant-scalar acceptance is claimed. No retune or second final full
was run. CPU six-pair T1/T3 measurements, real-GPU functional captures and final
diag were not admitted after rejection; none is certified or waived.

## A5 — delivered regression selection

Candidate JSON selection chose FULL because cycle_probe.mjs had 53 attributed
consumers; 685/1766 tests were selected before FULL. The full suite is forbidden.
SELECTOR_FULL_SKIPPED: rejected candidate; no full suite run. Production/features
are restored before the delivered-tree selector. No candidate selector pass is
claimed. The final selection/run below uses the pinned BASE, original selector,
serial/quarantine/semaphore/exclusive behavior and at least a 5400 s timeout to
allow the Mac-wide slot wait. Active execution is capped at 30 min. Waiting for
a slot is not a rejection reason; Darwin quarantines are base/env.

Delivered selection: 38/1762 files, full=false; one unchanged Darwin quarantine
leaves 37 executed files. Original raw result:

`TEST_SELECT pass=616 fail=4 files=37 ms=522166 skip=1`

The Mac-wide slot wait reached 1,200,001 ms and the unchanged selector continued
under its fail-open policy. Active test execution was 522,166 ms, below 30 min.
The Darwin quarantine is tests/fix2fu_watchdog.test.mjs, the known /proc-based
macOS leak; laptop CI reruns it on Linux. The reported skip=1 is separate from
that quarantined file.

The exact two failing files were then replayed from the actual pinned-BASE
worktree, using the same selector main/serial/quarantine/semaphore/exclusive/
runTests implementation, original changed-file quarantine context and shared
preinstalled dependencies. Only the selected file list was fixed in an OUT
wrapper; repository tools and tests were unchanged. BASE result:

`TEST_SELECT pass=46 fail=4 files=2 ms=254746`

All four failure locations, assertions and complete failure bodies match BASE.
`selector-failure-comparison.json` records both raw log hashes and four equal
normalized failure hashes. Normalization covers paths, PIDs, test durations,
ephemeral names/ports and ISO log timestamps immediately before testrun records;
assertion values, job=TRJAMD, wait_ms/held_ms, source findings and stack locations
are unchanged. New selector failures: 0. These four are classified **base/env**:

- tests/pages/build_pages.test.mjs:175: existing source-context findings.
- tests/pages/build_pages.test.mjs:449: the same build refusal returns 1 versus
  expected 2 in the stubbed dry-run authorization test; no real deploy runs.
- tests/tools/tsport_test_select.test.mjs:136: existing job=TRJAMD metadata
  conflicts with its job=- log regex.
- tests/tools/tsport_test_select.test.mjs:157: the same null slot parse TypeError.

These inherited failures do not cause this NO-GO; the candidate's A3 absolute
safety/progress failures do. No forbidden source-text/build tool is edited to
suppress the existing findings. The full suite was never run.

## A7 — export, restoration and scope

`a1-carves.json` / `a2-carves.json` reconstruct BASE exactly outside the allowed
initialization, route and limit/helper regions. Imports, TRJAMW state/queues,
safeToCross, return keys, courtWait clears, log/stats and after-stats regions
are preserved; exitRoom SHA-256 remains
`7ab9d89596bf866cec1039bdf8a33e32b21027705285c1f6ad44c3d46c23cf88`.
All code after buildRoadGraph is unchanged. Runtime has no ID/coordinate/name
whitelist. Reverted TRJAMW provides no M1 credit.

Rejected exports are reviewable without retaining unverified code:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| trjamd-runtime-data.patch | 4716149 | 15e2086fbcd125ea5adccd11a89135c9fbe073217976aa8f0db27774a0e22320 |
| trjamd-tests.tar | 40960 | 8adf5fde4e62e999f3d58401bc93bff189679511f76f0efcb0125f37521bf9bf |
| trjamd-dropped-tests.patch | 26742 | 71f957498a22541024b66caa1b1a2c34ab9938378c485c65d9d1acff1dc30b07 |

`git apply --check` succeeds against the actual pinned BASE worktree. The test
tar contains only seven regular feature files; every dropped test is listed in
`rejected-artifacts.json`. Runtime/data and feature-test removal are separate
commits. `runtime-restoration.json` verifies all four production/data files
byte-identical to pinned BASE:

- `js/roadgraph.js`: `7c699fec58f20a3364df083ed32c5cf875e0a23e6050a07904c076b3e75b8d45`
- `js/traffic.js`: `ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0`
- `js/traffic_control.js`: `5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e`
- `content/cityx/traffic.json.gz`: `b4515e60b82b92f962c58dc79a1664a9f8153dfdaf91de28a84fd4c1edac5e9a`

Final diff is docs/TRJAMD_REPORT.md only, inside WRITE_SET. No incidental census
or pin edits. Activities tabs, Board API v1, fishing/kite split, WLAKERF2F's data
and every disjoint task remain untouched. A future reuse of the rejected patch
must regenerate on composed inputs and rerun pins/tests; MERGE_ADVICE is HOLD.
No process was manually signalled. Long commands use deadlines; selector
90-minute limits account for the explicit host slot rule. Source, observer,
plan and generated manifests remain in OUT. Report mirrors are identical.

## Lesson / next increment

Correct topology and enough final-edge length repair real defects, but are
insufficient to certify a composed traffic change. A queue that clears e660
can still collide farther around the ring. Pending-route bands help local
prevention, yet internal residents/spawns can bypass an upstream line entirely.
Preserve absolute oracles and reject when a safe boundary is outside the carve;
do not turn lower maxima, base-inherited overlap or a synthetic success into
permission to weaken the gate. A follow-up needs explicit ownership of the
internal-resident admission problem and fresh end-to-end safety proof.

Requirement-by-requirement final review: OUT/self_review.md. Any unresolved
required FAIL forbids GO/PARTIAL; this candidate has multiple required FAILs.

TRJAMD_DECIDED: REVERTED
JAM_GATE_8_12: NOT_MET 0/12
MERGE_ADVICE: HOLD absolute-safety-and-cycle-progress

STATUS: NO-GO: A3 real-cycle body/swept safety and progress failed; production/data/tests reverted
