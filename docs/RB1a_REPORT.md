# RB1a — whole-ring CPU evidence

All numerical measurement results, including every table below: **CPU/Node exact, Apple M5 Ultra host, not phone**. MiB displays are rounded; JSON retains integer byte/triangle counts and full error precision.

Pinned base: `079a7d6b7b106f66647e370bc1d227f7f7a529a4`. Branch: `mac/RB1a`. Native arm64 Node; no browser or GPU is used by the new CPU gates. Existing browser tests selected by the regression selector run headless and are recorded separately.

The scale run completed **1632/1632 cells and 331498 records**, R0 reconciliation passed, and all three workers joined. Window cards were planned from actual checkpoint surfaces and checked against the whole plan for every evaluated profile/window. Current HLOD residency and decoded group counts match in 30 profile/pose checks each.

RB1A_SCALE_DIR /Users/macstudio/hp-world-work/jobs-out/RB1a/run/scale 770ffc9cd1a02bce2c40338ca01585ba5fc47e023db7f3f9f160f31799a4d469

Keep that entire directory: checkpoints, partition rows/contexts, partition fingerprint, card plan and cost ledger support RB1/XB8c1G resume. Its `progress.base` is the historical root commit emitted by the unchanged scale runner; the comparison base for this job is the pinned commit above.

## Provenance

| Input or output | SHA-256 / immutable identity |
|---|---|
| Licensed input tar | 90a15616b8f4d1167b47008a950e5480a8adc09ccf6cdee317a6ecd28ce56a90 |
| CSV (never committed) | 32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11 |
| CSV source metadata | 65cee6816c4ea0af150d39551a7f5caeff7818bf3e9464589a37bcf3eb97c7c9 |
| Partition fingerprint file | 770ffc9cd1a02bce2c40338ca01585ba5fc47e023db7f3f9f160f31799a4d469 |
| Geometry fingerprint | 23f32321f95055a960ef6fa1520a1132e11774cb2c1a586913ccc6a1cee6f443 |
| Ordered checkpoint digest | 92a6f054551e122a128ff9b8dc2d932ef5135de77923d1e96965430335e059dc |
| Cost ledger | f88704045f3e6cdc219bca2849df5ee1ce5d1170ab376d468d0571146a2923c7 |
| Whole card plan | c06b998fcc0d09d6c1f47643dc38d7edecf1f61badd4e4df51f5c57ce49ada32 |
| HLOD asset commit | 0120be106238e95d8db230ce960061a1defa15ec |
| HLOD manifest | 69f8cdc26df9268c8c06c4fff717eeb69cf2d0c856121c85e5851c18a2a739df |
| Compact CPU evidence | ad2c6dc6e84034e9bf63b9ec9b572faa26d6a57dbabc1d09e3b004138c305e07 |
| Full CPU evidence | cbed4c4487db4cf979737f779bebaf6baa9e6d7a758e90b4346be01a0e08a7d5 |

Every loaded HLOD file is checked against manifest byte length and SHA, with missing checkout payloads read from the immutable local asset commit. No download, installation or licensed input copy into the checkout occurred. Compact evidence size: 26352 bytes. Full detail: `/Users/macstudio/hp-world-work/jobs-out/RB1a/run/rb1_cpu_full.json`.

## Method and option templates

`validateRingChoice` accepts only the exact schema/profile keys, positive integer radii on the profile's 10 m sweep phases within the existing profile radius, valid HLOD settings, the permitted stream slice counts, and complete share maps with every share at least 0.02 and sum within 1e-9. Total budget fields are rejected. Null preserves the current radius, shares or 10% memory rule.

The grid contains O0, O1, O2, O3 and all requested combinations, each with whole/window cards. O1 sweeps each profile independently from ceil(0.5 × current) in 10 m steps, explicitly retaining the current radius, the ordinary 10 m lattice, and the smallest legal radius that reduces the current cell count when one exists. This includes T3's 225 m and T1's 125 m endpoints and their offset 10 m steps. This adds the 10 m diagnostic for profiles whose count can fall below the current value; T0 cannot fall below four intersected cells. O3 remains a labelled placeholder for RB1 shares. These templates are inputs to RB1's option decision.

