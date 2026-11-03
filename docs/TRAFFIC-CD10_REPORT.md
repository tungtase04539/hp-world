# TRAFFIC-CD10 report

Generated 2026-11-01T16:01:00.171355+00:00 by `tools/qa/cd10/report.py candidate-a`. Final composition.

STATUS: NO-GO: fewer than two Priority 0 defects fixed

Measured source: `candidate-a`, selected at `47634ed9d4b4ae42f8e0c3d6533df700c6eb7810`. Completed headline cells: 36/36; harness cells: 54/54. No worsening is excused as noise. CD9 is the floor; CD8 and live are reported independently.

## Baseline reproduction

| Replay file | All deterministic observations equal |
| --- | --- |
| matrix-15/t1-s1.json.gz | True |
| matrix-15/t1-s1.diag.json.gz | True |
| harness/t1-b13.json.gz | True |
| harness/t3-b25.json.gz | True |

Excluded fields are only source provenance and measured wall/CPU timings: revision, root, source, sourceHashes, wallS, results[].fleet.ms. The current imported input is 74a33a72. A separate CD9 source copy matches every attached JavaScript hash except the documented host stop-bar roadnet.js change. The attached CD9 matrix is used after exact reproduction.

## Continuation provenance

This continuation received a flattened root commit, without the previous host commit objects or raw CD10 evidence. The historical draft is retained separately in evidence/continuation/inherited-report.md; its rejected attempts are recorded in KNOWLEDGE.md. All acceptance numbers below come from fresh raw outputs in this container. Earlier rejected work was not reapplied, except the explicitly requested three-seed authored-T remeasurement.

| Earlier piece | Historical commit | Historical disposition | Historical revert |
| --- | --- | --- | --- |
| P0-1 long window | c8a9d8e | reverted | 4c7127a |
| P0-2 route margin | 770d5d7 | reverted | 9e56f9f |
| P0-2 safe positional release | e9559ad | reverted | 03e8ffd |
| P0-3 physical exit | 4d80857 | reverted | cc70f9c |
| P0-4 walker replan | 3860c13 | reverted | 95df0a1 |
| P0-1 return only | 7f6607f | reverted | e753fbc |
| P0-1 physical mouth width | c6fe025 | rejected in later inherited KNOWLEDGE entry | original object unavailable |
| P0-3 physical mouth clearance | 809b22a | rejected in inherited KNOWLEDGE entry | original object unavailable |
| P0-3 connector fixture correction | c1c8121 | withdrawn with rejected runtime | original object unavailable |

These historical rows document the interrupted run only. Its raw A/B files were not imported, so their numbers are not promoted into this continuation’s acceptance. The archived draft preserves the original claims for host-side comparison.

## Piece ledger

| Piece | Commit | Disposition | Revert | Headline/harness | Hard worsening observations | Failed D means | Evidence and scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P0-5 drawn vehicle pose (inherited) | cdefbf7 (host; imported in 74a33a7) | kept |  | 0/0 | 0 | 0 | Fresh three-seed motion has zero exact/material drawn reversals and all3600 simulation hashes equal. Four/eight quiet TIER1/2 CPU pairs pass the pooled gate; per-area overages retained. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| Stopped walker idle animation (inherited) | 74a33a7 (imported) | kept |  |  |  |  | Presentation only; does not fix P0-1 crossing freeze. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| P0-2 rim-only positional release (inherited pending) | f838202 (host; imported in 74a33a7) | reverted | 121226d29ba9eb51ba4c53e2be3483fdf7f17563 | 6/3 | 3 | 0 | T1 b25 max and episodes regress. Original commit is absent, so this box records a scoped removal commit instead of reverting the entire imported repository. (1, 25) max 1209.10→1563.65; (1, 25) episodes 29→36; (3, 25) max 1705.95→1751 |
| P0-4 independent corner timeout | 3860c13 (historical; isolated source reconstruction) | rejected probe |  | 6/0 | 2 | 0 | Continued the pending isolated probe. Centre T1 seed1 max40.10→40.45 s is a hard rejection; no three-seed D verdict needed. Per-crossing queue evidence is retained. (15, 1, 1, 0) lock.max 40.10→40.45; (15, 3, 3, 0) lock.max 45.80→46 |
| P0-1 infeasible-only turnback | d95f6f61099212326643cc2339a4086739647dab | reverted | 71c2c3f247be8e879373bf35f1a3e4c77fe91811 | 6/0 | 1 | 0 | No margin/window/start change; only permanently unsatisfiable single-phase demand times out. (15, 3, 3, 0) lock.max 45.80→46.40 |
| M1 local member stop | b64b47240e83a2f850e972c79f02ff65451a6442 | reverted | afd7ab9 | 6/4 | 8 | 0 | Ref42 and equivalent unpainted compound-member arms; width tests select stable refs. (3, 21) max 90.75→1400.70; (3, 21) episodes 0→106; (3, 25) max 1705.95→1784.05; (3, 25) episodes 185→252; (15, 1, 1, 0) lock.max 40.10→41.65; (15, 3, 3, 2) lock.max 74.50→145; (15, 3, 3, 2) lock.episodes 0→17; (15, 3, 3, 2) lock.cycleSamples 0→6562 |
| M2 short court timeout and clock reset | 42430085ed3ea49bf6c06ec342974a567036ee18 | reverted | 69dc8b8 | 6/2 | 1 | 0 | 25s on unsignalised courts only; isolated on the P0-5 source. (3, 13) max 69.15→81.75 |
| M3 consume prepared signal graph | fb781929f33657d833ce72df46749088bd2f0847 | kept |  | 0/0 | 0 | 0 | One-time exact-road/radius graph/controller handoff; byte-identical display hash and simulation hashes required. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| M1 ref42-only authored stop | source snapshot m01-ref42 | rejected probe |  | 6/0 | 1 | 0 | Single requested approach raises Centre T1s1 max40.1→41.35. (15, 1, 1, 0) lock.max 40.10→41.35 |
| M2 edge wait-clock reset only | ff1774ae37bbfc5f7000b74112e5be1eef532beb | kept |  | 6/2 | 0 | 0 | Clock reset only: both b13 cells exactly unchanged. One new test fails on CD9;4focused tests pass. Full final retention passes. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| M2 thirty-second court deadline | source snapshot m02-court30 | rejected probe |  | 0/2 | 2 | 0 | T1b13 max49.35→59.15 and T3b13 max69.15→71.75. (1, 13) max 49.35→59.15; (3, 13) max 69.15→71.75 |
| Authored dangling T three-seed retry | source snapshot target-authored-t | rejected probe |  | 12/6 | 5 | 3 | Three-seed Cầu Đất D4 mean15.7349→17.5003 plus hard headline regressions. b22 improvements cannot waive failures. (3, 10) episodes 29→30; (15, 1, 2, 2) lock.max 60.55→68.55; (15, 1, 3, 2) lock.max 58.55→64.20; (15, 3, 3, 0) lock.max 45.80→53.40; (15, 3, 3, 2) lock.max 74.50→75.80 |
| P0-4 independent pavement routing | source snapshot p04-pavement | rejected probe |  | 6/0 | 1 | 0 | Centre T1s1 max40.1→45.9; independent pavement choices and90s corner return fail retention. (15, 1, 1, 0) lock.max 40.10→45.90 |
| P0-3 vehicle-only physical exit selection | source snapshot p03-split | rejected probe |  | 6/0 | 2 | 0 | Physical-exit-only queries raise Centre T3s3 max45.8→55.35 and Cầu Đất74.5→77.85. (15, 3, 3, 0) lock.max 45.80→55.35; (15, 3, 3, 2) lock.max 74.50→77.85 |
| P0-5 shared presentation basis | source snapshot p05-cache | superseded arithmetic probe |  | 0/0 | 0 | 0 | Exact sin/cos reuse; new motion counts and final quiet CPU required. Superseded by signed-zero-safe p05-exact before product adoption. |
| P0-3 audited exit selection scope | source snapshot p03-scoped | rejected probe |  | 6/0 | 2 | 0 | Preserving unchanged owner timing still raises the same two headline maxima. (15, 3, 3, 0) lock.max 45.80→55.35; (15, 3, 3, 2) lock.max 74.50→77.85 |
| P0-5 held fixed-point cache, approximate progress | source snapshot p05-still | rejected arithmetic probe |  | 0/0 | 0 | 0 | Sub-epsilon progress test fails at sample1010; pose.s is not updated. No product change retained. |
| P0-5 exact held fixed-point cache | source snapshot p05-still-exact | superseded arithmetic probe |  | 0/0 | 0 | 0 | Reuses identical basis; fast return requires identical progress/ref and world position after two converged draw frames. Full motion/hash and final CPU remain required. Superseded by signed-zero-safe p05-exact before product adoption. |
| P0-2 root margin plus departed-body release | source snapshot p02-root-body | rejected probe |  | 6/4 | 4 | 0 | Margin+body release matches rejected margin-only flow: T1b25 max1767.05/37episodes; T3b25 max1794.2/245episodes. Legacy rim-owner fixture conflicts with the now-extended legitimate route; candidate is rejected regardless. (1, 25) max 1209.10→1767.05; (1, 25) episodes 29→37; (3, 25) max 1705.95→1794.20; (3, 25) episodes 185→245 |
| P0-5 exact presentation calculation reuse | 13e6d54c469ab2480327faff619b617af8e988aa | kept |  | 0/0 | 0 | 0 | 22,020exact pose samples and three120s motion replays equal prior filter output, including all3600simulation hashes. Final selected-source CPU passes. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| M5 confirmed one-way lane dividers | a0132121a3e5a8831fba4436e9ae9de25de860ab | kept |  | 0/0 | 0 | 0 | 15signal entries corrected; control/pole hashes and triangles equal;223CITYX extension meshes byte-identical;10focused tests pass with3base failures. Final sampled simulation hashes match CD9. Final composition retains every CD9 headline/harness observation, passes the declared CPU cohort and adds no whole-suite failure. |
| b9 overlapping bidirectional strips | source snapshot target-overlap | rejected probe |  | 6/4 | 2 | 0 | Focused geometry test passes and fails on CD9, but T3b0 max155.15→1721.15 and T3b9 episodes300→327. Physical topology normalization does not pass retention. (3, 0) max 155.15→1721.15; (3, 9) episodes 300→327 |
| P0-1 infeasible request withdrawal during walk phase | source snapshot p01-window-return | rejected probe |  | 6/2 | 3 | 0 | Bounded single-phase turnback and occupied-crossing tests pass; T1b25 max1209.10→1603.55 and episodes29→35. Timing withdrawal during walk phase still fails retention. (1, 25) max 1209.10→1603.55; (1, 25) episodes 29→35; (15, 3, 3, 0) lock.max 45.80→47 |

