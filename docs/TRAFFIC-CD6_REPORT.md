# TRAFFIC-CD6 — live lock baselines, ownership lifecycle and frame costs

Generated 2026-10-30T20:56:29.310938+00:00; base `059b1d70`; immutable final product `src-p12`. No push or deploy.

**Verdict: NO-GO.** D means against live; Per-seed live bound; Retention against CD; Revised D7; Matrix no stationary >120 s; Matrix zero wait-for cycles; Harness maximum versus live; Harness episode count versus live; Harness recoveries ≤ live; Harness cycles ≤10 s; Dead-end spur stationary ≤120 s; Every remaining lock has live map proof; Major GC; Frame maximum; Frame p99; CPU/memory complete-pair rule; Moving heading follows displacement.

Evidence: `C:/Users/Admin/hp-world-work/traffic-cd-out/cd6`. Every measured number below is recomputed by `tools/qa/traffic_cd6_report.py` from raw evidence. `REPORT_INPUTS.json` records hashes; `REPORT_ANALYSIS.json.gz` retains all cells, failures and decompositions.

The headline maximum stationary time is 1730.40 s; 26/36 cells exceed the stop limit. The harness retains 3070 class-(a)/(b)/(d) episodes requiring a fix. Frame p99: 0/8 original pairs pass or both prescribed reruns pass this limit. These failures prevent release despite the passing strict test suite.

## Measurement and changes

Live is the literal `17b43484` Git blob closure; CD5 is `059b1d70`; CD3 is `b8ba9f3d`. Final live/CD5 harness sources are exported with git cat-file, bypassing Windows checkout conversion. Chrome live already served literal Git blobs. Historical CPU/profile snapshots used git archive, which applied CRLF conversion; every archived JS file is checked against the raw blob after line-ending normalization. The original timed runs are retained. live: 387/387 files differ only in CRLF/LF; cd3: 383/383 files differ only in CRLF/LF; cd5: 384/384 files differ only in CRLF/LF.
The final dead-end observer is identical for every revision, runs each production fleet, and uses the saved CD5 bubble plan and duration. Each bubble loads a fresh query-qualified exact-source traffic module, resetting the private production seed without editing source bytes. The earlier continuous PRNG stream could diverge between versions across bubbles; those runs are exploratory. The seeded live/CD5 harness was also repeated from literal blobs after the archive conversion was discovered; archive-export runs remain available separately. Live has no exported generalized wait graph: its cycle result is unavailable, never zero.
Literal-blob rerun identity: 108/108 live/CD5 case payloads exactly match their archive-export run after replacing only the source-root field. This compares every episode and changing chain, not just summary counters.
The frozen headline observer covers 36 area × tier × seed × duration cells. Closure checks 204/204; D4 metric neutrality 36/36.
Fixed near-end T projections that snapped a feeder onto a road without splitting it. Repairs append tail edges and preserve existing IDs; generated mapdata is untouched. Added tests for translated feeders.
Indexed committed body ownership by final directed exit across adjacent controllers; merge followers retain prior grants through internal roads. A body already on its exit cannot be treated as an uncommitted pre-line grant. A skipped short final edge releases only after the whole body is outside the old box. Short empty outgoing links continue to an exit with actual storage.
Reduced geometry work per frame, avoided cache signature allocations and redundant LRU touches, removed unrelated eager legacy centreline tables, and disabled geometry timing diagnostics in product construction. The deterministic work budget controls body-pair jobs; exact sweep construction is still synchronous on a cache miss. This is a remaining frame-time risk, not a claimed universal time cap.
Avoidance offsets use the path tangent, and ordinary moving steps keep smoothed heading close to displacement. Rotating the collision retry too introduced strict long stops and was rejected; the retained retry can still exhibit slip. No new teleport, deletion, recovery or body-bypass path was added.
Interrupted p1–p11 sources and measurements remain exploratory, including incomplete p7/p9/p11 runs. P7 Chrome used a mutable host during later source edits and cannot certify the final candidate. Final browser JS is served from the immutable snapshot.

## Live versus CD5 versus CD6: identical wide-bubble harness

Slash-separated columns are live / CD5 / CD6. The maximum uses independent ≥1 m longitudinal progress observation, across the whole bubble. Recoveries are product totals. Every bubble is retained, including those without a spur visitor.
Class (a): reachable directed CD wait cycle corroborated by the product detector at the trace time; (b): actual dead-end/U-turn in a dependency chain; (c): a blocked directed map sink without a legal continuation/return, also blocked live on the same authored road (within 12 m, directed cosine ≥0.9); (d): every other unproven lock. The authored-road content hash must match. A nearby live stop alone never excuses a CD cycle. Category (b) takes precedence where its bulb is in the causal chain.
All 10022 CD5/CD6 long episodes are listed in `LOCK_EPISODES.csv.gz` with location, edge, vehicle kind, first cause chain, ending and classification. `LOCK_CLASSIFICATIONS.json.gz` preserves every changing chain and each class-(c) live witness. A removal cannot individually be attributed to recovery versus ordinary cull; total recoveries are reported separately.