Window geometry examines every distinct closed-disc/grid mask from the same rounded-square arrangement as `worstNeedCells`, including tangent edges/corners, translated over the entire ring bounding grid. Origins are deterministic anchor-cell/phase identifiers; tied windows use sorted cell keys. For each radius/profile, retain the global geometry maximum and the 20 distinct windows with most buildings. Geometry bytes include actual geometry and face buffers. Re-run `wholeCardPlan` on each selected checkpoint union and take the largest `planCards` caps allocation per profile; compressed files are never a memory proxy. The full evidence records all selected windows, phases, plan SHAs and keys.

## Whole versus window cards and O1 radii

Measurement label: **CPU/Node exact, Apple M5 Ultra host, not phone**. Each row's window maximum covers the geometry-worst window plus the 20 building-count windows; it is not a global maximum over all possible card unions.

| Profile | Radius m | needCells | Whole cards MiB | Max selected-window cards MiB | Worst window geometry MiB | Windows checked |
|---|---:|---:|---:|---:|---:|---:|
| T3 | 10 | 4 | 1100.260071 | 375.445374 | 14.018821 | 21 |
| T3 | 225 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 230 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 235 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 240 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 245 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 250 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 255 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 260 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T3 | 265 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T3 | 270 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T3 | 275 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T3 | 280 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T3 | 285 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 290 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 295 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 300 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 305 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 310 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 315 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T3 | 320 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 325 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 330 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 335 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 340 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 345 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 350 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 355 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 360 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 365 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 370 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 375 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 380 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 385 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 390 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 395 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 400 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 405 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 410 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 415 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 420 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 425 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 430 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 435 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 440 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 445 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T3 | 450 | 12 | 1100.260071 | 611.153900 | 35.240200 | 21 |
| T2 | 10 | 4 | 1100.260071 | 375.445374 | 14.018821 | 21 |
| T2 | 200 | 4 | 1100.260071 | 375.445374 | 14.018821 | 21 |
| T2 | 210 | 4 | 1100.260071 | 375.445374 | 14.018821 | 21 |
| T2 | 220 | 4 | 1100.260071 | 375.445374 | 14.018821 | 21 |
| T2 | 230 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T2 | 240 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T2 | 250 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T2 | 260 | 6 | 1100.260071 | 461.658997 | 20.342379 | 21 |
| T2 | 270 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T2 | 280 | 6 | 1100.260071 | 468.274139 | 20.428769 | 21 |
| T2 | 290 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T2 | 300 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T2 | 310 | 7 | 1100.260071 | 507.126740 | 23.398766 | 21 |
| T2 | 320 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 330 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 340 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 350 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 360 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 370 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 380 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 390 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2 | 400 | 9 | 1100.260071 | 555.242798 | 28.741421 | 21 |
| T2M | 10 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 150 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 160 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 170 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 180 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 190 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 200 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 210 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 220 | 4 | 276.136047 | 94.096252 | 14.018821 | 21 |
| T2M | 230 | 6 | 276.136047 | 115.691711 | 20.326387 | 21 |
| T2M | 240 | 6 | 276.136047 | 115.691711 | 20.326387 | 21 |
| T2M | 250 | 6 | 276.136047 | 115.691711 | 20.326387 | 21 |
| T2M | 260 | 6 | 276.136047 | 115.691711 | 20.326387 | 21 |
| T2M | 270 | 6 | 276.136047 | 117.341522 | 20.428403 | 21 |
| T2M | 280 | 6 | 276.136047 | 117.341522 | 20.428403 | 21 |
| T2M | 290 | 7 | 276.136047 | 127.081329 | 23.336266 | 21 |
| T2M | 300 | 7 | 276.136047 | 127.081329 | 23.336266 | 21 |
| T1 | 10 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 125 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 130 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 135 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 140 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 145 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 150 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 155 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 160 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 165 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 170 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 175 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 180 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 185 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 190 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 195 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 200 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 205 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 210 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 215 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 220 | 4 | 70.105042 | 23.758972 | 14.018821 | 21 |
| T1 | 225 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T1 | 230 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T1 | 235 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T1 | 240 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T1 | 245 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T1 | 250 | 6 | 70.105042 | 29.199890 | 20.326387 | 21 |
| T0 | 90 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 100 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 110 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 120 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 130 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 140 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 150 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 160 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 170 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |
| T0 | 180 | 4 | 70.105042 | 23.758972 | 13.712752 | 21 |

## Exact HLOD group counts

