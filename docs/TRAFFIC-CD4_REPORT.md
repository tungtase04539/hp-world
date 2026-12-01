# TRAFFIC-CD4 — physical swept-path and storage fixes

Updated 2026-10-30T08:51:28.790289+00:00. Worktree `C:/Users/Admin/hp-world-work/phaseD/traffic-cd`, branch `traffic-cd`, base `b8ba9f3d`. Density remains **0.5**. No push or deploy.

**Verdict: NO-GO.** The candidate is substantially safer and faster than CD3, but the required per-seed D4 bound and several centre retention bounds still fail; one revised D7 cell also fails. The strict stalls remain at zero and no reciprocal rollback pair is observed.

Evidence root: `C:/Users/Admin/hp-world-work/traffic-cd-out/cd4/`. The frozen observer closure is `cd3/observer/`; live and retained CD are unchanged.

## Measurement and reproducibility

The authoritative candidate matrix is `SUMMARY-final.json` (18 fifteen-minute cells) and `final-long/` (18 thirty-minute cells). All runs use the same observer hashes as CD3. `src-final/js/` is the instrumented closure; the product tree is the uninstrumented equivalent. Generated `js/mapdata.js` is unchanged.

## Physical changes and rejected designs

- Same-approach and cross-approach admission uses swept OBB bodies at actual committed lateral offsets and half-widths. Curves retain their cubic/quadratic/U-turn branch while quantizing to 0.25 m lateral and 0.5 m radius bins. Release is at the physical conflict point. Common lane geometry is warmed at junction build; committed multi-link profiles and body-pair frontiers are memoized on first use, so complete build-time precomputation is not claimed.
- Grants carry deterministic order and a longitudinal following frontier through the whole committed curve. Ordered followers skip generic vector yielding; active bike filtering keeps the committed lateral slot.
- Real downstream storage is checked at admission and reservations are released on curve progress. Pedestrian mouth clearance includes oblique sidewalk offset. Cầu Đất (220,401) retains its justified 33/41 split in the 84 s cycle.
- `mixed-node` and `mixed-clear` were rejected: whole-node locks made unrelated separated paths depend on each other and produced owner/candidate cycles (4 and 2 strict stalls). A prior false-follow pair was 1.85 m apart against 1.78 m physical clearance. The retained physical frontier has zero strict stalls.

## Held-on-green attribution

Percentages are held seconds divided by the frozen green denominator. `before` is CD3 instrumentation; `after` is CD4.

### before

| Area | Tier | Seed | full D4 | excl exitFull | crosses | diverges | merge | collides | slot | exitFull | ped | other |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Centre | 3 | 1 | 13.72 | 8.54 | 3.51 | 0.19 | 1.13 | 0.96 | 2.75 | 5.17 | 0.00 | 0.00 |
| ĐBP | 3 | 1 | 19.84 | 15.70 | 2.12 | 1.05 | 2.74 | 0.03 | 2.86 | 4.15 | 6.60 | 0.28 |
| Cầu Đất | 3 | 1 | 34.66 | 19.81 | 4.55 | 2.36 | 2.45 | 0.32 | 4.18 | 14.84 | 5.90 | 0.04 |
| Centre | 3 | 2 | 11.40 | 5.72 | 2.40 | 0.24 | 0.91 | 0.45 | 1.72 | 5.68 | 0.00 | 0.00 |
| ĐBP | 3 | 2 | 10.66 | 8.27 | 1.63 | 0.72 | 1.01 | 0.01 | 1.29 | 2.39 | 3.31 | 0.29 |
| Cầu Đất | 3 | 2 | 35.50 | 24.36 | 5.37 | 2.26 | 2.00 | 0.20 | 4.51 | 11.15 | 9.71 | 0.31 |
| Centre | 3 | 3 | 9.05 | 5.30 | 2.71 | 0.20 | 0.49 | 0.21 | 1.16 | 3.75 | 0.49 | 0.03 |
| ĐBP | 3 | 3 | 14.09 | 10.52 | 1.20 | 1.02 | 1.22 | 0.04 | 1.26 | 3.57 | 5.42 | 0.34 |
| Cầu Đất | 3 | 3 | 33.47 | 23.74 | 4.79 | 2.99 | 2.88 | 0.36 | 6.02 | 9.73 | 6.46 | 0.23 |
| Centre | 1 | 1 | 11.91 | 3.75 | 0.00 | 0.07 | 0.93 | 0.56 | 1.63 | 8.16 | 0.56 | 0.00 |
| ĐBP | 1 | 1 | 12.75 | 9.53 | 1.28 | 0.76 | 0.96 | 0.09 | 0.99 | 3.22 | 5.13 | 0.32 |
| Cầu Đất | 1 | 1 | 32.22 | 19.86 | 4.42 | 3.54 | 1.02 | 0.35 | 5.96 | 12.36 | 4.03 | 0.37 |
| Centre | 1 | 2 | 12.51 | 4.49 | 1.37 | 0.00 | 0.72 | 0.43 | 1.65 | 8.01 | 0.00 | 0.32 |
| ĐBP | 1 | 2 | 9.50 | 7.14 | 1.50 | 0.69 | 1.07 | 0.04 | 0.28 | 2.37 | 3.18 | 0.37 |
| Cầu Đất | 1 | 2 | 23.37 | 15.82 | 1.72 | 1.33 | 2.10 | 0.21 | 4.47 | 7.55 | 5.75 | 0.24 |
| Centre | 1 | 3 | 16.25 | 7.72 | 2.37 | 1.35 | 1.04 | 0.44 | 2.33 | 8.53 | 0.00 | 0.17 |
| ĐBP | 1 | 3 | 12.30 | 8.83 | 1.69 | 0.49 | 1.07 | 0.08 | 1.00 | 3.47 | 4.27 | 0.23 |
| Cầu Đất | 1 | 3 | 39.65 | 25.57 | 5.29 | 2.74 | 1.26 | 0.27 | 7.84 | 14.08 | 8.06 | 0.10 |

