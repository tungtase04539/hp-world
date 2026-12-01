# TRJAMW — walker / vehicle mutual wait (M1 only)

**NO-GO. M1 runtime and feature tests are reverted.** The final candidate
passes A2 and the episode floor, but fails the T1 stationary-share gate.
Only the Windows QA wrappers and this report remain; traffic jams are not fixed.

Started: 2026-11-13 23:20:07 UTC / 2026-11-14 06:20:07 ICT.
Branch: fix/TRJAMW. BASE: d156b2031efdfe7d00693f38be6599e83f59fa9c.
Evidence: C:/Users/Admin/hp-world-work/jobs-out/TRJAMW.

## A0 / A1
All 15 BASE contracts pass (requires.json). Input, cand2 patch and tests archive
SHA-256 match all three dispatch pins. All 1,770 extracted SHA256SUMS entries pass.
Safe regular archive members validated.
The preserved runtime test fixtures are byte-identical to BASE; the dedicated
walk graph is blob 5261dd0d4918f2f7329ad28e5cb23c43f033b2af with six import
paths adjusted. The shared historical graph remains unchanged.
Fresh Windows BASE rep1 was run. Mac base1 was copied for a cross-platform
check only. The completed laptop envelope is frozen below before candidate admission.
BASE rep1 completed all 66 jobs at T+15. The unchanged cross-platform
comparator has zero changes / gateWorse / DMeanFailures across 54+36 rows.
137/138 envelope units agree; T1 meanSpeed differs by one binary ULP:
laptop 4.289989278645446 vs Mac 4.289989278645445.
The 8.881784197001252e-16 cross-host difference does not widen any gate.
A fresh laptop base2 started at T+16 and completed at T+26; its measured
laptop-only envelope is zero.

## Frozen acceptance definitions
M1_S initially 20, finally 30, only M1. No retirement, cycles, impossible-exit or replanning change.
One permitted literal retune, 20→30, is recorded below. Target k is the count of the twelve P maxima <900 s.
8/12 is required for GO and is never relaxed. GO_PARTIAL requires 1<=k<8,
strictly lower P-maxima sum, every gate below, and A2/A5/A6 acceptance.
Every harness tier (27 bubbles summed) and each minutes/tier/seed headline unit
(three areas summed) episodes >120 s must be <= BASE + laptop envelope.
No BASE bubble <120 s may newly reach 120 s. Tier mean speed must be
>= BASE-envelope; stationary >10 s share <= BASE+envelope. Headline three-seed
mean lock max <=1.10 BASE per area/tier/minutes; unchanged D comparator and
DBP T3 seed3 must pass. Zero-activation cells must have identical raw scalars.
No new frozen-observer event per cell; walker overlap zero; no new kill.
Six interleaved CPU pairs, T1 seed1: median update ms <=+5%.
CPU metric: median of six per-run means, each averaging the three original
traffic_cpu_ab.mjs centres equally (four simulation minutes per centre).
No matrix runs during CPU measurement.
Host test override: test_select.mjs --base noibo --run plus new failing-first
tests; no full repository or wildcard traffic suite.
A6 functional GPU checks may be ENV-BLOCKED; page errors, wrong GPU or
missing gridlock stats fail. A7 carve, write set and merge check required.

## Raw-scalar policy (frozen before candidate matrix)
Compare complete existing simulation payloads after excluding only wallS and
fleet.ms timing. The mandated additive fleet.gridlock telemetry is compared
separately; every zero-activation cell must report exactly {walk:0}. No existing
simulation scalar is dropped. This handles the new required stats key without
treating its presence as a simulation change. evaluate_m1.py records this policy.