Measurement label: **CPU/Node exact, Apple M5 Ultra host, not phone**. Real gfx2 decode, merge and optional simplification are used. Runtime tall-landmark supplements and aerial core are included; terrain, sky, textures, shadows and targets are excluded. Resident columns are the all-resident upper bound; frustum columns retain complete groups whose runtime bounding sphere intersects the probe camera. The camera matches xb8c1: 512×384, C8 high view, four compass views, and the orthographic aerial view at altitude 4200 m with half-height 2600 m. Exact camera parameters and each group hash/bound are in the full evidence.

`current` uses current radius/rings/simplification. `O2-R-current` extends to requested R with four rings and current simplification; `O2-R-outer` also simplifies rings 1–3 on every tier and retains T0's existing ring-0 simplification. Both preserve the runtime 24/64 tile cap and altitude bonus. The identical 6000/10000 rows expose that cap; they do not establish whole-annulus coverage. MiB below counts actual packed worker buffers plus core flags; JSON additionally records renderer attribute buffer bytes, including UVs, at 27 bytes/vertex.

| Profile | Pose | Variant | Resident calls | Resident tris | Resident MiB | Frustum calls | Frustum tris | Frustum MiB | maxErrorM |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| T3 | C8 | current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T3 | C8 | O2-6000-outer | 19 | 643879 | 35.000972 | 8 | 313309 | 17.031331 | 2.99571753 |
| T3 | C8 | O2-6000-current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T3 | C8 | O2-10000-outer | 19 | 643879 | 35.000972 | 8 | 313309 | 17.031331 | 2.99571753 |
| T3 | C8 | O2-10000-current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T3 | compass_0 | current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T3 | compass_0 | O2-6000-outer | 19 | 671986 | 36.528852 | 6 | 210423 | 11.438498 | 2.87394238 |
| T3 | compass_0 | O2-6000-current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T3 | compass_0 | O2-10000-outer | 19 | 671986 | 36.528852 | 6 | 210423 | 11.438498 | 2.87394238 |
| T3 | compass_0 | O2-10000-current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T3 | compass_1 | current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T3 | compass_1 | O2-6000-outer | 19 | 611480 | 33.239780 | 6 | 244847 | 13.309768 | 2.99571753 |
| T3 | compass_1 | O2-6000-current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T3 | compass_1 | O2-10000-outer | 19 | 611480 | 33.239780 | 6 | 244847 | 13.309768 | 2.99571753 |
| T3 | compass_1 | O2-10000-current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T3 | compass_2 | current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T3 | compass_2 | O2-6000-outer | 19 | 550379 | 29.918365 | 7 | 297575 | 16.176036 | 2.99571753 |
| T3 | compass_2 | O2-6000-current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T3 | compass_2 | O2-10000-outer | 19 | 550379 | 29.918365 | 7 | 297575 | 16.176036 | 2.99571753 |
| T3 | compass_2 | O2-10000-current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T3 | compass_3 | current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T3 | compass_3 | O2-6000-outer | 19 | 623202 | 33.876982 | 6 | 238026 | 12.938982 | 2.99571753 |
| T3 | compass_3 | O2-6000-current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T3 | compass_3 | O2-10000-outer | 19 | 623202 | 33.876982 | 6 | 238026 | 12.938982 | 2.99571753 |
| T3 | compass_3 | O2-10000-current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T3 | aerial | current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T3 | aerial | O2-6000-outer | 17 | 918193 | 49.912519 | 17 | 918193 | 49.912519 | 2.99571753 |
| T3 | aerial | O2-6000-current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T3 | aerial | O2-10000-outer | 17 | 918193 | 49.912519 | 17 | 918193 | 49.912519 | 2.99571753 |
| T3 | aerial | O2-10000-current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T2 | C8 | current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T2 | C8 | O2-6000-outer | 19 | 643879 | 35.000972 | 8 | 313309 | 17.031331 | 2.99571753 |
| T2 | C8 | O2-6000-current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T2 | C8 | O2-10000-outer | 19 | 643879 | 35.000972 | 8 | 313309 | 17.031331 | 2.99571753 |
| T2 | C8 | O2-10000-current | 19 | 1201520 | 65.314022 | 8 | 581680 | 31.619827 | 0.00000000 |
| T2 | compass_0 | current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T2 | compass_0 | O2-6000-outer | 19 | 671986 | 36.528852 | 6 | 210423 | 11.438498 | 2.87394238 |
| T2 | compass_0 | O2-6000-current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T2 | compass_0 | O2-10000-outer | 19 | 671986 | 36.528852 | 6 | 210423 | 11.438498 | 2.87394238 |
| T2 | compass_0 | O2-10000-current | 19 | 1206336 | 65.575817 | 6 | 355183 | 19.307570 | 0.00000000 |
| T2 | compass_1 | current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T2 | compass_1 | O2-6000-outer | 19 | 611480 | 33.239780 | 6 | 244847 | 13.309768 | 2.99571753 |
| T2 | compass_1 | O2-6000-current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T2 | compass_1 | O2-10000-outer | 19 | 611480 | 33.239780 | 6 | 244847 | 13.309768 | 2.99571753 |
| T2 | compass_1 | O2-10000-current | 19 | 1105580 | 60.098778 | 6 | 423943 | 23.045325 | 0.00000000 |
| T2 | compass_2 | current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T2 | compass_2 | O2-6000-outer | 19 | 550379 | 29.918365 | 7 | 297575 | 16.176036 | 2.99571753 |
| T2 | compass_2 | O2-6000-current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T2 | compass_2 | O2-10000-outer | 19 | 550379 | 29.918365 | 7 | 297575 | 16.176036 | 2.99571753 |
| T2 | compass_2 | O2-10000-current | 19 | 1021732 | 55.540848 | 7 | 548146 | 29.796934 | 0.00000000 |
| T2 | compass_3 | current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T2 | compass_3 | O2-6000-outer | 19 | 623202 | 33.876982 | 6 | 238026 | 12.938982 | 2.99571753 |
| T2 | compass_3 | O2-6000-current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T2 | compass_3 | O2-10000-outer | 19 | 623202 | 33.876982 | 6 | 238026 | 12.938982 | 2.99571753 |
| T2 | compass_3 | O2-10000-current | 19 | 1128717 | 61.356492 | 6 | 414282 | 22.520159 | 0.00000000 |
| T2 | aerial | current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T2 | aerial | O2-6000-outer | 17 | 918193 | 49.912519 | 17 | 918193 | 49.912519 | 2.99571753 |
| T2 | aerial | O2-6000-current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T2 | aerial | O2-10000-outer | 17 | 918193 | 49.912519 | 17 | 918193 | 49.912519 | 2.99571753 |
| T2 | aerial | O2-10000-current | 17 | 1495165 | 81.276391 | 17 | 1495165 | 81.276391 | 0.00000000 |
| T2M | C8 | current | 12 | 214587 | 11.664874 | 4 | 75471 | 4.102576 | 0.00000000 |
| T2M | C8 | O2-6000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T2M | C8 | O2-6000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T2M | C8 | O2-10000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T2M | C8 | O2-10000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T2M | compass_0 | current | 12 | 273062 | 14.843542 | 3 | 51917 | 2.822190 | 0.00000000 |
| T2M | compass_0 | O2-6000-outer | 16 | 250452 | 13.614491 | 5 | 81349 | 4.422105 | 2.51638913 |
| T2M | compass_0 | O2-6000-current | 16 | 433767 | 23.579391 | 5 | 122176 | 6.641438 | 0.00000000 |
| T2M | compass_0 | O2-10000-outer | 16 | 250452 | 13.614491 | 5 | 81349 | 4.422105 | 2.51638913 |
| T2M | compass_0 | O2-10000-current | 16 | 433767 | 23.579391 | 5 | 122176 | 6.641438 | 0.00000000 |
| T2M | compass_1 | current | 11 | 236631 | 12.863170 | 3 | 47543 | 2.584422 | 0.00000000 |
| T2M | compass_1 | O2-6000-outer | 16 | 211479 | 11.495940 | 5 | 66620 | 3.621445 | 2.87394238 |
| T2M | compass_1 | O2-6000-current | 16 | 363615 | 19.765967 | 5 | 96647 | 5.253695 | 0.00000000 |
| T2M | compass_1 | O2-10000-outer | 16 | 211479 | 11.495940 | 5 | 66620 | 3.621445 | 2.87394238 |
| T2M | compass_1 | O2-10000-current | 16 | 363615 | 19.765967 | 5 | 96647 | 5.253695 | 0.00000000 |
| T2M | compass_2 | current | 11 | 91426 | 4.969908 | 4 | 30662 | 1.666784 | 0.00000000 |
| T2M | compass_2 | O2-6000-outer | 16 | 128220 | 6.970028 | 6 | 49830 | 2.708754 | 2.99571753 |
| T2M | compass_2 | O2-6000-current | 16 | 239873 | 13.039422 | 6 | 93237 | 5.068334 | 0.00000000 |
| T2M | compass_2 | O2-10000-outer | 16 | 128220 | 6.970028 | 6 | 49830 | 2.708754 | 2.99571753 |
| T2M | compass_2 | O2-10000-current | 16 | 239873 | 13.039422 | 6 | 93237 | 5.068334 | 0.00000000 |
| T2M | compass_3 | current | 11 | 226062 | 12.288645 | 3 | 44220 | 2.403786 | 0.00000000 |
| T2M | compass_3 | O2-6000-outer | 16 | 204282 | 11.104715 | 5 | 63166 | 3.433687 | 2.51638913 |
| T2M | compass_3 | O2-6000-current | 16 | 354264 | 19.257652 | 5 | 93221 | 5.067460 | 0.00000000 |
| T2M | compass_3 | O2-10000-outer | 16 | 204282 | 11.104715 | 5 | 63166 | 3.433687 | 2.51638913 |
| T2M | compass_3 | O2-10000-current | 16 | 354264 | 19.257652 | 5 | 93221 | 5.067460 | 0.00000000 |
| T2M | aerial | current | 10 | 358525 | 19.489255 | 10 | 358525 | 19.489255 | 0.00000000 |
| T2M | aerial | O2-6000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T2M | aerial | O2-6000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |
| T2M | aerial | O2-10000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T2M | aerial | O2-10000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |
| T1 | C8 | current | 12 | 214587 | 11.664874 | 4 | 75471 | 4.102576 | 0.00000000 |
| T1 | C8 | O2-6000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T1 | C8 | O2-6000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T1 | C8 | O2-10000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T1 | C8 | O2-10000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T1 | compass_0 | current | 12 | 273062 | 14.843542 | 3 | 51917 | 2.822190 | 0.00000000 |
| T1 | compass_0 | O2-6000-outer | 16 | 250452 | 13.614491 | 5 | 81349 | 4.422105 | 2.51638913 |
| T1 | compass_0 | O2-6000-current | 16 | 433767 | 23.579391 | 5 | 122176 | 6.641438 | 0.00000000 |
| T1 | compass_0 | O2-10000-outer | 16 | 250452 | 13.614491 | 5 | 81349 | 4.422105 | 2.51638913 |
| T1 | compass_0 | O2-10000-current | 16 | 433767 | 23.579391 | 5 | 122176 | 6.641438 | 0.00000000 |
| T1 | compass_1 | current | 11 | 236631 | 12.863170 | 3 | 47543 | 2.584422 | 0.00000000 |
| T1 | compass_1 | O2-6000-outer | 16 | 211479 | 11.495940 | 5 | 66620 | 3.621445 | 2.87394238 |
| T1 | compass_1 | O2-6000-current | 16 | 363615 | 19.765967 | 5 | 96647 | 5.253695 | 0.00000000 |
| T1 | compass_1 | O2-10000-outer | 16 | 211479 | 11.495940 | 5 | 66620 | 3.621445 | 2.87394238 |
| T1 | compass_1 | O2-10000-current | 16 | 363615 | 19.765967 | 5 | 96647 | 5.253695 | 0.00000000 |
| T1 | compass_2 | current | 11 | 91426 | 4.969908 | 4 | 30662 | 1.666784 | 0.00000000 |
| T1 | compass_2 | O2-6000-outer | 16 | 128220 | 6.970028 | 6 | 49830 | 2.708754 | 2.99571753 |
| T1 | compass_2 | O2-6000-current | 16 | 239873 | 13.039422 | 6 | 93237 | 5.068334 | 0.00000000 |
| T1 | compass_2 | O2-10000-outer | 16 | 128220 | 6.970028 | 6 | 49830 | 2.708754 | 2.99571753 |
| T1 | compass_2 | O2-10000-current | 16 | 239873 | 13.039422 | 6 | 93237 | 5.068334 | 0.00000000 |
| T1 | compass_3 | current | 11 | 226062 | 12.288645 | 3 | 44220 | 2.403786 | 0.00000000 |
| T1 | compass_3 | O2-6000-outer | 16 | 204282 | 11.104715 | 5 | 63166 | 3.433687 | 2.51638913 |
| T1 | compass_3 | O2-6000-current | 16 | 354264 | 19.257652 | 5 | 93221 | 5.067460 | 0.00000000 |
| T1 | compass_3 | O2-10000-outer | 16 | 204282 | 11.104715 | 5 | 63166 | 3.433687 | 2.51638913 |
| T1 | compass_3 | O2-10000-current | 16 | 354264 | 19.257652 | 5 | 93221 | 5.067460 | 0.00000000 |
| T1 | aerial | current | 10 | 358525 | 19.489255 | 10 | 358525 | 19.489255 | 0.00000000 |
| T1 | aerial | O2-6000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T1 | aerial | O2-6000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |
| T1 | aerial | O2-10000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T1 | aerial | O2-10000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |
| T0 | C8 | current | 0 | 0 | 0.000000 | 0 | 0 | 0.000000 | 0.00000000 |
| T0 | C8 | O2-6000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T0 | C8 | O2-6000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T0 | C8 | O2-10000-outer | 17 | 204782 | 11.131899 | 6 | 75756 | 4.118076 | 2.51638913 |
| T0 | C8 | O2-10000-current | 17 | 381429 | 20.734330 | 6 | 141558 | 7.695036 | 0.00000000 |
| T0 | compass_0 | current | 2 | 17430 | 0.947493 | 2 | 17430 | 0.947493 | 2.22792077 |
| T0 | compass_0 | O2-6000-outer | 16 | 231251 | 12.570735 | 5 | 62148 | 3.378349 | 2.51638913 |
| T0 | compass_0 | O2-6000-current | 16 | 414566 | 22.535635 | 5 | 102975 | 5.597682 | 2.22792077 |
| T0 | compass_0 | O2-10000-outer | 16 | 231251 | 12.570735 | 5 | 62148 | 3.378349 | 2.51638913 |
| T0 | compass_0 | O2-10000-current | 16 | 414566 | 22.535635 | 5 | 102975 | 5.597682 | 2.22792077 |
| T0 | compass_1 | current | 2 | 12318 | 0.669607 | 2 | 12318 | 0.669607 | 2.11999989 |
| T0 | compass_1 | O2-6000-outer | 16 | 194349 | 10.564763 | 5 | 49490 | 2.690268 | 2.87394238 |
| T0 | compass_1 | O2-6000-current | 16 | 346485 | 18.834790 | 5 | 79517 | 4.322518 | 2.11999989 |
| T0 | compass_1 | O2-10000-outer | 16 | 194349 | 10.564763 | 5 | 49490 | 2.690268 | 2.87394238 |
| T0 | compass_1 | O2-10000-current | 16 | 346485 | 18.834790 | 5 | 79517 | 4.322518 | 2.11999989 |
| T0 | compass_2 | current | 2 | 1356 | 0.073719 | 2 | 1356 | 0.073719 | 2.11999989 |
| T0 | compass_2 | O2-6000-outer | 16 | 126760 | 6.890663 | 6 | 48370 | 2.629389 | 2.99571753 |
| T0 | compass_2 | O2-6000-current | 16 | 238413 | 12.960057 | 6 | 91777 | 4.988969 | 2.11999989 |
| T0 | compass_2 | O2-10000-outer | 16 | 126760 | 6.890663 | 6 | 48370 | 2.629389 | 2.99571753 |
| T0 | compass_2 | O2-10000-current | 16 | 238413 | 12.960057 | 6 | 91777 | 4.988969 | 2.11999989 |
| T0 | compass_3 | current | 2 | 11220 | 0.609921 | 2 | 11220 | 0.609921 | 2.11999989 |
| T0 | compass_3 | O2-6000-outer | 16 | 189818 | 10.318460 | 5 | 48702 | 2.647432 | 2.51638913 |
| T0 | compass_3 | O2-6000-current | 16 | 339800 | 18.471397 | 5 | 78757 | 4.281205 | 2.11999989 |
| T0 | compass_3 | O2-10000-outer | 16 | 189818 | 10.318460 | 5 | 48702 | 2.647432 | 2.51638913 |
| T0 | compass_3 | O2-10000-current | 16 | 339800 | 18.471397 | 5 | 78757 | 4.281205 | 2.11999989 |
| T0 | aerial | current | 1 | 196216 | 10.666195 | 1 | 196216 | 10.666195 | 0.00000000 |
| T0 | aerial | O2-6000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T0 | aerial | O2-6000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |
| T0 | aerial | O2-10000-outer | 15 | 390812 | 21.244377 | 15 | 390812 | 21.244377 | 2.51638913 |
| T0 | aerial | O2-10000-current | 15 | 559088 | 30.391766 | 15 | 559088 | 30.391766 | 0.00000000 |