Every probe is compared against CD9. D-only single-seed results are filters, never final verdicts. Per-seed probe deltas and three-seed means follow. A physical repair may pass its focused regression and still be reverted for a measured retention failure.

### P0-2 rim-only positional release (inherited pending): stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 25] | max | 1209.10 | 1563.65 | True |
| harness | [1, 25] | episodes | 29 | 36 | True |
| harness | [3, 25] | max | 1705.95 | 1751 | True |
| harness | [3, 25] | episodes | 185 | 177 | False |

### P0-4 independent corner timeout: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 40.45 | True |
| headline | [15, 1, 1, 1] | lock.max | 64.95 | 62.95 | False |
| headline | [15, 1, 1, 2] | lock.max | 71.20 | 61.65 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 46 | True |
| headline | [15, 3, 3, 1] | lock.max | 148.70 | 64.15 | False |
| headline | [15, 3, 3, 1] | lock.episodes | 16 | 0 | False |
| headline | [15, 3, 3, 1] | lock.cycleSamples | 3053 | 0 | False |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 65.90 | False |

### P0-4 independent corner timeout: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D4 | 9.06 | 9.50 | True |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 15.50 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 30.30 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 54.10 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 739 | False |
| [15, 1, 1, 1] | D.D2 | 3 | 2 | False |
| [15, 1, 1, 1] | D.D3s | 8.90 | 5.40 | False |
| [15, 1, 1, 1] | D.D4 | 7.76 | 7.87 | True |
| [15, 1, 1, 1] | D.D5mean | 21.20 | 21.10 | False |
| [15, 1, 1, 1] | D.D5max | 64 | 64.60 | True |
| [15, 1, 1, 1] | D.D6 | 921 | 922 | False |
| [15, 1, 1, 2] | D.D3 | 0 | 1 | True |
| [15, 1, 1, 2] | D.D3s | 75.50 | 102.50 | True |
| [15, 1, 1, 2] | D.D4 | 14.22 | 15.96 | True |
| [15, 1, 1, 2] | D.D5mean | 24.90 | 22.80 | False |
| [15, 1, 1, 2] | D.D5p90 | 49.60 | 42.90 | False |
| [15, 1, 1, 2] | D.D5max | 135.50 | 96.70 | False |
| [15, 1, 1, 2] | D.D6 | 706 | 739 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 3.10 | False |
| [15, 3, 3, 0] | D.D4 | 9.73 | 8.28 | False |
| [15, 3, 3, 0] | D.D5mean | 17 | 17.90 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 32.30 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 59.90 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1074 | True |
| [15, 3, 3, 1] | D.D2 | 36 | 2 | False |
| [15, 3, 3, 1] | D.D3 | 59 | 0 | False |
| [15, 3, 3, 1] | D.D3s | 2009.90 | 29.20 | False |
| [15, 3, 3, 1] | D.D4 | 12.11 | 10.03 | False |
| [15, 3, 3, 1] | D.D5mean | 25.40 | 26.40 | True |
| [15, 3, 3, 1] | D.D5p90 | 46.50 | 47.50 | True |
| [15, 3, 3, 1] | D.D5max | 163.20 | 113.10 | False |
| [15, 3, 3, 1] | D.D6 | 1807 | 1888 | False |
| [15, 3, 3, 1] | D.D8 | 2 | 0 | False |
| [15, 3, 3, 2] | D.D3 | 6 | 19 | True |
| [15, 3, 3, 2] | D.D3s | 126.10 | 134.70 | True |
| [15, 3, 3, 2] | D.D4 | 16.12 | 19.10 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 24.50 | False |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 45.80 | False |
| [15, 3, 3, 2] | D.D5max | 151.80 | 106.60 | False |
| [15, 3, 3, 2] | D.D6 | 1074 | 1102 | False |

### P0-1 infeasible-only turnback: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 46.40 | True |

### P0-1 infeasible-only turnback: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 3, 3, 0] | D.D3s | 3.40 | 1.60 | False |
| [15, 3, 3, 0] | D.D4 | 9.73 | 8.44 | False |
| [15, 3, 3, 0] | D.D5mean | 17 | 18.90 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 33.50 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 76.40 | True |
| [15, 3, 3, 0] | D.D6 | 1128 | 1165 | False |

### M1 local member stop: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [3, 21] | max | 90.75 | 1400.70 | True |
| harness | [3, 21] | episodes | 0 | 106 | True |
| harness | [3, 25] | max | 1705.95 | 1784.05 | True |
| harness | [3, 25] | episodes | 185 | 252 | True |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 41.65 | True |
| headline | [15, 1, 1, 2] | lock.max | 71.20 | 69.50 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 44.20 | False |
| headline | [15, 3, 3, 1] | lock.max | 148.70 | 56.25 | False |
| headline | [15, 3, 3, 1] | lock.episodes | 16 | 0 | False |
| headline | [15, 3, 3, 1] | lock.cycleSamples | 3053 | 0 | False |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 145 | True |
| headline | [15, 3, 3, 2] | lock.episodes | 0 | 17 | True |
| headline | [15, 3, 3, 2] | lock.cycleSamples | 0 | 6562 | True |

### M1 local member stop: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D3s | 0.30 | 0.90 | True |
| [15, 1, 1, 0] | D.D4 | 9.06 | 8.59 | False |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 15.70 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 31 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 59.80 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 722 | False |
| [15, 1, 1, 1] | D.D2 | 3 | 1 | False |
| [15, 1, 1, 1] | D.D3s | 8.90 | 0.90 | False |
| [15, 1, 1, 1] | D.D4 | 7.76 | 7.25 | False |
| [15, 1, 1, 1] | D.D5mean | 21.20 | 19.40 | False |
| [15, 1, 1, 1] | D.D5p90 | 39.60 | 36.80 | False |
| [15, 1, 1, 1] | D.D5max | 64 | 64.10 | True |
| [15, 1, 1, 1] | D.D6 | 921 | 913 | True |
| [15, 1, 1, 2] | D.D2 | 1 | 2 | True |
| [15, 1, 1, 2] | D.D3s | 75.50 | 93.80 | True |
| [15, 1, 1, 2] | D.D4 | 14.22 | 18.16 | True |
| [15, 1, 1, 2] | D.D5mean | 24.90 | 23.50 | False |
| [15, 1, 1, 2] | D.D5p90 | 49.60 | 43.50 | False |
| [15, 1, 1, 2] | D.D5max | 135.50 | 104 | False |
| [15, 1, 1, 2] | D.D6 | 706 | 729 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 8.90 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 10.18 | True |
| [15, 3, 3, 0] | D.D5mean | 17 | 16.60 | False |
| [15, 3, 3, 0] | D.D5p90 | 31 | 32.10 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 60.50 | True |
| [15, 3, 3, 0] | D.D6 | 1128 | 1148 | False |
| [15, 3, 3, 1] | D.D2 | 36 | 0 | False |
| [15, 3, 3, 1] | D.D3 | 59 | 0 | False |
| [15, 3, 3, 1] | D.D3s | 2009.90 | 40.80 | False |
| [15, 3, 3, 1] | D.D4 | 12.11 | 9.27 | False |
| [15, 3, 3, 1] | D.D5mean | 25.40 | 23.10 | False |
| [15, 3, 3, 1] | D.D5p90 | 46.50 | 42 | False |
| [15, 3, 3, 1] | D.D5max | 163.20 | 87.50 | False |
| [15, 3, 3, 1] | D.D6 | 1807 | 1911 | False |
| [15, 3, 3, 1] | D.D8 | 2 | 0 | False |
| [15, 3, 3, 2] | D.D2 | 4 | 45 | True |
| [15, 3, 3, 2] | D.D3 | 6 | 38 | True |
| [15, 3, 3, 2] | D.D3s | 126.10 | 1304.60 | True |
| [15, 3, 3, 2] | D.D4 | 16.12 | 19.48 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 27.90 | True |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 55.90 | True |
| [15, 3, 3, 2] | D.D5max | 151.80 | 313.50 | True |
| [15, 3, 3, 2] | D.D6 | 1074 | 970 | True |
| [15, 3, 3, 2] | D.D8 | 0 | 7 | True |

### M2 short court timeout and clock reset: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 13] | max | 49.35 | 44.70 | False |
| harness | [3, 13] | max | 69.15 | 81.75 | True |

### M1 ref42-only authored stop: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 41.35 | True |
| headline | [15, 1, 1, 2] | lock.max | 71.20 | 69.50 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 45.20 | False |

