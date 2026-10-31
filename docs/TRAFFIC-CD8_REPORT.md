# TRAFFIC-CD8 — measured base, independent repairs and final gates

Generated 2026-10-31T03:40:01.299469+00:00. Final immutable source `src-own`; base `0af73d66`; no push or deployment.

**Verdict: NO-GO.** 30 unchanged gates are not cleared. The ship-bar table distinguishes measured failures from unavailable acceptance evidence.

Evidence: `C:/Users/Admin/hp-world-work/traffic-cd-out/cd8`. Every measured value is recomputed from raw files by `tools/qa/traffic_cd8_report.py`; hashes are in `REPORT_INPUTS.json` and the full analysis in streamed `REPORT_ANALYSIS.json.gz`.

## Player-visible summary

Better/equal/worse compare maximum stationary time and complete episode counts above the unchanged stop threshold. These counts do not alter any release gate. Native full diagnostics are used for headline episodes; the frozen observer's stuck60 count is a different measure.


| Matrix | Measure | Better than live | Equal | Worse than live | Unavailable |
| --- | --- | --- | --- | --- | --- |
| harness | max | 45 | 1 | 8 | 0 |
| harness | episodes | 41 | 4 | 9 | 0 |
| headline | max | 36 | 0 | 0 | 0 |
| headline | episodes | 36 | 0 | 0 | 0 |

## Measurement and source discipline

Live is the literal Git closure `17b43484`, CD5 is `059b1d70`, and the frame baseline is CD3 `b8ba9f3d`. The restored CD6 measurement tools came only from `a7ceb019`. No untrusted relay branch or tooling was used.

The headline observer closure stays byte-identical on disk. An output-only loader replaces final serialization with streamed gzip. Harness runs reseed production per bubble and use the saved CD5 plan. Historical live cycles are unavailable because that product exports no generalized wait graph.

The launch queue limits simulation concurrency, checks host free RAM before every start, and waits while QUIET exists. Untimed headline runs cap old space. The prepared CPU acceptance plan requires serial adjacent alternating pairs after simulations drain; the prepared fresh-browser FPS plan uses gpulock. Actual coverage appears below.

Measured final provenance: perf-own only, no chain fix; parent src-port.

4/4 matched checks. 10 immutable observer files.

66 starting-base jobs completed before the first independent experiment: 2026-10-31T01:30:02.129232+00:00 / 2026-10-31T01:42:28.767086+00:00.

The mandatory checkpoint stops this round with item 1 complete and item 2 incomplete. Port-perf and perf-own are retained with exact measured scalar equality. The original merge-chain bypass and both measured small-repair implementations are rejected. T-projection coverage is partial and already regressive; the second-seed checks did not complete. Prepared scouts and performance changes remain outside the product. Missing acceptance evidence fails the unchanged gates.


## Recorded schedule


| Milestone | Elapsed minutes | Raw record |
| --- | --- | --- |
| checkpoint | 150.21 | {"time": 1793417987.819014, "items12Complete": false, "reason": "Full small-repair A/B and its matched second-seed analysis were not certified before the mandatory checkpoint.", "quietAtRecord": true} |
| checkpointAudit | 150.21 | {"time": 1793417987.819014, "checkpoint": 1793417975, "items12Complete": false, "source": "src-own", "coverage": {"src-base": {"planned": 66, "completed": 66, "notStarted": [], "unfinished": [], "completedByCheckpoint": 66}, "src-port": {"planned": 66, "completed": 66, "notStarted": [], "unfinished": [], "completedByCheckpoint": 66}, "src-own": {"planned": 66, "completed": 66, "notStarted": [], "unfinished": [], "completedByCheckpoint": 66}, "src-chain": {"planned": 66, "completed": 66, "notStarted": [], "unfinished": [], "completedByCheckpoint": 66}, "src-bulbs": {"planned": 66, "completed": 66, "notStarted": [], "unfinished": [], "completedByCheckpoint": 66}, "src-tring": {"planned": 66, "completed": 41, "notStarted": ["src-tring/harness/t3-b2", "src-tring/harness/t3-b3", "src-tring/harness/t3-b4", "src-tring/harness/t3-b5", "src-tring/harness/t3-b6", "src-tring/harness/t3-b7", "src-tring/harness/t3-b8", "src-tring/harness/t3-b9", "src-tring/harness/t3-b10", "src-tring/harness/t3-b11", "src-tring/harness/t3-b12", "src-tring/harness/t3-b13", "src-tring/harness/t3-b14", "src-tring/harness/t3-b15", "src-tring/harness/t3-b16", "src-tring/harness/t3-b17", "src-tring/harness/t3-b18", "src-tring/harness/t3-b19", "src-tring/harness/t3-b20", "src-tring/harness/t3-b21", "src-tring/harness/t3-b22", "src-tring/harness/t3-b23", "src-tring/harness/t3-b24", "src-tring/harness/t3-b25", "src-tring/harness/t3-b26"], "unfinished": [], "completedByCheckpoint": 41}}, "quietAtRecord": true, "freeRamAtRecord": 7092572160, "activeJobs": [], "queueDeadlineEnforced": true, "measuredProductMatches": true} |
| selection | 150.21 | {"time": 1793417987.819014, "source": "src-own", "pieces": ["perf-own"], "reason": "Mandatory checkpoint stop; retain only the fully measured base after reverting the regressive chain piece."} |

## Mandatory checkpoint limitation

The mandatory checkpoint ended the round before small-repair validation completed. The report certifies only the measured base ablations and explicitly marks incomplete comparisons. Further scouts, final-composition reruns, CPU/FPS, labelled D4 and candidate browser/test acceptance were not reached. Missing evidence remains a failed gate. The unchanged ship bar is not waived.


## Historical geometry reuse during QUIET

Identical graph-affecting source closure and graph-construction prefixes. Pure read-only historical graph reuse during QUIET; no new graph or simulation process. Matching source and graph-construction-prefix hashes are recorded in C:\Users\Admin\hp-world-work\traffic-cd-out\cd8\src-own\GRAPH_REUSE.json. Lock attribution uses that unchanged geometry and the measured candidate's complete raw episodes.


## A/B pieces kept and rejected

Each complete comparison covers the same headline matrix and entire harness. Counts are changed scalar observations, including per-spur values; a scalar appearing in multiple derived columns is retained for audit. Exact deltas for every changed observation follow in the compressed analysis.


| Piece | Before | After | Decision | Headline / harness cells | Complete | Worse headline | Worse harness | Better scalars | Reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reviewed starting base | cd5 | src-base | rejected | 36/54 | PASS | 2 | 1 | 31 | Worsened long-headline wait percentile and late flow, and a harness cycle; isolate the responsible piece. |
| port-perf | cd5 | src-port | kept | 36/54 | PASS | 0 | 0 | 0 | Exact measured scalar equality. |
| perf-own | src-port | src-own | kept | 36/54 | PASS | 0 | 0 | 0 | Complete matched A/B has identical measured headline, D7, lock, safety and harness scalars. |
| Original chain-only merge repair | src-port | src-chain | rejected | 36/54 | PASS | 2 | 1 | 31 | The independent piece worsens a headline wait percentile, late flow and a harness longest cycle. Its benefits do not waive the unchanged retention rule. |
| Closed bulbs: reserve both ends | src-port | src-bulbs | rejected | 36/54 | PASS | 0 | 25 | 46 | The target bulb clears, but the full harness gains long-stop episodes and recoveries elsewhere, including the already failing b7 T3 cell. These are deterministic regressions, not a demonstrated timing-noise effect. |
| Independent T-projection and roundabout exit guard | src-port | src-tring | rejected | 36/29 | FAIL | 98 | 23 | 149 | Completed cells already worsen headline D values, long stops and cycles. This independently written implementation does not reproduce the near-neutral behavior described in CD7_LEARNINGS. Full A/B and required second-seed validation remain incomplete; no noise-neutrality claim is made. |
| Short isolated corridor bulb reservation | src-port | src-bulbs-short | unmeasured | 0/0 | FAIL | unavailable | unavailable | unavailable | Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start. |
| Roundabout adjacent-controller guard | src-port | src-adjacent | unmeasured | 0/0 | FAIL | unavailable | unavailable | unavailable | Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start. |
| Roundabout route/spawn and pedestrian corridor | src-port | src-round-ped | unmeasured | 0/0 | FAIL | unavailable | unavailable | unavailable | Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start. |
| Local slot tie follows an existing admission | src-port | src-slot | unmeasured | 0/0 | FAIL | unavailable | unavailable | unavailable | Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start. |
| Merge-chain bypass restricted to a stopped following bound | src-chain | src-chain-stopped | unmeasured | 0/0 | FAIL | unavailable | unavailable | unavailable | Prepared outside product; no simulation evidence. The mandatory checkpoint stopped the round before this lower-priority scout could start. |