## Recovery from the transient resource census

Measurement label: **CPU/Node exact, Apple M5 Ultra host, not phone**. The first attempt stopped at 1323/1632 cells after an ENOENT race between the inherited Darwin directory census and worker payload cleanup. Its observed elapsed time was 1330468 ms and peak RSS 3059664 KiB (see scale-first-attempt-observation.json and cpu-scale.log). The allowed CPU driver now tolerates only vanished entries in its owned transient payload subtree, preserves checkpoint/input errors, and restores fs methods. A hermetic regression covers both the race and fail-closed behavior. The successful resume reused all 1323 saved cells and generated the remaining 309; all 1632 cells reconcile to 331498 records. No partial-ring extrapolation is used.

## Timing and process memory

Measurement label: **CPU/Node exact, Apple M5 Ultra host, not phone**. RSS is one process including its worker threads. Darwin cgroup/tmpfs compatibility fields in inherited raw scale files mean process RSS and allocated blocks in the owned scale directory. These are host observations, not device performance estimates.

| Observation | Value |
|---|---:|
| Successful scale resume elapsed ms | 473995 |
| Scale peak RSS KiB | 2727120 |
| Checkpoint sampled peak process RSS bytes | 2545069552 |
| Window analysis ms | 48051.53875000001 |
| HLOD analysis ms | 80974.84329199999 |
| Analysis elapsed ms | 131921.471125 |
| Analysis peak RSS KiB | 1607312 |
| Distinct window plans | 114 |