### after

| Area | Tier | Seed | full D4 | excl exitFull | crosses | diverges | merge | collides | slot | exitFull | ped | other |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Centre | 3 | 1 | 9.70 | 4.64 | 0.47 | 0.00 | 0.00 | 1.31 | 2.29 | 5.05 | 0.56 | 0.01 |
| ĐBP | 3 | 1 | 7.18 | 4.12 | 0.22 | 0.00 | 0.00 | 0.45 | 1.04 | 3.07 | 2.14 | 0.25 |
| Cầu Đất | 3 | 1 | 23.79 | 17.27 | 0.35 | 0.00 | 0.00 | 0.73 | 7.00 | 6.51 | 7.74 | 1.45 |
| Centre | 3 | 2 | 8.98 | 3.62 | 0.35 | 0.11 | 0.00 | 1.19 | 1.95 | 5.36 | 0.00 | 0.03 |
| ĐBP | 3 | 2 | 12.02 | 8.23 | 0.24 | 0.01 | 0.00 | 0.80 | 2.46 | 3.79 | 4.19 | 0.52 |
| Cầu Đất | 3 | 2 | 22.24 | 15.35 | 0.46 | 0.00 | 0.00 | 0.76 | 4.35 | 6.89 | 7.97 | 1.80 |
| Centre | 3 | 3 | 7.25 | 3.55 | 0.27 | 0.00 | 0.00 | 1.28 | 1.47 | 3.69 | 0.53 | 0.00 |
| ĐBP | 3 | 3 | 7.88 | 4.27 | 0.22 | 0.00 | 0.00 | 0.45 | 1.31 | 3.61 | 2.03 | 0.25 |
| Cầu Đất | 3 | 3 | 31.09 | 23.11 | 0.30 | 0.00 | 0.00 | 0.58 | 6.29 | 7.97 | 14.60 | 1.33 |
| Centre | 1 | 1 | 11.38 | 3.99 | 0.28 | 0.00 | 0.00 | 1.77 | 1.91 | 7.39 | 0.00 | 0.03 |
| ĐBP | 1 | 1 | 5.31 | 3.44 | 0.19 | 0.01 | 0.00 | 0.51 | 0.32 | 1.88 | 2.10 | 0.31 |
| Cầu Đất | 1 | 1 | 20.54 | 14.15 | 0.10 | 0.05 | 0.00 | 0.49 | 6.85 | 6.39 | 6.08 | 0.58 |
| Centre | 1 | 2 | 11.82 | 3.14 | 0.33 | 0.00 | 0.00 | 1.57 | 1.23 | 8.68 | 0.00 | 0.00 |
| ĐBP | 1 | 2 | 7.02 | 4.37 | 0.35 | 0.00 | 0.00 | 0.44 | 0.61 | 2.65 | 2.81 | 0.16 |
| Cầu Đất | 1 | 2 | 21.90 | 14.28 | 0.40 | 0.01 | 0.00 | 0.64 | 6.90 | 7.62 | 5.86 | 0.47 |
| Centre | 1 | 3 | 11.85 | 4.65 | 0.16 | 0.15 | 0.00 | 1.41 | 2.67 | 7.20 | 0.23 | 0.03 |
| ĐBP | 1 | 3 | 8.10 | 5.93 | 0.26 | 0.00 | 0.00 | 0.76 | 0.76 | 2.17 | 3.67 | 0.47 |
| Cầu Đất | 1 | 3 | 18.30 | 8.89 | 0.33 | 0.00 | 0.00 | 0.28 | 5.69 | 9.41 | 2.15 | 0.45 |