## Performance-piece decisions

Only measured scouts have state-identity or timing evidence below. Prepared but unmeasured work is explicitly identified and is absent from the product.


| Piece | Before / after | Decision | Reason |
| --- | --- | --- | --- |
| Conservative pair-job disc reject | src-port / src-radial | unmeasured | Prepared outside product. Full-tour state identity, timing pairs and acceptance profiles have not run. |
| Batch proven empty conflict cells | src-radial / src-batch | unmeasured | Prepared outside product. The bounded-work synthetic proof, full-tour hashes and adjacent timing pairs have not run. |

## Repair target cells and whole-matrix decisions

Local improvements are shown alongside each piece's global verdict. Each slash-separated measure is before / after; the full A/B table and worsening appendix determine retention.


| Piece | Decision | Tier | Bubble | Max s | >120 episodes | Longest cycle s | Spur max s | Spur >120 vehicles |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Closed bulbs: reserve both ends | rejected | 1 | 5 | 29.20/12.85 | 0/0 | 0/0 | 29.20/12.85 | 0/0 |
| Closed bulbs: reserve both ends | rejected | 3 | 5 | 145.40/25.10 | 88/0 | 128.60/0 | 145.40/25.10 | 19/0 |
| Independent T-projection and roundabout exit guard | rejected | 1 | 10 | 1332.25/1142.10 | 123/80 | 1331.80/1140.95 | 3.45/6.20 | 0/0 |
| Independent T-projection and roundabout exit guard | rejected | 1 | 14 | 1797.15/1797.15 | 78/81 | 1765.85/1765.85 | 1791.25/1791.25 | 5/9 |
| Independent T-projection and roundabout exit guard | rejected | 1 | 22 | 1763.75/8.95 | 28/0 | 1763.30/0 | 1763.75/5.85 | 22/0 |

## T-ring second-seed check

The required explicit second-seed comparisons are incomplete. Production-seed observations below cannot establish noise neutrality. The second-seed loader changes only PRNG initialization; the observer, map and product files stay unchanged. A changed sign shows seed dependence; it does not by itself prove statistical equivalence.


| Bubble | Tier | Scalar | Seed | Port-perf | T-ring | Delta |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 1 | spurMax | production | 3.45 | 6.20 | 2.75 |
| 14 | 1 | spurOver120 | production | 5 | 9 | 4 |

## Residual slot-cycle mechanism

Read-only traces of the reviewed starting base show an admitted owner and an unadmitted neighbour at exactly the same longitudinal position. Following reserves the neighbour’s corner before admission resolves the conflict, leaving the owner waiting on the very vehicle it excludes. A prepared local scout follows an already granted admission and retains other reservations and the physical body guard; it changes no election/admission comparator. Only complete measured A/B evidence can authorize retention; the table identifies its actual coverage.


| Edge | Tier | Seed | Minutes | Time range s | Samples | Vehicle IDs | Longitudinal positions | Owns current admission |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 478 | 3 | 3 | 15 | 662.05/662.15 | 3 | [2035, 2012] | 123.85/123.85 | PASS/FAIL |
| 343 | 1 | 1 | 30 | 1646.65/1646.65 | 1 | [3786, 3753] | 78.25/78.25 | PASS/FAIL |

## Live / CD5 / CD8 wide-bubble harness

Each slash-separated column is live / CD5 / CD8. Maxima use independent longitudinal progress observation across the whole bubble. The live longest-cycle column is unavailable; no zero is inferred.


