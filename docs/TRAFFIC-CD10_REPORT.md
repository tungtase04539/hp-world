# TRAFFIC-CD10 report

Generated 2026-11-01T09:46:20.801476+00:00 by `tools/qa/cd10/report.py p01-mouth`. DRAFT; incomplete gates remain pending.

Measured source: `p01-mouth`. Completed headline cells: 0/36; harness cells: 1/54. No worsening is excused as noise. CD9 is the floor; CD8 and live are reported independently.

## Baseline reproduction

| Replay file | All deterministic observations equal |
| --- | --- |
| matrix-15/t1-s1.json.gz | True |
| matrix-15/t1-s1.diag.json.gz | True |
| harness/t1-b13.json.gz | True |
| harness/t3-b25.json.gz | True |

Excluded fields are only source provenance and measured wall/CPU timings: revision, root, source, sourceHashes, wallS, results[].fleet.ms. The input is local commit5e9da24, supplied as host32ce237c. The attached CD9 matrix is used without re-running its full base.

## Piece ledger

| Piece | Commit | Disposition | Revert | Headline/harness | Hard worsening observations | Failed D means | Evidence and scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P0-1 long window | c8a9d8e | reverted | 4c7127a | 12/0 | 1 | 1 | Three-seed test required after the D-only seed3 probe. (15, 3, 1, 0) lock.max 46.80→52.80 |
| P0-2 route margin | 770d5d7 | reverted | 9e56f9f | 6/3 | 4 | 0 | Margin agreement measured alone. (1, 25) max 1209.10→1767.05; (1, 25) episodes 29→37; (3, 25) max 1705.95→1794.20; (3, 25) episodes 185→245 |
| P0-2 safe positional release | e9559ad | reverted | 03e8ffd | 6/3 | 3 | 0 | Whole body outside; off route;2s hysteresis; stopped-near-box exclusion. (1, 25) max 1209.10→1563.65; (1, 25) episodes 29→36; (3, 25) max 1705.95→1751 |
| P0-3 physical exit | 4d80857 | reverted | cc70f9c | 6/0 | 2 | 0 | Replace the arm; early zebra lane clearance. (15, 3, 3, 0) lock.max 45.80→55.35; (15, 3, 3, 2) lock.max 74.50→77.85 |
| P0-4 walker replan | 3860c13 | reverted | 95df0a1 | 6/0 | 2 | 0 | Measured on the sealed P0-1 source; queue counts retained. (15, 1, 1, 0) lock.max 40.10→40.45; (15, 3, 3, 0) lock.max 45.80→52.80 |
| P0-5 drawn vehicle pose | cdefbf7 | provisional kept |  | 0/0 | 0 | 0 | Simulation hash invariant; motion passes; CPU pending. |
| P0-1 return only | 7f6607f | reverted | e753fbc | 12/0 | 2 | 2 | No newly admitted long crossing;3-seed probe. (15, 3, 2, 0) lock.cycleSamples 0→4; (15, 3, 3, 0) lock.max 45.80→57.50 |
| P0-1 physical mouth width | c6fe025 | pending |  | 0/1 | 2 | 0 | Straight pavement geometry plus bounded fallback;3-seed probe. (1, 25) max 1209.10→1345.50; (1, 25) episodes 29→30 |

Every probe is compared against CD9. D-only single-seed results are filters, never final verdicts. Per-seed probe deltas and three-seed means follow. A physical repair may pass its focused regression and still be reverted for a measured retention failure.

