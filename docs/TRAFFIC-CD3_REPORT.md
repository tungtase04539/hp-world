# TRAFFIC-CD3 — residual fixes and release verification

Updated 2026-10-30T04:09:02.042897+00:00. Worktree `C:/Users/Admin/hp-world-work/phaseD/traffic-cd`, branch `traffic-cd`, input `0d55198c`. Density remains **0.5**. No push or deploy.

**Verdict: NO-GO.** The combined patch is committed as `6dae9915`; the follow-up commit contains this report, the scoped compound rule, orphan-node routing guard, mixed-exit reservation guard and U-turn regression. Both unchanged strict stalls pass. The revised D7 gate passes all **18/18** area × tier × seed cells. However, D4 and some wait/retention bounds fail. The mixed-exit repair closes the named 15-minute examples but is **not a complete physical solution**: a new centre T3 seed-1 reciprocal rollback appears after minute 18. This tree must not be treated as a release candidate.

Evidence root: `C:/Users/Admin/hp-world-work/traffic-cd-out/cd3/`. Paths below are relative to it unless stated otherwise. Large JSON outputs are stored as `.json.gz`; `ARTIFACT_INDEX.json` records original hashes and sizes, and the summary readers accept either form. The requested external report is `C:/Users/Admin/hp-world-work/phaseD/traffic/TRAFFIC-CD3_REPORT.md`; this tracked copy contains the same text.

## Measurement and reproducibility

Read `RESIDUAL_ROOT_CAUSE.json` in full. Applied the supplied five-file `combined.diff` against `0d55198c`, with KNOWLEDGE in commit `6dae9915`. Final product bytes are preserved in `src-final/js/` and SHA-256 manifest `src-final/manifest.json`. The generated `js/mapdata.js`, density, server and acceptance fixtures/thresholds are unchanged.

The authoritative 15-minute matrix is `matrix-final/t{1,3}-s{1,2,3}.json`: 18 cells, three centres per run, `--instr --junctions`. Live is `../cd2/pending-owner-matrix-live/`; retained CD `6e32619e` is `../cd-final-v5/`. CD2 has the same congestion metrics as retained CD, but the retention comparison here reads CD itself. `SUMMARY.json` records every metric, mean, seed failure, D7 cell and merged-site screen.

The independent observer closure is `observer/`, copied from the original frozen v5 observer, including all JS dependencies. Main tool SHA-256: `8de6a1a640d1cae137cc5737579f8982876db9b6383e86fdfbaf7b12a0e74b55`. Every final matrix, D7 and site run records dependency hashes; these are checked against the live/CD observer closure. The inherited p8 matrix had three different observer-dependency hashes. It is provisional and is superseded by the fresh full matrix, even though the repeated headline metrics match. The old browser-p8 overlay also served CD2 JavaScript from `js/`, with new code accidentally nested under `js/js/`; it is excluded.

D4 is recomputed for every version as `100 × Σ(heldWhileGreen + stillNotHeld) / Σgreen.T` over the unchanged headline signal approaches. It is neither the global green counter nor an unweighted junction average. The tables therefore recompute the historical comparisons consistently. D5 uses completed waits from the frozen observer. D7 uses whole-bubble crossing bins `[24:30]`, stopped-over-60-seconds count at index 29, and reports old retention as `[24:30] / [2:8]`. Optional spatial attribution remains enabled on both sides.

Commands and runners: `acceptance_d7.py` alternates adjacent live/current runs for each tier/seed; `acceptance_sites.py` runs the final matrix and two five-minute site screens; `cpu_pairs.py final src-final` performs three alternating CPU/wall pairs; `verify_render.py` waits for CPU completion before FPS, tour and the complete test suite. Browser ports are 17620, 17624 and 17630–17631, through `tools/qa/gpulock.mjs`. Headless exploratory wall times are not CPU certification.

## Physical root causes and changes