| Bubble | Centre | Tier | Max stationary s L/5/6 | >120 episodes L/5/6 | Recoveries L/5/6 | CD6 longest cycle s | CD6 spur max s | Visited/listed spurs | CD6 classes | All bubble gates |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | [1338, 375] | 1 | 1730.55/145.45/236.40 | 106/265/249 | 40/55/54 | 118.80 | 4.75 | 2/4 | a:13,c:225,d:11 | FAIL |
| 1 | [1586, -31] | 1 | 1799.20/1772.75/1772.60 | 485/508/320 | 118/91/94 | 1634.55 | 11.20 | 3/3 | a:171,b:60,c:42,d:47 | FAIL |
| 2 | [-433, 845] | 1 | 1267.50/19.45/17.75 | 33/0/0 | 0/0/0 | 0 | 4.05 | 2/2 | none | PASS |
| 3 | [-892, 1039] | 1 | 1758.20/10.55/9.65 | 60/0/0 | 15/0/0 | 0 | 9.55 | 3/3 | none | PASS |
| 4 | [249, -395] | 1 | 1710.95/64.85/96.45 | 47/0/0 | 0/0/0 | 42.90 | 0 | 0/2 | none | FAIL |
| 5 | [-587, 1413] | 1 | 1792.30/29.20/30.15 | 5/0/0 | 0/0/0 | 0.30 | 30.15 | 1/2 | none | PASS |
| 6 | [5, -511] | 1 | 1681.90/63.60/252.95 | 136/0/12 | 25/0/0 | 75.20 | 10.10 | 3/3 | a:9,d:3 | FAIL |
| 7 | [-1274, 635] | 1 | 1373.65/46.75/48.25 | 27/0/0 | 1/0/0 | 12.10 | 7.15 | 1/2 | none | FAIL |
| 8 | [-271, -47] | 1 | 145.15/50.45/50.75 | 13/0/0 | 8/0/0 | 23.80 | 0.50 | 1/2 | none | FAIL |
| 9 | [1376, 77] | 1 | 145.15/21.15/375.95 | 5/0/8 | 4/0/5 | 375.80 | 0.30 | 2/2 | a:4,b:4 | FAIL |
| 10 | [1002, -636] | 1 | 147.15/1332.25/884.75 | 41/123/71 | 18/23/13 | 852.60 | 3.95 | 2/2 | a:58,b:11,d:2 | FAIL |
| 11 | [385.04817584591046, -1533.9973419040257] | 1 | 1799.95/8.45/1743.55 | 21/0/20 | 0/0/0 | 169 | 7.05 | 1/2 | a:12,d:8 | FAIL |
| 12 | [-891, 400] | 1 | 1752.35/14.15/16.20 | 33/0/0 | 0/0/0 | 0 | 8.60 | 2/2 | none | PASS |
| 13 | [684, 13] | 1 | 398.80/1489.20/1186.45 | 99/48/52 | 45/27/19 | 647.15 | 5.95 | 2/2 | a:50,d:2 | FAIL |
| 14 | [1271, -489] | 1 | 1798.10/1797.15/1781.75 | 97/78/81 | 5/2/2 | 1310.05 | 10.65 | 2/2 | a:6,c:18,d:57 | FAIL |
| 15 | [-1039, 751] | 1 | 147.45/15.25/10.75 | 219/0/0 | 98/0/0 | 0 | 0 | 0/1 | none | PASS |
| 16 | [430, 1471] | 1 | 4.85/8.10/8.10 | 0/0/0 | 0/0/0 | 0 | 8.10 | 1/1 | none | PASS |
| 17 | [24, 789] | 1 | 1788.15/581.55/126.95 | 48/48/1 | 0/0/0 | 26.80 | 0 | 0/1 | a:1 | FAIL |
| 18 | [-838, 1305] | 1 | 145.25/6.90/6.90 | 2/0/0 | 2/0/0 | 0 | 6.90 | 1/1 | none | PASS |
| 19 | [-1475.1, -242.7] | 1 | 461.90/12.85/11.85 | 33/0/0 | 1/0/0 | 0 | 0.25 | 1/1 | none | PASS |
| 20 | [119, 1363] | 1 | 1434.45/39.25/38.15 | 56/0/0 | 12/0/0 | 7.40 | 8.25 | 1/1 | none | PASS |
| 21 | [308.1073825503356, 181.9248322147651] | 1 | 1799.60/90.85/525.45 | 184/0/7 | 43/0/0 | 12.70 | 4.05 | 1/1 | b:6,d:1 | FAIL |
| 22 | [1084.4618831413593, -998.5290905022151] | 1 | 933.05/1763.75/14.55 | 29/28/0 | 0/0/0 | 0 | 7.30 | 1/1 | none | PASS |
| 23 | [-80, 563] | 1 | 1400.80/75.05/127.25 | 160/0/1 | 79/0/0 | 30.00 | 1 | 1/1 | d:1 | FAIL |
| 24 | [-315, 589] | 1 | 1327.90/56.15/207.05 | 108/0/8 | 1/0/0 | 129.25 | 1.85 | 1/1 | a:6,d:2 | FAIL |
| 25 | [-615, -353] | 1 | 1770.40/1209.10/1645.45 | 49/29/30 | 8/0/0 | 1645.40 | 0 | 0/1 | a:30 | FAIL |
| 26 | [-179, -344] | 1 | 1797.05/50.35/1723.35 | 219/0/64 | 108/0/0 | 1636.55 | 1.05 | 1/1 | a:64 | FAIL |
| 0 | [1338, 375] | 3 | 1798.90/155.15/1790.80 | 201/564/224 | 44/56/61 | 1789.85 | 1.25 | 2/4 | a:48,c:163,d:13 | FAIL |
| 1 | [1586, -31] | 3 | 1740.85/1758.75/1711.70 | 932/1107/830 | 367/152/153 | 1643.55 | 8.70 | 3/3 | a:180,b:139,c:456,d:55 | FAIL |
| 2 | [-433, 845] | 3 | 1764.70/48.35/49.75 | 91/0/0 | 2/0/0 | 22.40 | 15.30 | 2/2 | none | FAIL |
| 3 | [-892, 1039] | 3 | 1262.25/21.65/890.45 | 69/0/25 | 8/0/0 | 117.90 | 881.25 | 3/3 | a:3,b:22 | FAIL |
| 4 | [249, -395] | 3 | 1773.45/145.55/230.75 | 197/481/195 | 38/49/68 | 124.00 | 0 | 0/2 | a:84,d:111 | FAIL |
| 5 | [-587, 1413] | 3 | 1798.25/145.40/43.20 | 10/88/0 | 0/10/0 | 9.50 | 43.20 | 1/2 | none | PASS |
| 6 | [5, -511] | 3 | 1767.55/898.50/1564.20 | 298/105/128 | 111/5/8 | 1501.20 | 2.90 | 2/3 | a:104,d:24 | FAIL |
| 7 | [-1274, 635] | 3 | 305.95/581.95/1794.00 | 293/93/119 | 100/35/58 | 1785.05 | 4.20 | 2/2 | a:28,b:90,d:1 | FAIL |
| 8 | [-271, -47] | 3 | 837.25/52.75/319.55 | 376/0/10 | 118/0/1 | 120.60 | 2.55 | 2/2 | a:9,d:1 | FAIL |
| 9 | [1376, 77] | 3 | 171.75/1782.65/1609.55 | 236/300/314 | 32/107/111 | 1032.65 | 0.30 | 1/2 | a:35,b:78,c:194,d:7 | FAIL |
| 10 | [1002, -636] | 3 | 255.45/165.15/219.35 | 303/29/18 | 164/11/9 | 147.20 | 7.35 | 2/2 | a:11,b:6,d:1 | FAIL |
| 11 | [385.04817584591046, -1533.9973419040257] | 3 | 1799.95/1077.30/1227.65 | 35/35/67 | 0/0/0 | 1221.25 | 1042.35 | 1/2 | a:52,d:15 | FAIL |
| 12 | [-891, 400] | 3 | 1778.65/69.00/49.95 | 235/0/0 | 105/0/0 | 19.70 | 9.55 | 2/2 | none | FAIL |
| 13 | [684, 13] | 3 | 217.35/1249.85/1143.05 | 404/50/101 | 167/26/21 | 1141.20 | 3.10 | 2/2 | a:99,d:2 | FAIL |
| 14 | [1271, -489] | 3 | 1799.95/1799.95/1799.95 | 346/304/161 | 85/101/1 | 1743.25 | 18.75 | 2/2 | a:113,b:33,c:7,d:8 | FAIL |
| 15 | [-1039, 751] | 3 | 1551.45/27.95/204.55 | 71/0/6 | 0/0/3 | 120.00 | 12.05 | 1/1 | a:5,d:1 | FAIL |
| 16 | [430, 1471] | 3 | 24.35/4.55/6.60 | 0/0/0 | 0/0/0 | 0 | 6.60 | 1/1 | none | PASS |
| 17 | [24, 789] | 3 | 1799.55/451.95/478.95 | 91/92/75 | 3/0/18 | 58.90 | 0 | 0/1 | a:20,d:55 | FAIL |
| 18 | [-838, 1305] | 3 | 145.35/145.25/101.30 | 131/62/0 | 25/9/0 | 48.65 | 5.95 | 1/1 | none | FAIL |
| 19 | [-1475.1, -242.7] | 3 | 439.75/422.75/1524.50 | 731/660/308 | 229/131/99 | 664.20 | 0.30 | 1/1 | a:89,b:131,c:46,d:42 | FAIL |
| 20 | [119, 1363] | 3 | 272.55/47.75/1050.25 | 332/0/69 | 202/0/20 | 28.05 | 0.40 | 1/1 | a:24,d:45 | FAIL |
| 21 | [308.1073825503356, 181.9248322147651] | 3 | 1642.35/1426.45/159.65 | 307/34/25 | 126/0/6 | 144.55 | 4.90 | 1/1 | a:9,b:8,d:8 | FAIL |
| 22 | [1084.4618831413593, -998.5290905022151] | 3 | 1769.85/1707.60/12.15 | 47/45/0 | 0/0/0 | 0.25 | 7.95 | 1/1 | none | PASS |
| 23 | [-80, 563] | 3 | 1706.80/131.25/145.05 | 347/8/11 | 102/0/3 | 119.70 | 3.15 | 1/1 | a:5,d:6 | FAIL |
| 24 | [-315, 589] | 3 | 1674.10/145.15/177.35 | 169/44/27 | 55/9/7 | 70.60 | 2.55 | 1/1 | a:4,d:23 | FAIL |
| 25 | [-615, -353] | 3 | 1799.55/1705.95/1765.00 | 194/185/209 | 68/55/84 | 1764.85 | 0 | 0/1 | a:193,b:11,d:5 | FAIL |
| 26 | [-179, -344] | 3 | 1598.75/1148.05/1658.25 | 780/388/375 | 419/126/129 | 1293.75 | 0.20 | 1/1 | a:155,b:210,d:10 | FAIL |

## Lock classifications


| Version | Tier | Class | Episodes |
| --- | --- | --- | --- |
| CD5 | 1 | c | 551 |
| CD5 | 1 | d | 241 |
| CD5 | 1 | b | 216 |
| CD5 | 1 | a | 119 |
| CD6 | 1 | c | 285 |
| CD6 | 1 | d | 134 |
| CD6 | 1 | a | 424 |
| CD6 | 1 | b | 81 |
| CD5 | 3 | c | 1122 |
| CD5 | 3 | d | 1302 |
| CD5 | 3 | b | 1256 |
| CD5 | 3 | a | 994 |
| CD6 | 3 | c | 866 |
| CD6 | 3 | d | 433 |
| CD6 | 3 | a | 1270 |
| CD6 | 3 | b | 728 |

## Previously identified spur edges

The legacy plan still observes these edges after the T repair; visitor counts distinguish an exercised spur from an empty sample. The full-bubble gates remain independent of this focused check.