## A2 and runner checks
Windows Python 3.10 shim: blocking/nonblocking/unlock checks pass; smoke T1 b11
exit 0 with 360 sidecar samples. A failed URI preload and native Path binding
were fixed within win_run.py; no successful cell was rerun.
Fresh BASE full started at T+6 with four workers. Initial report ecf5d9372.
A2 BASE: 7 tests, 2 pass / 5 fail, no skips or timeouts. Pinned walker fails by
AssertionError at 301.7 s. Dormancy and absent-walker behavior pass. New direct,
fresh-chain and log cases fail by assertion. Tests commit 87d821929.
M1 run is green: 7/7, zero skips/timeouts (a2-m1.log). The unchanged walk
assertion includes the zero swept-pair oracle. Dormancy compares 18,000 hashes
and RNG counts. Runtime 97b1034411c53dc4e8db984ab8e91ad7d4a5cb61 is sealed separately
from tests. After envelope freeze, an unchanged-assertion evidence copy reports
T3 b11 car1110/walker776 peak 90.75 s vs BASE 301.7 s and zero swept overlaps
(a2-walk-evidence.log). This local replay is not a P-bubble matrix result.
A7 exact-inverse proof reconstructs both BASE runtime files byte for byte
after removing only the carve additions (a7-carve-cand1.json).
A3 cand1 full started at T+27 with four workers, after both BASE matrices
ended. Both sealed candidates have now been measured; results are below.
The candidate selector full fallback was not run:
the fixture has 52 attributed consumers. Exported selector reach/mode/stem
functions reproduce all 628 pre-FULL selections. A files manifest expands to
659/1757 full=no, dropping no selected consumer (selector-scope-proof.json).

## TRJAMW (2026-11-14)
M1 clears the pinned walker pair and the 30 s retune repairs the episode floor,
but mean speed and long-episode counts do not certify stopped share. The final
candidate improves those metrics while T1 stationary >10 s share gets worse.
Keep the zero envelope and reject when any required flow gate fails.
Fresh host baseline and exact graph provenance precede acceptance claims.
Windows runner compatibility belongs in the new wrappers; frozen runners stay
read-only. No sub-agents, installs, downloads, paid API, push or deployment.
Playwright was unpacked from the supplied local 1.48.2 archive only. Windows
TEMP/TMP now follow OUT/tmp alongside Python TMPDIR; early BASE headline
temporary modules used inherited Windows TEMP, with no simulation code change.
No completed matrix cell was rerun (runner-temp-note.json).


## A1 laptop envelope freeze — 2026-11-13T23:47:23.415174Z

All 138 laptop-only units have envelope 0. All 66 normalized raw files match.
Both repetitions completed 66/66 jobs with exit 0. The unchanged comparator
has zero changes, zero gateWorse and zero DMeanFailures across 54+36 rows.
The cross-host ULP is excluded. No candidate matrix result precedes this freeze.
Exact 138-unit input: base-envelope.json; SHA-256 3f951b8e3b6a4b1ebc08e36f27d2661d5774f12177bd36d61b68d5f8796619d2.

| Floor / flow unit | BASE rep1 | Envelope |
| --- | ---: | ---: |
| harness/T1/episodes | 963 | 0 |
| harness/T1/meanSpeed | 4.289989278645446 | 0 |
| harness/T1/stoppedShare | 0.1873169606944732 | 0 |
| harness/T3/episodes | 3676 | 0 |
| harness/T3/meanSpeed | 3.808776697862619 | 0 |
| harness/T3/stoppedShare | 0.2656853582892945 | 0 |
| headline/15/T1/s1/episodes | 0 | 0 |
| headline/15/T1/s2/episodes | 0 | 0 |
| headline/15/T1/s3/episodes | 55 | 0 |
| headline/15/T3/s1/episodes | 0 | 0 |
| headline/15/T3/s2/episodes | 0 | 0 |
| headline/15/T3/s3/episodes | 0 | 0 |
| headline/30/T1/s1/episodes | 0 | 0 |
| headline/30/T1/s2/episodes | 0 | 0 |
| headline/30/T1/s3/episodes | 63 | 0 |
| headline/30/T3/s1/episodes | 0 | 0 |
| headline/30/T3/s2/episodes | 0 | 0 |
| headline/30/T3/s3/episodes | 0 | 0 |