### M1 ref42-only authored stop: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D3s | 0.30 | 2.10 | True |
| [15, 1, 1, 0] | D.D4 | 9.06 | 10.08 | True |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 18.90 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 35.10 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 62 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 689 | False |
| [15, 1, 1, 1] | D.D2 | 3 | 1 | False |
| [15, 1, 1, 1] | D.D3s | 8.90 | 0.90 | False |
| [15, 1, 1, 1] | D.D4 | 7.76 | 7.25 | False |
| [15, 1, 1, 1] | D.D5mean | 21.20 | 19.40 | False |
| [15, 1, 1, 1] | D.D5p90 | 39.60 | 36.80 | False |
| [15, 1, 1, 1] | D.D5max | 64 | 64.10 | True |
| [15, 1, 1, 1] | D.D6 | 921 | 913 | True |
| [15, 1, 1, 2] | D.D2 | 1 | 2 | True |
| [15, 1, 1, 2] | D.D3s | 75.50 | 93.80 | True |
| [15, 1, 1, 2] | D.D4 | 14.22 | 18.16 | True |
| [15, 1, 1, 2] | D.D5mean | 24.90 | 23.50 | False |
| [15, 1, 1, 2] | D.D5p90 | 49.60 | 43.50 | False |
| [15, 1, 1, 2] | D.D5max | 135.50 | 104 | False |
| [15, 1, 1, 2] | D.D6 | 706 | 729 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 5.20 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 9.95 | True |
| [15, 3, 3, 0] | D.D5mean | 17 | 16.90 | False |
| [15, 3, 3, 0] | D.D5p90 | 31 | 31.40 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 47.30 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1145 | False |

### M2 thirty-second court deadline: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 13] | max | 49.35 | 59.15 | True |
| harness | [3, 13] | max | 69.15 | 71.75 | True |

### Authored dangling T three-seed retry: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 10] | max | 1332.25 | 146.85 | False |
| harness | [1, 10] | episodes | 123 | 4 | False |
| harness | [1, 22] | max | 1763.75 | 8.95 | False |
| harness | [1, 22] | episodes | 28 | 0 | False |
| harness | [3, 10] | max | 165.15 | 145.25 | False |
| harness | [3, 10] | episodes | 29 | 30 | True |
| harness | [3, 14] | episodes | 304 | 179 | False |
| harness | [3, 22] | max | 1707.60 | 11.95 | False |
| harness | [3, 22] | episodes | 45 | 0 | False |
| headline | [15, 1, 1, 2] | lock.max | 71.20 | 59.40 | False |
| headline | [15, 1, 2, 2] | lock.max | 60.55 | 68.55 | True |
| headline | [15, 1, 3, 2] | lock.max | 58.55 | 64.20 | True |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 53.40 | True |
| headline | [15, 3, 3, 1] | lock.max | 148.70 | 65.60 | False |
| headline | [15, 3, 3, 1] | lock.episodes | 16 | 0 | False |
| headline | [15, 3, 3, 1] | lock.cycleSamples | 3053 | 0 | False |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 75.80 | True |

### Authored dangling T three-seed retry: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 2] | D.D2 | 1 | 0 | False |
| [15, 1, 1, 2] | D.D3s | 75.50 | 54.50 | False |
| [15, 1, 1, 2] | D.D4 | 14.22 | 15.88 | True |
| [15, 1, 1, 2] | D.D5mean | 24.90 | 23.30 | False |
| [15, 1, 1, 2] | D.D5p90 | 49.60 | 42.40 | False |
| [15, 1, 1, 2] | D.D5max | 135.50 | 120.10 | False |
| [15, 1, 1, 2] | D.D6 | 706 | 738 | False |
| [15, 1, 2, 2] | D.D2 | 0 | 2 | True |
| [15, 1, 2, 2] | D.D3 | 0 | 1 | True |
| [15, 1, 2, 2] | D.D3s | 76 | 89 | True |
| [15, 1, 2, 2] | D.D4 | 19.30 | 17.93 | False |
| [15, 1, 2, 2] | D.D5mean | 27.10 | 24.70 | False |
| [15, 1, 2, 2] | D.D5p90 | 63.10 | 50 | False |
| [15, 1, 2, 2] | D.D5max | 136.80 | 107.10 | False |
| [15, 1, 2, 2] | D.D6 | 700 | 722 | False |
| [15, 1, 3, 2] | D.D2 | 0 | 3 | True |
| [15, 1, 3, 2] | D.D3s | 87.30 | 108.30 | True |
| [15, 1, 3, 2] | D.D4 | 13.68 | 18.69 | True |
| [15, 1, 3, 2] | D.D5mean | 20.80 | 21.20 | True |
| [15, 1, 3, 2] | D.D5p90 | 38 | 38.40 | True |
| [15, 1, 3, 2] | D.D5max | 79.20 | 103.60 | True |
| [15, 1, 3, 2] | D.D6 | 766 | 740 | True |
| [15, 3, 3, 0] | D.D3s | 3.40 | 6.70 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 10.45 | True |
| [15, 3, 3, 0] | D.D5mean | 17 | 15.80 | False |
| [15, 3, 3, 0] | D.D5p90 | 31 | 30.30 | False |
| [15, 3, 3, 0] | D.D5max | 60.30 | 54 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1173 | False |
| [15, 3, 3, 1] | D.D2 | 36 | 2 | False |
| [15, 3, 3, 1] | D.D3 | 59 | 0 | False |
| [15, 3, 3, 1] | D.D3s | 2009.90 | 75.60 | False |
| [15, 3, 3, 1] | D.D4 | 12.11 | 11.10 | False |
| [15, 3, 3, 1] | D.D5mean | 25.40 | 23 | False |
| [15, 3, 3, 1] | D.D5p90 | 46.50 | 43.90 | False |
| [15, 3, 3, 1] | D.D5max | 163.20 | 96.20 | False |
| [15, 3, 3, 1] | D.D6 | 1807 | 1926 | False |
| [15, 3, 3, 1] | D.D8 | 2 | 0 | False |
| [15, 3, 3, 2] | D.D3 | 6 | 3 | False |
| [15, 3, 3, 2] | D.D3s | 126.10 | 71.90 | False |
| [15, 3, 3, 2] | D.D4 | 16.12 | 20.64 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 24.80 | False |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 45.50 | False |
| [15, 3, 3, 2] | D.D5max | 151.80 | 104.60 | False |

### Authored dangling T three-seed retry: three-seed D means

| Minutes | Tier | Area | Metric | CD9 mean | Probe mean | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Cầu Đất | D2 | 0.33 | 1.67 | False |
| 15 | 1 | Cầu Đất | D3 | 0 | 0.33 | False |
| 15 | 1 | Cầu Đất | D3s | 79.60 | 83.93 | True |
| 15 | 1 | Cầu Đất | D4 | 15.73 | 17.50 | False |
| 15 | 1 | Cầu Đất | D5mean | 24.27 | 23.07 | True |
| 15 | 1 | Cầu Đất | D5p90 | 50.23 | 43.60 | True |
| 15 | 1 | Cầu Đất | D5max | 117.17 | 110.27 | True |
| 15 | 1 | Cầu Đất | D6 | 724 | 733.33 | True |

### P0-4 independent pavement routing: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 45.90 | True |
| headline | [15, 1, 1, 1] | lock.max | 64.95 | 55.60 | False |
| headline | [15, 1, 1, 2] | lock.max | 71.20 | 47.70 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 45 | False |
| headline | [15, 3, 3, 1] | lock.max | 148.70 | 63.70 | False |
| headline | [15, 3, 3, 1] | lock.episodes | 16 | 0 | False |
| headline | [15, 3, 3, 1] | lock.cycleSamples | 3053 | 0 | False |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 70.60 | False |

### P0-4 independent pavement routing: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D4 | 9.06 | 10.10 | True |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 17.30 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 33.30 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 68.60 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 725 | False |
| [15, 1, 1, 1] | D.D2 | 3 | 0 | False |
| [15, 1, 1, 1] | D.D3s | 8.90 | 2.20 | False |
| [15, 1, 1, 1] | D.D4 | 7.76 | 6.83 | False |
| [15, 1, 1, 1] | D.D5mean | 21.20 | 20.30 | False |
| [15, 1, 1, 1] | D.D5p90 | 39.60 | 39.70 | True |
| [15, 1, 1, 1] | D.D5max | 64 | 55.90 | False |
| [15, 1, 1, 1] | D.D6 | 921 | 962 | False |
| [15, 1, 1, 2] | D.D2 | 1 | 0 | False |
| [15, 1, 1, 2] | D.D3s | 75.50 | 78.80 | True |
| [15, 1, 1, 2] | D.D4 | 14.22 | 16.35 | True |
| [15, 1, 1, 2] | D.D5mean | 24.90 | 23.10 | False |
| [15, 1, 1, 2] | D.D5p90 | 49.60 | 42.80 | False |
| [15, 1, 1, 2] | D.D5max | 135.50 | 92.60 | False |
| [15, 1, 1, 2] | D.D6 | 706 | 746 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 6.50 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 9.39 | False |
| [15, 3, 3, 0] | D.D5mean | 17 | 16.30 | False |
| [15, 3, 3, 0] | D.D5p90 | 31 | 30.50 | False |
| [15, 3, 3, 0] | D.D5max | 60.30 | 59.90 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1181 | False |
| [15, 3, 3, 1] | D.D2 | 36 | 2 | False |
| [15, 3, 3, 1] | D.D3 | 59 | 0 | False |
| [15, 3, 3, 1] | D.D3s | 2009.90 | 89.80 | False |
| [15, 3, 3, 1] | D.D4 | 12.11 | 10.77 | False |
| [15, 3, 3, 1] | D.D5mean | 25.40 | 23.50 | False |
| [15, 3, 3, 1] | D.D5p90 | 46.50 | 42.50 | False |
| [15, 3, 3, 1] | D.D5max | 163.20 | 81.10 | False |
| [15, 3, 3, 1] | D.D6 | 1807 | 1908 | False |
| [15, 3, 3, 1] | D.D8 | 2 | 0 | False |
| [15, 3, 3, 2] | D.D2 | 4 | 1 | False |
| [15, 3, 3, 2] | D.D3 | 6 | 7 | True |
| [15, 3, 3, 2] | D.D3s | 126.10 | 109.20 | False |
| [15, 3, 3, 2] | D.D4 | 16.12 | 19.01 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 25.30 | False |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 47 | False |
| [15, 3, 3, 2] | D.D5max | 151.80 | 104.70 | False |
| [15, 3, 3, 2] | D.D6 | 1074 | 1083 | False |