| Edge | Tier | Bubble | Centre | CD5/CD6 visitors | CD5/CD6 max stationary s | CD5/CD6 vehicles >120 s |
| --- | --- | --- | --- | --- | --- | --- |
| 681 | 1 | 14 | [1271, -489] | 5/5 | 1791.25/10.65 | 5/0 |
| 411 | 1 | 22 | [1084.4618831413593, -998.5290905022151] | 47/463 | 1763.75/7.30 | 22/0 |
| 681 | 3 | 14 | [1271, -489] | 6/3 | 1775.30/18.75 | 6/0 |
| 411 | 3 | 22 | [1084.4618831413593, -998.5290905022151] | 57/583 | 1704.05/7.95 | 24/0 |

## Remaining dead-end spur violations


| Edge | Tier | Bubble | Centre | Visitors | Max stationary s | Vehicles >120 s |
| --- | --- | --- | --- | --- | --- | --- |
| 214 | 3 | 3 | [-892, 1039] | 47 | 881.25 | [684, 711, 571, 383, 739, 749] |
| 432 | 3 | 11 | [385.04817584591046, -1533.9973419040257] | 42 | 1042.35 | [265] |

## Largest unresolved candidate locks


| Tier | Bubble | Vehicle/kind | Edge/dir | Location | Max s | Class | Ending |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 7 | 244/bigscooter | 199/1 | [-1499.643707180437, 485.8783874209126] | 1794 | b | still stopped at end |
| 3 | 7 | 288/scooter | 505/0 | [-1498.0902216624147, 486.52019120194706] | 1793.80 | b | still stopped at end |
| 3 | 0 | 306/scooter | 548/0 | [1476.8645719052392, 348.6206236415128] | 1790.80 | a | still stopped at end |
| 3 | 0 | 282/scooter | 548/0 | [1478.0166991745948, 349.5741143304082] | 1790.60 | a | still stopped at end |
| 3 | 14 | 249/scooter | 485/0 | [1475.2330042944095, -475.66193609285426] | 1789.95 | d | still stopped at end |
| 3 | 0 | 404/mpv | 267/0 | [1480.3480258998177, 346.80256947151315] | 1781.80 | a | still stopped at end |
| 1 | 14 | 387/scooter | 485/0 | [1475.2330042944095, -475.66193609285426] | 1781.75 | d | still stopped at end |
| 3 | 14 | 602/scooter | 409/0 | [1417.9108121140284, -515.0349425446788] | 1781.15 | a | still stopped at end |
| 3 | 14 | 256/scooter | 485/0 | [1478.3617498151436, -473.61621786775885] | 1777 | d | still stopped at end |
| 3 | 14 | 621/sedan | 409/0 | [1421.5495918324655, -515.9222857381938] | 1774.70 | a | still stopped at end |
| 3 | 14 | 434/mpv | 409/0 | [1420.4948479834206, -521.8288512928448] | 1774.15 | a | still stopped at end |
| 1 | 1 | 197/underbone | 547/0 | [1608.449860507443, 57.19153014186981] | 1772.60 | d | still stopped at end |
| 3 | 14 | 247/bigscooter | 409/0 | [1417.8609891708118, -517.0821281815441] | 1772.35 | a | still stopped at end |
| 3 | 14 | 254/scooter | 409/0 | [1419.1593457892154, -516.516529381647] | 1772.15 | a | still stopped at end |
| 3 | 25 | 288/underbone | 123/0 | [-498.90006414696376, -471.6243924100095] | 1765 | a | still stopped at end |
| 3 | 25 | 274/scooter | 276/1 | [-501.319527816845, -471.6111664890451] | 1764.90 | a | still stopped at end |
| 3 | 25 | 330/scooter | 276/1 | [-504.896472776172, -471.12715545235494] | 1763.40 | a | still stopped at end |
| 3 | 25 | 343/hatch | 123/0 | [-494.0179354476005, -473.17957354579676] | 1762.75 | a | still stopped at end |
| 3 | 14 | 358/bigscooter | 481/0 | [1384.3539778409975, -438.66604359165683] | 1761.95 | a | still stopped at end |
| 3 | 25 | 321/scooter | 329/1 | [-528.5644266905513, -470.13268727496865] | 1761.85 | a | still stopped at end |

## Headline no-lock and safety audit


| Area | Tier | Seed | Minutes | Max stopped s | >120 episodes | Cycle sets/samples | Recoveries CD6/live | Safety nonzero |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 15 | 47.75 | 0 | 6/602 | 0/11 | none |
| ĐBP | 1 | 1 | 15 | 406.70 | 6 | 22/9178 | 3/44 | none |
| Cầu Đất | 1 | 1 | 15 | 62.15 | 0 | 11/949 | 0/27 | none |
| Centre | 1 | 1 | 30 | 47.75 | 0 | 16/1072 | 0/14 | none |
| ĐBP | 1 | 1 | 30 | 1306.70 | 38 | 51/37071 | 23/54 | none |
| Cầu Đất | 1 | 1 | 30 | 64 | 0 | 19/1391 | 0/60 | none |
| Centre | 1 | 2 | 15 | 42.95 | 0 | 8/382 | 0/27 | none |
| ĐBP | 1 | 2 | 15 | 145.80 | 2 | 21/4314 | 1/15 | none |
| Cầu Đất | 1 | 2 | 15 | 63.40 | 0 | 7/306 | 0/18 | none |
| Centre | 1 | 2 | 30 | 54.65 | 0 | 20/950 | 0/61 | none |
| ĐBP | 1 | 2 | 30 | 468.80 | 22 | 43/19221 | 10/25 | none |
| Cầu Đất | 1 | 2 | 30 | 176.90 | 2 | 18/1886 | 1/18 | none |
| Centre | 1 | 3 | 15 | 49.10 | 0 | 10/1206 | 0/29 | none |
| ĐBP | 1 | 3 | 15 | 168 | 3 | 16/4431 | 0/5 | none |
| Cầu Đất | 1 | 3 | 15 | 139.10 | 5 | 6/4166 | 0/16 | none |
| Centre | 1 | 3 | 30 | 81.15 | 0 | 12/1534 | 0/52 | none |
| ĐBP | 1 | 3 | 30 | 263.20 | 9 | 41/9961 | 3/18 | none |
| Cầu Đất | 1 | 3 | 30 | 150.95 | 6 | 23/6814 | 2/51 | none |
| Centre | 3 | 1 | 15 | 145 | 13 | 32/7092 | 3/54 | none |
| ĐBP | 3 | 1 | 15 | 188 | 7 | 59/7865 | 3/68 | none |
| Cầu Đất | 3 | 1 | 15 | 102 | 0 | 16/1734 | 0/73 | none |
| Centre | 3 | 1 | 30 | 145 | 15 | 65/13176 | 4/117 | none |
| ĐBP | 3 | 1 | 30 | 901.65 | 72 | 131/52115 | 26/175 | none |
| Cầu Đất | 3 | 1 | 30 | 208.80 | 11 | 44/7037 | 3/114 | none |
| Centre | 3 | 2 | 15 | 410.80 | 22 | 39/9904 | 0/57 | none |
| ĐBP | 3 | 2 | 15 | 121.80 | 1 | 51/5257 | 0/111 | none |
| Cầu Đất | 3 | 2 | 15 | 336.50 | 16 | 18/6537 | 6/56 | none |
| Centre | 3 | 2 | 30 | 410.80 | 22 | 61/10802 | 0/126 | none |
| ĐBP | 3 | 2 | 30 | 121.80 | 1 | 108/10082 | 0/261 | none |
| Cầu Đất | 3 | 2 | 30 | 336.50 | 25 | 40/10441 | 10/106 | none |
| Centre | 3 | 3 | 15 | 145 | 11 | 39/8298 | 4/92 | none |
| ĐBP | 3 | 3 | 15 | 830.40 | 35 | 71/32168 | 22/88 | none |
| Cầu Đất | 3 | 3 | 15 | 143.20 | 2 | 27/8192 | 0/63 | none |
| Centre | 3 | 3 | 30 | 145 | 11 | 54/9582 | 4/140 | none |
| ĐBP | 3 | 3 | 30 | 1730.40 | 86 | 155/72922 | 52/198 | none |
| Cầu Đất | 3 | 3 | 30 | 333.20 | 15 | 57/16446 | 5/117 | none |

## D4 three-seed means

Full D4 and diagnostic exitFull percentages are arithmetic means of the three matched seeds. The full D4 value remains the release gate.