### P0-1 long window: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 3, 1, 0] | D.D3s | 2.60 | 4.10 | True |
| [15, 3, 1, 0] | D.D4 | 12.95 | 11.75 | False |
| [15, 3, 1, 0] | D.D5mean | 18.30 | 17.30 | False |
| [15, 3, 1, 0] | D.D5p90 | 34.80 | 32.60 | False |
| [15, 3, 1, 0] | D.D5max | 71.70 | 58.90 | False |
| [15, 3, 1, 0] | D.D6 | 1177 | 1151 | True |
| [15, 3, 2, 0] | D.D3s | 0.90 | 2.30 | True |
| [15, 3, 2, 0] | D.D4 | 9.97 | 9.53 | False |
| [15, 3, 2, 0] | D.D5mean | 17.80 | 19.40 | True |
| [15, 3, 2, 0] | D.D5p90 | 32.50 | 36.40 | True |
| [15, 3, 2, 0] | D.D5max | 60.40 | 71.70 | True |
| [15, 3, 2, 0] | D.D6 | 1206 | 1226 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 3.80 | True |
| [15, 3, 3, 0] | D.D4 | 9.73 | 9.63 | False |
| [15, 3, 3, 0] | D.D5mean | 17 | 17.10 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 31.80 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 59.90 | False |
| [15, 3, 3, 0] | D.D6 | 1128 | 1213 | False |

### P0-1 long window: three-seed D means

| Minutes | Tier | Area | Metric | CD9 mean | Probe mean | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 3 | Centre | D3s | 2.30 | 3.40 | False |
| 15 | 3 | Centre | D4 | 10.89 | 10.31 | True |
| 15 | 3 | Centre | D5mean | 17.70 | 17.93 | True |
| 15 | 3 | Centre | D5p90 | 32.77 | 33.60 | True |
| 15 | 3 | Centre | D5max | 64.13 | 63.50 | True |
| 15 | 3 | Centre | D6 | 1170.33 | 1196.67 | True |

### P0-3 physical exit: seed probes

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

### P0-4 walker replan: seed probes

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
| [15, 3, 3, 0] | D.D3s | 3.40 | 2 | False |
| [15, 3, 3, 0] | D.D4 | 9.73 | 9.86 | True |
| [15, 3, 3, 0] | D.D5mean | 17 | 17.70 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 32.50 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 61.10 | True |
| [15, 3, 3, 0] | D.D6 | 1128 | 1202 | False |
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

### P0-1 return only: seed probes

| Cell (minutes,tier,seed,area) | Metric | CD9 | Probe | Worse |
| --- | --- | --- | --- | --- |
| [15, 3, 1, 0] | D.D3s | 2.60 | 5.50 | True |
| [15, 3, 1, 0] | D.D4 | 12.95 | 13.06 | True |
| [15, 3, 1, 0] | D.D5mean | 18.30 | 18.20 | False |
| [15, 3, 1, 0] | D.D5p90 | 34.80 | 34.60 | False |
| [15, 3, 1, 0] | D.D5max | 71.70 | 62.70 | False |
| [15, 3, 1, 0] | D.D6 | 1177 | 1236 | False |
| [15, 3, 2, 0] | D.D3s | 0.90 | 10.10 | True |
| [15, 3, 2, 0] | D.D4 | 9.97 | 12.57 | True |
| [15, 3, 2, 0] | D.D5mean | 17.80 | 18.20 | True |
| [15, 3, 2, 0] | D.D5p90 | 32.50 | 34.40 | True |
| [15, 3, 2, 0] | D.D5max | 60.40 | 63.80 | True |
| [15, 3, 2, 0] | D.D6 | 1206 | 1254 | False |
| [15, 3, 3, 0] | D.D3s | 3.40 | 1.10 | False |
| [15, 3, 3, 0] | D.D4 | 9.73 | 9.81 | True |
| [15, 3, 3, 0] | D.D5mean | 17 | 18.20 | True |
| [15, 3, 3, 0] | D.D5p90 | 31 | 32.40 | True |
| [15, 3, 3, 0] | D.D5max | 60.30 | 90.40 | True |
| [15, 3, 3, 0] | D.D6 | 1128 | 1190 | False |

### P0-1 return only: three-seed D means

| Minutes | Tier | Area | Metric | CD9 mean | Probe mean | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| 15 | 3 | Centre | D3s | 2.30 | 5.57 | False |
| 15 | 3 | Centre | D4 | 10.89 | 11.81 | True |
| 15 | 3 | Centre | D5mean | 17.70 | 18.20 | True |
| 15 | 3 | Centre | D5p90 | 32.77 | 33.80 | True |
| 15 | 3 | Centre | D5max | 64.13 | 72.30 | False |
| 15 | 3 | Centre | D6 | 1170.33 | 1226.67 | True |

