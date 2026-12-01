# TRAFFIC-CD2 — targeted geometry, starvation and acceptance round

Updated 2026-10-29T22:01:46+00:00. Worktree `C:/Users/Admin/hp-world-work/phaseD/traffic-cd`, branch `traffic-cd`, input `6e32619e`. Density remains **0.5**. No push or deploy.

**Verdict: NO-GO.** CD2 keeps a narrowly verified reservation-ownership repair. Its full matrix and D7 minute bins are identical to CD `6e32619e`, preserving the Cầu Đất and centre gains. The ĐBP crossing jam, centre D4 seed bounds, D7 T1 seed bounds and both unchanged strict stall cases remain release blockers. Rejected geometry and arbitration variants are not integrated.

Evidence root: `C:/Users/Admin/hp-world-work/traffic-cd-out/cd2`. All relative evidence paths below refer to that directory. Heavy data and rejected source snapshots stay outside Git.

## Measurement and reproducibility

`pending-owner-matrix-live/` and `pending-owner-matrix/` contain the complete 3 centres × 2 tiers × 3 seeds × 15-minute matrix, `--instr --junctions`. Live and CD are run serially in alternating adjacent order for each tier/seed. `pending-owner-d7-live/` and `pending-owner-d7/` contain the six newly paired 30-minute central cases. `pending-owner-matrix-diff.json`, `pending-owner-d7-diff.json` and `pending-owner-acceptance-complete.json` record completion and retention. The earlier `control-*` directories are independent repeated CD controls.

The immutable measurementVersion 5 observer is `C:/Users/Admin/hp-world-work/traffic-cd-out/observer-v5b-miter/tools/qa/traffic_jam_metrics.mjs` (SHA-256 `8de6a1a640d1cae137cc5737579f8982876db9b6383e86fdfbaf7b12a0e74b55`). It is applied to both roots. Frozen source hashes are `src-live/manifest.json`, `src-cd/manifest.json`, `src-r4a/manifest.json`, and final CD2 `src-grant-pending-owner-base/manifest.json`. The source provenance is live `5c0b443a` at density 0.5, retained CD `6e32619e`, and R4A `abe41a10`; snapshot Git commits record hashes and must not be confused with those product revisions.

Commands: `python pending_matrix.py`; `python pending_d7.py`; `python cpu_pairs.py pending-owner src-grant-pending-owner-base`; `node --import ./tests/net/register.mjs <observer> --minutes 15 --centers "-5,72;150,-455;260,450" --seed N --instr --junctions --out <file>`, with `ROOT=<source>` and `HP_TIER=3|1`. `lab.py` records the exact command and wall time beside each result.

D4 is the sum of held-green and still-not-held front seconds divided by the sum of green seconds in the unchanged 200 m headline signal set. It is not an unweighted junction percentage or the unsignalised-front ratio. D5 includes completed waits as defined by the frozen observer; open waits are not silently added. D7 uses bins 24:30 divided by bins 2:8. Continuous D9 is sampled at every 0.05-second simulation step. CPU exploratory run time is not D11 evidence.

## Physical root causes and changes

### ĐBP at (-52,-676)

The starved entry is **edge 573, dir 0 / ref 1146, phase 0**. The front remains held on green even when final exit storage is available. `trace-cd/t3-s1.json.trace.json` and seed 2 distinguish conflict, lateral slot and exit-full causes. `trace-r4a/t3-s1.json.trace.json` provides the matching R4A comparison.

Bike 637 turns right from edge 478 / ref 956, granted at 325.15 s with entry/exit latitudes about 0.65/0.66 m. Bike 1029 continues straight, granted at 327.70 s with about 2.1828/2.8376 m. Their physical trajectories cross despite preserving the numeric lateral order. Both remain in reciprocal body rollback from about 330.35 s to the end of the run. Lateral coordinates on different outgoing roads have different axes; multiplying their differences does not prove non-crossing. The held phase-0 approach waits behind that phase-1 pair.

R4A has the same missing geometric crossing check. Its smaller queue is a flow/route outcome, not a correct alternate rule. Reverting Cầu Đất geometry would reintroduce measured failures. The tested repairs use actual lane/turn paths, body envelopes, route and lateral-slot commitment, and fair physical fronts; none uses junction coordinates. Every candidate is screened against the retained CD gains before selection.

Per-approach maximum completed wait, seconds:

