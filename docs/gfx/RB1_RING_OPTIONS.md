# RB1 ring options

Apple M5 Ultra Metal, not phone, not laptop. Evidence only; phones, XH3 and Gate C remain open.

Every optionGrid entry is evaluated: 2400 entries × 5 profiles = 12000 rows in rb1_options.json.

| Profile | Category / option id | Calls left | Tris left | MiB left | Need / resident | Cards MiB | k / p95 ms / legacy limit | Fits | Binding | Visible impact | Owner needed |
|---|---|---:|---:|---:|---|---:|---|---|---|---|---|
| T3 | O0: O0/current/current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream | none | false |
| T3 | best O1: O1/T3-315/current/whole | 43 | -1173459 | -241.348 | 7 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | tris, memory, stream | radius 315 m vs 450 m | true |
| T3 | best O2: O2/current/10000-current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T3 | O3: O3/current/current/whole | 43 | -1173459 | -241.348 | 12 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | calls, tris, memory, stream, evidence | none | false |
| T3 | best combination: O1+O2/T3-315/10000-current/whole | 43 | -1173459 | -241.348 | 7 / 0 | 1100.26 (whole) | 1 / 199.9 / 101.43 | false | tris, memory, stream | radius 315 m vs 450 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T2 | O0: O0/current/current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream | none | false |
| T2 | best O1: O1/T2-220/current/whole | 28 | -1373459 | -187.478 | 4 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | tris, memory, stream | radius 220 m vs 400 m | true |
| T2 | best O2: O2/current/10000-current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T2 | O3: O3/current/current/whole | 28 | -1373459 | -187.478 | 9 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | calls, tris, memory, stream, evidence | none | false |
| T2 | best combination: O1+O2/T2-220/10000-current/whole | 28 | -1373459 | -187.478 | 4 / 0 | 1100.26 (whole) | 1 / 202.8 / 102.81 | false | tris, memory, stream | radius 220 m vs 400 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T2M | O0: O0/current/current/whole | 11 | -269971 | -33.968 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream | none | false |
| T2M | best O1: O1/T2M-280/current/whole | 11 | -269971 | -33.968 | 6 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, stream | radius 280 m vs 300 m | true |
| T2M | best O2: O2/current/10000-current/whole | 6 | -470534 | -49.461 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T2M | O3: O3/current/current/whole | 11 | -269971 | -33.968 | 7 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, cityxCap, stream, evidence | none | false |
| T2M | best combination: O1+O2/T2M-280/10000-current/whole | 6 | -470534 | -49.461 | 6 / 0 | 276.136 (whole) | 1 / 188 / 100.74 | false | calls, tris, memory, stream | radius 280 m vs 300 m; HLOD error ≤0 m; requested 10000 m, tile capped | true |
| T1 | O0: O0/current/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | none | false |
| T1 | best O1: O1/T0-100/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | none | false |
| T1 | best O2: O2/current/10000-current/whole | -2 | -550534 | -48.711 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T1 | O3: O3/current/current/whole | 3 | -349971 | -33.218 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream, evidence | none | false |
| T1 | best combination: O1+O2/T0-100/10000-current/whole | -2 | -550534 | -48.711 | 6 / 0 | 70.105 (whole) | 1 / 190.1 / 102.465 | false | calls, tris, memory, stream | HLOD error ≤0 m; requested 10000 m, tile capped | false |
| T0 | O0: O0/current/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream | none | false |
| T0 | best O1: O1/T1-10/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream | none | false |
| T0 | best O2: O2/current/10000-current/whole | -8 | -610534 | -59.349 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | calls, tris, memory, stream | HLOD error ≤2.228 m; requested 10000 m, tile capped | false |
| T0 | O3: O3/current/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream, evidence | none | false |
| T0 | best combination: O1+O3/T1-10/current/whole | 4 | -247662 | -28.671 | 4 / 0 | 70.105 (whole) | 1 / 188 / 100.165 | false | tris, memory, stream, evidence | none | false |