The compact artifact keeps the first measurement receipt for its exact source/grid identity. Determinism verification reruns the window and HLOD calculations from unchanged checkpoints, retains new invocation timing only in the full evidence, and compares the compact bytes. Measurement identity includes sources and checkpoint/partition/card hashes.

## Validation

| Gate | Result / evidence |
|---|---|
| A0 contract and input admission | PASS; `requires.json`, `input_verified.json`; 18 checks, tar members checked before extraction |
| A1 base census | PASS; `census.txt`, no pre-existing RB1 implementation |
| A2 failing first | PASS; `base-red.tap`, missing-helper assertion; no syntax error, timeout or skip |
| A2 final | PASS; `final.tap` and `final-preload.tap`, 7 passed in each mode, 0 failures/skips |
| A3 whole ring and analysis | 0 exit; `cpu-complete-grid.log`, complete scale and full CPU JSON |
| A4 deterministic replay | {"pass":true,"bytes":26352,"compactSha256":"ad2c6dc6e84034e9bf63b9ec9b572faa26d6a57dbabc1d09e3b004138c305e07","windowsEqual":true,"hlodEqual":true,"checkpointsUnchanged":true,"geometryRegenerated":false} |
| A5 named unchanged regressions | `regression.tap`: 56/0/0; `nx174.tap`: 7/0/0; `ci_brand_grep.log`: exit 0 |
| A5 inherited ring check | BASE/final exit 1 and byte-identical stdout; `base_ring_budget_check.json`, `ring_budget_check.json` |
| A5 selector | full=false; 49/1657 selected files; `selection.json`, `selector-run.log` |
| A6 write/source fence and Provides | {"pass":true,"writeSetFiles":5,"protectedUnchanged":true,"streetSourcesUnchanged":true,"provides":true,"mapdataEqual":true,"sourcesCurrent":true} |