| Entry ref | Phase | CD s1 | CD s2 | R4A s1 |
| --- | --- | --- | --- | --- |
| 520 | 0 | 30.15 | 54.65 | 40.4 |
| 956 | 1 | 143.25 | 50.1 | 55.75 |
| 1146 | 0 | 550.8 | 379.95 | 353.85 |
| 1191 | 1 | 112.95 | 48.8 | 56.15 |

### Centre unsignalised fronts

`trace-cd-centre/t3-s1.json.trace.json` attributes ref 52 at (41,59) to 754 conflict, 208 unsignalised-yield and 91 exit-full stopped-front samples. At 111 s a side bike can have about 69.91 m of exit storage for 13.6 m need, yet remain behind the continuing stream. Filtering owner-blocked candidates before the age election lets new main-road fronts bypass the older side front. Marked-lane front election also omits some physically parallel bike fronts. Ref 596 has 466 yield / 325 conflict / 196 exit-full samples; ref 1230 at (211,80.9) has 366 exit-full / 95 conflict / 77 yield samples. These 1 Hz diagnostic samples are not substituted for official D4.

Other confirmed cases are conservative shared-tail conflicts on 954→1240→1242 versus 1244→1240→1242, and a stale U-turn owner on 599→598 whose release compares an edge index instead of the directed ref. Narrow consistency fixes and broader physical-front/fairness variants were measured; passing the unchanged strict fixtures alone did not qualify a candidate.

### Grant lifecycle and H2 spacing

`lifecycle-cd/t3-s1.json.lifecycle.json` records an additional reservation-lifecycle error without changing any logical metric: a vehicle can hold an old junction while being granted a new one. Releasing the old junction calls the global `releasePending(a)` and deletes the new junction’s pending storage. The observation-only run exactly reproduces all control metrics. Counts are 146 foreign releases at ĐBP, 6 at centre and 4 at Cầu Đất. Most ĐBP events are at (-49.75,-554.97)→(-50.12,-574.96), distinct from the locked pair at (-52,-676). The integrated repair records the granting junction on each pending reservation and releases it only for that junction; normal entry/retirement cleanup still releases it unconditionally. The new `tests/net/traffic_pending.test.mjs` uses two generic four-arm junctions 20 m apart, proves downstream capacity survives upstream release, and proves entry into the reserved exit frees the pending capacity. It fails on CD and passes CD2 (`pending-owner-cleanup-proof.json`). This does not solve the separate crossing jam.

The independent Claude H2 diagnosis is partly present in CD: unpainted compound fallback lines already follow the member union, and compound route classification uses the admission margin. Painted lines retain authored projections. The complete spacing invariant is still missing: downstream storage is not capped at its own stop line, singleton route classification has a different margin, and the release window can extend beyond the next line.

`spacing-cd.json` audits downstream line minus upstream member-disc exit with a 2 m margin. Its 15.8 m requirement is explicitly a conservative diagnostic (10 m release plus a 5.8 m vehicle), not an acceptance threshold or a claim that every road needs that exact gap. Cầu Đất ref 1036 / e518 has only about 0.574 m; ref 1024 / e512 about 5.527 m. Centre ref 594 and ĐBP refs 1144/350/978 have negative gaps. These observations explain why line placement, release and storage cannot be fixed independently.

Measured H2 variants project unpainted yield lines to local arm trim and optionally cap storage at the downstream line. The independent pure-CD T3 seed-1 ablation (`h2-pure-cd-ablation.json`) gives ĐBP D5 max 550.8→319.9 s with trim, and 309.4 s with trim plus a storage cap. However, centre D2 rises 65→274/199, Cầu Đất D3 seconds rise 18→30.2, and Cầu Đất flow falls 752→627 (−16.6%) in both variants. The storage cap also raises ĐBP D8 38→64; trim alone gives 0. The same rules on the crossing-repair base are retained separately as `h2-trim-cross/` and `h2-trim-cap-cross/`. Replacing every painted line also regresses centre. These probes show useful local effects but fail retention and are rejected; none is called a complete solution of the spacing invariant.

### H3: internal arms get no phase

**Already covered by CD.** Internal-only carriageway arms do not generate a green phase. `tests/net/traffic_cd.test.mjs` checks actual plan arms, external controlled approaches, and translated compound connectors; all 12 geometry regressions pass. No additional H3 change is needed.

## Geometry inspected

The DBP crossing is plotted in `../geometry/dbp-pair-canvas.png` from `../dbp-pair-paths.json` and `../dbp_pair_geometry.mjs`. It was opened and visually inspected. It is an offline explanation of actual lane paths and frozen OBBs, not a Chrome capture. Existing Cầu Đất member, median and miter evidence remains valid because product geometry is unchanged.