## Harness: live / CD8 / CD9 / CD10

Each cell uses the original30-minute plan and seeded longitudinal observer. Each slash-separated field is live/CD8/CD9/CD10. Episode counts are those exceeding120s.

| Cell | Centre | Maximum stationary seconds L/8/9/10 | Episodes L/8/9/10 | CD10 cycles | CD10 overlap |
| --- | --- | --- | --- | --- | --- |
| T1 b0 | [1338, 375] | 1730.55 / 145.45 / 145.45 / pending | 106 / 265 / 265 / pending | pending | pending |
| T1 b1 | [1586, -31] | 1799.20 / 1772.75 / 1772.75 / pending | 485 / 508 / 508 / pending | pending | pending |
| T1 b2 | [-433, 845] | 1267.50 / 19.45 / 19.45 / pending | 33 / 0 / 0 / pending | pending | pending |
| T1 b3 | [-892, 1039] | 1758.20 / 10.55 / 10.55 / pending | 60 / 0 / 0 / pending | pending | pending |
| T1 b4 | [249, -395] | 1710.95 / 64.85 / 64.85 / pending | 47 / 0 / 0 / pending | pending | pending |
| T1 b5 | [-587, 1413] | 1792.30 / 29.20 / 9.15 / pending | 5 / 0 / 0 / pending | pending | pending |
| T1 b6 | [5, -511] | 1681.90 / 63.60 / 63.60 / pending | 136 / 0 / 0 / pending | pending | pending |
| T1 b7 | [-1274, 635] | 1373.65 / 46.75 / 46.75 / pending | 27 / 0 / 0 / pending | pending | pending |
| T1 b8 | [-271, -47] | 145.15 / 50.45 / 50.45 / pending | 13 / 0 / 0 / pending | pending | pending |
| T1 b9 | [1376, 77] | 145.15 / 21.15 / 21.15 / pending | 5 / 0 / 0 / pending | pending | pending |
| T1 b10 | [1002, -636] | 147.15 / 1332.25 / 1332.25 / pending | 41 / 123 / 123 / pending | pending | pending |
| T1 b11 | [385.04817584591046, -1533.9973419040257] | 1799.95 / 8.45 / 8.45 / pending | 21 / 0 / 0 / pending | pending | pending |
| T1 b12 | [-891, 400] | 1752.35 / 14.15 / 14.15 / pending | 33 / 0 / 0 / pending | pending | pending |
| T1 b13 | [684, 13] | 398.80 / 1489.20 / 49.35 / pending | 99 / 48 / 0 / pending | pending | pending |
| T1 b14 | [1271, -489] | 1798.10 / 1797.15 / 1797.15 / pending | 97 / 78 / 78 / pending | pending | pending |
| T1 b15 | [-1039, 751] | 147.45 / 15.25 / 15.25 / pending | 219 / 0 / 0 / pending | pending | pending |
| T1 b16 | [430, 1471] | 4.85 / 8.10 / 8.10 / pending | 0 / 0 / 0 / pending | pending | pending |
| T1 b17 | [24, 789] | 1788.15 / 581.55 / 581.55 / pending | 48 / 48 / 48 / pending | pending | pending |
| T1 b18 | [-838, 1305] | 145.25 / 6.90 / 6.90 / pending | 2 / 0 / 0 / pending | pending | pending |
| T1 b19 | [-1475.1, -242.7] | 461.90 / 12.85 / 12.85 / pending | 33 / 0 / 0 / pending | pending | pending |
| T1 b20 | [119, 1363] | 1434.45 / 39.25 / 39.25 / pending | 56 / 0 / 0 / pending | pending | pending |
| T1 b21 | [308.1073825503356, 181.9248322147651] | 1799.60 / 90.85 / 90.80 / pending | 184 / 0 / 0 / pending | pending | pending |
| T1 b22 | [1084.4618831413593, -998.5290905022151] | 933.05 / 1763.75 / 1763.75 / pending | 29 / 28 / 28 / pending | pending | pending |
| T1 b23 | [-80, 563] | 1400.80 / 75.05 / 75.05 / pending | 160 / 0 / 0 / pending | pending | pending |
| T1 b24 | [-315, 589] | 1327.90 / 56.15 / 56.15 / pending | 108 / 0 / 0 / pending | pending | pending |
| T1 b25 | [-615, -353] | 1770.40 / 1209.10 / 1209.10 / 1345.50 | 49 / 29 / 29 / 30 | 27063 | 0 |
| T1 b26 | [-179, -344] | 1797.05 / 50.35 / 50.35 / pending | 219 / 0 / 0 / pending | pending | pending |
| T3 b0 | [1338, 375] | 1798.90 / 155.15 / 155.15 / pending | 201 / 564 / 564 / pending | pending | pending |
| T3 b1 | [1586, -31] | 1740.85 / 1758.75 / 1758.75 / pending | 932 / 1107 / 1107 / pending | pending | pending |
| T3 b2 | [-433, 845] | 1764.70 / 48.35 / 48.35 / pending | 91 / 0 / 0 / pending | pending | pending |
| T3 b3 | [-892, 1039] | 1262.25 / 21.65 / 21.65 / pending | 69 / 0 / 0 / pending | pending | pending |
| T3 b4 | [249, -395] | 1773.45 / 145.55 / 145.55 / pending | 197 / 481 / 481 / pending | pending | pending |
| T3 b5 | [-587, 1413] | 1798.25 / 145.40 / 5.60 / pending | 10 / 88 / 0 / pending | pending | pending |
| T3 b6 | [5, -511] | 1767.55 / 898.50 / 898.50 / pending | 298 / 105 / 105 / pending | pending | pending |
| T3 b7 | [-1274, 635] | 305.95 / 581.95 / 581.95 / pending | 293 / 93 / 93 / pending | pending | pending |
| T3 b8 | [-271, -47] | 837.25 / 52.75 / 52.75 / pending | 376 / 0 / 0 / pending | pending | pending |
| T3 b9 | [1376, 77] | 171.75 / 1782.65 / 1782.65 / pending | 236 / 300 / 300 / pending | pending | pending |
| T3 b10 | [1002, -636] | 255.45 / 165.15 / 165.15 / pending | 303 / 29 / 29 / pending | pending | pending |
| T3 b11 | [385.04817584591046, -1533.9973419040257] | 1799.95 / 1077.30 / 1077.30 / pending | 35 / 35 / 35 / pending | pending | pending |
| T3 b12 | [-891, 400] | 1778.65 / 69 / 69 / pending | 235 / 0 / 0 / pending | pending | pending |
| T3 b13 | [684, 13] | 217.35 / 1249.85 / 69.15 / pending | 404 / 50 / 0 / pending | pending | pending |
| T3 b14 | [1271, -489] | 1799.95 / 1799.95 / 1799.95 / pending | 346 / 304 / 304 / pending | pending | pending |
| T3 b15 | [-1039, 751] | 1551.45 / 27.95 / 27.95 / pending | 71 / 0 / 0 / pending | pending | pending |
| T3 b16 | [430, 1471] | 24.35 / 4.55 / 4.55 / pending | 0 / 0 / 0 / pending | pending | pending |
| T3 b17 | [24, 789] | 1799.55 / 451.95 / 451.95 / pending | 91 / 92 / 92 / pending | pending | pending |
| T3 b18 | [-838, 1305] | 145.35 / 145.25 / 8.55 / pending | 131 / 62 / 0 / pending | pending | pending |
| T3 b19 | [-1475.1, -242.7] | 439.75 / 422.75 / 422.75 / pending | 731 / 660 / 660 / pending | pending | pending |
| T3 b20 | [119, 1363] | 272.55 / 47.75 / 47.75 / pending | 332 / 0 / 0 / pending | pending | pending |
| T3 b21 | [308.1073825503356, 181.9248322147651] | 1642.35 / 1426.45 / 90.75 / pending | 307 / 34 / 0 / pending | pending | pending |
| T3 b22 | [1084.4618831413593, -998.5290905022151] | 1769.85 / 1707.60 / 1707.60 / pending | 47 / 45 / 45 / pending | pending | pending |
| T3 b23 | [-80, 563] | 1706.80 / 131.25 / 131.25 / pending | 347 / 8 / 8 / pending | pending | pending |
| T3 b24 | [-315, 589] | 1674.10 / 145.15 / 145.15 / pending | 169 / 44 / 44 / pending | pending | pending |
| T3 b25 | [-615, -353] | 1799.55 / 1705.95 / 1705.95 / pending | 194 / 185 / 185 / pending | pending | pending |
| T3 b26 | [-179, -344] | 1598.75 / 1148.05 / 1148.05 / pending | 780 / 388 / 388 / pending | pending | pending |