## A3 cand1 / single allowed retune
Full candidate 97b103441 (M1_S=20) completed all 66 jobs successfully.
The full tier floor fails: T1 episodes >120 s 963→1007 (+44);
T3 3676→3707 (+31), envelope 0. The unchanged comparator has 16
changed measurements, three gateWorse episode rows, zero DMeanFailures.
All headline rows are unchanged. Full detailed gates are retained.
The successful local walker gate does not override these floor failures.

Exactly one retune is authorized by the measured floor failure:
M1_S 20→30. It changes only that literal; no other mechanism or assertion.
Reason: delay activation to reduce collateral changes in shorter walker waits.
retune.json records the timestamp and measured trigger. A2 is green again: 7/7, no skips/timeouts (a2-m1-30.log). The only
runtime change from cand1 is the M1_S literal. Cand2 is admitted at T+41;
no further retune will be used.


## A3 cand1 complete result

k=1/12. P-maxima sum 19636.00→17858.00 s. 8/12 is NOT MET.
A3 floor and flow FAIL; threshold, dormant raw identity (84 zero-activation
cells), frozen observer safety (all 90 cells), headline mean lock, D comparator
and DBP T3 seed3 PASS. All 36 headline rows are identical to BASE.
T3 b11 full-bubble max 1361.85→141.15 s, episodes >120 s 35→4.

| Flow unit | BASE | M1 20 s | Pass |
| --- | ---: | ---: | --- |
| harness/T1/meanSpeed | 4.289989278645446 | 4.290633171269882 | True |
| harness/T1/stoppedShare | 0.1873169606944732 | 0.18780443874597982 | False |
| harness/T3/meanSpeed | 3.808776697862619 | 3.912329274329608 | True |
| harness/T3/stoppedShare | 0.2656853582892945 | 0.24275379847542003 | True |

## A3 final candidate / decision

Candidate 30 s: f3ce224f1631c18e5bbd0aa9db6346b6954afd30. Full matrix completed
66/66 jobs, workers=4, one matrix at a time. Exactly one literal retune was
used. No M2, cycle recovery, pass, replan bypass, retire, spawn restriction,
ID/coordinate branch, RNG draw, import, routeFor or exitRoom change was added.
A2 at 30 s passes 7/7, zero skips/timeouts; pinned pair peak 158.40 s,
zero swept overlaps. Both A2 runs preserve every original pin/tick/limit.

| Gate | M1 20 s | M1 30 s |
| --- | --- | --- |
| floor | FAIL | PASS |
| flow | FAIL | FAIL |
| threshold | PASS | PASS |
| dormancy | PASS | PASS |
| observerSafety | PASS | PASS |
| headlineMean | PASS | PASS |
| D | PASS | PASS |
| DBP_T3_s3 | PASS | PASS |

Both candidates clear 1/12 P bubbles; 8/12 stays NOT MET.
P-maxima sum BASE 19636.00 s →20 s 17858.00 s →30 s 17789.15 s.
The final floor passes in both tiers (963→855, 3676→3624) and every
minutes/tier/seed headline unit. Nevertheless T1 stationary >10 s share
rises 18.73169606944732%→18.854341391530563%, envelope 0.
GO_PARTIAL requires every A3 gate, so M1 is rejected. No further retune.