| Verifier requirement | Result | Evidence / limitation |
| --- | --- | --- |
| Orphan nodes | Fixed at the consumer | Tutorial nearest skips nodes with no outgoing roads. The `(564.3,138)` route to `(0,0)` is 800–1000 m and has valid directed legs. Node IDs remain stable. |
| Unsignalised compounds | Scoped; still mixed locally | Only compact three-member groups (diameter ≤26 m) with a connector shorter than member `rad+3` can merge. Actual polyline length is used, rather than endpoint distance. Global compounds fall from 24 to 5; only one is a new unsignalised compound. Every remaining site has two short candidate/current screens below. |
| Car/bike same-exit rollback | Partial | Physically separated mixed entrants converging into the same exit lane/envelope serialize with an 8 m reservation gap. First grant precedes the later entrant; both orders clear the synthetic 20 Hz merge with zero rollback/overlap/recovery. A later 30-minute real-network pair still locks; see the residual below. |
| Right-lane U-turn | Fixed | A U-turn from the right crosses non-U-turn traffic to its left. Symmetric conflict assertions cover both call orders. |

The combined base retains directed-edge owner release, sub-metre node contraction, two-in/two-out yield coverage, K/freezeLane at both admission points, the accepted turn-order assertion, elected-front fairness and the original 2.5 m gap for other same-exit slot followers. No old cross-axis product assertion was restored.

### Remaining mixed-exit rollback

In `d7-final/t3-s1.json`, centre snapshot at 1140 s: car **1788** and bike **1774** both own approach **954** (edge 477 dir 0), exit **634** (edge 317 dir 0), at signal **(-50,82.1)**. Car grant: **1123.30 s**; bike: **1124.35 s**. Car is at s≈80.7, lateral≈1.54; bike at s≈76.3, lateral≈5.401. They report each other as rollback blockers. The first box episodes appear at 1141.9/1142.5 s; the run ends with 38 box episodes, 194 stuck episodes and 14 recoveries. D7 still passes because late flow is 42.83/min versus live 10.33/min and stopped29 is 40 versus live 106. Passing revised D7 does not close this physical failure.

The exact pair and snapshot are retained in `residual-rollback.json`. The synthetic merge regression is a useful check of both grant orders, not proof that every real-road mixed pair is solved.

## Merged-box sites

All five remaining compounds were tested at T3 for five simulated minutes, seeds 1 and 2, with the bubble centred on the box. Each cell is **candidate → CD3**. These compare the whole final patch with `0d55198c`, not an isolated causal ablation of merging. Physical and headline detail is in `sites-{candidate,final}/` and `SUMMARY.json`. Four signal compounds already existed; the triangle at (303,179.5) is the only added compound. The rejected 12-member and seven-member groups and the (-385.5,-485.1) group are no longer compounded.

| Centre | Members | D2 seeds 1/2 | D8 seeds 1/2 | D6 seeds 1/2 | D5 p90 seeds 1/2 |
| --- | --- | --- | --- | --- | --- |
| (-33.6,165.2) | 2 signal | s1: 42 → 0<br>s2: 49 → 0 | 3 → 0<br>7 → 0 | 350 → 369<br>339 → 394 | 42.1 → 48.8<br>39.2 → 42.7 |
| (450.0,603.0) | 4 signal | s1: 34 → 17<br>s2: 17 → 8 | 0 → 5<br>0 → 0 | 206 → 205<br>200 → 248 | 93.4 → 110.7<br>80.7 → 82.8 |
| (303.0,179.5) | 3 yield | s1: 11 → 2<br>s2: 31 → 9 | 1 → 0<br>4 → 0 | 332 → 401<br>324 → 390 | 46.8 → 50<br>39.2 → 44.9 |
| (505.5,-245.0) | 3 signal | s1: 50 → 25<br>s2: 37 → 34 | 8 → 8<br>7 → 9 | 360 → 421<br>402 → 396 | 53.4 → 55.4<br>50.1 → 65 |
| (-50.0,82.1) | 2 signal | s1: 36 → 0<br>s2: 20 → 16 | 4 → 0<br>3 → 0 | 330 → 371<br>350 → 330 | 34.1 → 30.6<br>41.3 → 42.3 |

Local regressions remain visible: (450,603) seed 1 recoveries rise 0→5 and maximum wait 142.6→263.1 s; (505.5,-245) seed 2 box episodes rise 1→5 and recoveries 7→9. At the new triangle, seed 2 stuck/recovery counts improve (31→9, 4→0), while box episodes rise 0→3 (158.8 conflict vehicle-seconds) and p90 rises 39.2→44.9 s. The scoped merge is not declared city-wide regression-free.