## Targeted mechanism experiments

These are external one-seed T3, 15-minute screens on all three centres plus the unchanged strict pair. They are rejected probes, not full acceptance matrices or CPU certification. Changes are geometric or ownership rules; no acceptance threshold, fixture, density, ghost recovery, signal timer or generated map was edited.

| Variant | Strict >60s episodes O/V | Centre D2 | Centre D4 % | ĐBP D5max s | Cầu D3s | Cầu p90 s | Cầu D6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| control-cd | 81/38 control | 65 | 9.22 | 550.8 | 18 | 90.5 | 752 |
| cross-replace | 70/51 | 76 | 10.66 | 138.4 | 205.4 | 79.9 | 749 |
| exact-reservations-margin | 1/1 | 135 | 9.26 | 161.8 | 24 | 89.9 | 912 |
| fair-barrier-exact | 0/0 | 64 | 12.22 | 121.2 | 954.8 | 91.6 | 749 |
| ped-commit-curb-projected | 0/0 | 37 | 16.38 | 202.6 | 0.2 | 73.7 | 734 |
| ped-commit-curb-exact | 38/38 | 47 | 12.03 | 232.2 | 0 | 56.6 | 776 |
| h2-trim-base | not rerun | 274 | 6.2 | 319.9 | 30.2 | 75.6 | 627 |
| h2-trim-cap-base | not rerun | 199 | 5.04 | 309.4 | 30.2 | 75.6 | 627 |
| h2-trim-cross | 84/78 | 111 | 12.94 | 228.5 | 3.3 | 56 | 502 |
| h2-trim-cap-cross | 57/57 | 101 | 14.94 | 363.4 | 3.3 | 56 | 502 |
| turn-position-v2-cross | 78/95 | 225 | 7.39 | 169.8 | 0 | 111.6 | 595 |
| path-follow-base | 82/67 | 137 | 10.12 | 292.6 | 70.1 | 102.1 | 719 |
| staged-authority-cross | 66/48 | 127 | 9.77 | 260.9 | 205.4 | 79.9 | 749 |
| turn-cross-local | 74/83 | 110 | 10.16 | 496.2 | 130.4 | 105.3 | 731 |
| owner-directed-near | 68/70 | 275 | 8.12 | 550.8 | 17.8 | 119.5 | 744 |
| grant-pending-owner-base | 81/38 | 65 | 9.22 | 550.8 | 18 | 90.5 | 752 |
| grant-pending-owner-cross | 70/51 | 76 | 10.66 | 138.4 | 205.4 | 79.9 | 749 |
| grant-pending-owner-scoped-cross | 12/12 | 105 | 10.01 | 158.8 | 0 | 56.6 | 776 |
| grant-pending-owner-fair | 0/0 | 64 | 12.22 | 121.2 | 954.8 | 91.6 | 749 |
| grant-pending-owner-ped | 38/38 | 47 | 12.03 | 229.5 | 0 | 56.6 | 776 |
| grant-pending-owner-projected | 0/0 | 37 | 16.38 | 203.7 | 0.2 | 73.7 | 734 |
| scoped-mixed | 24/24 | 6 | 10.67 | 158.8 | 4.4 | 104.6 | 944 |
| scoped-mixed-union | 10/10 | 204 | 32.26 | 279 | 21.8 | 98.8 | 893 |
| scoped-mixed-noreverse | 53/53 | 224 | 12.31 | 147.7 | 4.4 | 104.6 | 944 |
| scoped-mixed-coherent-noreverse | 44/44 | 215 | 9.33 | 152.4 | 2.8 | 107.6 | 929 |
| scoped-mixed-body | 0/0 | 38 | 11.61 | 197.3 | 243.8 | 91.4 | 922 |
| scoped-mixed-body-suffix | 0/0 | 96 | 14.43 | 205.3 | 328.1 | 79.5 | 844 |
| scoped-mixed-stable | 24/24 | 6 | 10.67 | 158.8 | 4.4 | 104.6 | 944 |
| scoped-mixed-fairped | 3/3 | 80 | 8.46 | 201.2 | 329.1 | 72.4 | 926 |
| scoped-mixed-envelope | 42/45 | 128 | 12.01 | 404.6 | 33.4 | 96.4 | 772 |
| same-lane-cross | 87/38 | 162 | 27.96 | 426 | 205.4 | 79.9 | 749 |