## Headline: CD9 / CD10

| Minutes | Tier | Seed | Area | Max seconds9/10 | Episodes9/10 | Cycle samples9/10 | CD10 safety maximum |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 15 | 1 | 1 | Centre | 40.10 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 1 | ĐBP | 64.95 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 1 | Cầu Đất | 71.20 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 2 | Centre | 38.95 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 2 | ĐBP | 52.80 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 2 | Cầu Đất | 60.55 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 3 | Centre | 41.20 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 3 | ĐBP | 66.60 / pending | 0 / pending | 0 / pending | pending |
| 15 | 1 | 3 | Cầu Đất | 58.55 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 1 | Centre | 46.80 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 1 | ĐBP | 65.60 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 1 | Cầu Đất | 55 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 2 | Centre | 53.60 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 2 | ĐBP | 64.95 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 2 | Cầu Đất | 52.10 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 3 | Centre | 45.80 / pending | 0 / pending | 0 / pending | pending |
| 15 | 3 | 3 | ĐBP | 148.70 / pending | 16 / pending | 3053 / pending | pending |
| 15 | 3 | 3 | Cầu Đất | 74.50 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 1 | Centre | 42.50 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 1 | ĐBP | 64.95 / pending | 0 / pending | 1 / pending | pending |
| 30 | 1 | 1 | Cầu Đất | 71.20 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 2 | Centre | 38.95 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 2 | ĐBP | 52.80 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 2 | Cầu Đất | 62.90 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 3 | Centre | 41.20 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 3 | ĐBP | 66.60 / pending | 0 / pending | 0 / pending | pending |
| 30 | 1 | 3 | Cầu Đất | 58.55 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 1 | Centre | 47 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 1 | ĐBP | 68.50 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 1 | Cầu Đất | 55 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 2 | Centre | 53.60 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 2 | ĐBP | 64.95 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 2 | Cầu Đất | 68.85 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 3 | Centre | 48.80 / pending | 0 / pending | 0 / pending | pending |
| 30 | 3 | 3 | ĐBP | 148.70 / pending | 16 / pending | 3053 / pending | pending |
| 30 | 3 | 3 | Cầu Đất | 80.30 / pending | 0 / pending | 0 / pending | pending |