## Targeted mechanism experiments

| External variant | Result | Disposition |
| --- | --- | --- |
| follow-diverge | T3 seed 2 centre: D3 0→2, D3s 0→50.5, D4 11.40→15.82; Cầu Đất p90 improves in some cells | Rejected; faster non-crossing followers violate retention elsewhere. |
| zipper-merge | Both strict views acquire 6 cumulative stalls; T1 seed 2 centre D4 becomes 18.11% | Rejected. |
| zipper-priority | Both strict views acquire 10 stalls; T1 seed 2 centre D4 becomes 23.79% | Rejected. |
| mixed-node | Clears the observed 30-minute central pair (D3=0), but both strict views acquire 4 stalls | Rejected. |
| mixed-clear | Both strict views acquire 2 stalls; ĐBP T3 seed 1 p90 becomes 88.1 s, max 307 s | Rejected. |

These new screens supplement the earlier p2.5/p8/p12, admission and lateral-shift probes. The retained p8 variant preserves both strict cases and improves the named 15-minute failures, but its residual is explicitly a release blocker. No threshold, recovery allowance, density or observer condition was relaxed to pass a probe.

## Fifteen-minute matrix

Three-seed means, recomputed from the same observer definition. CD is retained `6e32619e`. D3 has both episode count and conflict vehicle-seconds. D5 cells are mean / p90 / mean-of-seed-maxima, seconds.

### Centre

| Version | D1 s | D2 | D3 count / veh·s | D4 % | D5 mean / p90 / max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 live | 64 | 410.67 | 28.67 / 1695.8 | 8.65 | 41.23 / 76.17 / 272.07 | 430.67 | 67.67 |
| T3 CD | 32 | 107.67 | 1 / 3.1 | 8.77 | 16.47 / 31.9 / 67.4 | 959 | 21.67 |
| T3 CD3 | 32 | 4.33 | 0 / 0 | 11.39 | 17.7 / 35.07 / 70.67 | 1113.33 | 0 |
| T1 live | 64 | 211.33 | 84 / 4832.03 | 13.57 | 48.07 / 96.43 / 277.37 | 271.33 | 22.33 |
| T1 CD | 32 | 45.67 | 0 / 0 | 10.25 | 16.33 / 33.2 / 66.1 | 611.67 | 5.33 |
| T1 CD3 | 32 | 1 | 0 / 0 | 13.56 | 18.57 / 40.2 / 91.27 | 710.67 | 0 |

### ĐBP

| Version | D1 s | D2 | D3 count / veh·s | D4 % | D5 mean / p90 / max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 live | 64 | 427.33 | 45 / 6603.43 | 13.09 | 42.43 / 77.03 / 202.3 | 560 | 89 |
| T3 CD | 48 | 216.67 | 22.67 / 4108.87 | 9.99 | 31.27 / 58.43 / 417.43 | 1183.33 | 32.67 |
| T3 CD3 | 48 | 37.33 | 0.33 / 11.67 | 14.86 | 30 / 65.57 / 208.73 | 1597 | 0 |
| T1 live | 64 | 143.33 | 19.33 / 1457.17 | 12.02 | 63.03 / 159.1 / 412.7 | 406.33 | 21.33 |
| T1 CD | 48 | 28 | 3 / 244 | 10.99 | 23.37 / 40.83 / 162.9 | 713.33 | 4.67 |
| T1 CD3 | 48 | 4.33 | 0.33 / 0.2 | 11.52 | 21.17 / 39.1 / 100.8 | 831 | 0.33 |

### Cầu Đất

| Version | D1 s | D2 | D3 count / veh·s | D4 % | D5 mean / p90 / max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T3 live | 64 | 304 | 35.67 / 2665.2 | 44.83 | 71 / 180.17 / 425.47 | 196.67 | 64 |
| T3 CD | 48 | 107.67 | 0.67 / 432.4 | 35.38 | 37.03 / 79.8 / 320.6 | 654.67 | 7.67 |
| T3 CD3 | 48 | 95 | 0 / 25.87 | 34.54 | 45.37 / 120.17 / 300.73 | 820.33 | 8.67 |
| T1 live | 64 | 145 | 15 / 1165.83 | 36.03 | 76.6 / 147.67 / 309.77 | 176.67 | 20.33 |
| T1 CD | 48 | 63 | 1.33 / 108.9 | 30.83 | 44.9 / 105.37 / 254.5 | 498.33 | 5.67 |
| T1 CD3 | 48 | 67.33 | 0 / 3.9 | 31.75 | 49.53 / 134.5 / 285.1 | 516.67 | 3 |