| Area | Tier | Live full | CD4 full | CD5 full | CD6 full | exitFull CD4/CD5/CD6 |
| --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 13.57 | 11.68 | 11.04 | 15.55 | 7.76/8.56/8.09 |
| Centre | 3 | 8.65 | 8.64 | 10.89 | 27.74 | 4.70/7.68/9.09 |
| ĐBP | 1 | 12.02 | 6.81 | 7.57 | 12.69 | 2.23/2.94/2.94 |
| ĐBP | 3 | 13.09 | 9.03 | 10.81 | 23.57 | 3.49/4.13/4.35 |
| Cầu Đất | 1 | 36.03 | 20.25 | 15.73 | 18.60 | 7.81/9.27/9.50 |
| Cầu Đất | 3 | 44.83 | 25.70 | 17.18 | 23.46 | 7.12/8.58/7.75 |

## Held-on-green, unchanged gate and extended like-for-like table

D4 remains summed (heldWhileGreen + stillNotHeld) / summed approach green seconds. No adjusted column changes the gate. Live simultaneous flags yield an interval: the lower endpoint removes every interval bearing an excluded flag; the upper removes only intervals with no other hold reason.
Both sides now remove exitFull and collides in the last comparison. CD6 collides is its actual same-approach/same-next swept-body hold. Live collides labels the same-trajectory subset of actual incompatible-owner holds; overlaps which live permits create no invented hold. The collides subtype replaces its generic conflict umbrella for this adjustment; all other simultaneous causes remain. All metric neutrality checks above must pass. These labels describe controller decisions, not a counterfactual permission to overlap a body.
Diagnostic branch percentages use their own unrounded green denominator; adjusted D4 uses the frozen approach denominator. All per-seed flags/seconds remain in REPORT_ANALYSIS.

| Area | T | Seed | Live full | CD5 full | CD6 full | Live excl exit | CD4 excl exit | CD5 excl exit | CD6 excl exit | Live excl exit+collides | CD6 excl exit+collides | exitFull CD4/5/6 | collides CD4/5/6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 6.25 | 9.06 | 14.38 | 4.09/4.09 | 3.99 | 1.87 | 6.82 | 4.09/4.09 | 1.86/1.86 | 7.39/7.19/7.55 | 1.77/1.57/4.96 |
| ĐBP | 1 | 1 | 18.27 | 7.76 | 16.66 | 17.48/17.54 | 3.43 | 5.22 | 13.13 | 17.47/17.53 | 11.33/11.33 | 1.88/2.54/3.52 | 0.51/0.40/1.80 |
| Cầu Đất | 1 | 1 | 38.54 | 14.22 | 19.17 | 33.01/35.40 | 14.15 | 5.26 | 10.26 | 29.42/33.18 | 8.28/8.28 | 6.39/8.96/8.90 | 0.49/0.66/1.97 |
| Centre | 1 | 2 | 16.06 | 12.00 | 15.75 | 12.50/13.61 | 3.14 | 2.70 | 7.54 | 12.40/13.14 | 3.41/3.41 | 8.68/9.29/8.21 | 1.57/1.96/4.12 |
| ĐBP | 1 | 2 | 9.47 | 7.96 | 13.70 | 8.16/8.90 | 4.37 | 4.77 | 11.45 | 6.76/7.49 | 9.98/9.98 | 2.65/3.18/2.24 | 0.44/0.47/1.46 |
| Cầu Đất | 1 | 2 | 31.02 | 19.30 | 15.32 | 29.31/30.24 | 14.27 | 9.94 | 6.32 | 27.19/28.96 | 5.34/5.34 | 7.62/9.36/8.99 | 0.64/0.91/0.98 |
| Centre | 1 | 3 | 18.38 | 12.05 | 16.53 | 14.05/15.36 | 4.64 | 2.83 | 8.02 | 13.69/15.00 | 2.72/2.72 | 7.20/9.21/8.51 | 1.41/1.71/5.29 |
| ĐBP | 1 | 3 | 8.31 | 6.98 | 7.71 | 7.05/7.64 | 5.93 | 3.88 | 4.65 | 4.95/5.55 | 3.29/3.29 | 2.17/3.10/3.06 | 0.76/0.37/1.35 |
| Cầu Đất | 1 | 3 | 38.53 | 13.68 | 21.32 | 28.91/34.02 | 8.88 | 4.19 | 10.70 | 26.34/32.64 | 8.68/8.68 | 9.41/9.48/10.61 | 0.28/0.47/2.01 |
| Centre | 3 | 1 | 4.56 | 12.95 | 23.14 | 2.05/2.50 | 4.63 | 3.75 | 13.34 | 2.05/2.50 | 4.39/4.39 | 5.05/9.20/9.79 | 1.31/2.37/8.95 |
| ĐBP | 3 | 1 | 14.49 | 9.49 | 18.70 | 10.75/11.61 | 4.11 | 5.48 | 16.00 | 10.64/11.50 | 13.72/13.72 | 3.07/4.01/2.69 | 0.45/0.72/2.27 |
| Cầu Đất | 3 | 1 | 48.61 | 14.60 | 24.24 | 46.32/47.12 | 17.27 | 7.03 | 13.71 | 41.83/43.28 | 11.90/11.90 | 6.51/7.56/10.52 | 0.73/0.84/1.81 |
| Centre | 3 | 2 | 4.66 | 9.97 | 31.52 | 3.46/3.54 | 3.61 | 2.32 | 22.34 | 3.31/3.39 | 7.96/7.96 | 5.36/7.64/9.17 | 1.19/1.55/14.37 |
| ĐBP | 3 | 2 | 10.49 | 10.83 | 21.89 | 5.53/6.64 | 8.22 | 7.09 | 17.82 | 4.53/5.64 | 15.60/15.60 | 3.79/3.73/4.05 | 0.80/0.52/2.22 |
| Cầu Đất | 3 | 2 | 36.19 | 20.82 | 20.27 | 33.38/34.45 | 15.34 | 12.21 | 13.81 | 32.88/34.12 | 9.36/9.36 | 6.89/8.60/6.45 | 0.76/0.76/4.44 |
| Centre | 3 | 3 | 16.72 | 9.73 | 28.55 | 16.14/16.68 | 3.55 | 3.54 | 20.22 | 16.14/16.68 | 9.08/9.08 | 3.69/6.19/8.32 | 1.28/1.68/11.13 |
| ĐBP | 3 | 3 | 14.29 | 12.11 | 30.12 | 9.02/10.65 | 4.27 | 7.45 | 23.79 | 8.60/10.24 | 21.73/21.73 | 3.61/4.65/6.32 | 0.45/3.17/2.05 |
| Cầu Đất | 3 | 3 | 49.69 | 16.12 | 25.86 | 41.89/45.22 | 23.11 | 6.53 | 19.58 | 39.68/43.97 | 16.47/16.47 | 7.97/9.58/6.27 | 0.58/0.87/3.10 |

## D4 cause isolation

CD4→CD5 did not change the exit-storage formula. At the same Centre T3 seed, disabling directed-sink pruning changes the fleet/routing population and exitFull time; restoring CD4 routeFor alone does not establish the same effect. The one-factor ablations below retain the exact CD5 base. Sink pruning is retained because removing it reintroduces routes without legal continuation.
CD6 repairs an additional structural empty-exit hold: route selection could stop on a link whose length met its two-body heuristic but could never meet admission’s clearance-plus-body requirement. A two-controller fixture covers that short-link case. Physical necessity of residual holds remains unproved. The remaining D4 failures, cycles and holds are reported without relaxing safety or the gate.

| CD5 one-factor ablation | Full D4 | exitFull diagnostic % |
| --- | --- | --- |
| cd5-reference | 12.95 | 9.20 |
| sinks | 8.99 | 6.89 |
| routing | 12.95 | 9.20 |
| admission | 12.95 | 9.20 |

## Fifteen-minute matrix: three-seed means