| Floor unit | BASE | M1 20 s | M1 30 s |
| --- | ---: | ---: | ---: |
| harness/T1/episodes | 963 | 1007 | 855 |
| harness/T3/episodes | 3676 | 3707 | 3624 |
| headline/15/T1/s1/episodes | 0 | 0 | 0 |
| headline/15/T1/s2/episodes | 0 | 0 | 0 |
| headline/15/T1/s3/episodes | 55 | 55 | 55 |
| headline/15/T3/s1/episodes | 0 | 0 | 0 |
| headline/15/T3/s2/episodes | 0 | 0 | 0 |
| headline/15/T3/s3/episodes | 0 | 0 | 0 |
| headline/30/T1/s1/episodes | 0 | 0 | 0 |
| headline/30/T1/s2/episodes | 0 | 0 | 0 |
| headline/30/T1/s3/episodes | 63 | 63 | 63 |
| headline/30/T3/s1/episodes | 0 | 0 | 0 |
| headline/30/T3/s2/episodes | 0 | 0 | 0 |
| headline/30/T3/s3/episodes | 0 | 0 | 0 |

| Flow unit | BASE | M1 20 s | M1 30 s |
| --- | ---: | ---: | ---: |
| harness/T1/meanSpeed | 4.289989278645 | 4.290633171270 | 4.293652506812 |
| harness/T1/stoppedShare | 0.187316960694 | 0.187804438746 | 0.188543413915 |
| harness/T3/meanSpeed | 3.808776697863 | 3.912329274330 | 3.922818070912 |
| harness/T3/stoppedShare | 0.265685358289 | 0.242753798475 | 0.242463973632 |

### All twelve P bubbles

Each candidate cell shows max seconds / episodes >120 s / walk activations.
Remaining root is the last frozen chain of the worst >=900 s episode,
classified read-only as cycle/exit/walker/other. Full trace IDs/times are in
cand2-gates.json. No runtime coordinate/ID branch uses these diagnoses.

| Cell | BASE max / ep | M1 20 s max / ep / walk | M1 30 s max / ep / walk | Remaining root 30 s |
| --- | ---: | ---: | ---: | --- |
| T1 b1 | 1772.80 / 472 | 1495.20 / 460 / 114 | 1262.10 / 480 / 218 | walker |
| T1 b10 | 1234.20 / 94 | 1234.20 / 94 / 0 | 1234.20 / 94 / 0 | cycle |
| T1 b14 | 1797.15 / 85 | 1797.15 / 85 / 0 | 1797.15 / 85 / 0 | exit |
| T1 b22 | 1753.40 / 28 | 1753.40 / 28 / 0 | 1753.40 / 28 / 0 | cycle |
| T1 b25 | 1145.35 / 40 | 1145.35 / 40 / 0 | 1145.35 / 40 / 0 | cycle |
| T3 b1 | 1753.35 / 1021 | 1473.65 / 1041 / 78 | 1620.55 / 956 / 44 | walker |
| T3 b9 | 1788.20 / 329 | 1788.20 / 371 / 4 | 1788.20 / 371 / 11 | cycle |
| T3 b11 | 1361.85 / 35 | 141.15 / 4 / 34 | 158.50 / 6 / 13 | cleared |
| T3 b14 | 1799.95 / 226 | 1799.95 / 226 / 0 | 1799.95 / 226 / 0 | exit |
| T3 b22 | 1789.00 / 40 | 1789.00 / 40 / 0 | 1789.00 / 40 / 0 | cycle |
| T3 b25 | 1707.75 / 169 | 1707.75 / 169 / 0 | 1707.75 / 169 / 0 | cycle |
| T3 b26 | 1733.00 / 107 | 1733.00 / 107 / 0 | 1733.00 / 107 / 0 | cycle |

Off-P T1 b0 is included in the tier floor. All 54 detailed rows are in
cand1-gates.json and cand2-gates.json. T3 b25 has zero M1 activations in
both runs; its remaining late worst root is a cycle in these traces.

### Headline 36

All 36 rows are unchanged in both candidates, with zero headline activations.
The unchanged D comparator has zero DMeanFailures. Headline mean lock and
DBP T3 seed3 pass; zero-activation raw identity verifies the payloads.

