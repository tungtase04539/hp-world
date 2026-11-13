# TRJAMR — narrow gridlock resolver

BASE: `370a0e7dafae78ea84b3f230ee15e2dc500afc2e` (HEAD before edits).
Branch: `mac/TRJAMR`. Started 2026-11-13 20:26:10 UTC / 2026-11-14 03:26:10 ICT.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/TRJAMR`.

## A0: inputs and scope

Read CLAUDE.md, relevant traffic and §8e KNOWLEDGE.md, docs/TRJAM_REPORT.md,
attached ref/APPROACH_CD12R.md §1–3 and ref/REJECTED.md. All 18 BASE contracts pass
(requires.json). Archive SHA-256 91a010d1bd8ca2c486007ee82de7faf485a89cc9c03864b2b960c71a68e7cad2;
1,870 safe regular/directory entries and all 1,770 SHA256SUMS rows verified.
Attached cand1 patch/test hashes match docs/TRJAM_REPORT.md:
6b74a8e2c4fc03384a8e685cfe5c84d8ac29a65199f9003e8c06af185376d2fd /
3d44687c2cf7ddabf6d8d33287987087ed404823cf69ddc2bec504d10448bef3.

## A1 and A3a: BASE envelope and freeze

The attached BASE source manifest matches traffic files but has no runner hashes.
It is contextual evidence only. Fresh repetitions base1 and base2 use the pinned
BASE and identical runners; source/runner manifests and logs are retained.
base2 started before T+5, sidecar on. Combined workers: three (2+1).
Envelope per metric unit = absolute difference between repetitions. The churn
observer counts road-agent spawns plus despawns in fixed 600 s bins, including
initial fill in the first bin, without writing traffic state or consuming RNG.
Cap/envelope freeze pending BASE completion; no candidate measurements yet.

## Frozen A4 gates (before candidate measurements)

- Jam: at least 8/12 P bubbles <900 s; no BASE max <120 s newly >=120 s.
- Floor: every harness tier (27 bubbles summed) and every headline
  minutes×tier×seed (three areas summed) episodes >120 s <=BASE+envelope.
- Flow: tier mean road speed >=BASE-envelope; stationary >10 s share <=BASE+envelope.
- Headline: area×tier×duration three-seed mean lock max <=1.10×BASE;
  unchanged analyze.py compare D comparator passes; ĐBP T3 seed3 not worse.
- Retirement: each cell at most the frozen cap of in-view retires per rolling
  600 s; zero headline retires; totals split by tier/in-view/out-of-view.
- Dormancy: zero-activation cells raw-scalar identical to fresh BASE rep1.
- Safety: zero new frozen-observer events per cell; walker overlap zero.
- CPU: six interleaved T1 seed1 pairs, median update ms <=BASE+5%.
- A2 new tests red by assertion on BASE, green both plain/preloaded Node;
  traffic suite and scoped selector, no new failures. Full suite forbidden.
- A6 only after passing A3: serial real GPU through one gpulock lease;
  BASE/final T1/T3, four sites and 90 s dwell, screenshots and tier/GPU/stats.

## Design

Only M1 walker yield, M2 impossible-exit stop-line capacity replan, M3 aged cycles
and capped once-per-set G4 retirement are authorized. No gridHold, chain
activation, spawn/fill/density/signals/placement changes. No candidate yet.

## Progress

A0 PASS. A1 running. A2–A7 pending. No installs/downloads, paid API, sub-agents,
push, deploy, release or shared-process cleanup performed.

## TRJAMR (2026-11-14)

Use two measured BASE repetitions with the same runner closure before freezing
an envelope; a traffic-only historical manifest cannot certify runner identity.

STATUS: NO-GO: in progress