| Area | Tier | Version | D1 | D2 | D3 | D3s | D4 | D5mean | D5p90 | D5max | D6 | D8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | live | 64 | 211.33 | 84 | 4832.03 | 13.57 | 48.07 | 96.43 | 277.37 | 271.33 | 22.33 |
| Centre | 1 | CD | 32 | 45.67 | 0 | 0 | 10.25 | 16.33 | 33.20 | 66.10 | 611.67 | 5.33 |
| Centre | 1 | CD5 | 32 | 0 | 0 | 1.20 | 11.04 | 20.20 | 41.47 | 98.03 | 720.67 | 0 |
| Centre | 1 | CD6 | 32 | 0 | 0 | 1.83 | 15.55 | 21.47 | 43.60 | 86.40 | 686.33 | 0 |
| Centre | 3 | live | 64 | 410.67 | 28.67 | 1695.80 | 8.65 | 41.23 | 76.17 | 272.07 | 430.67 | 67.67 |
| Centre | 3 | CD | 32 | 107.67 | 1 | 3.10 | 8.77 | 16.47 | 31.90 | 67.40 | 959 | 21.67 |
| Centre | 3 | CD5 | 32 | 0 | 0 | 2.30 | 10.89 | 17.70 | 32.77 | 64.13 | 1170.33 | 0 |
| Centre | 3 | CD6 | 32 | 26 | 0 | 8.97 | 27.74 | 33.47 | 69.00 | 253.17 | 1006.33 | 2.33 |
| ĐBP | 1 | live | 64 | 143.33 | 19.33 | 1457.17 | 12.02 | 63.03 | 159.10 | 412.70 | 406.33 | 21.33 |
| ĐBP | 1 | CD | 48 | 28 | 3 | 244.00 | 10.99 | 23.37 | 40.83 | 162.90 | 713.33 | 4.67 |
| ĐBP | 1 | CD5 | 48 | 1.33 | 0 | 5.27 | 7.57 | 21.33 | 38.90 | 61.77 | 922 | 0 |
| ĐBP | 1 | CD6 | 48 | 9 | 0 | 5.23 | 12.69 | 23.30 | 40.77 | 93.37 | 888.33 | 1.33 |
| ĐBP | 3 | live | 64 | 427.33 | 45 | 6603.43 | 13.09 | 42.43 | 77.03 | 202.30 | 560 | 89 |
| ĐBP | 3 | CD | 48 | 216.67 | 22.67 | 4108.87 | 9.99 | 31.27 | 58.43 | 417.43 | 1183.33 | 32.67 |
| ĐBP | 3 | CD5 | 48 | 13.33 | 19.67 | 715.80 | 10.81 | 25.30 | 46.30 | 123.57 | 1877.67 | 0.67 |
| ĐBP | 3 | CD6 | 48 | 29 | 0 | 49.03 | 23.57 | 31.43 | 66.97 | 189.77 | 1682.33 | 8.33 |
| Cầu Đất | 1 | live | 64 | 145 | 15 | 1165.83 | 36.03 | 76.60 | 147.67 | 309.77 | 176.67 | 20.33 |
| Cầu Đất | 1 | CD | 48 | 63 | 1.33 | 108.90 | 30.83 | 44.90 | 105.37 | 254.50 | 498.33 | 5.67 |
| Cầu Đất | 1 | CD5 | 48 | 0.33 | 0 | 79.60 | 15.73 | 24.27 | 50.23 | 117.17 | 724 | 0 |
| Cầu Đất | 1 | CD6 | 48 | 5 | 3.33 | 277.90 | 18.60 | 26.10 | 51.07 | 132.83 | 689 | 0 |
| Cầu Đất | 3 | live | 64 | 304 | 35.67 | 2665.20 | 44.83 | 71.00 | 180.17 | 425.47 | 196.67 | 64 |
| Cầu Đất | 3 | CD | 48 | 107.67 | 0.67 | 432.40 | 35.38 | 37.03 | 79.80 | 320.60 | 654.67 | 7.67 |
| Cầu Đất | 3 | CD5 | 48 | 1.33 | 6.33 | 104.07 | 17.18 | 24.77 | 46.53 | 114.37 | 1076.67 | 0 |
| Cầu Đất | 3 | CD6 | 48 | 26.67 | 6 | 83.33 | 23.46 | 34.37 | 76.60 | 198.40 | 939.67 | 2 |

## Per-seed and CD-retention regressions


| Area | T | Seed | Against | Metric | Baseline | CD6 |
| --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | live | D4 | 6.25 | 14.38 |
| Centre | 1 | 1 | CD | D3s | 0 | 1.90 |
| Centre | 1 | 1 | CD | D4 | 8.43 | 14.38 |
| Centre | 1 | 1 | CD | D5mean | 15 | 19.10 |
| Centre | 1 | 1 | CD | D5p90 | 30.70 | 35.50 |
| Centre | 1 | 1 | CD | D5max | 70.10 | 77.90 |
| Cầu Đất | 1 | 1 | CD | D3s | 11.40 | 49.60 |
| Centre | 1 | 2 | CD | D4 | 8.51 | 15.75 |
| Centre | 1 | 2 | CD | D5mean | 15 | 22 |
| Centre | 1 | 2 | CD | D5p90 | 30.50 | 41.70 |
| Centre | 1 | 2 | CD | D5max | 59.10 | 92.70 |
| ĐBP | 1 | 2 | live | D4 | 9.47 | 13.70 |
| Centre | 1 | 3 | CD | D3s | 0 | 3.60 |
| Centre | 1 | 3 | CD | D4 | 13.80 | 16.53 |
| Centre | 1 | 3 | CD | D5mean | 19 | 23.30 |
| Centre | 1 | 3 | CD | D5p90 | 38.40 | 53.60 |
| Centre | 1 | 3 | CD | D5max | 69.10 | 88.60 |
| Cầu Đất | 1 | 3 | live | D3s | 629.50 | 726.10 |
| Cầu Đất | 1 | 3 | CD | D3 | 2 | 10 |
| Cầu Đất | 1 | 3 | CD | D3s | 67.70 | 726.10 |
| Centre | 3 | 1 | live | D4 | 4.56 | 23.14 |
| Centre | 3 | 1 | CD | D3s | 0 | 10 |
| Centre | 3 | 1 | CD | D4 | 9.22 | 23.14 |
| Centre | 3 | 1 | CD | D5mean | 16 | 25.30 |
| Centre | 3 | 1 | CD | D5p90 | 30.20 | 52.70 |
| Centre | 3 | 1 | CD | D5max | 59.60 | 109.10 |
| ĐBP | 3 | 1 | live | D4 | 14.49 | 18.70 |
| ĐBP | 3 | 1 | live | D5max | 159.80 | 184.40 |
| Cầu Đất | 3 | 1 | CD | D3 | 0 | 3 |
| Cầu Đất | 3 | 1 | CD | D3s | 18 | 82.40 |
| Centre | 3 | 2 | live | D4 | 4.66 | 31.52 |
| Centre | 3 | 2 | live | D5mean | 32.40 | 46 |
| Centre | 3 | 2 | live | D5p90 | 62.80 | 88.50 |
| Centre | 3 | 2 | live | D5max | 163.70 | 441.50 |
| Centre | 3 | 2 | CD | D3s | 0 | 3.90 |
| Centre | 3 | 2 | CD | D4 | 8.63 | 31.52 |
| Centre | 3 | 2 | CD | D5mean | 17.50 | 46 |
| Centre | 3 | 2 | CD | D5p90 | 34.10 | 88.50 |
| Centre | 3 | 2 | CD | D5max | 75.80 | 441.50 |
| ĐBP | 3 | 2 | live | D4 | 10.49 | 21.89 |
| Cầu Đất | 3 | 2 | live | D5p90 | 69.30 | 101.10 |
| Cầu Đất | 3 | 2 | live | D5max | 304.40 | 337 |
| Cầu Đất | 3 | 2 | CD | D3 | 2 | 5 |
| Cầu Đất | 3 | 2 | CD | D5mean | 27.60 | 41.10 |
| Cầu Đất | 3 | 2 | CD | D5p90 | 55.20 | 101.10 |
| Cầu Đất | 3 | 2 | CD | D5max | 272 | 337 |
| Cầu Đất | 3 | 2 | CD | D8 | 1 | 6 |
| Centre | 3 | 3 | live | D4 | 16.72 | 28.55 |
| Centre | 3 | 3 | CD | D3s | 9.30 | 13 |
| Centre | 3 | 3 | CD | D4 | 8.45 | 28.55 |
| Centre | 3 | 3 | CD | D5mean | 15.90 | 29.10 |
| Centre | 3 | 3 | CD | D5p90 | 31.40 | 65.80 |
| Centre | 3 | 3 | CD | D5max | 66.80 | 208.90 |
| ĐBP | 3 | 3 | live | D4 | 14.29 | 30.12 |
| Cầu Đất | 3 | 3 | CD | D3 | 0 | 10 |
| Cầu Đất | 3 | 3 | CD | D3s | 14 | 95.60 |

## Revised D7


