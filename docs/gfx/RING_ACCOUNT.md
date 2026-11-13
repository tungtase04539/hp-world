# RACCT — ring accounting beside RB1

Apple M5 Ultra Metal, not phone, not laptop. Ring remains O0/OFF; every row has fits:false and claim:"none". Each offline row is an **offline estimate, not a fit**. Metric pass and share slots express arithmetic only.

Legacy columns copy the O0/current/current/whole row verbatim before serialization (fractions round to six decimals). Each smaller-radius row retains that same legacy baseline. Whole-frame columns use the measured RB1 OFF frame plus an estimated ring increment against the whole-frame budget. HLOD is pre-existing.

| Profile / radius m | Legacy left calls / tris / MiB | Need | OFF calls / tris / MiB | Increment calls / tris / MiB | Whole-frame headroom calls / tris / MiB | Binding |
|---|---|---:|---|---|---|---|
| T3 / 450 | 43 / -1173459 / -241.348 | 12 | 828 / 3312105 / 1239.660 | 60 / 96660 / 34.355 | -238 / 2591235 / 261.984 | calls-pre-existing, unmeasured-increment |
| T3 / 315 | 43 / -1173459 / -241.348 | 7 | 828 / 3312105 / 1239.660 | 35 / 56385 / 20.106 | -213 / 2631510 / 276.234 | calls-pre-existing, unmeasured-increment |
| T2 / 400 | 28 / -1373459 / -187.478 | 9 | 831 / 3235148 / 1123.643 | 45 / 72495 / 25.806 | -376 / 692357 / -125.449 | calls-pre-existing, memory-pre-existing, unmeasured-increment |
| T2 / 220 | 28 / -1373459 / -187.478 | 4 | 831 / 3235148 / 1123.643 | 20 / 32220 / 11.556 | -351 / 732632 / -111.199 | calls-pre-existing, memory-pre-existing, unmeasured-increment |
| T2M / 300 | 11 / -269971 / -33.968 | 7 | 987 / 2062915 / 391.622 (lower bound) | 28 / 55566 / 19.708 | -755 / -318481 / 38.670 | calls-pre-existing, tris-pre-existing, memory-lower-bound, share-slots, unmeasured-increment, input |
| T1 / 250 | 3 / -349971 / -33.218 | 6 | 986 / 2062914 / 378.120 (lower bound) | 24 / 47628 / 16.915 | -830 / -1110542 / -95.035 | calls-pre-existing, tris-pre-existing, memory-pre-existing, memory-lower-bound, share-slots, unmeasured-increment, input |
| T0 / 180 | 4 / -247662 / -28.671 | 4 | 682 / 1589991 / 351.563 (lower bound) | 4 / 31532 / 11.093 | -566 / -1221523 / -162.656 | calls-pre-existing, tris-pre-existing, memory-pre-existing, memory-lower-bound, share-slots, unmeasured-increment, input |

Environment allocation in bytes; all four subsystems reconcile with RB1. Water+sky is ring-specific for the share calculation. HLOD and shared render/depth targets are already in OFF and are charged once in the whole-frame ledger.

| Profile | Ring water+sky B | Pre-existing HLOD B | Shared targets B | Total B | Sum matches |
|---|---:|---:|---:|---:|---|
| T3 | 22681893 | 196198941 | 195252564 | 414133398 | true |
| T2 | 22640293 | 196198941 | 85120084 | 303959318 | true |
| T2M | 7212869 | 49387773 | 26203476 | 82804118 | true |
| T1 | 4853577 | 49387773 | 12047700 | 66289050 | true |
| T0 | 3795397 | 36240744 | 10999124 | 51035265 | true |

| Profile | Accounted share left calls / tris / MiB | Slots (cityx capped) | Legacy planned cards MiB | Runtime cards MiB |
|---|---|---:|---:|---:|
| T3 | 61 / 590390 / 131.969 | 12 | 1100.260 | 0.156 |
| T2 | 46 / 390390 / 80.809 | 9 | 1100.260 | 0.156 |
| T2M | 22 / 170390 / 38.121 | 5 | 276.136 | 0.156 |
| T1 | 14 / 90390 / 25.371 | 3 | 70.105 | 0.156 |
| T0 | 8 / 30390 / 16.380 | 3 | 70.105 | 0.156 |

OFF calls/tris: sum groups in each synchronized frame, p95 per view, then maximum view. OFF memory: maximum logical allocation plus maximum recovered unsized bytes from RFRAME controls. T3/T2 add 11184812 B (10.666668 MiB); other profiles retain unknown recovery and memoryLowerBound:true. Lower-bound memory cannot pass. Logical bytes exclude driver overhead.

The share ledger subtracts p95 of per-frame water+sky sums, not water+sky+HLOD. Slots use the minimum of calls, tris and geometry bytes after runtime cards, capped by cityxBudget. Runtime card bytes come from docs/gfx/ring_cards.json memory.borrowedMiBWhole; the old planned bake remains visible.

The increment is worstNeedCells(radius) × per-cell cost plus runtime card MiB once. RFRAME complete=false; its in-ring K OFF/ON rows remain unmeasured after the shader exceeded 16 texture units. Only complete matching in-ring K pairs can switch to measured ON−OFF deltas; this does not create a fit claim.

Still to measure: in-ring K rows, laptop D3D11 and phone results; stream = RHITCH. No K1, RADMIT or owner decision follows. Raw input SHA-256 values are stored by repo path in ring_account.json.