| Bubble | Centre | Tier | Max stationary s L/5/8 | Episodes >120 s L/5/8 | Longest cycle s L/5/8 | Recoveries L/5/8 | CD8 spur max / >120 vehicles | Gates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | [1338, 375] | 1 | 1730.55/145.45/145.45 | 106/265/265 | unavailable/0/0 | 40/55/55 | 4.75/0 | FAIL |
| 1 | [1586, -31] | 1 | 1799.20/1772.75/1772.75 | 485/508/508 | unavailable/45.75/45.75 | 118/91/91 | 11.20/0 | FAIL |
| 2 | [-433, 845] | 1 | 1267.50/19.45/19.45 | 33/0/0 | unavailable/0/0 | 0/0/0 | 4.05/0 | PASS |
| 3 | [-892, 1039] | 1 | 1758.20/10.55/10.55 | 60/0/0 | unavailable/0/0 | 15/0/0 | 5.55/0 | PASS |
| 4 | [249, -395] | 1 | 1710.95/64.85/64.85 | 47/0/0 | unavailable/0/0 | 0/0/0 | 0/0 | PASS |
| 5 | [-587, 1413] | 1 | 1792.30/29.20/29.20 | 5/0/0 | unavailable/0/0 | 0/0/0 | 29.20/0 | PASS |
| 6 | [5, -511] | 1 | 1681.90/63.60/63.60 | 136/0/0 | unavailable/0/0 | 25/0/0 | 0.30/0 | PASS |
| 7 | [-1274, 635] | 1 | 1373.65/46.75/46.75 | 27/0/0 | unavailable/0/0 | 1/0/0 | 3.50/0 | PASS |
| 8 | [-271, -47] | 1 | 145.15/50.45/50.45 | 13/0/0 | unavailable/0/0 | 8/0/0 | 0.50/0 | PASS |
| 9 | [1376, 77] | 1 | 145.15/21.15/21.15 | 5/0/0 | unavailable/0/0 | 4/0/0 | 0.30/0 | PASS |
| 10 | [1002, -636] | 1 | 147.15/1332.25/1332.25 | 41/123/123 | unavailable/1331.80/1331.80 | 18/23/23 | 3.45/0 | FAIL |
| 11 | [385.04817584591046, -1533.9973419040257] | 1 | 1799.95/8.45/8.45 | 21/0/0 | unavailable/0/0 | 0/0/0 | 0/0 | PASS |
| 12 | [-891, 400] | 1 | 1752.35/14.15/14.15 | 33/0/0 | unavailable/0/0 | 0/0/0 | 7.25/0 | PASS |
| 13 | [684, 13] | 1 | 398.80/1489.20/1489.20 | 99/48/48 | unavailable/1479.70/1479.70 | 45/27/27 | 8.35/0 | FAIL |
| 14 | [1271, -489] | 1 | 1798.10/1797.15/1797.15 | 97/78/78 | unavailable/1765.85/1765.85 | 5/2/2 | 1791.25/5 | FAIL |
| 15 | [-1039, 751] | 1 | 147.45/15.25/15.25 | 219/0/0 | unavailable/0/0 | 98/0/0 | 0/0 | PASS |
| 16 | [430, 1471] | 1 | 4.85/8.10/8.10 | 0/0/0 | unavailable/0/0 | 0/0/0 | 8.10/0 | PASS |
| 17 | [24, 789] | 1 | 1788.15/581.55/581.55 | 48/48/48 | unavailable/0/0 | 0/0/0 | 0/0 | PASS |
| 18 | [-838, 1305] | 1 | 145.25/6.90/6.90 | 2/0/0 | unavailable/0/0 | 2/0/0 | 6.90/0 | PASS |
| 19 | [-1475.1, -242.7] | 1 | 461.90/12.85/12.85 | 33/0/0 | unavailable/0/0 | 1/0/0 | 0.25/0 | PASS |
| 20 | [119, 1363] | 1 | 1434.45/39.25/39.25 | 56/0/0 | unavailable/0/0 | 12/0/0 | 8.40/0 | PASS |
| 21 | [308.1073825503356, 181.9248322147651] | 1 | 1799.60/90.85/90.85 | 184/0/0 | unavailable/0/0 | 43/0/0 | 0/0 | PASS |
| 22 | [1084.4618831413593, -998.5290905022151] | 1 | 933.05/1763.75/1763.75 | 29/28/28 | unavailable/1763.30/1763.30 | 0/0/0 | 1763.75/22 | FAIL |
| 23 | [-80, 563] | 1 | 1400.80/75.05/75.05 | 160/0/0 | unavailable/0/0 | 79/0/0 | 1/0 | PASS |
| 24 | [-315, 589] | 1 | 1327.90/56.15/56.15 | 108/0/0 | unavailable/0/0 | 1/0/0 | 1.85/0 | PASS |
| 25 | [-615, -353] | 1 | 1770.40/1209.10/1209.10 | 49/29/29 | unavailable/1156.70/1156.70 | 8/0/0 | 0/0 | FAIL |
| 26 | [-179, -344] | 1 | 1797.05/50.35/50.35 | 219/0/0 | unavailable/0/0 | 108/0/0 | 0.30/0 | PASS |
| 0 | [1338, 375] | 3 | 1798.90/155.15/155.15 | 201/564/564 | unavailable/0/0 | 44/56/56 | 5.30/0 | FAIL |
| 1 | [1586, -31] | 3 | 1740.85/1758.75/1758.75 | 932/1107/1107 | unavailable/6.60/6.60 | 367/152/152 | 8.90/0 | FAIL |
| 2 | [-433, 845] | 3 | 1764.70/48.35/48.35 | 91/0/0 | unavailable/0/0 | 2/0/0 | 12.90/0 | PASS |
| 3 | [-892, 1039] | 3 | 1262.25/21.65/21.65 | 69/0/0 | unavailable/0/0 | 8/0/0 | 11.10/0 | PASS |
| 4 | [249, -395] | 3 | 1773.45/145.55/145.55 | 197/481/481 | unavailable/136.30/136.30 | 38/49/49 | 0.20/0 | FAIL |
| 5 | [-587, 1413] | 3 | 1798.25/145.40/145.40 | 10/88/88 | unavailable/128.60/128.60 | 0/10/10 | 145.40/19 | FAIL |
| 6 | [5, -511] | 3 | 1767.55/898.50/898.50 | 298/105/105 | unavailable/877.40/877.40 | 111/5/5 | 5.20/0 | FAIL |
| 7 | [-1274, 635] | 3 | 305.95/581.95/581.95 | 293/93/93 | unavailable/418.25/418.25 | 100/35/35 | 23.15/0 | FAIL |
| 8 | [-271, -47] | 3 | 837.25/52.75/52.75 | 376/0/0 | unavailable/0/0 | 118/0/0 | 0/0 | PASS |
| 9 | [1376, 77] | 3 | 171.75/1782.65/1782.65 | 236/300/300 | unavailable/1782.25/1782.25 | 32/107/107 | 0.30/0 | FAIL |
| 10 | [1002, -636] | 3 | 255.45/165.15/165.15 | 303/29/29 | unavailable/157.90/157.90 | 164/11/11 | 16.45/0 | FAIL |
| 11 | [385.04817584591046, -1533.9973419040257] | 3 | 1799.95/1077.30/1077.30 | 35/35/35 | unavailable/0/0 | 0/0/0 | 0/0 | PASS |
| 12 | [-891, 400] | 3 | 1778.65/69/69 | 235/0/0 | unavailable/50.15/50.15 | 105/0/0 | 13.25/0 | FAIL |
| 13 | [684, 13] | 3 | 217.35/1249.85/1249.85 | 404/50/50 | unavailable/1055.15/1055.15 | 167/26/26 | 2.05/0 | FAIL |
| 14 | [1271, -489] | 3 | 1799.95/1799.95/1799.95 | 346/304/304 | unavailable/1775.05/1775.05 | 85/101/101 | 1775.30/6 | FAIL |
| 15 | [-1039, 751] | 3 | 1551.45/27.95/27.95 | 71/0/0 | unavailable/0/0 | 0/0/0 | 11.80/0 | PASS |
| 16 | [430, 1471] | 3 | 24.35/4.55/4.55 | 0/0/0 | unavailable/0/0 | 0/0/0 | 4.55/0 | PASS |
| 17 | [24, 789] | 3 | 1799.55/451.95/451.95 | 91/92/92 | unavailable/432.15/432.15 | 3/0/0 | 0/0 | FAIL |
| 18 | [-838, 1305] | 3 | 145.35/145.25/145.25 | 131/62/62 | unavailable/132.10/132.10 | 25/9/9 | 7.35/0 | FAIL |
| 19 | [-1475.1, -242.7] | 3 | 439.75/422.75/422.75 | 731/660/660 | unavailable/422.00/422.00 | 229/131/131 | 3.20/0 | FAIL |
| 20 | [119, 1363] | 3 | 272.55/47.75/47.75 | 332/0/0 | unavailable/0/0 | 202/0/0 | 4.15/0 | PASS |
| 21 | [308.1073825503356, 181.9248322147651] | 3 | 1642.35/1426.45/1426.45 | 307/34/34 | unavailable/1417.65/1417.65 | 126/0/0 | 0/0 | FAIL |
| 22 | [1084.4618831413593, -998.5290905022151] | 3 | 1769.85/1707.60/1707.60 | 47/45/45 | unavailable/284.90/284.90 | 0/0/0 | 1704.05/24 | FAIL |
| 23 | [-80, 563] | 3 | 1706.80/131.25/131.25 | 347/8/8 | unavailable/14.25/14.25 | 102/0/0 | 0.25/0 | FAIL |
| 24 | [-315, 589] | 3 | 1674.10/145.15/145.15 | 169/44/44 | unavailable/144.15/144.15 | 55/9/9 | 2.15/0 | FAIL |
| 25 | [-615, -353] | 3 | 1799.55/1705.95/1705.95 | 194/185/185 | unavailable/1683.35/1683.35 | 68/55/55 | 0/0 | FAIL |
| 26 | [-179, -344] | 3 | 1598.75/1148.05/1148.05 | 780/388/388 | unavailable/1147.55/1147.55 | 419/126/126 | 3.05/0 | FAIL |

## Lock classification and live evidence

Class (a) is a reachable product-confirmed wait cycle; (b) has a dead-end or U-turn in its dependency chain; (c) has the same directed authored map sink with a nearby live witness on the same road; (d) is any unproven remainder. A nearby stop alone never excuses a cycle. Raw changing chains remain in each original gzip cell; the streamed episode appendix includes every class-(c) witness.

The complete episode list, first cause chains, ending reasons and live witnesses are in `src-own/locks/episodes.csv.gz` and `episodes.jsonl.gz`.


| Tier | Class | Episodes |
| --- | --- | --- |
| 1 | a | 119 |
| 1 | b | 216 |
| 1 | c | 551 |
| 1 | d | 241 |
| 3 | a | 994 |
| 3 | b | 1256 |
| 3 | c | 1122 |
| 3 | d | 1302 |

## Largest remaining lock episodes