Centre T3 seed 1 is 9.70% full and 4.60% with exitFull removed; live is 4.56%. Live box-blocking vehicle-seconds for the same centre T3 cells are 869.7, 2086.4 and 1543.0 (seeds 1–3); CD4 correctly records no equivalent blocking admission. This is the requested exception evidence, not a gate override.

## Fifteen-minute matrix

| Area | Tier | D1 | D2 | D3 | D3 stopped veh·s | D4 | D5 mean | D5 p90 | D5 max | D6 | D8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Centre | 3 | 32.00 | 0.00 | 0.00 | 8.87 | 8.64 | 15.93 | 30.63 | 60.53 | 1080.67 | 0.00 |
| Centre | 1 | 32.00 | 0.00 | 0.00 | 3.47 | 11.68 | 17.53 | 33.63 | 74.43 | 735.67 | 0.00 |
| ĐBP | 3 | 48.00 | 4.67 | 0.00 | 16.23 | 9.03 | 21.73 | 40.73 | 79.93 | 1878.67 | 0.00 |
| ĐBP | 1 | 48.00 | 9.67 | 0.00 | 0.13 | 6.81 | 20.53 | 38.03 | 57.90 | 849.00 | 1.00 |
| Cầu Đất | 3 | 48.00 | 9.33 | 0.00 | 3.83 | 25.70 | 24.43 | 44.80 | 104.50 | 1027.00 | 0.67 |
| Cầu Đất | 1 | 48.00 | 1.67 | 0.00 | 2.37 | 20.25 | 23.90 | 46.73 | 100.33 | 747.33 | 0.00 |

All six 3-seed means beat live on every D metric. Per-seed failures against live are: centre T3 s1/s2 D4; ĐBP T3 s2 D4; centre T1 s1 D4. Retention failures against CD remain centre T3 D3 stopped vehicle-seconds (s1–s3), centre T1 D3 stopped vehicle-seconds/D4/wait tails, plus Cầu Đất T3 s2 D8.

## Mixed car/bike rollback

The reproduced CD3 pair was car 1788 and bike 1774 at centre T3 seed 1 around 1123 s, both approach 954 → exit 634. Node-wide reservation caused unrelated dependencies and strict stalls; broad mixed-clear had the same cycle in a less obvious form. CD4 preserves the earlier grant order along the entire swept envelope, uses a physical longitudinal frontier, and blocks lateral drift into the leader. Reciprocal blocker count is **0 in all 18 fifteen-minute and all 18 thirty-minute cells**. Both synthetic 20 Hz grant orders pass with zero overlap, rollback or recovery.

## Wait tails and merged sites

Cầu Đất tails were concentrated on permissive turns at (220,401), where oncoming conflict and chain lane-reduction dominate; pedestrian holds are secondary. ĐBP long tails are phase-1 queues with exit storage and pedestrian holds. The signal split and oblique pedestrian mouth fix reduce the tails, but the D7 stopped-at-minute-29 rule still fails for ĐBP T1 seed 1: live 3 versus CD4 10 (late crossings 28.17 versus 48.83/min).

| Site | Members | Candidate result (s1/s2) | CD3 regression |
|---|---:|---|---|
| (-33.6,165.2) | 2 | s1: D3 0, D8 0, max 81.8; s2: D3 0, D8 0, max 68.5 | local compound screen retained; (450,603) and (505.5,-245) remain regressions |
| (450.0,603.0) | 4 | s1: D3 0, D8 0, max 79.1; s2: D3 0, D8 0, max 138.6 | local compound screen retained; (450,603) and (505.5,-245) remain regressions |
| (303.0,179.5) | 3 | s1: D3 0, D8 0, max 67.1; s2: D3 0, D8 0, max 131.2 | local compound screen retained; (450,603) and (505.5,-245) remain regressions |
| (505.5,-245.0) | 3 | s1: D3 0, D8 10, max 123.2; s2: D3 4, D8 8, max 122.2 | local compound screen retained; (450,603) and (505.5,-245) remain regressions |
| (-50.0,82.1) | 2 | s1: D3 0, D8 0, max 44.4; s2: D3 0, D8 0, max 46.4 | local compound screen retained; (450,603) and (505.5,-245) remain regressions |
| (180.6,-753.5) | 3 | s1: D3 0, D8 1, max 58.0; s2: D3 0, D8 0, max 71.9 | CD3 baseline s1/s2 D2 62/60; candidate D2 93/54, so s1 remains a local regression |