## D means (three seeds)

| Minutes | Tier | Area | Metric | CD9 | CD10 | Within10% |
| --- | --- | --- | --- | --- | --- | --- |

## Player-visible comparisons

| Matrix | Baseline | Metric | Better | Equal | Worse | Unavailable |
| --- | --- | --- | --- | --- | --- | --- |
| harness | live | max | 1 | 0 | 0 | 53 |
| harness | live | episodes | 1 | 0 | 0 | 53 |
| harness | live | max + episodes | 1 | 0 | 0 | 53 |
| harness | cd8 | max | 0 | 0 | 1 | 53 |
| harness | cd8 | episodes | 0 | 0 | 1 | 53 |
| harness | cd8 | max + episodes | 0 | 0 | 1 | 53 |
| harness | cd9 | max | 0 | 0 | 1 | 53 |
| harness | cd9 | episodes | 0 | 0 | 1 | 53 |
| harness | cd9 | max + episodes | 0 | 0 | 1 | 53 |
| headline | live | max | 0 | 0 | 0 | 36 |
| headline | live | episodes | 0 | 0 | 0 | 36 |
| headline | live | max + episodes | 0 | 0 | 0 | 36 |
| headline | cd8 | max | 0 | 0 | 0 | 36 |
| headline | cd8 | episodes | 0 | 0 | 0 | 36 |
| headline | cd8 | max + episodes | 0 | 0 | 0 | 36 |
| headline | cd9 | max | 0 | 0 | 0 | 36 |
| headline | cd9 | episodes | 0 | 0 | 0 | 36 |
| headline | cd9 | max + episodes | 0 | 0 | 0 | 36 |