### P0-3 vehicle-only physical exit selection: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 39.25 | False |
| headline | [15, 1, 1, 1] | lock.max | 64.95 | 51.10 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 55.35 | True |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 77.85 | True |

### P0-3 vehicle-only physical exit selection: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D4 | 9.06 | 9.48 | True |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 15.60 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 30.90 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 56.50 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 714 | False |
| [15, 1, 1, 1] | D.D2 | 3 | 0 | False |
| [15, 1, 1, 1] | D.D3s | 8.90 | 1.50 | False |
| [15, 1, 1, 1] | D.D4 | 7.76 | 5.89 | False |
| [15, 1, 1, 1] | D.D5mean | 21.20 | 20.70 | False |
| [15, 1, 1, 1] | D.D5p90 | 39.60 | 38.30 | False |
| [15, 1, 1, 1] | D.D5max | 64 | 58.20 | False |
| [15, 1, 1, 1] | D.D6 | 921 | 909 | True |
| [15, 3, 3, 0] | D.D3s | 3.40 | 5.80 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 11.44 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 31.30 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 60 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1201 | False |
| [15, 3, 3, 2] | D.D2 | 4 | 3 | False |
| [15, 3, 3, 2] | D.D3 | 6 | 11 | True |
| [15, 3, 3, 2] | D.D3s | 126.10 | 93.20 | False |
| [15, 3, 3, 2] | D.D4 | 16.12 | 18.40 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 28 | True |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 62.60 | True |
| [15, 3, 3, 2] | D.D5max | 151.80 | 149.60 | False |
| [15, 3, 3, 2] | D.D6 | 1074 | 1044 | True |

### P0-3 audited exit selection scope: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| headline | [15, 1, 1, 0] | lock.max | 40.10 | 39.25 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 55.35 | True |
| headline | [15, 3, 3, 2] | lock.max | 74.50 | 77.85 | True |

### P0-3 audited exit selection scope: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 1, 1, 0] | D.D4 | 9.06 | 9.48 | True |
| [15, 1, 1, 0] | D.D5mean | 22.40 | 15.60 | False |
| [15, 1, 1, 0] | D.D5p90 | 50.20 | 30.90 | False |
| [15, 1, 1, 0] | D.D5max | 95.10 | 56.50 | False |
| [15, 1, 1, 0] | D.D6 | 670 | 714 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 5.80 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 11.44 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 31.30 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 60 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1201 | False |
| [15, 3, 3, 2] | D.D2 | 4 | 3 | False |
| [15, 3, 3, 2] | D.D3 | 6 | 11 | True |
| [15, 3, 3, 2] | D.D3s | 126.10 | 93.20 | False |
| [15, 3, 3, 2] | D.D4 | 16.12 | 18.40 | True |
| [15, 3, 3, 2] | D.D5mean | 27.20 | 28 | True |
| [15, 3, 3, 2] | D.D5p90 | 52.30 | 62.60 | True |
| [15, 3, 3, 2] | D.D5max | 151.80 | 149.60 | False |
| [15, 3, 3, 2] | D.D6 | 1074 | 1044 | True |

### P0-2 root margin plus departed-body release: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 25] | max | 1209.10 | 1767.05 | True |
| harness | [1, 25] | episodes | 29 | 37 | True |
| harness | [3, 25] | max | 1705.95 | 1794.20 | True |
| harness | [3, 25] | episodes | 185 | 245 | True |

### b9 overlapping bidirectional strips: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 0] | episodes | 265 | 261 | False |
| harness | [1, 9] | max | 21.15 | 20.95 | False |
| harness | [3, 0] | max | 155.15 | 1721.15 | True |
| harness | [3, 0] | episodes | 564 | 222 | False |
| harness | [3, 9] | max | 1782.65 | 145.75 | False |
| harness | [3, 9] | episodes | 300 | 327 | True |

### P0-1 infeasible request withdrawal during walk phase: stationary observations

| Matrix | Cell | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- | --- |
| harness | [1, 25] | max | 1209.10 | 1603.55 | True |
| harness | [1, 25] | episodes | 29 | 35 | True |
| harness | [3, 25] | episodes | 185 | 179 | False |
| headline | [15, 3, 3, 0] | lock.max | 45.80 | 47 | True |

### P0-1 infeasible request withdrawal during walk phase: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 3, 3, 0] | D.D3s | 3.40 | 5.30 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 8.26 | False |
| [15, 3, 3, 0] | D.D5mean | 17 | 17.80 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 32.20 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 71.90 | True |
| [15, 3, 3, 0] | D.D6 | 1128 | 1146 | False |

## Harness: live / CD8 / CD9 / CD10

Each cell uses the original30-minute plan and seeded longitudinal observer. Each slash-separated field is live/CD8/CD9/CD10. Episode counts are those exceeding120s.

| Cell | Centre | Maximum stationary seconds L/8/9/10 | Episodes L/8/9/10 | CD10 cycles | CD10 overlap |
| --- | --- | --- | --- | --- | --- |
| T1 b0 | [1338, 375] | 1730.55 / 145.45 / 145.45 / 145.45 | 106 / 265 / 265 / 265 | 0 | 0 |
| T1 b1 | [1586, -31] | 1799.20 / 1772.75 / 1772.75 / 1772.75 | 485 / 508 / 508 / 508 | 3024 | 0 |
| T1 b2 | [-433, 845] | 1267.50 / 19.45 / 19.45 / 19.45 | 33 / 0 / 0 / 0 | 0 | 0 |
| T1 b3 | [-892, 1039] | 1758.20 / 10.55 / 10.55 / 10.55 | 60 / 0 / 0 / 0 | 0 | 0 |
| T1 b4 | [249, -395] | 1710.95 / 64.85 / 64.85 / 64.85 | 47 / 0 / 0 / 0 | 0 | 0 |
| T1 b5 | [-587, 1413] | 1792.30 / 29.20 / 9.15 / 9.15 | 5 / 0 / 0 / 0 | 0 | 0 |
| T1 b6 | [5, -511] | 1681.90 / 63.60 / 63.60 / 63.60 | 136 / 0 / 0 / 0 | 0 | 0 |
| T1 b7 | [-1274, 635] | 1373.65 / 46.75 / 46.75 / 46.75 | 27 / 0 / 0 / 0 | 0 | 0 |
| T1 b8 | [-271, -47] | 145.15 / 50.45 / 50.45 / 50.45 | 13 / 0 / 0 / 0 | 0 | 0 |
| T1 b9 | [1376, 77] | 145.15 / 21.15 / 21.15 / 21.15 | 5 / 0 / 0 / 0 | 0 | 0 |
| T1 b10 | [1002, -636] | 147.15 / 1332.25 / 1332.25 / 1332.25 | 41 / 123 / 123 / 123 | 27983 | 0 |
| T1 b11 | [385.04817584591046, -1533.9973419040257] | 1799.95 / 8.45 / 8.45 / 8.45 | 21 / 0 / 0 / 0 | 0 | 0 |
| T1 b12 | [-891, 400] | 1752.35 / 14.15 / 14.15 / 14.15 | 33 / 0 / 0 / 0 | 0 | 0 |
| T1 b13 | [684, 13] | 398.80 / 1489.20 / 49.35 / 49.35 | 99 / 48 / 0 / 0 | 0 | 0 |
| T1 b14 | [1271, -489] | 1798.10 / 1797.15 / 1797.15 / 1797.15 | 97 / 78 / 78 / 78 | 68662 | 0 |
| T1 b15 | [-1039, 751] | 147.45 / 15.25 / 15.25 / 15.25 | 219 / 0 / 0 / 0 | 0 | 0 |
| T1 b16 | [430, 1471] | 4.85 / 8.10 / 8.10 / 8.10 | 0 / 0 / 0 / 0 | 0 | 0 |
| T1 b17 | [24, 789] | 1788.15 / 581.55 / 581.55 / 581.55 | 48 / 48 / 48 / 48 | 0 | 0 |
| T1 b18 | [-838, 1305] | 145.25 / 6.90 / 6.90 / 6.90 | 2 / 0 / 0 / 0 | 0 | 0 |
| T1 b19 | [-1475.1, -242.7] | 461.90 / 12.85 / 12.85 / 12.85 | 33 / 0 / 0 / 0 | 0 | 0 |
| T1 b20 | [119, 1363] | 1434.45 / 39.25 / 39.25 / 39.25 | 56 / 0 / 0 / 0 | 0 | 0 |
| T1 b21 | [308.1073825503356, 181.9248322147651] | 1799.60 / 90.85 / 90.80 / 90.80 | 184 / 0 / 0 / 0 | 0 | 0 |
| T1 b22 | [1084.4618831413593, -998.5290905022151] | 933.05 / 1763.75 / 1763.75 / 1763.75 | 29 / 28 / 28 / 28 | 35557 | 0 |
| T1 b23 | [-80, 563] | 1400.80 / 75.05 / 75.05 / 75.05 | 160 / 0 / 0 / 0 | 0 | 0 |
| T1 b24 | [-315, 589] | 1327.90 / 56.15 / 56.15 / 56.15 | 108 / 0 / 0 / 0 | 0 | 0 |
| T1 b25 | [-615, -353] | 1770.40 / 1209.10 / 1209.10 / 1209.10 | 49 / 29 / 29 / 29 | 24342 | 0 |
| T1 b26 | [-179, -344] | 1797.05 / 50.35 / 50.35 / 50.35 | 219 / 0 / 0 / 0 | 0 | 0 |
| T3 b0 | [1338, 375] | 1798.90 / 155.15 / 155.15 / 155.15 | 201 / 564 / 564 / 564 | 0 | 0 |
| T3 b1 | [1586, -31] | 1740.85 / 1758.75 / 1758.75 / 1758.75 | 932 / 1107 / 1107 / 1107 | 372 | 0 |
| T3 b2 | [-433, 845] | 1764.70 / 48.35 / 48.35 / 48.35 | 91 / 0 / 0 / 0 | 0 | 0 |
| T3 b3 | [-892, 1039] | 1262.25 / 21.65 / 21.65 / 21.65 | 69 / 0 / 0 / 0 | 0 | 0 |
| T3 b4 | [249, -395] | 1773.45 / 145.55 / 145.55 / 145.55 | 197 / 481 / 481 / 481 | 14255 | 0 |
| T3 b5 | [-587, 1413] | 1798.25 / 145.40 / 5.60 / 5.60 | 10 / 88 / 0 / 0 | 0 | 0 |
| T3 b6 | [5, -511] | 1767.55 / 898.50 / 898.50 / 898.50 | 298 / 105 / 105 / 105 | 18026 | 0 |
| T3 b7 | [-1274, 635] | 305.95 / 581.95 / 581.95 / 581.95 | 293 / 93 / 93 / 93 | 49871 | 0 |
| T3 b8 | [-271, -47] | 837.25 / 52.75 / 52.75 / 52.75 | 376 / 0 / 0 / 0 | 0 | 0 |
| T3 b9 | [1376, 77] | 171.75 / 1782.65 / 1782.65 / 1782.65 | 236 / 300 / 300 / 300 | 79019 | 0 |
| T3 b10 | [1002, -636] | 255.45 / 165.15 / 165.15 / 165.15 | 303 / 29 / 29 / 29 | 24663 | 0 |
| T3 b11 | [385.04817584591046, -1533.9973419040257] | 1799.95 / 1077.30 / 1077.30 / 1077.30 | 35 / 35 / 35 / 35 | 0 | 0 |
| T3 b12 | [-891, 400] | 1778.65 / 69 / 69 / 69 | 235 / 0 / 0 / 0 | 1267 | 0 |
| T3 b13 | [684, 13] | 217.35 / 1249.85 / 69.15 / 69.15 | 404 / 50 / 0 / 0 | 0 | 0 |
| T3 b14 | [1271, -489] | 1799.95 / 1799.95 / 1799.95 / 1799.95 | 346 / 304 / 304 / 304 | 143800 | 0 |
| T3 b15 | [-1039, 751] | 1551.45 / 27.95 / 27.95 / 27.95 | 71 / 0 / 0 / 0 | 0 | 0 |
| T3 b16 | [430, 1471] | 24.35 / 4.55 / 4.55 / 4.55 | 0 / 0 / 0 / 0 | 0 | 0 |
| T3 b17 | [24, 789] | 1799.55 / 451.95 / 451.95 / 451.95 | 91 / 92 / 92 / 92 | 17439 | 0 |
| T3 b18 | [-838, 1305] | 145.35 / 145.25 / 8.55 / 8.55 | 131 / 62 / 0 / 0 | 0 | 0 |
| T3 b19 | [-1475.1, -242.7] | 439.75 / 422.75 / 422.75 / 422.75 | 731 / 660 / 660 / 660 | 31631 | 0 |
| T3 b20 | [119, 1363] | 272.55 / 47.75 / 47.75 / 47.75 | 332 / 0 / 0 / 0 | 0 | 0 |
| T3 b21 | [308.1073825503356, 181.9248322147651] | 1642.35 / 1426.45 / 90.75 / 90.75 | 307 / 34 / 0 / 0 | 1 | 0 |
| T3 b22 | [1084.4618831413593, -998.5290905022151] | 1769.85 / 1707.60 / 1707.60 / 1707.60 | 47 / 45 / 45 / 45 | 33230 | 0 |
| T3 b23 | [-80, 563] | 1706.80 / 131.25 / 131.25 / 131.25 | 347 / 8 / 8 / 8 | 285 | 0 |
| T3 b24 | [-315, 589] | 1674.10 / 145.15 / 145.15 / 145.15 | 169 / 44 / 44 / 44 | 11511 | 0 |
| T3 b25 | [-615, -353] | 1799.55 / 1705.95 / 1705.95 / 1705.95 | 194 / 185 / 185 / 185 | 69625 | 0 |
| T3 b26 | [-179, -344] | 1598.75 / 1148.05 / 1148.05 / 1148.05 | 780 / 388 / 388 / 388 | 75148 | 0 |