| Min | Tier | Seed | Area | BASE max | 20 s max | 30 s max | >120 ep BASE/20/30 |
| ---: | --- | ---: | --- | ---: | ---: | ---: | ---: |
| 15 | T1 | 1 | Centre | 52.65 | 52.65 | 52.65 | 0/0/0 |
| 15 | T1 | 1 | DBP | 60.05 | 60.05 | 60.05 | 0/0/0 |
| 15 | T1 | 1 | Cau Dat | 60.45 | 60.45 | 60.45 | 0/0/0 |
| 15 | T1 | 2 | Centre | 54.60 | 54.60 | 54.60 | 0/0/0 |
| 15 | T1 | 2 | DBP | 64.10 | 64.10 | 64.10 | 0/0/0 |
| 15 | T1 | 2 | Cau Dat | 58.90 | 58.90 | 58.90 | 0/0/0 |
| 15 | T1 | 3 | Centre | 807.20 | 807.20 | 807.20 | 55/55/55 |
| 15 | T1 | 3 | DBP | 62.50 | 62.50 | 62.50 | 0/0/0 |
| 15 | T1 | 3 | Cau Dat | 59.70 | 59.70 | 59.70 | 0/0/0 |
| 15 | T3 | 1 | Centre | 58.20 | 58.20 | 58.20 | 0/0/0 |
| 15 | T3 | 1 | DBP | 61.30 | 61.30 | 61.30 | 0/0/0 |
| 15 | T3 | 1 | Cau Dat | 70.50 | 70.50 | 70.50 | 0/0/0 |
| 15 | T3 | 2 | Centre | 61.95 | 61.95 | 61.95 | 0/0/0 |
| 15 | T3 | 2 | DBP | 65.40 | 65.40 | 65.40 | 0/0/0 |
| 15 | T3 | 2 | Cau Dat | 71.15 | 71.15 | 71.15 | 0/0/0 |
| 15 | T3 | 3 | Centre | 56.85 | 56.85 | 56.85 | 0/0/0 |
| 15 | T3 | 3 | DBP | 64.10 | 64.10 | 64.10 | 0/0/0 |
| 15 | T3 | 3 | Cau Dat | 96.15 | 96.15 | 96.15 | 0/0/0 |
| 30 | T1 | 1 | Centre | 52.65 | 52.65 | 52.65 | 0/0/0 |
| 30 | T1 | 1 | DBP | 61.40 | 61.40 | 61.40 | 0/0/0 |
| 30 | T1 | 1 | Cau Dat | 64.25 | 64.25 | 64.25 | 0/0/0 |
| 30 | T1 | 2 | Centre | 56.20 | 56.20 | 56.20 | 0/0/0 |
| 30 | T1 | 2 | DBP | 64.10 | 64.10 | 64.10 | 0/0/0 |
| 30 | T1 | 2 | Cau Dat | 58.90 | 58.90 | 58.90 | 0/0/0 |
| 30 | T1 | 3 | Centre | 1707.20 | 1707.20 | 1707.20 | 63/63/63 |
| 30 | T1 | 3 | DBP | 62.50 | 62.50 | 62.50 | 0/0/0 |
| 30 | T1 | 3 | Cau Dat | 64.60 | 64.60 | 64.60 | 0/0/0 |
| 30 | T3 | 1 | Centre | 59.70 | 59.70 | 59.70 | 0/0/0 |
| 30 | T3 | 1 | DBP | 61.30 | 61.30 | 61.30 | 0/0/0 |
| 30 | T3 | 1 | Cau Dat | 115.60 | 115.60 | 115.60 | 0/0/0 |
| 30 | T3 | 2 | Centre | 61.95 | 61.95 | 61.95 | 0/0/0 |
| 30 | T3 | 2 | DBP | 65.40 | 65.40 | 65.40 | 0/0/0 |
| 30 | T3 | 2 | Cau Dat | 71.15 | 71.15 | 71.15 | 0/0/0 |
| 30 | T3 | 3 | Centre | 58.60 | 58.60 | 58.60 | 0/0/0 |
| 30 | T3 | 3 | DBP | 65.85 | 65.85 | 65.85 | 0/0/0 |
| 30 | T3 | 3 | Cau Dat | 96.15 | 96.15 | 96.15 | 0/0/0 |

