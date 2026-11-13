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

STATUS: NO-GO: in progress