| Tier | Bubble | Vehicle/kind | Edge/direction | Location | Max s | Class | Ending |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 14 | 263/underbone | 215/0 | [1468.8780622617787, -379.9747748920844] | 1799.95 | c | still stopped at end |
| 3 | 14 | 399/scooter | 215/0 | [1465.7987698657334, -382.5815737805704] | 1799.95 | c | still stopped at end |
| 3 | 14 | 271/underbone | 409/0 | [1415.7358485646826, -515.2010253884259] | 1797.85 | d | still stopped at end |
| 1 | 14 | 201/scooter | 409/0 | [1427.5902861141806, -514.2958062182767] | 1797.15 | d | still stopped at end |
| 3 | 14 | 447/hatch | 409/0 | [1421.5495918324655, -515.9222857381938] | 1796.15 | d | still stopped at end |
| 1 | 14 | 189/bigscooter | 409/0 | [1413.2112324756745, -584.4724522545343] | 1792.30 | a | still stopped at end |
| 1 | 14 | 215/suv | 681/1 | [1413.6515719105041, -581.8584173884228] | 1791.25 | a | still stopped at end |
| 1 | 14 | 152/underbone | 417/0 | [1424.873928440499, -559.515610433868] | 1791.15 | a | still stopped at end |
| 1 | 14 | 352/mpv | 485/0 | [1479.0540924719048, -471.72978848644266] | 1790.55 | d | still stopped at end |
| 1 | 14 | 213/scooter | 681/1 | [1408.7850513335748, -581.9532408484141] | 1788.30 | a | still stopped at end |
| 3 | 14 | 315/scooter | 485/0 | [1475.3669194318854, -475.57437619527394] | 1787.40 | d | still stopped at end |
| 1 | 14 | 150/bigscooter | 408/0 | [1416.1585003092025, -590.1154296314564] | 1787.15 | a | still stopped at end |
| 1 | 14 | 192/underbone | 416/0 | [1420.3380991264369, -599.9970019877205] | 1785.55 | a | still stopped at end |
| 1 | 14 | 193/bigscooter | 409/0 | [1422.3836404755991, -514.6933919682997] | 1785.45 | d | still stopped at end |
| 1 | 14 | 206/bigscooter | 416/0 | [1416.8709726434586, -605.3328753846786] | 1785.15 | a | still stopped at end |
| 3 | 14 | 265/underbone | 485/0 | [1473.2895742731525, -472.6758628074329] | 1784.75 | d | still stopped at end |
| 1 | 14 | 158/underbone | 408/0 | [1421.3948655854258, -597.8816571639092] | 1784.50 | a | still stopped at end |
| 1 | 14 | 373/sedan | 408/0 | [1416.3454666303219, -584.4572776314659] | 1783.25 | a | still stopped at end |
| 1 | 14 | 399/suv | 416/0 | [1422.444007273962, -607.4997450642329] | 1783.10 | a | still stopped at end |
| 1 | 14 | 171/scooter | 681/1 | [1394.8730139958361, -582.4730881783881] | 1782.65 | b | still stopped at end |

## Headline locks, recoveries and safety


| Area | Tier | Seed | Minutes | Max s live/CD5/CD8 | >120 episodes live/CD5/CD8 | CD8 cycle samples | Recoveries live/CD8 | Safety |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 15 | 706.10/40.10/40.10 | 97/0/0 | 0 | 11/0 | PASS |
| ĐBP | 1 | 1 | 15 | 145/64.95/64.95 | 86/0/0 | 0 | 44/0 | PASS |
| Cầu Đất | 1 | 1 | 15 | 168.65/71.20/71.20 | 67/0/0 | 0 | 27/0 | PASS |
| Centre | 1 | 2 | 15 | 277.85/38.95/38.95 | 93/0/0 | 0 | 27/0 | PASS |
| ĐBP | 1 | 2 | 15 | 145/52.80/52.80 | 43/0/0 | 0 | 15/0 | PASS |
| Cầu Đất | 1 | 2 | 15 | 536.15/60.55/60.55 | 67/0/0 | 0 | 18/0 | PASS |
| Centre | 1 | 3 | 15 | 252.80/41.20/41.20 | 79/0/0 | 0 | 29/0 | PASS |
| ĐBP | 1 | 3 | 15 | 145/66.60/66.60 | 14/0/0 | 0 | 5/0 | PASS |
| Cầu Đất | 1 | 3 | 15 | 145/58.55/58.55 | 21/0/0 | 0 | 16/0 | PASS |
| Centre | 1 | 1 | 30 | 1166.20/42.50/42.50 | 148/0/0 | 0 | 14/0 | PASS |
| ĐBP | 1 | 1 | 30 | 145/64.95/64.95 | 106/0/0 | 1 | 54/0 | PASS |
| Cầu Đất | 1 | 1 | 30 | 517.50/71.20/71.20 | 159/0/0 | 0 | 60/0 | PASS |
| Centre | 1 | 2 | 30 | 339.75/38.95/38.95 | 201/0/0 | 0 | 61/0 | PASS |
| ĐBP | 1 | 2 | 30 | 145/52.80/52.80 | 71/0/0 | 0 | 25/0 | PASS |
| Cầu Đất | 1 | 2 | 30 | 1436.15/62.90/62.90 | 84/0/0 | 0 | 18/0 | PASS |
| Centre | 1 | 3 | 30 | 252.80/41.20/41.20 | 144/0/0 | 0 | 52/0 | PASS |
| ĐBP | 1 | 3 | 30 | 145/66.60/66.60 | 36/0/0 | 0 | 18/0 | PASS |
| Cầu Đất | 1 | 3 | 30 | 145/58.55/58.55 | 86/0/0 | 0 | 51/0 | PASS |
| Centre | 3 | 1 | 15 | 637.90/46.80/46.80 | 190/0/0 | 0 | 54/0 | PASS |
| ĐBP | 3 | 1 | 15 | 879.60/65.60/65.60 | 237/0/0 | 0 | 68/0 | PASS |
| Cầu Đất | 3 | 1 | 15 | 564.40/55/55 | 228/0/0 | 0 | 73/0 | PASS |
| Centre | 3 | 2 | 15 | 145/53.60/53.60 | 191/0/0 | 0 | 57/0 | PASS |
| ĐBP | 3 | 2 | 15 | 896.60/64.95/64.95 | 257/0/0 | 0 | 111/0 | PASS |
| Cầu Đất | 3 | 2 | 15 | 834.30/52.10/52.10 | 161/0/0 | 0 | 56/0 | PASS |
| Centre | 3 | 3 | 15 | 168.20/45.80/45.80 | 252/0/0 | 0 | 92/0 | PASS |
| ĐBP | 3 | 3 | 15 | 840.60/148.70/148.70 | 245/16/16 | 3053 | 88/2 | PASS |
| Cầu Đất | 3 | 3 | 15 | 528.30/74.50/74.50 | 173/0/0 | 0 | 63/0 | PASS |
| Centre | 3 | 1 | 30 | 1102/47/47 | 457/0/0 | 0 | 117/0 | PASS |
| ĐBP | 3 | 1 | 30 | 1779.60/68.50/68.50 | 464/0/0 | 0 | 175/0 | PASS |
| Cầu Đất | 3 | 1 | 30 | 1464.40/55/55 | 337/0/0 | 0 | 114/0 | PASS |
| Centre | 3 | 2 | 30 | 736.20/53.60/53.60 | 657/0/0 | 0 | 126/0 | PASS |
| ĐBP | 3 | 2 | 30 | 1796.60/64.95/64.95 | 609/0/0 | 0 | 261/0 | PASS |
| Cầu Đất | 3 | 2 | 30 | 1734.30/68.85/68.85 | 260/0/0 | 0 | 106/0 | PASS |
| Centre | 3 | 3 | 30 | 821.45/48.80/48.80 | 655/0/0 | 0 | 140/0 | PASS |
| ĐBP | 3 | 3 | 30 | 1740.60/148.70/148.70 | 529/16/16 | 3053 | 198/2 | PASS |
| Cầu Đất | 3 | 3 | 30 | 1428.30/80.30/80.30 | 297/0/0 | 0 | 117/0 | PASS |

## D means and retained bounds

Means use the original short headline duration and matched seeds. D6 is higher-is-better; the other D metrics are lower-is-better. Retention is against CD for Centre and Cầu Đất, following CD6. Per-seed and mean failures are retained without changing the gates.