| Area | T | Seed | Late crossings/min live/CD6 | Stopped29 live/CD6 | Old late/early live/CD6 | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| Centre | 1 | 1 | 0.50/43.50 | 74/0 | 0.03/0.91 | PASS |
| ĐBP | 1 | 1 | 28.17/47.83 | 3/4 | 1.64/0.81 | FAIL |
| Cầu Đất | 1 | 1 | 3.50/47.33 | 28/0 | 0.24/0.99 | PASS |
| Centre | 1 | 2 | 22.17/47.33 | 18/0 | 1.09/0.97 | PASS |
| ĐBP | 1 | 2 | 32.67/56.67 | 3/0 | 0.97/0.93 | PASS |
| Cầu Đất | 1 | 2 | 0.67/47.17 | 48/0 | 0.05/1.09 | PASS |
| Centre | 1 | 3 | 22.50/44.50 | 23/0 | 1.36/1.03 | PASS |
| ĐBP | 1 | 3 | 30.67/55.50 | 4/0 | 0.89/0.94 | PASS |
| Cầu Đất | 1 | 3 | 11.17/46.17 | 24/0 | 0.83/1.01 | PASS |
| Centre | 3 | 1 | 10.33/68.83 | 106/6 | 0.37/0.94 | PASS |
| ĐBP | 3 | 1 | 13.67/93.33 | 106/6 | 0.28/0.81 | PASS |
| Cầu Đất | 3 | 1 | 1.33/57.50 | 85/0 | 0.08/0.86 | PASS |
| Centre | 3 | 2 | 13.83/76.67 | 57/0 | 0.40/1.49 | PASS |
| ĐBP | 3 | 2 | 22/124 | 54/0 | 0.70/1.04 | PASS |
| Cầu Đất | 3 | 2 | 2.83/62.33 | 85/0 | 0.35/1.11 | PASS |
| Centre | 3 | 3 | 11.33/66 | 93/0 | 0.42/0.92 | PASS |
| ĐBP | 3 | 3 | 15.17/91.83 | 77/8 | 0.43/0.89 | PASS |
| Cầu Đất | 3 | 3 | 3/67.67 | 82/0 | 0.15/1.13 | PASS |

## CD3 versus CD5 CPU profiles

`node --cpu-prof --trace-gc` uses the same saved tour in both tiers. Values are sampled self time, not additive inclusive time or a precise per-call timer. Largest positive additions follow; full function totals and raw profiles remain available.
The added costs include body-pair jobs/spatial searches, swept paths, LRU work and admission/owner checks, plus stepAgent/update. Wait-for analysis is required by recovery decisions and also queried by diagnostic observers; tour acceptance uses the product closure without those observers. Geometry timing diagnostics are off in product construction.

| Tier | Function | File | CD3 self ms | CD5 self ms | Added self ms |
| --- | --- | --- | --- | --- | --- |
| 1 | update | traffic.js | 1792.00 | 4886.47 | 3094.47 |
| 1 | stepAgent | traffic.js | 2678.08 | 5279.50 | 2601.42 |
| 1 | runJob | traffic_movements.js | 0 | 1719.43 | 1719.43 |
| 1 | elect | traffic_control.js | 941.75 | 2382.87 | 1441.12 |
| 1 | get | traffic_cache.js | 0 | 1205.29 | 1205.29 |
| 1 | bodyHit | traffic_movements.js | 0 | 1174.19 | 1174.19 |
| 1 | releaseOwners | traffic_control.js | 43.50 | 1164.64 | 1121.14 |
| 1 | limit | traffic_control.js | 524.11 | 1536.91 | 1012.79 |
| 1 | sweep | traffic_movements.js | 0 | 984.35 | 984.35 |
| 1 | writeInstances | traffic.js | 669.03 | 1516.91 | 847.88 |
| 1 |  | memtour_fixed.mjs | 143.50 | 963.16 | 819.66 |
| 1 | followBound | traffic_movements.js | 0 | 737.05 | 737.05 |
| 1 | exitRoom | traffic_control.js | 269.75 | 858.22 | 588.47 |
| 1 | mergeBound | traffic_control.js | 0 | 470.85 | 470.85 |
| 1 | followLimit | traffic.js | 981.47 | 1441.58 | 460.11 |
| 1 | (garbage collector) |  | 1313.00 | 1766.59 | 453.59 |
| 1 | lanePoint | traffic_path.js | 284.66 | 729.76 | 445.10 |
| 1 | physical | traffic_movements.js | 0 | 326.10 | 326.10 |
| 3 | update | traffic.js | 3284.09 | 15902.42 | 12618.33 |
| 3 | stepAgent | traffic.js | 4927.61 | 10513.38 | 5585.78 |
| 3 | runJob | traffic_movements.js | 0 | 3619.10 | 3619.10 |
| 3 | bodyHit | traffic_movements.js | 0 | 2894.65 | 2894.65 |
| 3 | limit | traffic_control.js | 1240.09 | 4058.03 | 2817.94 |
| 3 | get | traffic_cache.js | 0 | 2751.36 | 2751.36 |
| 3 |  | memtour_fixed.mjs | 193.27 | 2831.20 | 2637.93 |
| 3 | releaseOwners | traffic_control.js | 79.11 | 2629.94 | 2550.83 |
| 3 | writeInstances | traffic.js | 1798.04 | 4334.48 | 2536.43 |
| 3 | followLimit | traffic.js | 2399.16 | 4928.19 | 2529.03 |
| 3 | sweep | traffic_movements.js | 0 | 2141.12 | 2141.12 |
| 3 | exitRoom | traffic_control.js | 569.42 | 2543.50 | 1974.09 |
| 3 | followBound | traffic_movements.js | 0 | 1931.92 | 1931.92 |
| 3 | elect | traffic_control.js | 1450.18 | 3279.26 | 1829.08 |
| 3 | prepare | traffic_control.js | 2843.69 | 4317.01 | 1473.32 |
| 3 | removeAgent | traffic.js | 689.61 | 1811.85 | 1122.25 |
| 3 | mergeBound | traffic_control.js | 0 | 963.55 | 963.55 |
| 3 | lanePoint | traffic_path.js | 572.47 | 1383.41 | 810.94 |

## GC and build outliers: retained evidence and repeats

The original recorded major GC was 640.08 ms with flags 4 (forced), at process time 73590.78 ms; the original build was 1360 ms. These are real elapsed observations and are retained.
Exact-CD5 repetitions reached 637.76 ms major GC, so a comparable long GC tail is reproducible. Repeated build times ranged from 275 to 597 ms. The final-source paired gates below determine whether the candidate resolves these tails.
The tour harness explicitly requests a full GC at minute samples. Repeated exact-CD5 traces below retain the forced-GC marker. A forced collection does not prove that scheduling alone caused the long pause; the original run lacked a matching trace/CPU split, so its full cause cannot be reconstructed. The build also included the eager legacy centreline tables removed from CD6. Repeats test reproducibility; they do not erase either old outlier or excuse a failed final pair.

| Exact CD5 repetition | Tier | Build ms | Major GC max ms | Flags | Forced trace markers |
| --- | --- | --- | --- | --- | --- |
| t1-r0.json | 1 | 275 | 637.76 | 4 | 62 |
| t1-r1.json | 1 | 306 | 50.54 | 4 | 62 |
| t1-r2.json | 1 | 358 | 66.90 | 4 | 62 |
| t3-r0.json | 3 | 319 | 63.85 | 4 | 62 |
| t3-r1.json | 3 | 362 | 57.88 | 4 | 62 |
| t3-r2.json | 3 | 597 | 80.29 | 4 | 62 |

## Memory and per-frame CPU: every adjacent pair and rerun

AB/BA order alternates; no quiet-host wait is used. Each pair uses the same saved tour hash and player path. Frame duration includes pauses inside traffic.update. Host CPU is supplemental; no noisy observation is removed. Original failures are rerun twice; both complete rerun pairs must pass to rescue that pair.
Limits remain load heap ≤ CD3+15 MB; tour growth ≤25 MB; major GC ≤ CD3+10 ms; build ≤ CD3+100 ms; frame maximum ≤1.5× CD3; frame p99 ≤ CD3+0.5 ms.