### Strict stall root causes and independent proofs

The original-view fixture and its junction-in-view variant are executed unchanged. A first-stall trace on the directed-ownership/crossing scout exposes bikes 907 and 772 on e617/e136 around (238,75). The mixed one-way node at (233.36,70.52) has two incoming and two outgoing arms and is skipped by the old virtual-node condition. Adding authority removes that pair but exposes short U-turn loops on e299. A body-envelope/authority combination passes both strict fixtures, yet worsens centre D4 and Cầu Đất D3 seconds, so it is rejected. Evidence: `src-grant-pending-owner-scoped-cross-first-stalls.json`, `src-scoped-mixed-first-stalls.json`, `mixed-static-audit.json`.

`root-cause-regressions.json` records three independent generic fixtures that fail CD and pass the corresponding experimental repair: lateral order across different exit axes (`divergent-order.test.mjs`), foreign pending-reservation release (`pending-owner.test.mjs`) and missing mixed-node admission (`mixed-merge.test.mjs`). Only the reservation repair meets retention and is integrated. The static mixed-node audit includes legal internal arms; absence of a control by itself is not proof of an uncovered external arm.

The official centre D4 also includes repeated holds at the signal near (-50,82.1), particularly approach ref 954. Shared continuation tails and late clearance of moving owners explain holds distinct from the unsignalised-front diagnostic samples. `inspect_signal_conflicts.py` retains that separate attribution.

## Full live@0.5 versus final CD2 matrix

Every cell is **live → final CD2**, under the identical observer. Final product bytes equal the sealed `src-grant-pending-owner-base/js/` snapshot; all matrix metrics match retained CD `6e32619e`. D3s is conflict vehicle-seconds; D4 is percent; D5 is seconds.

### T3, per seed

| Centre | Seed | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 64 → 32 | 364 → 65 | 11 → 0 | 439 → 0 | 4.56 → 9.22 | 33.8 → 16 | 64.3 → 30.2 | 141.8 → 59.6 | 379 → 976 | 54 → 9 |
| ĐBP | 1 | 64 → 48 | 391 → 261 | 43 → 11 | 8082.9 → 4289.1 | 14.49 → 11.93 | 40.9 → 29.2 | 79.4 → 46.4 | 159.8 → 550.8 | 584 → 1151 | 68 → 38 |
| Cầu Đất | 1 | 64 → 48 | 362 → 104 | 70 → 0 | 4597.2 → 18 | 48.61 → 38.16 | 95.2 → 38.7 | 278.5 → 90.5 | 618.6 → 347.8 | 255 → 752 | 73 → 14 |
| Centre | 2 | 64 → 32 | 393 → 105 | 21 → 1 | 1159.8 → 0 | 4.66 → 8.63 | 32.4 → 17.5 | 62.8 → 34.1 | 163.7 → 75.8 | 532 → 997 | 57 → 18 |
| ĐBP | 2 | 64 → 48 | 464 → 274 | 14 → 38 | 1303.7 → 6197.5 | 10.49 → 8.66 | 38.6 → 29.6 | 66.4 → 48.8 | 142.7 → 380 | 496 → 988 | 111 → 55 |
| Cầu Đất | 2 | 64 → 48 | 225 → 100 | 12 → 2 | 1263.7 → 1265.2 | 36.19 → 26.8 | 43.2 → 27.6 | 69.3 → 55.2 | 304.4 → 272 | 124 → 451 | 56 → 1 |
| Centre | 3 | 64 → 32 | 475 → 153 | 54 → 2 | 3488.6 → 9.3 | 16.72 → 8.45 | 57.5 → 15.9 | 101.4 → 31.4 | 510.7 → 66.8 | 381 → 904 | 92 → 38 |
| ĐBP | 3 | 64 → 48 | 427 → 115 | 78 → 19 | 10423.7 → 1840 | 14.29 → 9.38 | 47.8 → 35 | 85.3 → 80.1 | 304.4 → 321.5 | 600 → 1411 | 88 → 5 |
| Cầu Đất | 3 | 64 → 48 | 325 → 119 | 25 → 0 | 2134.7 → 14 | 49.69 → 41.17 | 74.6 → 44.8 | 192.7 → 93.7 | 353.4 → 342 | 211 → 761 | 63 → 8 |

### T1, per seed