## D7, safety, tests and performance

D7 revised gate passes 17/18 cells.

### D7 cell detail

| Area | Tier | Seed | late/min live→CD4 | stopped29 live→CD4 | old ratio live→CD4 | gate |
|---|---:|---:|---:|---:|---:|---|
| Centre | 3 | 1 | 10.33→68.00 | 106→0 | 37.3%→92.5% | PASS |
| ĐBP | 3 | 1 | 13.67→127.00 | 106→0 | 28.1%→101.2% | PASS |
| Cầu Đất | 3 | 1 | 1.33→66.83 | 85→1 | 7.7%→98.5% | PASS |
| Centre | 3 | 2 | 13.83→79.17 | 57→0 | 40.3%→109.7% | PASS |
| ĐBP | 3 | 2 | 22.00→119.83 | 54→0 | 70.2%→94.0% | PASS |
| Cầu Đất | 3 | 2 | 2.83→65.50 | 85→0 | 34.7%→100.5% | PASS |
| Centre | 3 | 3 | 11.33→72.33 | 93→0 | 42.0%→105.9% | PASS |
| ĐBP | 3 | 3 | 15.17→133.67 | 77→0 | 42.7%→107.1% | PASS |
| Cầu Đất | 3 | 3 | 3.00→69.83 | 82→0 | 14.5%→100.2% | PASS |
| Centre | 1 | 1 | 0.50→49.50 | 74→0 | 3.2%→109.6% | PASS |
| ĐBP | 1 | 1 | 28.17→48.83 | 3→10 | 164.1%→89.6% | FAIL |
| Cầu Đất | 1 | 1 | 3.50→50.67 | 28→0 | 24.1%→102.0% | PASS |
| Centre | 1 | 2 | 22.17→48.17 | 18→0 | 109.0%→90.0% | PASS |
| ĐBP | 1 | 2 | 32.67→60.67 | 3→0 | 96.6%→105.5% | PASS |
| Cầu Đất | 1 | 2 | 0.67→50.67 | 48→0 | 4.9%→109.7% | PASS |
| Centre | 1 | 3 | 22.50→47.50 | 23→0 | 136.4%→95.6% | PASS |
| ĐBP | 1 | 3 | 30.67→56.83 | 4→0 | 89.3%→95.0% | PASS |
| Cầu Đất | 1 | 3 | 11.17→50.00 | 24→0 | 82.7%→99.0% | PASS |

The only failure is ĐBP T1 s1 as stated above. Continuous safety is zero for all completed 15-minute and 30-minute cells: S1/S2, overlap, wrong-way, red entries and two-head disagreement. Reciprocal pairs are zero.

The real product suite passes 94/94, including both strict ten-minute stalls, both 20 Hz merge orders, tutorial routing and the sweep regression. The physical-arc2 overlay suite passes 92/92. `git diff --check` and JS syntax checks pass.

| Paired CPU | live | CD4 | ratio |
|---|---:|---:|---:|
| frame pair median | 78.75 s | 63.00 s | 0.80× |
| strict wall pair median | 69.09 s | 56.88 s | 0.82× |

D11 is below 1.2× in the paired frame and wall runs. Exact-baseline browser FPS uses Radeon 890M/TIER 2 and three interleaved fresh-browser pairs; current FPS is higher in all three views and p95 is within noise. Browser day/night QA covers centre, ĐBP and Cầu Đất, with zero JS errors, zero failed responses, heads agreeing, complete pedestrian cycles, `diag` exit 0. Tour evidence is under `tour-final/`.

## Ship-bar decision

| Gate | Result |
|---|---|
| All D means / per-seed live bound | **FAIL** — four per-seed D4 cells |
| Retention against CD | **FAIL** — centre D3s/D4 and wait-tail cells |
| D7 revised | **FAIL** — 17/18 |
| Safety / reciprocal rollback | PASS — all zero |
| D11 | PASS — <1.2× |
| Tests / Chrome / diag | PASS |

The remaining failures are measurable policy/throughput tradeoffs, not observer changes. CD4 keeps the exitFull gate because live blocks boxes; the report provides both full and exitFull-excluded D4 for owner review.

STATUS: NO-GO: per-seed D4, centre retention, and one D7 stopped-at-minute-29 cell remain outside the ship bar.