### Failed live means and per-seed bounds

| Area | Tier | Metric | Live mean | CD3 mean |
| --- | --- | --- | --- | --- |
| Centre | 3 | D4 | 8.65 | 11.39 |
| ĐBP | 3 | D4 | 13.09 | 14.86 |
| ĐBP | 3 | D5max | 202.3 | 208.73 |

| Area | Tier | Seed | More than 10% worse than live |
| --- | --- | --- | --- |
| Centre | 3 | 1 | D4 4.56 → 13.72 |
| ĐBP | 3 | 1 | D4 14.49 → 19.84; D5max 159.8 → 230.6 |
| Centre | 3 | 2 | D4 4.66 → 11.4 |
| ĐBP | 3 | 2 | D5max 142.7 → 204.3 |
| Cầu Đất | 3 | 2 | D5p90 69.3 → 102.3 |
| Centre | 1 | 1 | D4 6.25 → 11.91 |
| Cầu Đất | 1 | 2 | D5p90 131.3 → 191.1 |
| ĐBP | 1 | 3 | D4 8.31 → 12.3 |

### Retention against CD

| Area | Tier | Seed | More than 10% worse than retained CD |
| --- | --- | --- | --- |
| Centre | 3 | 1 | D4 9.22 → 13.72 |
| Cầu Đất | 3 | 1 | D2 104 → 116; D5mean 38.7 → 47.5; D5p90 90.5 → 133.4 |
| Centre | 3 | 2 | D4 8.63 → 11.4; D5mean 17.5 → 19.4; D5p90 34.1 → 41; D5max 75.8 → 96.7 |
| Cầu Đất | 3 | 2 | D4 26.8 → 35.5; D5mean 27.6 → 42.8; D5p90 55.2 → 102.3; D8 1 → 10 |
| Cầu Đất | 3 | 3 | D5p90 93.7 → 124.8 |
| Centre | 1 | 1 | D4 8.43 → 11.91; D5mean 15 → 17.7; D5p90 30.7 → 36.6; D5max 70.1 → 82 |
| Cầu Đất | 1 | 1 | D5max 226.6 → 250.4; D8 2 → 3 |
| Centre | 1 | 2 | D4 8.51 → 12.51; D5max 59.1 → 82.9 |
| Cầu Đất | 1 | 2 | D5mean 42.1 → 55.3; D5p90 92.9 → 191.1; D5max 225.8 → 332.9 |
| Centre | 1 | 3 | D4 13.8 → 16.25; D5mean 19 → 22.5; D5p90 38.4 → 53.9; D5max 69.1 → 108.9 |
| Cầu Đất | 1 | 3 | D2 84 → 99; D4 32.47 → 39.65 |

Requested regression recovery, three-seed mean percent change CD→CD3:

| Area | Tier | Metric | CD → CD3 | Change |
| --- | --- | --- | --- | --- |
| Centre | 3 | D4 | 8.77 → 11.39 | 29.91% |
| Centre | 1 | D4 | 10.25 → 13.56 | 32.29% |
| ĐBP | 3 | D5p90 | 58.43 → 65.57 | 12.21% |
| Cầu Đất | 3 | D5p90 | 79.8 → 120.17 | 50.58% |
| Cầu Đất | 1 | D5p90 | 105.37 → 134.5 | 27.65% |

## D7 — revised gate and old ratio

**18/18 pass** the revised per-cell gate: late crossings/min ≥ live, and stopped >60 s at minute 29 ≤ live. The old ratio is informational and is not used to approve a cell. All 36 thirty-minute source/cell runs use the same frozen observer dependencies. `d7-{live,final}/` contains per-minute bins and continuous safety.