### Dormancy and safety

Zero-activation cells: 20 s 84, 30 s 84; all pass exact raw identity.
All 90 frozen observer cells have zero new safety counts. No BASE bubble
<120 s newly reaches >=120 s. Pinned walker swept overlaps are zero for
both candidates. Added runtime assigns no kill/retire/fade; changed normal
recovery counts after activation are not a new retirement mechanism.

## A5 / A6 delivered tree and limits

Runtime was restored at T+58 (f0e92d960), feature tests removed (ea3c355ab).
Candidate full-selector fallback was never executed. The final delivered
diff selects 48/1754 files, full=no, using original pinned BASE d156b2031.
noibo advanced during the job; moving-noibo.json records why the original
BASE SHA is used for selector/failure comparisons. The 5400 s selector run
with concurrency 2 completed. Raw line (not rewritten to imply green):

TEST_SELECT pass=531 fail=98 files=48 ms=624058 skip=30

All 95 distinct final failing names reproduce on pinned BASE at the same
test locations, with identical normalized primary errors. This compares
primary assertions/errors, not every full diagnostic payload. Normalization
only removes worktree/temp paths, Node/proc PIDs, loopback ports and random
owned-fixture run IDs (selector-failure-comparison.json).
The 98 raw failure events include nested/duplicate events. No new delivered
failure was found. BASE exact-file replays (13 files, then 7; a fixture-reported
failure was replayed through host.test.mjs and nx158_pid.test.mjs) report:

TEST_SELECT pass=102 fail=59 files=13 ms=174020 skip=10
TEST_SELECT pass=74 fail=39 files=7 ms=215024

No full repository suite was run. Missing esbuild/sharp and Windows symlink
EPERM are ENV-INHERITED; no installation was attempted. Other inherited cases
include release/source boundaries, missing historical refs and Windows path
handling. Existing native-browser/Mac-only skips are not new feature skips.
All new M1 tests had zero skips/timeouts before their removal.

CPU and A6 candidate certification were not admitted after A3 flow FAIL.
No paired GPU shots, page tier/GPU, CPU ratio or final diag pass is claimed.
Prepared scripts/local Playwright are not measurement evidence. The failed
flow gate already prohibits GO/GO_PARTIAL.

## A7 restoration / exports / merge

Runtime restored byte for byte to BASE (runtime-restoration.json):

- traffic.js: ed9f3721d72cc9392c623c6d5ca54a4331a43435fb9df9cd8c4cc9a6e59ffcb0
- traffic_control.js: 5c62820f7faa0741327e415c8e445edd7271ecf813e9e52b4d14b0b6d4247f0e

Feature tests/fixtures are off HEAD. Rejected artifacts under OUT:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| m1-runtime.patch | 6316 | b49fdfd4d87499d04aa36c4928b679e7bd5e95e461eeabc29c06bd62e0a8b510 |
| m1-tests.tar | 163840 | 26a17d6e340140e290418cf6ee1e47a0d80c77d5e799adca87a92da31a51f389 |

Candidate carve proof reconstructs BASE by exact inverse of only allowed
additions; retune-runtime.diff is literal-only. createJunctionControl and
original return keys remain. GRIDLOCK is absent after rejection.
Candidate merge-tree against fix/TRJAME exits 0, tree
e189e6815315ed392c97600f8ad5210bf94b5eb7 (merge-tree-candidate.txt).
Final diff is exactly docs/TRJAMW_REPORT.md and tools/qa/trjam/win_{run,fcntl}.py;
changed plus untracked is a WRITE_SET subset. All other tracked source,
including both runtime files, equals original BASE. The final merge-tree check
against fix/TRJAME is clean (merge-tree-final.txt).
The own detached BASE worktree was clean and removed only after no process
used its cwd (base-worktree-cleanup.json). No foreign process was stopped.