## Headline: CD9 / CD10

| Minutes | Tier | Seed | Area | Max seconds9/10 | Episodes9/10 | Cycle samples9/10 | CD10 safety maximum |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 40.10 / 40.10 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 1 | ĐBP | 64.95 / 64.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 1 | Cầu Đất | 71.20 / 71.20 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | Centre | 38.95 / 38.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | ĐBP | 52.80 / 52.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 2 | Cầu Đất | 60.55 / 60.55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | Centre | 41.20 / 41.20 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | ĐBP | 66.60 / 66.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 1 | 3 | Cầu Đất | 58.55 / 58.55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | Centre | 46.80 / 46.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | ĐBP | 65.60 / 65.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 1 | Cầu Đất | 55 / 55 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | Centre | 53.60 / 53.60 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | ĐBP | 64.95 / 64.95 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 2 | Cầu Đất | 52.10 / 52.10 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 3 | Centre | 45.80 / 45.80 | 0 / 0 | 0 / 0 | 0 |
| 15 | 3 | 3 | ĐBP | 148.70 / 148.70 | 16 / 16 | 3053 / 3053 | 0 |
| 15 | 3 | 3 | Cầu Đất | 74.50 / 74.50 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 1 | Centre | 42.50 / 42.50 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 1 | ĐBP | 64.95 / 64.95 | 0 / 0 | 1 / 1 | 0 |
| 30 | 1 | 1 | Cầu Đất | 71.20 / 71.20 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 2 | Centre | 38.95 / 38.95 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 2 | ĐBP | 52.80 / 52.80 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 2 | Cầu Đất | 62.90 / 62.90 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 3 | Centre | 41.20 / 41.20 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 3 | ĐBP | 66.60 / 66.60 | 0 / 0 | 0 / 0 | 0 |
| 30 | 1 | 3 | Cầu Đất | 58.55 / 58.55 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 1 | Centre | 47 / 47 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 1 | ĐBP | 68.50 / 68.50 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 1 | Cầu Đất | 55 / 55 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 2 | Centre | 53.60 / 53.60 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 2 | ĐBP | 64.95 / 64.95 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 2 | Cầu Đất | 68.85 / 68.85 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 3 | Centre | 48.80 / 48.80 | 0 / 0 | 0 / 0 | 0 |
| 30 | 3 | 3 | ĐBP | 148.70 / 148.70 | 16 / 16 | 3053 / 3053 | 0 |
| 30 | 3 | 3 | Cầu Đất | 80.30 / 80.30 | 0 / 0 | 0 / 0 | 0 |

## D means (three seeds)