| Area | Tier | Metric | Live | CD | CD5 | CD8 | Mean versus live |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | D1 | 64 | 32 | 32 | 32 | PASS |
| Centre | 1 | D2 | 211.33 | 45.67 | 0 | 0 | PASS |
| Centre | 1 | D3 | 84 | 0 | 0 | 0 | PASS |
| Centre | 1 | D3s | 4832.03 | 0 | 1.20 | 1.20 | PASS |
| Centre | 1 | D4 | 13.57 | 10.25 | 11.04 | 11.04 | PASS |
| Centre | 1 | D5mean | 48.07 | 16.33 | 20.20 | 20.20 | PASS |
| Centre | 1 | D5p90 | 96.43 | 33.20 | 41.47 | 41.47 | PASS |
| Centre | 1 | D5max | 277.37 | 66.10 | 98.03 | 98.03 | PASS |
| Centre | 1 | D6 | 271.33 | 611.67 | 720.67 | 720.67 | PASS |
| Centre | 1 | D8 | 22.33 | 5.33 | 0 | 0 | PASS |
| ĐBP | 1 | D1 | 64 | 48 | 48 | 48 | PASS |
| ĐBP | 1 | D2 | 143.33 | 28 | 1.33 | 1.33 | PASS |
| ĐBP | 1 | D3 | 19.33 | 3 | 0 | 0 | PASS |
| ĐBP | 1 | D3s | 1457.17 | 244.00 | 5.27 | 5.27 | PASS |
| ĐBP | 1 | D4 | 12.02 | 10.99 | 7.57 | 7.57 | PASS |
| ĐBP | 1 | D5mean | 63.03 | 23.37 | 21.33 | 21.33 | PASS |
| ĐBP | 1 | D5p90 | 159.10 | 40.83 | 38.90 | 38.90 | PASS |
| ĐBP | 1 | D5max | 412.70 | 162.90 | 61.77 | 61.77 | PASS |
| ĐBP | 1 | D6 | 406.33 | 713.33 | 922 | 922 | PASS |
| ĐBP | 1 | D8 | 21.33 | 4.67 | 0 | 0 | PASS |
| Cầu Đất | 1 | D1 | 64 | 48 | 48 | 48 | PASS |
| Cầu Đất | 1 | D2 | 145 | 63 | 0.33 | 0.33 | PASS |
| Cầu Đất | 1 | D3 | 15 | 1.33 | 0 | 0 | PASS |
| Cầu Đất | 1 | D3s | 1165.83 | 108.90 | 79.60 | 79.60 | PASS |
| Cầu Đất | 1 | D4 | 36.03 | 30.83 | 15.73 | 15.73 | PASS |
| Cầu Đất | 1 | D5mean | 76.60 | 44.90 | 24.27 | 24.27 | PASS |
| Cầu Đất | 1 | D5p90 | 147.67 | 105.37 | 50.23 | 50.23 | PASS |
| Cầu Đất | 1 | D5max | 309.77 | 254.50 | 117.17 | 117.17 | PASS |
| Cầu Đất | 1 | D6 | 176.67 | 498.33 | 724 | 724 | PASS |
| Cầu Đất | 1 | D8 | 20.33 | 5.67 | 0 | 0 | PASS |
| Centre | 3 | D1 | 64 | 32 | 32 | 32 | PASS |
| Centre | 3 | D2 | 410.67 | 107.67 | 0 | 0 | PASS |
| Centre | 3 | D3 | 28.67 | 1 | 0 | 0 | PASS |
| Centre | 3 | D3s | 1695.80 | 3.10 | 2.30 | 2.30 | PASS |
| Centre | 3 | D4 | 8.65 | 8.77 | 10.89 | 10.89 | FAIL |
| Centre | 3 | D5mean | 41.23 | 16.47 | 17.70 | 17.70 | PASS |
| Centre | 3 | D5p90 | 76.17 | 31.90 | 32.77 | 32.77 | PASS |
| Centre | 3 | D5max | 272.07 | 67.40 | 64.13 | 64.13 | PASS |
| Centre | 3 | D6 | 430.67 | 959 | 1170.33 | 1170.33 | PASS |
| Centre | 3 | D8 | 67.67 | 21.67 | 0 | 0 | PASS |
| ĐBP | 3 | D1 | 64 | 48 | 48 | 48 | PASS |
| ĐBP | 3 | D2 | 427.33 | 216.67 | 13.33 | 13.33 | PASS |
| ĐBP | 3 | D3 | 45 | 22.67 | 19.67 | 19.67 | PASS |
| ĐBP | 3 | D3s | 6603.43 | 4108.87 | 715.80 | 715.80 | PASS |
| ĐBP | 3 | D4 | 13.09 | 9.99 | 10.81 | 10.81 | PASS |
| ĐBP | 3 | D5mean | 42.43 | 31.27 | 25.30 | 25.30 | PASS |
| ĐBP | 3 | D5p90 | 77.03 | 58.43 | 46.30 | 46.30 | PASS |
| ĐBP | 3 | D5max | 202.30 | 417.43 | 123.57 | 123.57 | PASS |
| ĐBP | 3 | D6 | 560 | 1183.33 | 1877.67 | 1877.67 | PASS |
| ĐBP | 3 | D8 | 89 | 32.67 | 0.67 | 0.67 | PASS |
| Cầu Đất | 3 | D1 | 64 | 48 | 48 | 48 | PASS |
| Cầu Đất | 3 | D2 | 304 | 107.67 | 1.33 | 1.33 | PASS |
| Cầu Đất | 3 | D3 | 35.67 | 0.67 | 6.33 | 6.33 | PASS |
| Cầu Đất | 3 | D3s | 2665.20 | 432.40 | 104.07 | 104.07 | PASS |
| Cầu Đất | 3 | D4 | 44.83 | 35.38 | 17.18 | 17.18 | PASS |
| Cầu Đất | 3 | D5mean | 71.00 | 37.03 | 24.77 | 24.77 | PASS |
| Cầu Đất | 3 | D5p90 | 180.17 | 79.80 | 46.53 | 46.53 | PASS |
| Cầu Đất | 3 | D5max | 425.47 | 320.60 | 114.37 | 114.37 | PASS |
| Cầu Đất | 3 | D6 | 196.67 | 654.67 | 1076.67 | 1076.67 | PASS |
| Cầu Đất | 3 | D8 | 64 | 7.67 | 0 | 0 | PASS |

## Per-seed D bound failures


| Area | Tier | Seed | Against | Metric | Baseline | CD8 |
| --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | live | D4 | 6.25 | 9.06 |
| Centre | 1 | 1 | CD | D3s | 0 | 0.30 |
| Centre | 1 | 1 | CD | D5mean | 15 | 22.40 |
| Centre | 1 | 1 | CD | D5p90 | 30.70 | 50.20 |
| Centre | 1 | 1 | CD | D5max | 70.10 | 95.10 |
| Centre | 1 | 2 | CD | D3s | 0 | 1.20 |
| Centre | 1 | 2 | CD | D4 | 8.51 | 12.00 |
| Centre | 1 | 2 | CD | D5mean | 15 | 20.60 |
| Centre | 1 | 2 | CD | D5p90 | 30.50 | 38.80 |
| Centre | 1 | 2 | CD | D5max | 59.10 | 127.80 |
| Centre | 1 | 3 | CD | D3s | 0 | 2.10 |
| Cầu Đất | 1 | 1 | CD | D3s | 11.40 | 75.50 |
| Cầu Đất | 1 | 3 | CD | D3s | 67.70 | 87.30 |
| Centre | 3 | 1 | live | D4 | 4.56 | 12.95 |
| Centre | 3 | 1 | CD | D3s | 0 | 2.60 |
| Centre | 3 | 1 | CD | D4 | 9.22 | 12.95 |
| Centre | 3 | 1 | CD | D5mean | 16 | 18.30 |
| Centre | 3 | 1 | CD | D5p90 | 30.20 | 34.80 |
| Centre | 3 | 1 | CD | D5max | 59.60 | 71.70 |
| Centre | 3 | 2 | live | D4 | 4.66 | 9.97 |
| Centre | 3 | 2 | CD | D3s | 0 | 0.90 |
| Centre | 3 | 2 | CD | D4 | 8.63 | 9.97 |
| Centre | 3 | 3 | CD | D4 | 8.45 | 9.73 |
| Cầu Đất | 3 | 1 | CD | D3 | 0 | 5 |
| Cầu Đất | 3 | 1 | CD | D3s | 18 | 101.90 |
| Cầu Đất | 3 | 2 | CD | D3 | 2 | 8 |
| Cầu Đất | 3 | 3 | CD | D3 | 0 | 6 |
| Cầu Đất | 3 | 3 | CD | D3s | 14 | 126.10 |