`TEST_SELECT pass=701 fail=16 files=49 ms=574131 skip=10`

The new gates are Node-only. Selected browser regressions run headless using their existing harness/lease. Base/environment failures are compared on a detached checkout of the pinned base and do not change this deliverable's result.

| Existing selected test | Base/environment evidence |
|---|---|
| tests/fix2fu_watchdog.test.mjs | Linux /proc is unavailable; the failed file retained handles and required owned-tree cleanup; base-fix2fu.tap |
| tests/nx86_mackit_negative_fixture.test.mjs | Linux prctl(PR_SET_CHILD_SUBREAPER) is unavailable on Darwin; base-nx86.tap |
| tests/pages/build_pages.test.mjs | Missing immutable release inputs on this Mac; release guards retain their expected refusal; base-build-pages.tap |
| tests/v2/i1e_activation.test.mjs | Linux /proc is unavailable in the existing detached-grandchild cleanup probe; base-browser-v2.tap |
| tests/v2/nx07_migration_scope.test.mjs | Existing fixture supervisor explicitly requires Linux /proc and prctl; base-nx07-matched.tap |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | Existing fixture supervisor explicitly requires Linux /proc and prctl; base-nx75.tap |

Incidental: none. Only the five files in WRITE_SET are committed. All js/content/tools-data inputs, budget/share/radius policy, protected source paths, prior evidence ledgers and KNOWLEDGE.md remain byte-identical to the pinned base.