| Minutes | Tier | Area | Metric | CD9 | CD10 | Within10% |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | Centre | D1 | 32 | 32 | True |
| 15 | 1 | Centre | D2 | 0 | 0 | True |
| 15 | 1 | Centre | D3 | 0 | 0 | True |
| 15 | 1 | Centre | D3s | 1.20 | 1.20 | True |
| 15 | 1 | Centre | D4 | 11.04 | 11.04 | True |
| 15 | 1 | Centre | D5mean | 20.20 | 20.20 | True |
| 15 | 1 | Centre | D5p90 | 41.47 | 41.47 | True |
| 15 | 1 | Centre | D5max | 98.03 | 98.03 | True |
| 15 | 1 | Centre | D6 | 720.67 | 720.67 | True |
| 15 | 1 | Centre | D8 | 0 | 0 | True |
| 15 | 1 | ĐBP | D1 | 48 | 48 | True |
| 15 | 1 | ĐBP | D2 | 1.33 | 1.33 | True |
| 15 | 1 | ĐBP | D3 | 0 | 0 | True |
| 15 | 1 | ĐBP | D3s | 5.27 | 5.27 | True |
| 15 | 1 | ĐBP | D4 | 7.57 | 7.57 | True |
| 15 | 1 | ĐBP | D5mean | 21.33 | 21.33 | True |
| 15 | 1 | ĐBP | D5p90 | 38.90 | 38.90 | True |
| 15 | 1 | ĐBP | D5max | 61.77 | 61.77 | True |
| 15 | 1 | ĐBP | D6 | 922 | 922 | True |
| 15 | 1 | ĐBP | D8 | 0 | 0 | True |
| 15 | 1 | Cầu Đất | D1 | 48 | 48 | True |
| 15 | 1 | Cầu Đất | D2 | 0.33 | 0.33 | True |
| 15 | 1 | Cầu Đất | D3 | 0 | 0 | True |
| 15 | 1 | Cầu Đất | D3s | 79.60 | 79.60 | True |
| 15 | 1 | Cầu Đất | D4 | 15.73 | 15.73 | True |
| 15 | 1 | Cầu Đất | D5mean | 24.27 | 24.27 | True |
| 15 | 1 | Cầu Đất | D5p90 | 50.23 | 50.23 | True |
| 15 | 1 | Cầu Đất | D5max | 117.17 | 117.17 | True |
| 15 | 1 | Cầu Đất | D6 | 724 | 724 | True |
| 15 | 1 | Cầu Đất | D8 | 0 | 0 | True |
| 15 | 3 | Centre | D1 | 32 | 32 | True |
| 15 | 3 | Centre | D2 | 0 | 0 | True |
| 15 | 3 | Centre | D3 | 0 | 0 | True |
| 15 | 3 | Centre | D3s | 2.30 | 2.30 | True |
| 15 | 3 | Centre | D4 | 10.89 | 10.89 | True |
| 15 | 3 | Centre | D5mean | 17.70 | 17.70 | True |
| 15 | 3 | Centre | D5p90 | 32.77 | 32.77 | True |
| 15 | 3 | Centre | D5max | 64.13 | 64.13 | True |
| 15 | 3 | Centre | D6 | 1170.33 | 1170.33 | True |
| 15 | 3 | Centre | D8 | 0 | 0 | True |
| 15 | 3 | ĐBP | D1 | 48 | 48 | True |
| 15 | 3 | ĐBP | D2 | 13.33 | 13.33 | True |
| 15 | 3 | ĐBP | D3 | 19.67 | 19.67 | True |
| 15 | 3 | ĐBP | D3s | 715.80 | 715.80 | True |
| 15 | 3 | ĐBP | D4 | 10.81 | 10.81 | True |
| 15 | 3 | ĐBP | D5mean | 25.30 | 25.30 | True |
| 15 | 3 | ĐBP | D5p90 | 46.30 | 46.30 | True |
| 15 | 3 | ĐBP | D5max | 123.57 | 123.57 | True |
| 15 | 3 | ĐBP | D6 | 1877.67 | 1877.67 | True |
| 15 | 3 | ĐBP | D8 | 0.67 | 0.67 | True |
| 15 | 3 | Cầu Đất | D1 | 48 | 48 | True |
| 15 | 3 | Cầu Đất | D2 | 1.33 | 1.33 | True |
| 15 | 3 | Cầu Đất | D3 | 6.33 | 6.33 | True |
| 15 | 3 | Cầu Đất | D3s | 104.07 | 104.07 | True |
| 15 | 3 | Cầu Đất | D4 | 17.18 | 17.18 | True |
| 15 | 3 | Cầu Đất | D5mean | 24.77 | 24.77 | True |
| 15 | 3 | Cầu Đất | D5p90 | 46.53 | 46.53 | True |
| 15 | 3 | Cầu Đất | D5max | 114.37 | 114.37 | True |
| 15 | 3 | Cầu Đất | D6 | 1076.67 | 1076.67 | True |
| 15 | 3 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 1 | Centre | D1 | 32 | 32 | True |
| 30 | 1 | Centre | D2 | 0 | 0 | True |
| 30 | 1 | Centre | D3 | 0 | 0 | True |
| 30 | 1 | Centre | D3s | 1.27 | 1.27 | True |
| 30 | 1 | Centre | D4 | 10.56 | 10.56 | True |
| 30 | 1 | Centre | D5mean | 18.27 | 18.27 | True |
| 30 | 1 | Centre | D5p90 | 35.67 | 35.67 | True |
| 30 | 1 | Centre | D5max | 98.03 | 98.03 | True |
| 30 | 1 | Centre | D6 | 1468.33 | 1468.33 | True |
| 30 | 1 | Centre | D8 | 0 | 0 | True |
| 30 | 1 | Centre | D7late | 49.56 | 49.56 | True |
| 30 | 1 | Centre | D7stopped29 | 0 | 0 | True |
| 30 | 1 | ĐBP | D1 | 48 | 48 | True |
| 30 | 1 | ĐBP | D2 | 2 | 2 | True |
| 30 | 1 | ĐBP | D3 | 0 | 0 | True |
| 30 | 1 | ĐBP | D3s | 8.07 | 8.07 | True |
| 30 | 1 | ĐBP | D4 | 7.08 | 7.08 | True |
| 30 | 1 | ĐBP | D5mean | 21.40 | 21.40 | True |
| 30 | 1 | ĐBP | D5p90 | 39.07 | 39.07 | True |
| 30 | 1 | ĐBP | D5max | 62.23 | 62.23 | True |
| 30 | 1 | ĐBP | D6 | 1814.67 | 1814.67 | True |
| 30 | 1 | ĐBP | D8 | 0 | 0 | True |
| 30 | 1 | ĐBP | D7late | 59.61 | 59.61 | True |
| 30 | 1 | ĐBP | D7stopped29 | 0 | 0 | True |
| 30 | 1 | Cầu Đất | D1 | 48 | 48 | True |
| 30 | 1 | Cầu Đất | D2 | 1.67 | 1.67 | True |
| 30 | 1 | Cầu Đất | D3 | 1.33 | 1.33 | True |
| 30 | 1 | Cầu Đất | D3s | 177.80 | 177.80 | True |
| 30 | 1 | Cầu Đất | D4 | 16.19 | 16.19 | True |
| 30 | 1 | Cầu Đất | D5mean | 24.87 | 24.87 | True |
| 30 | 1 | Cầu Đất | D5p90 | 49.80 | 49.80 | True |
| 30 | 1 | Cầu Đất | D5max | 129.63 | 129.63 | True |
| 30 | 1 | Cầu Đất | D6 | 1453.33 | 1453.33 | True |
| 30 | 1 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 1 | Cầu Đất | D7late | 49.50 | 49.50 | True |
| 30 | 1 | Cầu Đất | D7stopped29 | 0 | 0 | True |
| 30 | 3 | Centre | D1 | 32 | 32 | True |
| 30 | 3 | Centre | D2 | 0 | 0 | True |
| 30 | 3 | Centre | D3 | 0 | 0 | True |
| 30 | 3 | Centre | D3s | 8.07 | 8.07 | True |
| 30 | 3 | Centre | D4 | 10.82 | 10.82 | True |
| 30 | 3 | Centre | D5mean | 17.37 | 17.37 | True |
| 30 | 3 | Centre | D5p90 | 32.07 | 32.07 | True |
| 30 | 3 | Centre | D5max | 65.50 | 65.50 | True |
| 30 | 3 | Centre | D6 | 2366 | 2366 | True |
| 30 | 3 | Centre | D8 | 0 | 0 | True |
| 30 | 3 | Centre | D7late | 82.11 | 82.11 | True |
| 30 | 3 | Centre | D7stopped29 | 0 | 0 | True |
| 30 | 3 | ĐBP | D1 | 48 | 48 | True |
| 30 | 3 | ĐBP | D2 | 13.67 | 13.67 | True |
| 30 | 3 | ĐBP | D3 | 19.67 | 19.67 | True |
| 30 | 3 | ĐBP | D3s | 775.07 | 775.07 | True |
| 30 | 3 | ĐBP | D4 | 10.41 | 10.41 | True |
| 30 | 3 | ĐBP | D5mean | 25.00 | 25.00 | True |
| 30 | 3 | ĐBP | D5p90 | 45.83 | 45.83 | True |
| 30 | 3 | ĐBP | D5max | 123.57 | 123.57 | True |
| 30 | 3 | ĐBP | D6 | 3810.33 | 3810.33 | True |
| 30 | 3 | ĐBP | D8 | 0.67 | 0.67 | True |
| 30 | 3 | ĐBP | D7late | 129.72 | 129.72 | True |
| 30 | 3 | ĐBP | D7stopped29 | 0 | 0 | True |
| 30 | 3 | Cầu Đất | D1 | 48 | 48 | True |
| 30 | 3 | Cầu Đất | D2 | 2.33 | 2.33 | True |
| 30 | 3 | Cầu Đất | D3 | 11.67 | 11.67 | True |
| 30 | 3 | Cầu Đất | D3s | 185.43 | 185.43 | True |
| 30 | 3 | Cầu Đất | D4 | 16.78 | 16.78 | True |
| 30 | 3 | Cầu Đất | D5mean | 25.70 | 25.70 | True |
| 30 | 3 | Cầu Đất | D5p90 | 48.17 | 48.17 | True |
| 30 | 3 | Cầu Đất | D5max | 124.07 | 124.07 | True |
| 30 | 3 | Cầu Đất | D6 | 2152.67 | 2152.67 | True |
| 30 | 3 | Cầu Đất | D8 | 0 | 0 | True |
| 30 | 3 | Cầu Đất | D7late | 73.72 | 73.72 | True |
| 30 | 3 | Cầu Đất | D7stopped29 | 0 | 0 | True |

## Player-visible comparisons

| Matrix | Baseline | Metric | Better | Equal | Worse | Unavailable |
| --- | --- | --- | --- | --- | --- | --- |
| harness | live | max | 47 | 1 | 6 | 0 |
| harness | live | episodes | 42 | 4 | 8 | 0 |
| harness | live | max + episodes | 43 | 0 | 11 | 0 |
| harness | cd8 | max | 7 | 47 | 0 | 0 |
| harness | cd8 | episodes | 5 | 49 | 0 | 0 |
| harness | cd8 | max + episodes | 7 | 47 | 0 | 0 |
| harness | cd9 | max | 0 | 54 | 0 | 0 |
| harness | cd9 | episodes | 0 | 54 | 0 | 0 |
| harness | cd9 | max + episodes | 0 | 54 | 0 | 0 |
| headline | live | max | 36 | 0 | 0 | 0 |
| headline | live | episodes | 36 | 0 | 0 | 0 |
| headline | live | max + episodes | 36 | 0 | 0 | 0 |
| headline | cd8 | max | 0 | 36 | 0 | 0 |
| headline | cd8 | episodes | 0 | 36 | 0 | 0 |
| headline | cd8 | max + episodes | 0 | 36 | 0 | 0 |
| headline | cd9 | max | 0 | 36 | 0 | 0 |
| headline | cd9 | episodes | 0 | 36 | 0 | 0 |
| headline | cd9 | max + episodes | 0 | 36 | 0 | 0 |

A joint cell is worse if either maximum or episode count increases; a maximum-only gain cannot hide an episode regression.

## Target thresholds

| Target | Live maximum limit | Live episode limit | CD10 maximum | CD10 episodes | Met |
| --- | --- | --- | --- | --- | --- |
| T1 b10 | 147.15 | 41 | 1332.25 | 123 | False |
| T1 b22 | 933.05 | 29 | 1763.75 | 28 | False |
| T3 b9 | 171.75 | 236 | 1782.65 | 300 | False |
| T3 b7 | 305.95 | 293 | 581.95 | 93 | False |
| T1 b13 | 398.80 | 99 | 49.35 | 0 | True |
| T3 b13 | 217.35 | 404 | 69.15 | 0 | True |