| Centre | Seed | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 64 → 32 | 225 → 72 | 54 → 0 | 3130.1 → 0 | 6.25 → 8.43 | 37.8 → 15 | 62.6 → 30.7 | 209.2 → 70.1 | 243 → 573 | 11 → 9 |
| ĐBP | 1 | 64 → 48 | 185 → 27 | 41 → 6 | 3492.1 → 447.5 | 18.27 → 11.41 | 70.9 → 24.1 | 187.8 → 40.6 | 498.2 → 201.7 | 306 → 703 | 44 → 5 |
| Cầu Đất | 1 | 64 → 48 | 171 → 57 | 23 → 0 | 1661.7 → 11.4 | 38.54 → 32.8 | 80.2 → 46.4 | 158.8 → 105.3 | 263.8 → 226.6 | 192 → 500 | 27 → 2 |
| Centre | 2 | 64 → 32 | 193 → 57 | 66 → 0 | 4530.4 → 0 | 16.06 → 8.51 | 39.9 → 15 | 75.8 → 30.5 | 201.8 → 59.1 | 300 → 569 | 27 → 7 |
| ĐBP | 2 | 64 → 48 | 143 → 29 | 17 → 2 | 869.7 → 245 | 9.47 → 12.67 | 62.3 → 24.7 | 160.4 → 43.4 | 493.2 → 213.9 | 432 → 708 | 15 → 8 |
| Cầu Đất | 2 | 64 → 48 | 135 → 48 | 12 → 2 | 1206.3 → 247.6 | 31.02 → 27.23 | 64.8 → 42.1 | 131.3 → 92.9 | 338.5 → 225.8 | 131 → 500 | 18 → 7 |
| Centre | 3 | 64 → 32 | 216 → 8 | 132 → 0 | 6835.6 → 0 | 18.38 → 13.8 | 66.5 → 19 | 150.9 → 38.4 | 421.1 → 69.1 | 271 → 693 | 29 → 0 |
| ĐBP | 3 | 64 → 48 | 102 → 28 | 0 → 1 | 9.7 → 39.5 | 8.31 → 8.9 | 55.9 → 21.3 | 129.1 → 38.5 | 246.7 → 73.1 | 481 → 729 | 5 → 1 |
| Cầu Đất | 3 | 64 → 48 | 129 → 84 | 10 → 2 | 629.5 → 67.7 | 38.53 → 32.47 | 84.8 → 46.2 | 152.9 → 117.9 | 327 → 311.1 | 207 → 495 | 16 → 8 |

### Three-seed means

| Centre | Tier | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 3 | 64 → 32 | 410.67 → 107.67 | 28.67 → 1 | 1695.8 → 3.1 | 8.65 → 8.77 | 41.23 → 16.47 | 76.17 → 31.9 | 272.07 → 67.4 | 430.67 → 959 | 67.67 → 21.67 |
| ĐBP | 3 | 64 → 48 | 427.33 → 216.67 | 45 → 22.67 | 6603.43 → 4108.87 | 13.09 → 9.99 | 42.43 → 31.27 | 77.03 → 58.43 | 202.3 → 417.43 | 560 → 1183.33 | 89 → 32.67 |
| Cầu Đất | 3 | 64 → 48 | 304 → 107.67 | 35.67 → 0.67 | 2665.2 → 432.4 | 44.83 → 35.38 | 71 → 37.03 | 180.17 → 79.8 | 425.47 → 320.6 | 196.67 → 654.67 | 64 → 7.67 |
| Centre | 1 | 64 → 32 | 211.33 → 45.67 | 84 → 0 | 4832.03 → 0 | 13.57 → 10.25 | 48.07 → 16.33 | 96.43 → 33.2 | 277.37 → 66.1 | 271.33 → 611.67 | 22.33 → 5.33 |
| ĐBP | 1 | 64 → 48 | 143.33 → 28 | 19.33 → 3 | 1457.17 → 244 | 12.02 → 10.99 | 63.03 → 23.37 | 159.1 → 40.83 | 412.7 → 162.9 | 406.33 → 713.33 | 21.33 → 4.67 |
| Cầu Đất | 1 | 64 → 48 | 145 → 63 | 15 → 1.33 | 1165.83 → 108.9 | 36.03 → 30.83 | 76.6 → 44.9 | 147.67 → 105.37 | 309.77 → 254.5 | 176.67 → 498.33 | 20.33 → 5.67 |

### Mean and per-seed gates