## Revised D7


| Area | Tier | Seed | Late crossings/min live/CD8 | Stopped at minute 29 live/CD8 | Gate |
| --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 0.50/49.17 | 74/0 | PASS |
| Centre | 1 | 2 | 22.17/51.50 | 18/0 | PASS |
| Centre | 1 | 3 | 22.50/48 | 23/0 | PASS |
| ĐBP | 1 | 1 | 28.17/60.67 | 3/0 | PASS |
| ĐBP | 1 | 2 | 32.67/56 | 3/0 | PASS |
| ĐBP | 1 | 3 | 30.67/62.17 | 4/0 | PASS |
| Cầu Đất | 1 | 1 | 3.50/51.17 | 28/0 | PASS |
| Cầu Đất | 1 | 2 | 0.67/47.17 | 48/0 | PASS |
| Cầu Đất | 1 | 3 | 11.17/50.17 | 24/0 | PASS |
| Centre | 3 | 1 | 10.33/85.17 | 106/0 | PASS |
| Centre | 3 | 2 | 13.83/82.33 | 57/0 | PASS |
| Centre | 3 | 3 | 11.33/78.83 | 93/0 | PASS |
| ĐBP | 3 | 1 | 13.67/131 | 106/0 | PASS |
| ĐBP | 3 | 2 | 22/123.67 | 54/0 | PASS |
| ĐBP | 3 | 3 | 15.17/134.50 | 77/0 | PASS |
| Cầu Đất | 3 | 1 | 1.33/73 | 85/0 | PASS |
| Cầu Đất | 3 | 2 | 2.83/75.50 | 85/0 | PASS |
| Cầu Đất | 3 | 3 | 3/72.67 | 82/0 | PASS |

## Held-on-green: unchanged D4 and like-for-like decomposition

The full D4 remains the gate: summed heldWhileGreen plus stillNotHeld divided by summed approach green seconds. Diagnostic exclusions do not change acceptance. Both versions remove exitFull and collides on the last comparison. Collides refines conflict only on an actual conflict-labelled interval; stale labels are removed.

For simultaneous causes, each range removes every interval bearing the excluded cause at its lower endpoint and removes only intervals explained solely by excluded causes at its upper endpoint. Per-seed full values come from the measured headline. Missing cause-labelled reruns leave exclusions unavailable on both sides; historical CD5 labels are not presented as newly measured CD8 data.


| Area | Tier | Seed | Full live/CD8 | Without exitFull live | Without exitFull CD8 | Without exitFull+collides live | Without exitFull+collides CD8 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 6.25/9.06 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 1 | 1 | 18.27/7.76 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 1 | 1 | 38.54/14.22 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Centre | 1 | 2 | 16.06/12.00 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 1 | 2 | 9.47/7.96 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 1 | 2 | 31.02/19.30 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Centre | 1 | 3 | 18.38/12.05 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 1 | 3 | 8.31/6.98 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 1 | 3 | 38.53/13.68 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Centre | 3 | 1 | 4.56/12.95 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 3 | 1 | 14.49/9.49 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 3 | 1 | 48.61/14.60 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Centre | 3 | 2 | 4.66/9.97 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 3 | 2 | 10.49/10.83 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 3 | 2 | 36.19/20.82 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Centre | 3 | 3 | 16.72/9.73 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| ĐBP | 3 | 3 | 14.29/12.11 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |
| Cầu Đất | 3 | 3 | 49.69/16.12 | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable | unavailable/unavailable |

## Adjacent CPU/frame/memory pairs versus CD3

Original pairs alternate AB/BA and remain adjacent, with the simulation queue drained. A failing original pair receives both prescribed reruns; both must pass. The full pair must satisfy every metric in the same attempt. Heap is measured after build; growth is the largest tour heap minus build heap.

The saved tour, player positions, finite-state checks and zero-delta probes are retained. Raw run metadata includes host CPU samples. Each row below is one complete adjacent pair attempt.


| Tier | Pair | Attempt | Order | Heap MiB 3/8 | Growth MiB 3/8 | Major GC ms 3/8 | Build ms 3/8 | Max frame ms 3/8 | p99 ms 3/8 | All gates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## D11 CPU pairs versus live


| Pair | Live compute s | CD8 compute s | Ratio |
| --- | --- | --- | --- |

## Retained physical path and approach checks

Unavailable. 0 observed approach records; every observed approach must cross.


| Centre | Seed | D4 live/CD8 | Crossings live/CD8 | Approach 326 crossing counts |
| --- | --- | --- | --- | --- |

## Fresh-Chrome FPS pairs versus live

Each view uses fresh adjacent browsers, alternating order. Confidence intervals use Student t with the pair as replicate. Tier/GPU, raw frame intervals, host ticks, served-source hashes and JS errors are retained for every browser.


| View | Live mean FPS | CD8 mean FPS | Mean delta | Every pair delta | Paired CI95 | Gate |
| --- | --- | --- | --- | --- | --- | --- |

## Chrome day/night, frames and heading

Diag exit: unavailable; JS errors: unavailable; current day/night runs: 0.

Frame inspection unavailable.

Heading retains every moving segment from the unchanged observer, including screenshot boundaries. No sample is discarded to improve the result.

{}


## Tests and inherited failures

The test runner retains the original fixtures and assertions. Each launched file runs serially with its own launch guard and bounded runtime; partial or timed-out files remain failures. Planned final commands retain the baseline Node test options. After the completed base Pages build approached its outer watchdog, the prepared runner allows that file a longer outer watchdog for final validation; no assertion or per-test timeout changed. TAP totals below sum emitted per-file counters; file timeouts are shown separately. The interrupted earlier unbounded baseline attempt is preserved in tests/attempt-unbounded. The actual test exit is separate from queue completion. Failures are compared by file and test name with the unchanged starting base. Unavailable final results do not certify retained failures or passing tests.


| Run | Actual exit | Tests | Pass | Fail | Skipped | Files attempted | File timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base-all | 1 | 1558 | 1550 | 6 | 2 | 258 | 2 |
| final-strict | unavailable | unavailable | unavailable | unavailable | unavailable | unavailable | unavailable |
| final-all | unavailable | unavailable | unavailable | unavailable | unavailable | unavailable | unavailable |

## Inherited test failure names


| Name | Observed in base | Observed in final |
| --- | --- | --- |
| tests/en_polish.test.mjs :: phone contact, call and quest labels have EN paths | yes | unavailable |
| tests/ld_invite.test.mjs :: front door pictures and OG art match approved provenance | yes | unavailable |
| tests/ld_invite.test.mjs :: invitation uses the site mode and preserves legal, age, identity and boot hooks | yes | unavailable |
| tests/ld_queue_frontage.test.mjs :: file exceeded wall timeout | yes | unavailable |
| tests/ld_queue_frontage.test.mjs :: mandatory content has no frontage requirement, and all leased fronts leave story/jobs/party APIs usable | yes | unavailable |
| tests/ld_queue_server.test.mjs :: disposable capacity 2: burst and two tabs preserve cap, reconnect preserves session and durable balance/progress | yes | unavailable |
| tests/ld_queue_server.test.mjs :: file exceeded wall timeout | yes | unavailable |
| tests/preship_fixset.test.mjs :: rollback SQL on PostgreSQL preserves unrelated JSONB and permits app-role cleanup twice | yes | unavailable |
| tests/solo_public.test.mjs :: site rewrite retains email and supports future main domain | yes | unavailable |
| tests/wave7_atlas.test.mjs :: tests\\wave7_atlas.test.mjs | yes | unavailable |