## Frame cost

### candidate-a

| Tier | Pairs | Pooled mean paired delta % | Pooled median paired delta % | Within5% |
| --- | --- | --- | --- | --- |
| 1 | 4 | 4.89 | 3.55 | True |
| 2 | 8 | -1.17 | -0.09 | True |

| Tier | Pairs | Area | Before CPU us/step | After CPU us/step | Mean paired delta % | Median paired delta % | All sampled state hashes equal |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 | Centre | 511.55 | 557.75 | 9.05 | 8.80 | True |
| 1 | 4 | ĐBP | 415.15 | 429.15 | 3.47 | 3.02 | True |
| 1 | 4 | Cầu Đất | 342.27 | 343.61 | 0.56 | 0.00 | True |
| 2 | 8 | Centre | 857.56 | 829.77 | -2.96 | 0.14 | True |
| 2 | 8 | ĐBP | 727.31 | 714.67 | -1.37 | -0.50 | True |
| 2 | 8 | Cầu Đất | 584.36 | 594.52 | 2.34 | -0.63 | True |

| Tier | Pair | Order | Per-area CPU ratios |
| --- | --- | --- | --- |
| 1 | 0 | ['before', 'after'] | [1.079666, 0.994395, 1.001071] |
| 1 | 1 | ['after', 'before'] | [1.123446, 1.066088, 1.085082] |
| 1 | 2 | ['before', 'after'] | [1.096392, 0.988706, 0.998988] |
| 1 | 3 | ['after', 'before'] | [1.062397, 1.0898, 0.937281] |
| 2 | 0 | ['before', 'after'] | [1.041997, 1.000309, 0.94029] |
| 2 | 1 | ['after', 'before'] | [1.036347, 1.040799, 1.06612] |
| 2 | 2 | ['before', 'after'] | [1.046477, 1.05122, 1.005299] |
| 2 | 3 | ['after', 'before'] | [0.966544, 1.050794, 0.982198] |
| 2 | 4 | ['before', 'after'] | [0.859265, 0.98883, 1.048305] |
| 2 | 5 | ['after', 'before'] | [0.900162, 0.842268, 0.92125] |
| 2 | 6 | ['before', 'after'] | [0.868721, 0.926789, 1.252814] |
| 2 | 7 | ['after', 'before'] | [1.043806, 0.98971, 0.970794] |

### cd8-cd9

| Tier | Pairs | Pooled mean paired delta % | Pooled median paired delta % | Within5% |
| --- | --- | --- | --- | --- |
| 2 | 8 | -3.13 | 0.14 | True |

| Tier | Pairs | Area | Before CPU us/step | After CPU us/step | Mean paired delta % | Median paired delta % | All sampled state hashes equal |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 8 | Centre | 924.19 | 891.64 | 0.99 | 1.07 | True |
| 2 | 8 | ĐBP | 939.42 | 736.45 | -10.01 | -2.47 | True |
| 2 | 8 | Cầu Đất | 670.74 | 776.73 | 10.37 | 1.28 | True |

| Tier | Pair | Order | Per-area CPU ratios |
| --- | --- | --- | --- |
| 2 | 0 | ['before', 'after'] | [1.020568, 1.081547, 0.950755] |
| 2 | 1 | ['after', 'before'] | [0.731917, 1.289193, 1.841433] |
| 2 | 2 | ['before', 'after'] | [0.740385, 0.519916, 0.875848] |
| 2 | 3 | ['after', 'before'] | [1.60575, 0.405239, 1.130893] |
| 2 | 4 | ['before', 'after'] | [0.935903, 0.938583, 1.014679] |
| 2 | 5 | ['after', 'before'] | [1.013108, 1.014419, 0.990764] |
| 2 | 6 | ['before', 'after'] | [1.008303, 0.980346, 1.011178] |
| 2 | 7 | ['after', 'before'] | [1.023421, 0.970323, 1.014326] |

### p05-boot

| Tier | Pairs | Pooled mean paired delta % | Pooled median paired delta % | Within5% |
| --- | --- | --- | --- | --- |
| 1 | 4 | 4.27 | 5.59 | True |
| 2 | 8 | 2.37 | 2.98 | True |

| Tier | Pairs | Area | Before CPU us/step | After CPU us/step | Mean paired delta % | Median paired delta % | All sampled state hashes equal |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 | Centre | 470.69 | 466.93 | 0.54 | 5.87 | True |
| 1 | 4 | ĐBP | 362.87 | 380.24 | 5.28 | 2.62 | True |
| 1 | 4 | Cầu Đất | 298.44 | 326.22 | 9.22 | 9.06 | True |
| 2 | 8 | Centre | 913.98 | 954.66 | 4.42 | 4.21 | True |
| 2 | 8 | ĐBP | 791.60 | 805.70 | 1.82 | -0.19 | True |
| 2 | 8 | Cầu Đất | 663.35 | 665.00 | 0.42 | 3.31 | True |

| Tier | Pair | Order | Per-area CPU ratios |
| --- | --- | --- | --- |
| 1 | 0 | ['before', 'after'] | [1.072444, 1.034928, 1.072455] |
| 1 | 1 | ['after', 'before'] | [1.071219, 1.017382, 1.064547] |
| 1 | 2 | ['before', 'after'] | [1.046228, 1.158957, 1.12303] |
| 1 | 3 | ['after', 'before'] | [0.831609, 0.999751, 1.108656] |
| 2 | 0 | ['before', 'after'] | [1.092414, 1.057125, 0.921537] |
| 2 | 1 | ['after', 'before'] | [1.008282, 0.980821, 0.923746] |
| 2 | 2 | ['before', 'after'] | [0.995569, 1.055315, 1.041339] |
| 2 | 3 | ['after', 'before'] | [1.04565, 0.997716, 1.06318] |
| 2 | 4 | ['before', 'after'] | [1.022176, 0.998467, 1.055293] |
| 2 | 5 | ['after', 'before'] | [1.038587, 0.995967, 1.06924] |
| 2 | 6 | ['before', 'after'] | [1.093955, 1.069643, 0.934255] |
| 2 | 7 | ['after', 'before'] | [1.057052, 0.990193, 1.024828] |

Protocols are declared before each cohort; every pair is kept. CPU timing covers update() only. Hash construction is outside timing. Acceptance uses the final selected source and the unchanged CD9 pooled per-tier5% gate. Per-area increases remain reported independently; they are not hidden by that aggregate.

## Boot cost

| Profile | Before wall ms | After wall ms | Before peak heap MiB | After peak heap MiB | Runs each | Output equal |
| --- | --- | --- | --- | --- | --- | --- |
| TIER1 | 969.91 | 878.59 | 108.85 | 123.01 | 5 | True |
| LITE | 1017.59 | 922.68 | 116.71 | 116.83 | 5 | True |

Isolated boot sources: `/work/cd9-sources/p05` → `/work/cd9-sources/m03-boot`. Production TIER1 implies LITE=true. Both requested five-pair cohorts use that same effective profile, recorded in every sample. Heap is the observed high-water mark at stage/GC boundaries, not a claim of reduced peak allocation.

## One-way marking audit

| Changed signal entries | Control coordinates equal | Poles equal | Triangle totals equal |
| --- | --- | --- | --- |
| 15 | True | True | True |

| Invariant | Before SHA256 | After SHA256 |
| --- | --- | --- |
| controls | ba07599fab1ce3fe6043d347421f731f150fb5c4c7697ae3eac04b21d1e34749 | ba07599fab1ce3fe6043d347421f731f150fb5c4c7697ae3eac04b21d1e34749 |
| poles | 4bc26cae9ee056d7cc59bdc0ba1b78b5aff29779417209f475984b7c0d7d7dc1 | 4bc26cae9ee056d7cc59bdc0ba1b78b5aff29779417209f475984b7c0d7d7dc1 |

| Entry ref | Former yellow-centre flag | New flag | Before left edge m | After left edge m |
| --- | --- | --- | --- | --- |
| 0 | True | False | 0.40 | -4.60 |
| 42 | True | False | 0.40 | -5.20 |
| 326 | True | False | 0.40 | -5.25 |
| 590 | True | False | 0.40 | -6.60 |
| 682 | True | False | 0.40 | -4.85 |
| 686 | True | False | 0.40 | -4.85 |
| 842 | True | False | 0.40 | -6.60 |
| 1024 | True | False | 0.40 | -1.54 |
| 1034 | True | False | 0.40 | -1.41 |
| 1074 | True | False | 0.40 | -5.25 |
| 1132 | True | False | 0.40 | -0.10 |
| 1146 | True | False | 0.40 | -5.10 |
| 1152 | True | False | 0.40 | -6.60 |
| 1234 | True | False | 0.40 | -6.60 |
| 1026 | True | False | 0.40 | -1.42 |

| Verified unchanged extension meshes | Core triangles before | Core triangles after | Missing core triangles |
| --- | --- | --- | --- |
| 223 | 148693 | 148693 | 0 |

## Physical exit geometry audit

| Observation | Count |
| --- | --- |
| variants | 480 |
| physicalContact | 474 |
| oldAlsoContact | 184 |
| oldNonEntryContact | 139 |
| noOldCrossing | 114 |

The audit records the actual body sweep, extended along its committed final lane to the downstream zebra, against both physical and formerly selected crossing segments. The earlier cache-only audit ended before some downstream zebras and cannot prove their absence. An old crossing that also intersects a route cannot be dismissed merely because its arm object differs. Source-only probes remain rejected unless their focused and retention gates pass.

## Motion