A joint cell is worse if either maximum or episode count increases; a maximum-only gain cannot hide an episode regression.

## Target thresholds

| Target | Live maximum limit | Live episode limit | CD10 maximum | CD10 episodes | Met |
| --- | --- | --- | --- | --- | --- |
| T1 b10 | 147.15 | 41 | pending | pending | False |
| T1 b22 | 933.05 | 29 | pending | pending | False |
| T3 b9 | 171.75 | 236 | pending | pending | False |
| T3 b7 | 305.95 | 293 | pending | pending | False |
| T1 b13 | 398.80 | 99 | pending | pending | False |
| T3 b13 | 217.35 | 404 | pending | pending | False |

## Frame cost

Pending quiet CPU cohorts; no performance claim.

Protocols are declared before each cohort; every pair is kept. CPU timing covers update() only. Hash construction is outside timing. Acceptance uses the final selected source, not an exploratory short cohort.

## Boot cost

Pending cold-boot measurements.

## Motion

| Seed | Bike samples | Base exact negative | CD10 exact negative | Base material negative | CD10 material negative | State hash samples | All hashes equal | Max render lag m | p99 render lag m |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 139919 | 999 | 0 | 476 | 0 | 1200 | True | 2.06 | 0.12 |
| 2 | 139929 | 948 | 0 | 408 | 0 | 1200 | True | 1.63 | 0.09 |
| 3 | 139949 | 714 | 0 | 264 | 0 | 1200 | True | 0.53 | 0.08 |

Centre T3,120s,10Hz, displacement>0.05m. Exact count uses displacement·drawn-forward<0; material uses<-0.00001m. Draw matrices are Float32; the original double-precision physical counts are preserved separately. Maximum lag is over both vehicle types. Host visual review is still needed; this container has no Chrome or GPU.

### Rejected walker-replan queue measurement

| Area | Base waiter-seconds | P01+P04 waiter-seconds |
| --- | --- | --- |
| Centre | 28001.00 | 13180.90 |
| ĐBP | 3088.40 | 3180.40 |
| Cầu Đất | 1482.90 | 1528.50 |

The read-only sidecar also records every crossing separately. A lower total queue demand did not establish per-cell vehicle retention.

## Tests: actual base versus final

| Run | Complete | Files | Tests | Pass | Fail | Skipped |
| --- | --- | --- | --- | --- | --- | --- |
| base-all | True | 296 | 1740 | 1667 | 56 | 17 |
| p01-mouth-strict | False | 5 | 38 | 38 | 0 | 0 |

Final whole-suite comparison is pending. The base failure list is retained under evidence/tests/base-all.json; there is no fixed exception list.

## Acceptance and still open

Acceptance audit pending.

- P0-1 through P0-4 still require a retained repair passing all gates.
- Medium items and requested live-threshold targets remain unvalidated.
- Final CPU, full matrix, whole tests and host screenshots remain pending.

## Evidence and reproduction

Raw per-cell gzip, source manifests/patches, rejected probes, motion hashes, CPU/boot pairs and test logs are under /work/evidence. Each retained repair has an individual format-patch export under pieces/. The observer, plan, seeds and js/mapdata.js remain protected. No dependency installation, browser run, push or history rewriting is used.

STATUS: NO-GO: validation or required Priority 0 retention remains incomplete