## Traffic subset of the starting-base test run

This subset comes from the complete starting-base test logs. It does not replace final-source strict acceptance.


| Files | Tests | Pass | Fail | Skipped | File timeouts | All files passed |
| --- | --- | --- | --- | --- | --- | --- |
| 17 | 76 | 76 | 0 | 0 | 0 | PASS |

## Appendix: all worsening observations in piece A/B


| Piece | Kind | Cell | Scalar | Before | After |
| --- | --- | --- | --- | --- | --- |
| Reviewed starting base | harness | (3, 25) | cycles | 1683.35 | 1705.85 |
| Reviewed starting base | headline | (3, 3, 1, 30) | D5p90 | 43.60 | 44.60 |
| Reviewed starting base | headline | (3, 3, 1, 30) | D7.late | 134.50 | 128 |
| Original chain-only merge repair | harness | (3, 25) | cycles | 1683.35 | 1705.85 |
| Original chain-only merge repair | headline | (3, 3, 1, 30) | D5p90 | 43.60 | 44.60 |
| Original chain-only merge repair | headline | (3, 3, 1, 30) | D7.late | 134.50 | 128 |
| Closed bulbs: reserve both ends | harness | (1, 2) | max | 19.45 | 20.90 |
| Closed bulbs: reserve both ends | harness | (1, 2) | nativeMaxStationary | 19.45 | 20.90 |
| Closed bulbs: reserve both ends | harness | (1, 2) | cycles | 0 | 2.10 |
| Closed bulbs: reserve both ends | harness | (1, 2) | cycleSamples | 0 | 42 |
| Closed bulbs: reserve both ends | harness | (1, 2) | cycleEpisodeCount | 0 | 1 |
| Closed bulbs: reserve both ends | harness | (3, 0) | nativeMaxStationary | 145 | 145.30 |
| Closed bulbs: reserve both ends | harness | (3, 0) | episodes | 564 | 589 |
| Closed bulbs: reserve both ends | harness | (3, 0) | episodeCount | 613 | 638 |
| Closed bulbs: reserve both ends | harness | (3, 0) | recovered | 56 | 57 |
| Closed bulbs: reserve both ends | harness | (3, 3) | spurMax | 11.10 | 15.40 |
| Closed bulbs: reserve both ends | harness | (3, 3) | spur.214.max | 11.10 | 13.40 |
| Closed bulbs: reserve both ends | harness | (3, 3) | spur.379.max | 9.95 | 12.40 |
| Closed bulbs: reserve both ends | harness | (3, 3) | spur.569.max | 8.70 | 15.40 |
| Closed bulbs: reserve both ends | harness | (3, 7) | episodes | 93 | 115 |
| Closed bulbs: reserve both ends | harness | (3, 7) | episodeCount | 164 | 204 |
| Closed bulbs: reserve both ends | harness | (3, 7) | cycleSamples | 49871 | 78555 |
| Closed bulbs: reserve both ends | harness | (3, 7) | cycleEpisodeCount | 124 | 157 |
| Closed bulbs: reserve both ends | harness | (3, 7) | recovered | 35 | 44 |
| Closed bulbs: reserve both ends | harness | (3, 15) | max | 27.95 | 41.75 |
| Closed bulbs: reserve both ends | harness | (3, 15) | nativeMaxStationary | 27.80 | 41.60 |
| Closed bulbs: reserve both ends | harness | (3, 18) | spurMax | 7.35 | 7.75 |
| Closed bulbs: reserve both ends | harness | (3, 18) | spur.203.max | 7.35 | 7.75 |
| Closed bulbs: reserve both ends | harness | (3, 24) | max | 145.15 | 187.25 |
| Closed bulbs: reserve both ends | harness | (3, 24) | nativeMaxStationary | 145 | 166.20 |
| Closed bulbs: reserve both ends | harness | (3, 24) | episodeCount | 96 | 108 |
| Independent T-projection and roundabout exit guard | harness | (1, 10) | cycleEpisodeCount | 71 | 86 |
| Independent T-projection and roundabout exit guard | harness | (1, 10) | spurMax | 3.45 | 6.20 |
| Independent T-projection and roundabout exit guard | harness | (1, 10) | spur.384.max | 0.35 | 1.05 |
| Independent T-projection and roundabout exit guard | harness | (1, 10) | spur.487.max | 3.45 | 6.20 |
| Independent T-projection and roundabout exit guard | harness | (1, 14) | episodes | 78 | 81 |
| Independent T-projection and roundabout exit guard | harness | (1, 14) | episodeCount | 79 | 82 |
| Independent T-projection and roundabout exit guard | harness | (1, 14) | recovered | 2 | 4 |
| Independent T-projection and roundabout exit guard | harness | (1, 14) | spurOver120 | 5 | 9 |
| Independent T-projection and roundabout exit guard | harness | (1, 14) | spur.681.over120 | 5 | 9 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | max | 90.85 | 474.90 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | nativeMaxStationary | 90.85 | 475 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | episodes | 0 | 12 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | episodeCount | 19 | 37 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | spurMax | 0 | 2.75 |
| Independent T-projection and roundabout exit guard | harness | (1, 21) | spur.377.max | 0 | 2.75 |
| Independent T-projection and roundabout exit guard | harness | (3, 0) | max | 155.15 | 1563.15 |
| Independent T-projection and roundabout exit guard | harness | (3, 0) | nativeMaxStationary | 145 | 1563.15 |
| Independent T-projection and roundabout exit guard | harness | (3, 0) | recovered | 56 | 60 |
| Independent T-projection and roundabout exit guard | harness | (3, 0) | spur.588.max | 0.95 | 1.40 |
| Independent T-projection and roundabout exit guard | harness | (3, 1) | cycles | 6.60 | 145.20 |
| Independent T-projection and roundabout exit guard | harness | (3, 1) | cycleSamples | 372 | 9199 |
| Independent T-projection and roundabout exit guard | harness | (3, 1) | cycleEpisodeCount | 3 | 7 |
| Independent T-projection and roundabout exit guard | harness | (3, 1) | recovered | 152 | 156 |
| Independent T-projection and roundabout exit guard | headline | (1, 1, 2, 15) | D4 | 14.22 | 15.88 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 15) | D2 | 0 | 2 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 15) | D3 | 0 | 1 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 15) | D3s | 76 | 89 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 15) | lock.max | 60.55 | 68.55 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D2 | 0 | 3 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D3s | 87.30 | 108.30 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D4 | 13.68 | 18.69 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D5mean | 20.80 | 21.20 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D5p90 | 38 | 38.40 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D5max | 79.20 | 103.60 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | D6 | 766 | 740 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 15) | lock.max | 58.55 | 64.20 |
| Independent T-projection and roundabout exit guard | headline | (1, 1, 2, 30) | D3s | 200.80 | 206.90 |
| Independent T-projection and roundabout exit guard | headline | (1, 1, 2, 30) | D7.late | 51.17 | 48.83 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 30) | D3 | 1 | 3 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 30) | D3s | 165.30 | 185.70 |
| Independent T-projection and roundabout exit guard | headline | (1, 2, 2, 30) | lock.max | 62.90 | 68.55 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D2 | 0 | 3 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D3s | 167.30 | 174 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D4 | 15.16 | 16.72 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D5mean | 22.80 | 23.70 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D5p90 | 41.40 | 42.10 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D5max | 116.60 | 138.10 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D6 | 1492 | 1470 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | D7.late | 50.17 | 49.50 |
| Independent T-projection and roundabout exit guard | headline | (1, 3, 2, 30) | lock.max | 58.55 | 64.20 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 15) | lock.max | 46.80 | 47.60 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 15) | D3s | 69.90 | 72.40 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 15) | D5mean | 24.90 | 25.50 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 15) | D5p90 | 44.80 | 48.20 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 15) | D5max | 104.50 | 127.20 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 15) | D6 | 1950 | 1915 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 15) | D2 | 0 | 1 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 15) | D4 | 14.60 | 19.14 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 15) | D5max | 106.10 | 120.30 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 15) | lock.max | 55 | 67.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 15) | D4 | 9.97 | 11.51 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 15) | D5mean | 17.80 | 18.70 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 15) | D5p90 | 32.50 | 34.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 15) | D5max | 60.40 | 74.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 1, 15) | lock.max | 64.95 | 72.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D2 | 0 | 3 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D3s | 84.20 | 102.70 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D5mean | 22.70 | 25 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D5p90 | 41.90 | 43.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D5max | 85.20 | 122.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | D6 | 1085 | 1063 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 15) | lock.max | 52.10 | 75.45 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 15) | D3s | 3.40 | 6.70 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 15) | D4 | 9.73 | 10.45 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 15) | lock.max | 45.80 | 53.40 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 15) | D4 | 16.12 | 20.64 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 15) | lock.max | 74.50 | 75.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 30) | D5mean | 17.30 | 18.30 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 30) | D5p90 | 32.60 | 33.20 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 30) | D6 | 2404 | 2384 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 30) | D7.late | 85.17 | 79.33 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 0, 30) | lock.max | 47 | 47.60 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 30) | D5mean | 24.60 | 25.50 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 30) | D5p90 | 44.80 | 47.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 30) | D5max | 104.50 | 127.20 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 30) | D6 | 3892 | 3802 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 1, 30) | D7.late | 131 | 126.17 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | D2 | 0 | 2 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | D3 | 8 | 12 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | D3s | 146.20 | 182.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | D4 | 15.07 | 18.57 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | D5max | 106.10 | 120.30 |
| Independent T-projection and roundabout exit guard | headline | (3, 1, 2, 30) | lock.max | 55 | 83.30 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D3s | 5.10 | 9.30 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D5mean | 17.50 | 18.40 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D5p90 | 32 | 33.90 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D5max | 60.60 | 74.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D6 | 2409 | 2376 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 0, 30) | D7.late | 82.33 | 78.67 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 1, 30) | lock.max | 64.95 | 72.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D2 | 1 | 4 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D3s | 167.50 | 190.90 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D5mean | 24.90 | 26.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D5p90 | 47 | 48.90 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D5max | 114.30 | 144.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D6 | 2164 | 2123 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D7.late | 75.50 | 70.17 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | D7.stopped29 | 0 | 1 |
| Independent T-projection and roundabout exit guard | headline | (3, 2, 2, 30) | lock.max | 68.85 | 75.45 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 30) | D3s | 10.20 | 11.70 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 30) | D5p90 | 31.60 | 31.90 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 30) | D5max | 64.20 | 72.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 30) | D7.late | 78.83 | 77 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 0, 30) | lock.max | 48.80 | 53.80 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 1, 30) | D5p90 | 43.60 | 46.10 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 1, 30) | D7.late | 134.50 | 130.67 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 30) | D2 | 6 | 7 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 30) | D4 | 15.63 | 17.49 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 30) | D6 | 2154 | 2109 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 30) | D7.late | 72.67 | 69.83 |
| Independent T-projection and roundabout exit guard | headline | (3, 3, 2, 30) | lock.max | 80.30 | 97.30 |