| Area | Tier | Seed | Late/min live → CD3 | Stopped29 live → CD3 | Old ratio % live → CD3 | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| Centre | 3 | 1 | 10.33 → 42.83 | 106 → 40 | 37.35 → 61.93 | PASS |
| ĐBP | 3 | 1 | 13.67 → 103.17 | 106 → 9 | 28.08 → 92.66 | PASS |
| Cầu Đất | 3 | 1 | 1.33 → 57.67 | 85 → 0 | 7.69 → 104.85 | PASS |
| Centre | 3 | 2 | 13.83 → 84.5 | 57 → 0 | 40.29 → 117.36 | PASS |
| ĐBP | 3 | 2 | 22 → 76.83 | 54 → 43 | 70.21 → 75.33 | PASS |
| Cầu Đất | 3 | 2 | 2.83 → 54.5 | 85 → 0 | 34.69 → 102.51 | PASS |
| Centre | 3 | 3 | 11.33 → 69 | 93 → 0 | 41.98 → 88.09 | PASS |
| ĐBP | 3 | 3 | 15.17 → 109.83 | 77 → 1 | 42.72 → 94.41 | PASS |
| Cầu Đất | 3 | 3 | 3 → 59.33 | 82 → 0 | 14.52 → 104.4 | PASS |
| Centre | 1 | 1 | 0.5 → 49.17 | 74 → 0 | 3.23 → 98.99 | PASS |
| ĐBP | 1 | 1 | 28.17 → 52.67 | 3 → 0 | 164.08 → 95.47 | PASS |
| Cầu Đất | 1 | 1 | 3.5 → 38.67 | 28 → 0 | 24.14 → 104.98 | PASS |
| Centre | 1 | 2 | 22.17 → 48.17 | 18 → 0 | 109.02 → 95.07 | PASS |
| ĐBP | 1 | 2 | 32.67 → 50.67 | 3 → 0 | 96.55 → 97.12 | PASS |
| Cầu Đất | 1 | 2 | 0.67 → 23.67 | 48 → 0 | 4.94 → 75.53 | PASS |
| Centre | 1 | 3 | 22.5 → 46.83 | 23 → 0 | 136.36 → 102.18 | PASS |
| ĐBP | 1 | 3 | 30.67 → 59 | 4 → 0 | 89.32 → 101.43 | PASS |
| Cầu Đất | 1 | 3 | 11.17 → 38.5 | 24 → 0 | 82.72 → 130.51 | PASS |

## Safety and tests

The full 18-cell final 15-minute matrix has zero conflicting-green seconds, uncontrolled legal approaches/entries, continuous overlaps, wrong-way steps and red entries. Maximum observed red is 48 s; two-head disagreement is zero. Continuous D9 covers 324000 sampled simulation steps in that matrix. The 18 final 30-minute cells also have zero continuous D9 violations; stalled/rollback pairs are retained as D2/D3 failures rather than hidden by the final overlap check.

Full required traffic suite plus tutorial routing: **PASS**, `suite-final.log`. 93/93 tests passed; 0 failures. Both original ten-minute strict fixtures report zero cumulative >60-second nonprogress vehicles and zero recoveries. Their fixtures, including the z:-86.1 fixture and cumulative/retired-ID checks, are unchanged.

New/extended regressions cover the tutorial orphan snap; symmetric right-lane U-turn conflict; same-exit car/bike slot conflicts; short versus long curved connectors at translated coordinates; and actual 20 Hz car/bike merges in both grant orders, with zero body overlap, rollback or recovery. `node --check` and `git diff --check` pass.

## Paired CPU and wall time — D11

| Area | Live median mean ms | CD3 median mean ms | Ratio | Live median p95 ms | CD3 median p95 ms |
| --- | --- | --- | --- | --- | --- |
| Centre | 0.75 | 0.18 | 0.24 | 1.53 | 0.49 |
| ĐBP | 0.8 | 0.21 | 0.27 | 1.79 | 0.73 |
| Cầu Đất | 0.43 | 0.15 | 0.35 | 0.87 | 0.52 |