The I1e /proc-based timeout fixture failed on Windows, then left interval
processes alive. Two final-tree fixture processes were stopped only after
live ancestry to this selector, start identity, exact source and cwd checks
(selector-owned-fixture-stop.json). One BASE orphan was verified by exclusive
BASE cwd, exact fixture source, replay start window and the same unique task
output handle, then stopped (base-residual-stop.json). Raw failures remain.

Disk was 18.7 GB free at setup, satisfying the 15 GB gate. During regression
replays C: fell to about 1 GB. A bounded audit found only about 214 MB of this
job's evidence through depth four. No new matrices were started. Own BASE
cleanup recovered space; C: was still below 15 GB immediately afterward.
At the final check, host free space recovered to 48.68 GB. The mid-run
NO-GO: disk condition is retained in the audit; no other job's files were removed.
The independent A3 flow failure remains the final rejection reason.
No push/deploy/install/download/paid API/sub-agent. Report mirrors match.
Final requirement-by-requirement self-review: OUT/self_review.md.


## A5 inherited failure inventory

| Reported file | Distinct final failing names reproduced on BASE |
| --- | ---: |
| tests/a1_release_guard.test.mjs | 1 |
| tests/gfx_gbdc_decal_gen.test.mjs | 1 |
| tests/gfx_ktx2.test.mjs | 1 |
| tests/gfx_x0es2_publication.test.mjs | 1 |
| tests/gfx_x0es3_repairs.test.mjs | 1 |
| tests/gfx_xb10ardy_street.test.mjs | 10 |
| tests/net/nx79_road_scope_lifetime.test.mjs | 1 |
| tests/pages/build_pages.test.mjs | 12 |
| tests/pages/rel2_release_blockers.test.mjs | 8 |
| tests/pages/rg3_gate_precision.test.mjs | 15 |
| tests/pages/rg4e_ui_text.test.mjs | 1 |
| tests/v2/g3a_isolation.test.mjs | 1 |
| tests/v2/g3c_isolation.test.mjs | 1 |
| tests/v2/i1e_activation.test.mjs | 6 |
| tests/v2/nx21_port_isolation.test.mjs | 27 |
| tests/v2/nx47_layout_provenance.test.mjs | 2 |
| tests/v2/nx48_asset_manifest.test.mjs | 3 |
| tests/voice_qa/contracts.test.mjs | 2 |
| tests/voice_qa/fixtures/nx158/lifetime.mjs | 1 |

The fixture-reported lifetime.mjs case is owned by voice_qa/host.test.mjs;
its original callback and full owning test file ran on BASE. Evidence retains
every raw failure and the exact file mapping.

## Input archive pins

| Input | SHA-256 |
| --- | --- |
| TRJAM-in.tar | 91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2 |
| cand2-a2-runtime.patch | 6df430b0eb51eab16c4680539726b9db73136e20401ddc69558cbe8dfc6c8d0d |
| cand2-a2-tests.tar | 7c8ea3213d7e43b36bc84f769b3d41b4593acdc3f17a05031c681cbd49ebd2fe |

JAM_GATE_8_12: NOT_MET 1/12
TRJAMW_DECIDED: REVERTED
MERGE_ADVICE: HOLD T1-stationary-share-regression
NEXT_INCREMENT: walker T1 b1/T3 b1; exit T1 b14/T3 b14; cycle T1 b10/b22/b25 and T3 b9/b22/b25/b26.

STATUS: NO-GO: T1 stationary >10 s share 18.731696%→18.854341%; M1 runtime and feature tests reverted