## Ship-bar decision


| Gate | Result | Raw-derived detail |
| --- | --- | --- |
| Final product equals measured source | PASS | 384/384 JS files match after line-ending normalization |
| Frozen observer byte identity | PASS | 10 immutable observer files |
| Historical baseline spot-checks | PASS | 4/4 matched checks |
| Complete final functional matrix | PASS | 66/66 successful final jobs; 36 headline and 54 harness cells |
| Full base matrix precedes experiments | PASS | 66 starting-base jobs completed before the first independent experiment: 2026-10-31T01:30:02.129232+00:00 / 2026-10-31T01:42:28.767086+00:00 |
| Final composition retention against CD5 | PASS | 0 worsening and 0 improving matched scalar observations |
| Retained piece neutrality | PASS | Every retained piece is judged on all matched headline/harness scalars; rejected evidence is retained |
| D means versus live | FAIL | Centre T3: D4 |
| Per-seed live bound | FAIL | 3 metric/seed failures |
| Retention against CD | FAIL | 25 metric/seed failures |
| Revised D7 | PASS | 18/18 cells |
| Headline stationary limit | FAIL | Maximum 148.70 s |
| Headline zero wait-cycle samples | FAIL | 6107 samples |
| Headline recoveries versus live | PASS | 0 failing cells |
| Headline continuous safety | PASS | 0 cells with a nonzero safety counter |
| Coverage and final body safety | PASS | All headline final body checks, uncontrolled signal approaches and uncontrolled entries must be clear |
| Raw observer/source hash closure | PASS | 24/24 raw closure checks |
| Signal head agreement | PASS | Every candidate signal-head disagreement fraction must be zero |
| Harness maximum versus live | FAIL | 47/54 cells |
| Harness episodes versus live | FAIL | 45/54 cells |
| Harness cycles limit | FAIL | 30/54 cells |
| Dead-end spur stationary limit | FAIL | 49/54 cells |
| Harness recoveries versus live | FAIL | 47/54 cells |
| Harness body safety | PASS | 54/54 cells |
| Remaining locks have live map proof | FAIL | 4128 class (a)/(b)/(d) episodes remain |
| D4 label neutrality | FAIL | Unavailable: matched cause-labelled reruns were not completed |
| Admission sweep drift | FAIL | Unavailable |
| Approach 326 remains exercised | FAIL | 0 observed approach records; every observed approach must cross |
| Load heap | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| Tour growth | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| Major GC | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| Build time | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| Frame maximum | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| Frame p99 | FAIL | 0/0 original pairs pass, or both prescribed reruns pass |
| CPU/memory complete-pair rule | FAIL | 0/0 complete pairs pass |
| D11 CPU versus live | FAIL | Unavailable |
| Finite and zero-delta tour state | FAIL | All original and rerun tours retain finite state and the populated zero-delta probe |
| Chrome FPS paired mean | FAIL | Unavailable |
| Chrome day/night, JS and diag | FAIL | Diag exit: unavailable; JS errors: unavailable; current day/night runs: 0 |
| Chrome immutable served source | FAIL | 0/0 served JS files match |
| Chrome frame inspection | FAIL | Unavailable |
| Moving heading follows displacement | FAIL | Unavailable |
| RAM, concurrency and QUIET launch rules | PASS | Peak simulations: 6; guarded simulation starts: 388/388; unfinished: 0 |
| Strict CD5 traffic tests | FAIL | Unavailable: final strict suites were not completed |
| Complete tests compared with base | FAIL | Unavailable: final whole-directory tests were not completed; baseline failures are preserved below |

STATUS: NO-GO: D means versus live; Per-seed live bound; Retention against CD; Headline stationary limit; Headline zero wait-cycle samples; Harness maximum versus live; Harness episodes versus live; Harness cycles limit; Dead-end spur stationary limit; Harness recoveries versus live; Remaining locks have live map proof; D4 label neutrality; Admission sweep drift; Approach 326 remains exercised; Load heap; Tour growth; Major GC; Build time; Frame maximum; Frame p99; CPU/memory complete-pair rule; D11 CPU versus live; Finite and zero-delta tour state; Chrome FPS paired mean; Chrome day/night, JS and diag; Chrome immutable served source; Chrome frame inspection; Moving heading follows displacement; Strict CD5 traffic tests; Complete tests compared with base
