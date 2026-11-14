# TRJAMW — walker / vehicle mutual wait (M1 only)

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
Fresh Windows BASE rep1 is required. Mac base1 was copied for a cross-platform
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

## Progress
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
ended. M1_S remains 20. A3 / A5 / A6 remain unverified. Selector full fallback was not run:
the fixture has 52 attributed consumers. Exported selector reach/mode/stem
functions reproduce all 628 pre-FULL selections. A files manifest expands to
659/1757 full=no, dropping no selected consumer (selector-scope-proof.json).
JAM_GATE_8_12: NOT_MET 0/12
MERGE_ADVICE: HOLD in-progress
NEXT_INCREMENT: unmeasured; cycle/exit/walker/other classification pending.

## TRJAMW (2026-11-14)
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
All headline rows are unchanged. Full detailed gates are being retained.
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

STATUS: NO-GO: in progress