| Centre | Tier | Mean failures | Seed >10% worse |
| --- | --- | --- | --- |
| Centre | 3 | D4 | s1 D4 4.56 → 9.22; s2 D4 4.66 → 8.63 |
| ĐBP | 3 | D5max | s1 D5max 159.8 → 550.8; s2 D3 14 → 38; s2 D3s 1303.7 → 6197.5; s2 D5max 142.7 → 380 |
| Cầu Đất | 3 | PASS | PASS |
| Centre | 1 | PASS | s1 D4 6.25 → 8.43 |
| ĐBP | 1 | PASS | s2 D4 9.47 → 12.67; s3 D3 0 → 1; s3 D3s 9.7 → 39.5 |
| Cầu Đất | 1 | PASS | PASS |

## Retention against CD 6e32619e and comparison with R4A

The full 18-cell CD2 comparison has **0% regression against CD** on every D metric, at all three centres and both tiers. Fleet population counts/groups also match; the volatile `stats().ms` timing field is excluded from population equality. See `pending-owner-matrix-diff.json`. The Cầu Đất three-seed means and all per-seed live bounds pass at both tiers. This preserves the CD improvements; it does not resolve CD2’s remaining blockers.

At ĐBP T3 seed 1, R4A `abe41a10` → retained CD is D2 117→261, D3 count 7→11, D3s 617.4→4289.1, D5 max 353.9→550.8, D6 1417→1151 and D8 6→38. The matching R4A trace confirms the same geometric failure, not a correct treatment that can simply be restored.

## D7, D11, browser and regression checks

### D7: 30-minute flow retention

All six paired central cases retain complete minute bins. The two T1 failures remain failures even though CD has higher absolute late flow.

| Tier | Seed | Live | CD2 | Per-seed gate |
| --- | --- | --- | --- | --- |
| 3 | 1 | 37.35% (27.67→10.33 crossings/min) | 70.03% (66.17→46.33 crossings/min) | PASS |
| 3 | 2 | 40.29% (34.33→13.83 crossings/min) | 103.37% (64.33→66.5 crossings/min) | PASS |
| 3 | 3 | 41.98% (27→11.33 crossings/min) | 138.1% (49→67.67 crossings/min) | PASS |
| 1 | 1 | 3.23% (15.5→0.5 crossings/min) | 86.35% (45.17→39 crossings/min) | PASS |
| 1 | 2 | 109.02% (20.33→22.17 crossings/min) | 87.17% (44.17→38.5 crossings/min) | FAIL >10% |
| 1 | 3 | 136.36% (16.5→22.5 crossings/min) | 102.29% (43.67→44.67 crossings/min) | FAIL >10% |

Three-seed arithmetic means of D7 retention percentages (the preceding table retains exact raw bin provenance):

| Tier | Mean live D7 % | Mean CD2 D7 % |
| --- | --- | --- |
| 3 | 39.87 | 103.83 |
| 1 | 82.87 | 91.94 |

### D11: alternating adjacent serial CPU pairs

Three pairs use a 4-minute, 60 Hz frame loop per centre and the unchanged strict pair for wall time, with final chronological order CD/live, live/CD, CD/live. Pair labels are 1, 2 and replacement 0: the complete first attempt for pair 0 overlapped an own full-suite rerun, is preserved under `superseded-p0-own-suite-overlap/`, and is excluded. `selection.json` records the replacement and timestamps. No own CPU scouts overlap these acceptance measurements. Whole-host load samples remain in `pending-owner-cpu-pairs/manifest.json` and each frame JSON. Other agents are active; these paired comparisons, not isolated exploratory times, support the result.

| Pair | Centre | Live mean ms | CD mean ms | Ratio | Live p95 ms | CD p95 ms |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Centre | 0.771855 | 0.186541 | 0.2417 | 1.6633 | 0.5047 |
| 0 | ĐBP | 0.734893 | 0.202603 | 0.2757 | 1.5173 | 0.6871 |
| 0 | Cầu Đất | 0.418257 | 0.132316 | 0.3164 | 0.8384 | 0.4507 |
| 1 | Centre | 1.083822 | 0.213426 | 0.1969 | 2.2325 | 0.6408 |
| 1 | ĐBP | 1.121354 | 0.27181 | 0.2424 | 2.2734 | 0.8481 |
| 1 | Cầu Đất | 0.577022 | 0.197788 | 0.3428 | 1.1724 | 0.5976 |
| 2 | Centre | 1.025445 | 0.298961 | 0.2915 | 2.1734 | 0.8799 |
| 2 | ĐBP | 1.078749 | 0.302096 | 0.28 | 2.4074 | 0.9132 |
| 2 | Cầu Đất | 0.651385 | 0.22491 | 0.3453 | 1.2705 | 0.7449 |