O0 equivalence uses whole cards and k=1; the summary may show window cards or a calibrated slice when those reduce a binding constraint.
Each category summary prefers fitting rows, fewer binding constraints, then the recommendation ordering. A nonfitting summary row is diagnostic.
A no-gain O3 retains current shares/reservation in its remaining-budget columns and carries blocking errors; its raw candidate shares appear below.
Window card maxima cover the RB1a geometry-worst and top 20 building-count windows. HLOD covered radius is a request under the existing tile cap; complete annular coverage is unproven.

## Proposed shares

| Profile (share source) | Calls ring share | Triangles ring share | Ring memory reservation MiB | No gain / errors |
|---|---:|---:|---:|---|
| T3 (T3) | -0.61 | 0.36 | 316.008 | true: callsTotal: no gain (ring share <= 0.10); T3: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial |
| T2 (T2) | -1.025 | 0.06 | -58.976 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T2: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |
| T2M (T2M) | -3.725 | -0.345 | 45.833 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T2M: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial |
| T1 (T1) | -5.81 | -1.395 | -88.64 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T1: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |
| T0 (T1) | -5.81 | -1.395 | -170.612 | true: callsTotal: no gain (ring share <= 0.10); trisTotal: no gain (ring share <= 0.10); T0: memory lower bound; unsized reachable textures in C1_walk, C2_walk, C3_walk, C4_walk, C5_walk, C6_walk, C7_walk, C8_walk, C8, compass_0, compass_1, compass_2, compass_3, aerial; memory: no gain (reservation <= current 10% rule) |

Raw proposed shares below retain no-gain values for review; they are never emitted as an invalid choice.
For each metric, six non-ring groups use max(0.02, ceil(1.15 × maximum scene/view p95 ÷ profile budget ÷ 0.005) × 0.005). The ring receives the remainder. T0 uses T1 shares.

| Profile | Metric | Kits | Street | Veg | Landmarks | Traffic / NPC / actors | Water / sky / HLOD / cityx | Post / UI |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| T3 | callsTotal | 0.44 | 0.215 | 0.05 | 0.185 | 0.235 | -0.61 | 0.485 |
| T3 | trisTotal | 0.265 | 0.155 | 0.08 | 0.055 | 0.025 | 0.36 | 0.06 |
| T2 | callsTotal | 0.57 | 0.28 | 0.065 | 0.235 | 0.27 | -1.025 | 0.605 |
| T2 | trisTotal | 0.39 | 0.235 | 0.12 | 0.075 | 0.035 | 0.06 | 0.085 |
| T2M | callsTotal | 2.005 | 0.54 | 0.12 | 0.46 | 0.45 | -3.725 | 1.15 |
| T2M | trisTotal | 0.83 | 0.295 | 0.07 | 0.075 | 0.055 | -0.345 | 0.02 |
| T1 | callsTotal | 2.895 | 0.775 | 0.175 | 0.665 | 0.65 | -5.81 | 1.65 |
| T1 | trisTotal | 1.49 | 0.53 | 0.125 | 0.135 | 0.095 | -1.395 | 0.02 |
| T0 | callsTotal | 2.895 | 0.775 | 0.175 | 0.665 | 0.65 | -5.81 | 1.65 |
| T0 | trisTotal | 1.49 | 0.53 | 0.125 | 0.135 | 0.095 | -1.395 | 0.02 |

Measured needs and full precision are recorded in rb1_options.json.

RB1_RECOMMEND {"schema":"hp.gfx.ring-choice/1","option":"O0","decidedBy":"claude","profiles":{"T3":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T2":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T2M":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T1":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null},"T0":{"on":false,"ringLod1RadiusM":null,"hlod":null,"cards":"whole","streamSlices":1,"shares":null,"ringMemMiB":null}}}

Selected option ids: {"T3":null,"T2":null,"T2M":null,"T1":null,"T0":null}
Owner review needed by profile (including OFF): {"T3":true,"T2":true,"T2M":true,"T1":true,"T0":true}

This is a validateRingChoice-valid recommendation for review. It does not record a RING_BUDGET_CHOICE decision, owner approval, runtime enablement, phone fit, XH3 or Gate C.