| T | Pair | Attempt | Version | Heap MB | Growth MB | Build ms | GC ms | Frame max ms | Frame p99 ms | Host CPU % | Pair failing limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 0 | CD3 | 47.50 | 5.80 | 804 | 48.46 | 415.30 | 3.74 | 67.96 | p99 |
| 1 | 0 | 0 | CD6 | 31.06 | 7.00 | 124 | 46.56 | 260.80 | 7.24 | 68.16 | p99 |
| 1 | 0 | 1 | CD3 | 47.52 | 5.80 | 496 | 117.85 | 46.20 | 3.83 | 72.83 | max,p99 |
| 1 | 0 | 1 | CD6 | 31.02 | 7.10 | 167 | 116.86 | 82.50 | 9.28 | 85.76 | max,p99 |
| 1 | 0 | 2 | CD3 | 47.51 | 5.80 | 331 | 56.76 | 35.50 | 3.68 | 72.06 | gc,max,p99 |
| 1 | 0 | 2 | CD6 | 31.02 | 7.10 | 240 | 78.70 | 346.20 | 7.08 | 66.86 | gc,max,p99 |
| 1 | 1 | 0 | CD3 | 47.48 | 5.80 | 377 | 61.98 | 622.30 | 3.38 | 60.85 | gc,p99 |
| 1 | 1 | 0 | CD6 | 31.03 | 7.10 | 108 | 286.74 | 151.70 | 7.25 | 64.63 | gc,p99 |
| 1 | 1 | 1 | CD3 | 47.53 | 5.80 | 459 | 49.50 | 34 | 3.70 | 62.37 | max,p99 |
| 1 | 1 | 1 | CD6 | 31.05 | 6.90 | 138 | 38.50 | 53.10 | 7.29 | 61.82 | max,p99 |
| 1 | 1 | 2 | CD3 | 47.52 | 5.80 | 288 | 44.26 | 29.70 | 3.41 | 60.24 | max,p99 |
| 1 | 1 | 2 | CD6 | 31.00 | 7.10 | 128 | 39.52 | 47.10 | 7.37 | 60.86 | max,p99 |
| 1 | 2 | 0 | CD3 | 47.51 | 5.80 | 335 | 63.18 | 30.10 | 3.44 | 64.12 | max,p99 |
| 1 | 2 | 0 | CD6 | 31.02 | 7.10 | 197 | 38.49 | 238.60 | 7.07 | 60.18 | max,p99 |
| 1 | 2 | 1 | CD3 | 47.52 | 5.80 | 386 | 35.84 | 33.10 | 3.02 | 53.57 | max,p99 |
| 1 | 2 | 1 | CD6 | 31.05 | 6.90 | 123 | 36.86 | 66.80 | 6.59 | 60.94 | max,p99 |
| 1 | 2 | 2 | CD3 | 47.49 | 5.80 | 282 | 57.92 | 20.80 | 2.83 | 50.61 | max,p99 |
| 1 | 2 | 2 | CD6 | 31.07 | 7.00 | 150 | 32.32 | 52.70 | 6.10 | 54.10 | max,p99 |
| 1 | 3 | 0 | CD3 | 47.53 | 5.80 | 385 | 43.14 | 226 | 3.52 | 58.99 | gc,max,p99 |
| 1 | 3 | 0 | CD6 | 31.03 | 7.10 | 107 | 64.80 | 414.30 | 6.95 | 58.44 | gc,max,p99 |
| 1 | 3 | 1 | CD3 | 47.47 | 5.80 | 263 | 35.83 | 22.20 | 2.41 | 48.41 | max,p99 |
| 1 | 3 | 1 | CD6 | 31.03 | 7 | 100 | 34.84 | 35.40 | 4.64 | 47.98 | max,p99 |
| 1 | 3 | 2 | CD3 | 47.51 | 5.80 | 261 | 48.06 | 21 | 2.14 | 45.20 | max,p99 |
| 1 | 3 | 2 | CD6 | 31.05 | 6.90 | 103 | 35.04 | 42.30 | 4.59 | 49.09 | max,p99 |
| 3 | 0 | 0 | CD3 | 47.63 | 6.70 | 466 | 45.43 | 100.70 | 7.29 | 65.88 | gc,max,p99 |
| 3 | 0 | 0 | CD6 | 31.17 | 7.30 | 105 | 74.90 | 642.30 | 14.36 | 63.65 | gc,max,p99 |
| 3 | 0 | 1 | CD3 | 47.64 | 6.60 | 312 | 55.30 | 25.80 | 4.16 | 45.41 | gc,max,p99 |
| 3 | 0 | 1 | CD6 | 31.22 | 7.30 | 110 | 70.65 | 59.20 | 9.44 | 45.89 | gc,max,p99 |
| 3 | 0 | 2 | CD3 | 47.62 | 6.60 | 321 | 40.79 | 25.70 | 4.22 | 46.21 | max,p99 |
| 3 | 0 | 2 | CD6 | 31.20 | 7.30 | 176 | 25.50 | 59.60 | 9.53 | 46.72 | max,p99 |
| 3 | 1 | 0 | CD3 | 47.67 | 6.50 | 297 | 1082.23 | 146.60 | 6.88 | 73.93 | max,p99 |
| 3 | 1 | 0 | CD6 | 31.17 | 7.30 | 139 | 86.24 | 318.70 | 14.18 | 67.20 | max,p99 |
| 3 | 1 | 1 | CD3 | 47.64 | 6.60 | 327 | 44.11 | 27.60 | 4.50 | 48.79 | max,p99 |
| 3 | 1 | 1 | CD6 | 31.18 | 7.30 | 100 | 36.97 | 47.70 | 9.44 | 46.40 | max,p99 |
| 3 | 1 | 2 | CD3 | 47.65 | 6.50 | 355 | 44.94 | 46.20 | 4.31 | 50.12 | p99 |
| 3 | 1 | 2 | CD6 | 31.17 | 7.40 | 100 | 26.61 | 45.70 | 9.15 | 47.15 | p99 |
| 3 | 2 | 0 | CD3 | 47.64 | 6.60 | 455 | 90.81 | 309.70 | 7.90 | 77.23 | max,p99 |
| 3 | 2 | 0 | CD6 | 31.18 | 6.50 | 134 | 55.67 | 616 | 14.49 | 73.32 | max,p99 |
| 3 | 2 | 1 | CD3 | 47.63 | 6.60 | 235 | 26.88 | 19.80 | 2.72 | 24.17 | max,p99 |
| 3 | 2 | 1 | CD6 | 31.19 | 7.40 | 121 | 26.80 | 37.20 | 7.38 | 31.51 | max,p99 |
| 3 | 2 | 2 | CD3 | 47.67 | 6.50 | 255 | 27.25 | 21.90 | 2.51 | 23.82 | max,p99 |
| 3 | 2 | 2 | CD6 | 31.18 | 7.50 | 132 | 28.91 | 47.80 | 6.23 | 26.36 | max,p99 |
| 3 | 3 | 0 | CD3 | 47.63 | 6.60 | 349 | 83.30 | 531.20 | 7.57 | 70.18 | gc,max,p99 |
| 3 | 3 | 0 | CD6 | 31.18 | 7.50 | 246 | 308.05 | 926 | 14.68 | 71.09 | gc,max,p99 |
| 3 | 3 | 1 | CD3 | 47.63 | 6.60 | 239 | 42.54 | 23 | 2.43 | 23.35 | p99 |
| 3 | 3 | 1 | CD6 | 31.18 | 7.50 | 95 | 27.13 | 23 | 5.00 | 20.24 | p99 |
| 3 | 3 | 2 | CD3 | 47.68 | 6.50 | 292 | 59.22 | 17.60 | 2.51 | 22.40 | max,p99 |
| 3 | 3 | 2 | CD6 | 31.21 | 7.50 | 159 | 26.61 | 35.50 | 5.56 | 22.50 | max,p99 |

## D11


| Pair | Live compute s | CD6 compute s | Ratio |
| --- | --- | --- | --- |
| 0 | 50.42 | 26.95 | 0.53 |
| 1 | 40.54 | 26.80 | 0.66 |
| 2 | 40.98 | 26.15 | 0.64 |

## Chrome: five adjacent fresh-browser pairs per view

Paired 95% confidence intervals use Student t with the pair as replicate. Gate: mean paired Δ ≥−1 FPS in every view. Each raw browser retains tier/GPU, frame samples, host ticks and errors.

| View | Live mean FPS | CD6 mean FPS | Mean Δ | Every pair Δ | Paired 95% CI | Gate |
| --- | --- | --- | --- | --- | --- | --- |
| central | 32.46 | 32.16 | -0.31 | -0.79, -1.01, 1.90, 0.16, -1.78 | -2.06 / 1.45 | PASS |
| dbp | 39.60 | 40.23 | 0.63 | 2.57, 0.31, 1.86, 0.38, -1.95 | -1.52 / 2.79 | PASS |
| caudat | 30.23 | 34.20 | 3.98 | 5.65, 1.65, 1.85, 5.43, 5.28 | 1.45 / 6.50 | PASS |

## Sweep, approach 326, heading, tests and Chrome frames