| Centre | Median live mean ms | Median CD mean ms | Ratio of medians | D11 |
| --- | --- | --- | --- | --- |
| Centre | 1.025445 | 0.213426 | 0.2081 | PASS ≤1.2 |
| ĐBP | 1.078749 | 0.27181 | 0.252 | PASS ≤1.2 |
| Cầu Đất | 0.577022 | 0.197788 | 0.3428 | PASS ≤1.2 |

| Pair | Live strict wall s | CD strict wall s | Ratio |
| --- | --- | --- | --- |
| 0 | 22.9895 | 9.09897 | 0.3958 |
| 1 | 32.46159 | 13.9603 | 0.4301 |
| 2 | 36.67262 | 9.74463 | 0.2657 |

Strict-test ratio of median wall times: **0.30019**. Logical test failures are not converted to passes by lower CPU cost.

### Browser, FPS and diagnostics

The first exact-source browser attempt is preserved under `browser-pending-owner/`: its baseline could not start because the earlier staging directory had 25 missing files, including main/audio/world and Three.js modules. It produced no FPS sample and is excluded. The final baseline is freshly extracted from the complete ea3e845a archive into `browser-site-ea-final/`; every extracted file is hashed against that archive before launch. `browser-pending-owner-final-provenance.json` records the complete baseline and candidate closure. No current modules are mixed into the baseline.

Chrome is launched only through `tools/qa/gpulock.mjs` on assigned ports 17600–17639. Earlier `browser-cd-functional/browser.json` covers centre, ĐBP and Cầu Đất (326,606), day/night: errors `[]`, per-view diagnostics `[]`, `diagExit=0`, both mesh head/digit checks and six complete pedestrian-cycle checks pass. The wide/head contact sheets were opened and visually reviewed. That functional run overlapped exploratory CPU work and is not FPS certification.

The final-source paired run is `browser-pending-owner-final/`, using complete `ea3e845a` static/JavaScript as required by R3_SPEC FPS A/B, and a complete HEAD shell plus the exact sealed CD2 JavaScript for current. No selective live@0.5 overlay is mixed into the ea3e845a baseline. Source provenance: `browser-pending-owner-final-provenance.json`. Three adjacent pairs alternate baseline/current, current/baseline, baseline/current. Before each browser, the unchanged harness waits up to 180 s for ten consecutive seconds below 20% whole-host CPU. Own CPU scouts remain stopped for the measurement. Day/night camera placement is a declared QA fixture; traffic clocks run normally.

Final-source paired-browser status: {"failure": null, "diagExit": 0, "meshChecks": true, "pedestrianChecks": true}.

Fresh exact-source browser acceptance is **FAIL** because [{"revision": "current", "view": "caudat", "check": {"parkHit": 1}, "diag": []}, {"revision": "baseline", "view": "caudat", "check": {"parkHit": 1}, "diag": []}]; heads, pedestrian cycles and diag are otherwise clean.

| Run | Revision | Tier | Quiet | Errors | Failed HTTP | FPS / p95 |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | baseline | 2 | False | 0 | 0 | central: 47.4 fps / 32.9 ms, dbp: 55.96 fps / 25.9 ms, caudat: 53.13 fps / 26.1 ms |
| 1 | current | 2 | False | 0 | 0 | central: 52.7 fps / 29.3 ms, dbp: 53.87 fps / 31.3 ms, caudat: 56.13 fps / 28.9 ms |
| 2 | current | 2 | True | 0 | 0 | central: 43.83 fps / 49.2 ms, dbp: 57.84 fps / 27.1 ms, caudat: 57.64 fps / 24.3 ms |
| 3 | baseline | 2 | False | 0 | 0 | central: 39.38 fps / 46.2 ms, dbp: 57.14 fps / 25.5 ms, caudat: 55.02 fps / 30.4 ms |
| 4 | baseline | 2 | False | 0 | 0 | central: 53.73 fps / 25.7 ms, dbp: 58.13 fps / 23.8 ms, caudat: 50.72 fps / 31.9 ms |
| 5 | current | 2 | False | 0 | 0 | central: 51.55 fps / 34.9 ms, dbp: 56.87 fps / 26.1 ms, caudat: 55.4 fps / 28.6 ms |
| night | current-night | 2 | — | 0 | not recorded | central: not sampled, dbp: not sampled, caudat: not sampled |

All three raw pair differences; Student-t CI95 with df=2 is descriptive only when a pair fails quiet-host qualification. Individual RAF samples are not treated as independent replicates. The validity assessment below uses only complete pairs that pass the unchanged quiet-host rule.