| Seed | Bike samples | Base exact negative | CD10 exact negative | Base material negative | CD10 material negative | State hash samples | All hashes equal | Max render lag m | p99 render lag m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 139919 | 999 | 0 | 476 | 0 | 1200 | True | 2.06 | 0.12 |
| 2 | 139929 | 948 | 0 | 408 | 0 | 1200 | True | 1.63 | 0.09 |
| 3 | 139949 | 714 | 0 | 264 | 0 | 1200 | True | 0.53 | 0.08 |

Centre T3,120s,10Hz, displacement>0.05m. Exact count uses displacement·drawn-forward<0; material uses<-0.00001m. Draw matrices are Float32; the original double-precision physical counts are preserved separately. Maximum lag is over both vehicle types. Host visual review is still needed; this container has no Chrome or GPU.

| Seed | Consecutive-frame bike samples | Consecutive-frame exact negatives | Consecutive-frame material negatives |
| --- | --- | --- | --- |
| 1 | 280175 | 0 | 0 |
| 2 | 280178 | 0 | 0 |
| 3 | 280220 | 0 | 0 |

### Walker-replan queue measurement: p04-pavement

| Area | Base waiter-seconds | Probe waiter-seconds |
| --- | --- | --- |
| Centre | 28001.00 | 12285.00 |
| ĐBP | 3088.40 | 3312.70 |
| Cầu Đất | 1482.90 | 1671.20 |

The read-only sidecar also records every crossing separately. A lower total queue demand alone does not establish per-cell vehicle retention.

### Walker-replan queue measurement: p04-solo

| Area | Base waiter-seconds | Probe waiter-seconds |
| --- | --- | --- |
| Centre | 28001.00 | 13180.90 |
| ĐBP | 3088.40 | 3180.40 |
| Cầu Đất | 1482.90 | 1528.50 |

The read-only sidecar also records every crossing separately. A lower total queue demand alone does not establish per-cell vehicle retention.

## Tests: actual base versus final

| Kept repair | Focused base tests / failures | Focused candidate tests / failures |
| --- | --- | --- |
| Inherited pose and walker idle | 7 / 7 | 7 / 0 |
| Boot graph reuse | 2 / 2 | 6 / 0 |
| Confirmed one-way marking | 6 / 3 | 10 / 0 |
| Court clock lifetime | 1 / 1 | 4 / 0 |

| Run | Complete | Files | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- | --- | --- |
| base-git-all | True | 296 | 1740 | 1667 | 56 | 17 |
| candidate-a-strict | True | 28 | 122 | 122 | 0 | 0 |
| candidate-a-all | True | 301 | 1753 | 1680 | 56 | 17 |

| Failure comparison | Count |
| --- | --- |
| new | 0 |
| inherited | 56 |
| resolved | 0 |
| missingBaseFiles | 0 |

| Inherited failure name |
| --- |
| tests/act_compact.test.mjs :: activities retain actual state counts and every authored coach key |
| tests/audio_review.test.mjs :: Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit anh_trang_bien male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit cong_so male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit hai_dang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit long_van male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit pho_cang male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit phuong_do male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit tet male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu female assets_lite |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets |
| tests/char/n2_b2.test.mjs :: B2 independent audit trung_thu male assets_lite |
| tests/char/n2_b2.test.mjs :: B2 pinned local assets commit contains every exact full/lite blob |
| tests/char/n2_b2.test.mjs :: B2 protects any triangle corner strictly above .30 joint weight |
| tests/char/n2_b2.test.mjs :: B2 repack removes dead bytes and retains strided accessor values |
| tests/en_polish.test.mjs :: phone contact, call and quest labels have EN paths |
| tests/ld_invite.test.mjs :: first page code transfer delta stays under 10 KiB and art references have provenance |
| tests/ld_invite.test.mjs :: front door pictures and OG art match approved provenance |
| tests/ld_invite.test.mjs :: invitation uses the site mode and preserves legal, age, identity and boot hooks |
| tests/ld_queue_frontage.test.mjs :: tests/ld_queue_frontage.test.mjs |
| tests/ld_queue_server.test.mjs :: tests/ld_queue_server.test.mjs |
| tests/net/economy_review.test.mjs :: all sixteen N2 full assets split below Pages limit; actor parser receives reassembled bytes, lite loads whole |
| tests/net/helmet_relb_regression.test.mjs :: shipped N1 normals stay bit-identical; cover owns only position, with no stale tangent |
| tests/net/helmet_relb_regression.test.mjs :: shipped actor spawn timing sample (owned geometry, 30 fresh clones) |
| tests/net/helmet_remote_relb.test.mjs :: local motorcycle passenger root is seat minus .86 and N1 uses the ride hip offset |
| tests/net/icons.test.mjs :: manifest and favicon reference exact approved F3 branded derivatives |
| tests/npc_talk_runtime.test.mjs :: dialogue adds a social line, keeps original story lines, language and completion action |
| tests/pages/build_pages.test.mjs :: deploy_pages: giữ cổng cấm phát hành; khi được phép kiểm đăng nhập thì thoát 2, không lộ tài khoản |
| tests/preship_fixset.test.mjs :: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice |
| tests/preship_fixset.test.mjs :: rollback executes recovery in order when cleanup fails (all production calls stubbed) |
| tests/preship_fixset.test.mjs :: rollback executes recovery in order when cleanup succeeds (all production calls stubbed) |
| tests/tour_overlay_policy.test.mjs :: save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock |
| tests/ui3_brand.test.mjs :: tests/ui3_brand.test.mjs |
| tests/wave7_atlas.test.mjs :: tests/wave7_atlas.test.mjs |

The earlier base-all run used the complete reconstructed CD9 tree but lacked its own Git metadata, so its traffic CLI smoke failed at revision lookup. The selected base-git-all run repeats the whole suite after creating an independent local baseline commit. Earlier raw logs remain retained; no runtime or assertions changed for this environment correction.

## Remaining-target first causes

Classification reads the attached CD9 episodes and CD8 simultaneous first-cause chains before target edits. No timeout or retirement is counted as a physical path repair.

| T3 bubble | CD9 maximum seconds | Episodes over120s | CD8 episode classes | Largest first-cause chain |
| --- | --- | --- | --- | --- |
| 7 | 581.95 | 93 | {'b': 70, 'a': 22, 'd': 1} | [(1194, 505, 0, 'unsigYield', [{'reason': 'kinematicBlocker', 'to': 1092, 'edge': 199, 'kind': 'underbone'}]), (1092, 199, 1, 'conflict', [{'reason': 'kinematicBlocker', 'to': 1194, 'edge': 505, 'kind': 'hatch'}, {'reason': 'conflictBlocker', 'to': 960, 'edge': 199, 'kind': 'underbone'}]), (960, 199, 0, 'unsigYield', [{'reason': 'kinematicBlocker', 'to': 1194, 'edge': 505, 'kind': 'hatch'}])] |
| 9 | 1782.65 | 300 | {'c': 213, 'b': 47, 'a': 28, 'd': 12} | [(294, 662, 1, 'unsigYield', [{'reason': 'kinematicBlocker', 'to': 275, 'edge': 668, 'kind': 'scooter'}]), (275, 668, 0, 'unsigYield', [{'reason': 'kinematicBlocker', 'to': 294, 'edge': 662, 'kind': 'bigscooter'}, {'reason': 'rollbackBlocker', 'to': 294, 'edge': 662, 'kind': 'bigscooter'}])] |

## Acceptance and still open

| Gate | Pass |
| --- | --- |
| coverage | True |
| headline | True |
| harness | True |
| cd8Floor | True |
| safety | True |
| frameCost | True |
| performanceStateHashes | True |
| strictTests | True |
| wholeTests | True |
| focusedRegressions | True |
| frozenObserver | True |
| frozenPlan | True |
| runtimeMatchesMeasurement | True |
| protectedFiles | True |
| atLeastTwoP0 | False |
| motion | True |
| motionSource | True |

- P0-1: the single-phase crossing at (-211,116) can still freeze. Waiting walkers now idle, but the movement defect remains open after rejected bounded-return and crossing proposals.
- P0-2: stale junction ownership remains. Margin agreement and whole-body off-route release proposals failed b25 retention.
- P0-3: directional exit-arm selection remains. The graph/swept-lane audit is retained; all physical-exit exclusion proposals failed headline retention.
- P0-4: walkers still enter the vehicle replan. Independent pavement routing and corner timeouts failed headline retention; queue reductions were not monotonic across areas.
- Ref42 admission still stops at its previous position. Both the broad member-mouth and ref42-only proposals failed retention; the kept full-width white-road stop is display-only.
- Unsignalised Phố Ga courts retain the previous one-cycle timeout. The old edge clock is cleared, but both shorter deadlines failed b13 retention.
- T1 b10: 1332.25s/123 episodes; live threshold 147.15s/41
- T1 b22: 1763.75s/28 episodes; live threshold 933.05s/29
- T3 b9: 1782.65s/300 episodes; live threshold 171.75s/236
- T3 b7: 581.95s/93 episodes; live threshold 305.95s/293
- Cold boot has no demonstrated consistent peak-heap reduction; measurements are Node cold-process results, with both requested cohorts recording their actual TIER1/LITE flags.
- Host screenshots remain to be taken at (-211,116), Phố Ga (684,13), and ref42/(-33.6,165.2). Review drawn-pose lag and one-way paint there; no browser or GPU is available in this container.
- TIER1 area [-5, 72] CPU mean increases 9.05% (median 8.80%). The unchanged pooled tier gate passes, but this local cost increase remains an explicit limitation.

## Evidence and reproduction

Raw per-cell gzip, source manifests/patches, rejected probes, motion hashes, CPU/boot pairs and test logs are under /work/evidence. Continuation repairs have individual format-patch exports under pieces/. The inherited pose/idle exports are explicitly reconstructed ordinary diffs because their original commit objects were not imported. The complete continuation series is exported separately. The observer, plan, seeds and js/mapdata.js remain protected. No dependency installation, browser run, push or history rewriting is used.

STATUS: NO-GO: fewer than two Priority 0 defects fixed
