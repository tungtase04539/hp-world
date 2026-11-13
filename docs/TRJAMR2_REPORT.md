# TRJAMR2 — physical deadlock recovery

Started: 2026-11-13 21:45:40 UTC / 2026-11-14 04:45:40 ICT.
Branch: `mac/TRJAMR2`. Pinned BASE: `c2d31cf8834ab5a4968418cea567ad20e76c239b`.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TRJAMR2`.

## A0 / A1 — verified inputs and BASE reuse

All 19 BASE contract checks pass (`requires.json`). Read CLAUDE.md, relevant
KNOWLEDGE traffic/§8e/TRJAM lessons, docs/TRJAM{,R}_REPORT.md, attached
APPROACH_CD12R §1–3 and REJECTED.md. KNOWLEDGE and prior reports remain read-only.
Archive members were listed and checked as regular files/directories with no
links or traversal, then extracted locally. Python 3.9 extraction uses the
validated members (no unsupported filter argument).

Verified SHA-256:
- TRJAM-in.tar: `91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2`.
- cand2-a2-runtime.patch: `6df430b0eb51eab16c4680539726b9db73136e20401ddc69558cbe8dfc6c8d0d`.
- cand2-a2-tests.tar: `7c8ea3213d7e43b36bc84f769b3d41b4593acdc3f17a05031c681cbd49ebd2fe`.

`git apply --check` passed before applying cand2. Both BASE traffic SHA-256s
and every runner in base-runner-manifest.json match (`base-reuse-check.json`);
attached X/ev/base1 is admitted as BASE rep1. Attached base1==base2, all 138
metric-unit envelopes are zero; no fresh BASE matrix is necessary.

## A3a — frozen envelope, cap and A4 gates

This freeze precedes every A3/A4 candidate bubble number. Full exact envelope
copied to `base-envelope.json`. Median road spawn+despawn churn = 673.5;
RETIRE_CAP_10MIN = clamp(floor(0.02×673.5),1,2) = **2**.

Binding gates: >=8/12 P bubbles <900 s; no BASE max <120 s newly >=120 s;
every harness tier (27 summed) and every minutes×tier×seed headline unit
(three areas summed) episodes >120 s <=BASE+envelope. Every floor unit must pass.
Mean road speed per tier >=BASE−env and stationary >10 s share <=BASE+env.
Headline three-seed mean lock max <=1.10×BASE per area×tier×duration;
unchanged analyze.py D comparator passes; ĐBP T3 seed3 no worse.
Every cell <=2 in-view retires per rolling 600 s; zero headline retires;
report in/out-of-view and normal/deadlock totals against cand1 40/124.
Zero-activation cells must be raw-scalar identical. Frozen observer: zero new
safety events per cell; walker overlap zero. CPU six interleaved T1 seed1 pairs:
median update ms <=+5%. Traffic suite and scoped selector: no new failure.
A6 is functional GPU evidence only, serial gpulock, BASE/final T1+T3, Opera and
three worst P bubbles, 90 s dwell, actual tier/GPU, final diag.
No test limits, body guards, density, signals, graph or spawning may be weakened.

## Frozen floor and flow

| Unit | BASE | Envelope |
| --- | ---: | ---: |
| harness/T1/episodes | 963 | 0 |
| harness/T1/meanSpeed | 4.289989278645445 | 0.0 |
| harness/T1/stoppedShare | 0.1873169606944732 | 0.0 |
| harness/T3/episodes | 3676 | 0 |
| harness/T3/meanSpeed | 3.808776697862619 | 0.0 |
| harness/T3/stoppedShare | 0.2656853582892945 | 0.0 |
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

## A2 — first gate

The three unmodified feature assertions fail on exact BASE (0/3 pass, no skips
or timeouts): cycle 507.6 s, walker 301.7 s, e411 bikes remain stuck.
Evidence: `a2-red-base.log`. Conforming attempt 1 adds only G3a/G4d to cand2.
The committed cycle retains player pose, tick-4000 pin, 12000 ticks and <300 s.
The e411 case is no-alternate retirement; it is not evidence of a found route.
Remaining policy/oracle/dormancy checks and candidate gates are in progress.


## A2 decision — candidate rejected, runtime restored

Runtime snapshot `7298bba77`, feature tests `0ee516d73`; restore `1d2380be0`,
feature-test removal `9467c769c`. Two attempts, no constants retune. Attempt 2
restricts the repeated retirement-floor check to G4d, preserving ordinary G4.

| Pinned member | BASE peak stationary s | Candidate peak s |
| --- | ---: | ---: |
| car444 | 507.3 | 210.9 |
| car468 | 507.6 | 213.5 |

Set forms t=213.25. No pass, ineffective pass or replan for this pair. Deadlock
selection t=303.55 chooses car444; 1.5 s monotonic fade starts t=303.60 and kills
at t=305.10. One retire clears the pair. Evidence: pinned-candidate.json and
cycle-trace-cand3.json. The original <300 assertion passes unchanged.

A2 is still **FAIL**: T1 b14's earlier physical pair187/214 retires187 at244.20,
using one visible slot; bike199 retires305.10 using the second. Bike191 remains
on e411 at500 s. The cap is 2 and was not bypassed. This is still a no-alternate
retirement case, not a found route. The literal zero swept-body-overlap gate
also fails for the committed pair: 2101 positive 50 ms intervals, already
present at pin200.05 (BASE has7999 positive intervals). BASE inheritance does
not make the required absolute-zero gate pass.

Attempt2 preload:12 tests,10 pass,2 fail; plain:14 tests,12 pass,2 fail (the two
additional passes are the subsequently added read-only QA tests). No skips or
timeouts. Seven policy cases pass: frozen constants; both G3a blocker links;
0.5 m pass effectiveness; G4d complete live cycle/90 s persistence/200 s floor;
M2/partial/replan/pass exclusions with ordinary300 floor; moving/non-walker M1
negatives and yielder retirement exclusion; once/cap/in-view=false policy.
900 s dormancy passes all18000 per-tick state hashes and RNG counts.
Walker regression passes; its swept pair oracle is zero. Exit assertion fails
before its final zero-overlap assertion, so that complete oracle is not claimed.
Complete safety/fade certification is unresolved after the failing cycle oracle.

`cand3-runtime.patch`: SHA-256
`b901dc161d3dc349c85efdc58da1864e1b9df02b43c52df60640931e27bdc9cd` (32036 bytes).
`cand3-tests.tar`: SHA-256
`78a5c295432a018d654a90b3c0bdc20c5a6c8bdd0c05f7e3e82dd258db6100ed` (174080 bytes).
Runtime restoration hashes match exact pinned BASE. Feature tests leave HEAD
with the rejected runtime and are preserved in that archive.

A3/A4 were not admitted; no candidate bubble matrix number, CPU pair, GPU
capture or acceptance claim follows. A6 requires A3 pass and was not run.
Full repository suite was never run. Delivered-tree A5 regression checks and
final scope/self-review are in progress. Retained read-only sidecar tests fail
by AssertionError on BASE and pass both plain and preload; no skip or timeout.

STATUS: NO-GO: in progress; A2 rejected and runtime restored