| View | Pairs fps / p95 ms | Δfps mean [CI95] | Δp95 mean [CI95] |
| --- | --- | --- | --- |
| central | 47.4→52.7 / 32.9→29.3; 39.38→43.83 / 46.2→49.2; 53.73→51.55 / 25.7→34.9 | 2.52 [-7.66, 12.7] | 2.87 [-13.03, 18.77] |
| dbp | 55.96→53.87 / 25.9→31.3; 57.14→57.84 / 25.5→27.1; 58.13→56.87 / 23.8→26.1 | -0.89 [-4.44, 2.67] | 3.1 [-1.92, 8.12] |
| caudat | 53.13→56.13 / 26.1→28.9; 55.02→57.64 / 30.4→24.3; 50.72→55.4 / 31.9→28.6 | 3.44 [0.71, 6.16] | -2.2 [-13.5, 9.1] |

### FPS qualification

**NOT CERTIFIED: 0/3 complete pairs pass quiet-host qualification; a stable paired noise estimate is unavailable.** Rejected pairs: pair 0: quiet-host rule failed; pair 1: quiet-host rule failed; pair 2: quiet-host rule failed. The quiet rule remains ten consecutive one-second whole-host samples below 20%, with a 180-second bound.

| View | Qualified fps pairs, baseline→CD2 | Δfps mean [CI95] | Δp95 ms mean [CI95] |
| --- | --- | --- | --- |
| central | none | not estimable | not estimable |
| dbp | none | not estimable | not estimable |
| caudat | none | not estimable | not estimable |

CI95 treats adjacent browser pairs as independent units; it does not treat 180 RAF samples as 180 independent runs. A CI spanning zero reports unresolved change, not a tight equivalence bound.

### Safety and tests

The 18 final CD2 matrix cells have zero S1 conflicting-green seconds, zero S2 uncontrolled approaches/entries, zero continuous D9 overlaps/wrong-way/red entries and zero head disagreement. Full safety fields are retained in `report-safety.json`; normal-position snapshot checks do not replace the continuous observer.

The complete 16-file traffic suite, including the new ownership regression, is **82/84**, with **two failures**: the original-view and junction-in-view `traffic16_sim` assertions count 81 and 38 unique >60-second no-progress vehicle IDs respectively, including retired vehicles. All other 82 tests pass, including the 12 geometry regressions. Fixtures and thresholds are unchanged. Logs: `pending-owner-tests.log` and `.json`. Command: `node --import ./tests/net/register.mjs --test tests/traffic16*.test.mjs tests/coach_traffic.test.mjs tests/net/traffic*.test.mjs`.

## Ship bar — R3_SPEC §5

| Gate | Result |
| --- | --- |
| Cầu Đất live means and every per-seed bound | PASS, both tiers × three seeds |
| Centre/Cầu Đất retention against CD 6e32619e | PASS: every matrix metric identical; no population reduction |
| All centres, every D mean and per-seed bound | FAIL: centre D4; ĐBP D5 max and additional seed bounds |
| D7, 30 min × two tiers × three seeds | FAIL: T1 seeds 2 and 3 |
| D11 ≤1.2× live at every centre | PASS: fresh three paired medians |
| S1/S2/continuous D9/two-head rule | Headless PASS; final-source rendered heads/pedestrians shown above |
| FPS and p95 within noise on a quiet host | NOT CERTIFIED: 0/3 complete pairs pass quiet-host qualification; a stable paired noise estimate is unavailable |
| Chrome three areas, day/night; diag 0 | FAIL; see browser evidence |
| All traffic tests, both strict stalls | FAIL: 82/84, same strict pair still fails |

## Delivery and remaining work

The integrated change is limited to pending-reservation ownership and its new regression. Root-cause geometry, ownership traces, controlled counterfactuals, source hashes and all raw matrices remain available for review. UTF-8 KNOWLEDGE.md and a tracked copy of this report are committed with the repair. Existing fixtures, thresholds, density, generated map and server are unchanged. No push or deployment. A follow-up must jointly fix physical divergent paths, short-link ownership/storage and fair admission without sacrificing the retained centre/Cầu Đất metrics; the rejected strict-pass variants demonstrate why merely passing the two stall fixtures is insufficient.

STATUS: NO-GO: centre/ĐBP metric bounds, D7 T1 seed bounds and both unchanged traffic16_sim stall cases fail. FPS is not certified.