## Gaps and handoff

This CPU artifact supplies counts, card allocations, fingerprints and resumable geometry. GPU timings, synchronized environment frames, stream latency, phone results and the option/share decision remain for RB1. Larger requested O2 coverage is constrained by existing tile limits. The selected-window card maximum is scoped to the required windows. No runtime or asset activation is included.

## RB1a (2026-11-13)

Keep card residency local to the exact checkpoint union being evaluated. Whole-library compressed size is unrelated to planned resident card allocation. HLOD radius changes must be measured with the tile cap, merge grouping, landmark/core additions and actual camera frustum intact; a farther radius alone may select the same tiles. Preserve original timing receipts separately from deterministic replay counts. KNOWLEDGE.md is read-only for this job, so this lesson is recorded here.

## Source SHAs

| Source | SHA-256 |
|---|---|
| tools/gfx/rb1_lib.mjs | 072ea1c4363a5124f8b49bc9b46f76f3496d6312a17363c62bef0f9bfb5aab25 |
| tools/gfx/rb1_cpu.mjs | ce745eca812ef708a39aeed05fe5263627f51bd16859a6d47f8b608af967979e |
| tools/gfx/ring_scale.mjs | e807843cfba8263dcc4c8b11d546df58ff5a3b42f0ac2a0b9b250330751fd32b |
| tools/gfx/ring_regions.mjs | a6a874c0d1a95c208738e7507c3a4a55f9bbfcebaa884c24858c0dddb68355e1 |
| tools/gfx/ring_budget.mjs | 69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea |
| tools/gfx/bake_kit_cards.mjs | 021c6a043a378061de3b635298aeffd7e0744d76748867187a2f28c23aff9192 |
| tools/qa/mac/ring_env_probe.mjs | 437956ddc6b81edf63bcb4f749349ed4c212e6a4051108f20971e3e49a39e78c |
| tools/qa/gfx/xb8c1_probe.mjs | c6bf751349ee57da97516d4bce8c9a6a38796d0e99e1d1053c6ded940ca66039 |
| tools/qa/gfx/golden_scenes.json | af079e14aa480a307207573d404226869aea933a4fc451088f8edce9fde2bc4b |
| js/main.js | f180a0393e0f140d96f6adab9f76d70cb56e2ccd3650b385f152b5247a8b2bd8 |
| js/horizon_policy.js | 80101e2e06d2d070b5026fd0f8ec350bd47abf977332c5883e838c69e9ba2eba |
| js/horizon_worker.js | fe5183417394551a7cdbf0c9540ef94b0719034116825e8a938b342035cac6b7 |
| js/horizon_simplify.js | f5dc881b024519a6072f0117e2090c80633a8ff173e4ce5d34ebbfa80bff0771 |
| js/gfx/lod/horizon_buffers.js | c5483b55a82f5bfce390c7d1f62c239c61cee5cff88899cbff7284afcb54c9cc |
| js/gfx/lod/horizon_data.js | 14bb77c8d2d862ed85d16401466205914b7d14435fd7b7969d77da37a8fd09d2 |
| js/gfx/budget.js | 7ed942afa76e05c83262ee9407024132ead22a5681489f86690989aee12d4461 |
| content/horizon/manifest.json | 69f8cdc26df9268c8c06c4fff717eeb69cf2d0c856121c85e5851c18a2a739df |
| content/gfx/materials.json | 2ca5ba38c7fb27263f2addc3a5e8a5c19cc992db1a5223e8eac8f334e0564564 |

Self review: `/Users/macstudio/hp-world-work/jobs-out/RB1a/self_review.md`. All required unresolved failures must be cleared before GO.

STATUS: GO