Strict-wall paired medians: live 23.47 s, CD3 8.92 s, ratio **0.38×**. The unchanged current strict suite passes; baseline live exits 1 on its old logical stalls, not on import/startup errors. Pure CPU measurements are 60 fps, four simulated minutes per area at T3; startup is separate. Three adjacent pairs reverse the order on pair 2, with whole-host samples and timestamps. No own headless scout, browser or test workload overlaps these fresh timed runs. The 1.2× CPU gate passes. FPS is assessed separately.

## Chrome, diagnostics, FPS and images

`browser-final/` serves the verified final JavaScript directly under `js/`, not a nested overlay. Real Chrome through gpulock samples centre, ĐBP and Cầu Đất (326,606), day and night. All 12 upper/lower-head and countdown observations pass; all six complete pedestrian indication cycles pass. Browser page/console JS errors are zero and `diag-lite.log` exits 0 with **0 JS errors**. This certifies the observed indications and state transitions, not every possible pedestrian/vehicle interaction. The source-only staging host records one nonfatal `/assets/facades/full.png` 404 per fresh game; facade fallback is active. A clean full-asset network audit is not claimed.

Fresh FPS pairs use the complete exact `ea3e845a` JavaScript archive in `browser-site-ea/js/`, final code in `browser-site-current/js/`, the same static shell/assets, actual T2/adapter logged, and three alternating fresh-browser A/B pairs. `fps-final/browser.json` contains quiet-host samples, actual tier/GPU, frames and errors. Per-pair differences use independent fresh browsers; RAF frames are not treated as independent repetitions.

| Area | EA FPS | CD3 FPS | Paired FPS Δ ± CI95 | EA p95 ms | CD3 p95 ms | Paired p95 Δ ± CI95 |
| --- | --- | --- | --- | --- | --- | --- |
| central | 57.09 | 58.32 | 1.24 ± 1.02 | 25.7 | 24.37 | -1.33 ± 4.45 |
| dbp | 58.1 | 58.81 | 0.71 ± 2.11 | 24.63 | 22.8 | -1.83 ± 2.88 |
| caudat | 57.58 | 57.94 | 0.36 ± 3.01 | 25.17 | 23.9 | -1.27 ± 6.97 |

Quiet-host qualification: **PASS**. FPS JS errors: 0. All three area FPS means are higher and p95 means lower; every paired p95 interval includes zero. No slowdown is detected within the measured noise; no render optimization is claimed.

All six day/night wide images and signal close-ups were inspected. Water BFS reaches all five destinations; `water_debug.png` was inspected. `tour-final/` contains the fresh landmark/traffic/night tour and inspected contact sheets. These camera-placement fixtures do not alter the traffic clock or vehicle state; headless safety uses the normal camera and fixed fleet.

## Ship-bar decision

| Gate | Decision |
| --- | --- |
| Every D mean beats live; no seed >10% worse | FAIL — exact mean and seed failures above |
| CD retention at centre and Cầu Đất | FAIL — exact per-seed failures above |
| Revised D7, every area/tier/seed | PASS — 18/18; old ratios reported |
| Safety S1/S2/continuous D9/two heads | PASS in the measured final matrix and 30-minute runs |
| Both strict stalls and all traffic tests | PASS |
| D11 ≤1.2×, paired/interleaved | PASS |
| Three areas day/night; diag 0 JS errors | PASS for the traffic checks; optional facade asset 404 disclosed |
| FPS within noise | PASS in three quiet T2 pairs — no measured slowdown; paired intervals above |
| Physically consistent mixed same-exit merge | FAIL — 30-minute reciprocal rollback remains |

The next repair must preserve deterministic merge order through the swept curve, rather than only separating admission times. Extending every mixed grant to the node/exit clears one observed pair but reintroduces strict stalls; that tradeoff is rejected. Downstream storage and the slow 1240→1242 continuation still drive central held-green. The site table also requires attention before treating the restricted unsignalised compound as a release candidate.

Heavy trace files and duplicate JSON-in-log outputs from rejected probes are removed after retaining their compact metrics, patches, source hashes and the residual-pair proof. Final numerical evidence is kept compact/compressed outside Git; source snapshots and runners make the runs reproducible. No other worktree was modified, no asset/key was committed, and nothing was pushed or deployed.

STATUS: NO-GO: live D4/wait bounds and CD retention fail; mixed same-exit rollback persists after minute 18.