Maximum longitudinal error 0.918 m. 103/103 automated tests pass. The unchanged strict tests include both ten-minute views; approach-326 and zero-delta regressions remain enabled.
Avoidance samples: 144; moving segments: 143; heading slip median/p99/max: 0.92/23.67/24.61 degrees.
Moving-sample time gaps median/max: 19.90/636.90 ms. The unchanged observer compares each sampled displacement with the ending heading; a longer gap may span several product updates. No sample is discarded or gate relaxed for that reason.
Day/night wide views, both signal heads and the avoidance sequence were inspected. The sampled lamp colours agree within each head pair. Foliage partly obscures the central countdown; the selected head camera also views reversed digit geometry, so screenshots alone do not certify front-face countdown legibility. Avoidance frames show the passing bike, but displacement-versus-heading samples determine alignment; no visual claim overrides a failed numeric gate.
diag 0; JS errors 0; all views retain tier/GPU metadata.

| Area | Samples | Longitudinal max m | Longitudinal >1 m |
| --- | --- | --- | --- |
| Centre | 79555 | 0.11 | 0 |
| ĐBP | 75483 | 0.92 | 0 |
| Cầu Đất | 46015 | 0.21 | 0 |

## Compound-site retention and approach 326


| Centre | Seed | D4 live/CD6 | D6 live/CD6 | Approach 326 data |
| --- | --- | --- | --- | --- |
| [-33.57986361368299, 165.15640073182902] | 1 | 0.90/20.03 | 209/880 | [] |
| [450, 603] | 1 | 21.35/37.17 | 80/573 | [] |
| [302.9572706935123, 179.48657718120805] | 1 | 0.00/0.00 | 158/1211 | [] |
| [505.5178087609706, -244.9876723962466] | 1 | 19.45/43.51 | 259/1169 | [{"ref": 326, "phase": 2, "angle": 39.8, "greenS": 204, "heldS": 200, "heldReasons": {"conflict": 77.5, "exitFull": 89.5, "ped": 33}, "crossings": {"0": 0, "1": 1, "2": 47}, "queueMax": 16}] |
| [-49.96911423713093, 82.14691606121502] | 1 | 0.52/22.45 | 194/956 | [] |
| [180.61666666666667, -753.5166666666668] | 1 | 4.95/20.34 | 109/615 | [] |
| [-33.57986361368299, 165.15640073182902] | 2 | 9.44/16.58 | 180/966 | [] |
| [450, 603] | 2 | 21.49/39.49 | 87/414 | [] |
| [302.9572706935123, 179.48657718120805] | 2 | 0.00/0.00 | 197/1162 | [] |
| [505.5178087609706, -244.9876723962466] | 2 | 22.13/40.91 | 178/1041 | [{"ref": 326, "phase": 2, "angle": 39.8, "greenS": 204, "heldS": 178, "heldReasons": {"conflict": 80.25, "exitFull": 82, "ped": 15.5}, "crossings": {"0": 0, "1": 1, "2": 48}, "queueMax": 13}] |
| [-49.96911423713093, 82.14691606121502] | 2 | 6.93/14.03 | 193/966 | [] |
| [180.61666666666667, -753.5166666666668] | 2 | 6.98/27.09 | 109/665 | [] |

## Unchanged Chrome avoidance observer: heading comparison

Both versions use the same moving-segment filter and displacement-to-ending-heading calculation. The captured bike and real-time trajectory differ between browser runs; this is a repeated observer fixture, not a claim of identical vehicle poses.
The observer collects a fixed block of RAF samples, then takes a screenshot before collecting the next block. Separate within-block and between-block maxima below explain the sampling gaps. The gate retains every moving segment, including screenshot gaps.

| Version | Samples | Moving segments | Median slip deg | p99 slip deg | Max slip deg | Within-shot max deg | Across-shot max deg | Median/max sample gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CD5 | 144 | 143 | 2.31 | 130.80 | 153.01 | 153.01 | 14.42 | 16.30/575.50 |
| CD6 | 144 | 143 | 0.92 | 23.67 | 24.61 | 3.00 | 24.61 | 19.90/636.90 |

## Ship-bar decision

D4 is not the only open gate when any lock, safety, CPU or other gate below fails. The D4-only stop condition therefore does not waive those failures. This commit is a measured candidate, with all residual blockers preserved.

| Gate | Result | Raw-derived detail |
| --- | --- | --- |
| Archive versus literal Git blob identity | PASS | live: 387/387 files differ only in CRLF/LF; cd3: 383/383 files differ only in CRLF/LF; cd5: 384/384 files differ only in CRLF/LF |
| Measured product equals final tree | PASS | Every JS file checked against the immutable source manifest |
| Instrumentation transformation | PASS | Only the read-only observer wrapper, recovery label and conflict subtype differ from the measured product |
| Frozen observer and neutral labels | PASS | Closure checks 204/204; D4 metric neutrality 36/36 |
| D means against live | FAIL | Centre T1: D4; Centre T3: D4; ĐBP T1: D4; ĐBP T3: D4 |
| Per-seed live bound | FAIL | 15 metric/seed regressions |
| Retention against CD | FAIL | 41 metric/seed regressions |
| Revised D7 | FAIL | 17/18 cells |
| Matrix no stationary >120 s | FAIL | Maximum 1730.40 s |
| Matrix zero wait-for cycles | FAIL | 395084 cycle samples |
| Matrix recoveries ≤ live | PASS | 0 failing cells |
| Continuous safety and heads | PASS | All continuous safety counters across 36 cells must be zero |
| Harness maximum versus live | FAIL | 45/54 bubble × tier cells |
| Harness episode count versus live | FAIL | 47/54 bubble × tier cells |
| Harness recoveries ≤ live | FAIL | 46/54 bubble × tier cells |
| Harness cycles ≤10 s | FAIL | 13/54 bubble × tier cells |
| Dead-end spur stationary ≤120 s | FAIL | 52/54 bubble × tier cells |
| Every remaining lock has live map proof | FAIL | 3070 class (a), (b) or (d) episodes remain |
| Harness body safety | PASS | 0 sampled body overlaps |
| Load heap | PASS | 8/8 original pairs pass or both prescribed reruns pass this limit |
| Tour growth | PASS | 8/8 original pairs pass or both prescribed reruns pass this limit |
| Major GC | FAIL | 7/8 original pairs pass or both prescribed reruns pass this limit |
| Build time | PASS | 8/8 original pairs pass or both prescribed reruns pass this limit |
| Frame maximum | FAIL | 2/8 original pairs pass or both prescribed reruns pass this limit |
| Frame p99 | FAIL | 0/8 original pairs pass or both prescribed reruns pass this limit |
| CPU/memory complete-pair rule | FAIL | 0/8 complete pairs pass |
| D11 ≤1.2× live | PASS | Paired median 0.638× |
| Chrome served immutable source | PASS | 637/637 served JS hashes match exact source manifests |
| Chrome paired mean FPS ≥−1 | PASS | central: -0.31 FPS; dbp: 0.63 FPS; caudat: 3.98 FPS |
| Chrome visual observer preserved | PASS | Only the immutable-source host import differs from the CD5 observer |
| Chrome day/night, JS and diag | PASS | diag 0; JS errors 0; all views retain tier/GPU metadata |
| Moving heading follows displacement | FAIL | Avoidance slip p99/max 23.67/24.61 degrees; maximum limit 5 degrees |
| Chrome frame inspection | PASS | Day/night wide views, both signal heads and the avoidance sequence were inspected. The sampled lamp colours agree within each head pair. Foliage partly obscures the central countdown; the selected head camera also views reversed digit geometry, so screenshots alone do not certify front-face countdown legibility. Avoidance frames show the passing bike, but displacement-versus-heading samples determine alignment; no visual claim overrides a failed numeric gate. |
| Admission sweep drift | PASS | Maximum longitudinal error 0.918 m |
| Approach 326 remains exercised | PASS | Raw per-approach crossings retained in REPORT_ANALYSIS |
| CD5 strict and complete test suite | PASS | 103/103 |
| Zero-delta and finite tour state | PASS | Every paired final-source tour plus the unchanged populated-fleet zero-delta regression; tour zero-delta probes also retain their fleet counts |

STATUS: NO-GO: D means against live; Per-seed live bound; Retention against CD; Revised D7; Matrix no stationary >120 s; Matrix zero wait-for cycles; Harness maximum versus live; Harness episode count versus live; Harness recoveries ≤ live; Harness cycles ≤10 s; Dead-end spur stationary ≤120 s; Every remaining lock has live map proof; Major GC; Frame maximum; Frame p99; CPU/memory complete-pair rule; Moving heading follows displacement
