# E3c1 — owner pins, hospital look, anchor strips

Candidate code and Node checks are complete. **PARTIAL: the required same-session final runtime/visual evidence is unavailable.** The single supervised Chromium closed after a baseline T3 street/veg screenshot timed out. No second Chromium was launched, no baseline was changed, and no missing gate is marked passing. This candidate does not meet the GO gate.

Dispatch BASE is `709270150f1d38d3b1a080accf52d1905af6413f`, one root commit, not host history. Initial implementation commit: `1157449`; subsequent E3c1FU commit contains the final QA/report updates. Inputs verified against the attached manifest; all 13 source hashes match SOURCE_NOTES/FACTS. Hydrated audit text is untracked input, not part of the patch. `/work/base-ro` contains immutable BASE source and shares supplied lite assets/dependencies through read-only use. Its Git metadata remains pinned to BASE independently of candidate commits. No generator, package installation, network, asset, data or expected-pin edit occurred.

Evidence is `/work/evidence/e3c1/` (about 52 MiB). Large censuses and most runtime reports are gzip files. `base.json`, `inputs.json`, `source-hashes.json`, `requires-base.json`, `visual/red-assertions.json`, `decision-base-full.json`, `e2-neighbours.json`, `baseline-summary.json`, `visual/overlays/` and `session.json` preserve provenance and the measured decision. Historical host estimates are not used as box measurements.

## Decision before runtime edits

The baseline measurement and real red assertions were saved before modifying runtime. The red verifier passed with two actual expected assertion failures: OSM 1019670905 had `dead=1`, and the hospital look flag/treatment was absent. Missing imports or fixtures were not counted as red evidence. Existing gate-gap coverage stayed passing.

| Measurement | Fresh box result |
| --- | --- |
| OSM 1019670905 polygon area | 741.190258285 m² |
| Shifted stand-in solid cells | 899 |
| Solid-cell centres inside wing | 224 |
| E1 = inside cells / wing area | 0.3022166003 |
| W2-A shift | `[4.9071294194, 1.3436071662]` m |
| Pre-shift padded explicit box overlap | 77/271 = 0.2841328413 |
| Registered padded claim overlap | 88/271 = 0.3247232472 |
| Registered stand-in hull overlap | 84/271 = 0.3099630996 |
| Pano_025 to shifted centre bearing | 115.891995° |
| Wrapped wing angular span | 110.931726–161.439677° |
| E2 | true |
| Decision | remove the stale stand-in; fallback A does not apply |

Both pre-shift and registered after-shift veto verdicts are true. The stand-in is civic item #9. Registered claim #316 is a single box, centre `[-974.9258602714,383.0693803621]`, half-extents `[22.9435374024,10.4856082005]`, rotation `0.0964737752`. It is the **only** claim intersecting the wing samples, so its individual and union fractions coincide. Its centroid does not contain the wing centroid; the overlap veto kills the wing. Full keys, exact hull, shapes, shift and associated mesh hulls/heights/triangles are preserved in `decision-base-full.json` and baseline runtime evidence.

Every RB row was considered for E2. Apart from the wing, no row >=150 m² lies >=50% inside the shifted hull. The only other >=150 m² footprint whose bbox reaches hull+6 m is the 3-floor row centred `[-940.084064,391.845702]`, area 171.428375 m²: 0/173 samples inside. `e2-neighbours.json` includes the exact observations; no identity was inferred from a name.

## Candidate implementation and limits

`js/ownerpins.js` is pure ESM, with the three deep-frozen pins in the required 1019670903 / 1019670902 / 1019670905 order. It re-derives area centroids/areas from RB and matches the supplied values within 1e-3. All three must match exactly one row using the specified tolerances and floors; missing or ambiguous pins return a frozen failure, warn once and disable the rule/look together. OSM 1019670904 remains unpinned. Runtime row indices are never hardcoded; FLAG.OSM is not ownership.

The new civic/tower-only `3d PINNED` step sits after hero removal and before duplicate selection. It uses the same `claimRects` padding as step 8. The actual step is executed in a fixture to prove civic/tower removal, exclusion of house/heritage/bespoke, preservation of already-removed objects, and fail-closed behavior. Existing mesh/collider/FEATURED_CLEAR/attached-child removal machinery is reused. `cellShops` removal reasons are unchanged. The citygen veto sites and their 0.2 threshold are unchanged. The world stand-in block is unchanged.

Only pins 1019670903 and 1019670905 select the hospital look. OSM 1019670902/1019670904 and unrelated civic rows are not selected. Raw CIVIC/floors>=10 still hits three rows, including two unrelated rows; no broad rule was introduced. The existing `aFac.w` wall floor byte has free bit 7: decoded floors range 1..25. Geometry writes that bit only for target wall floor payloads, and the wall shader masks it when reading floors. Roof/detail bytes retain their existing full range. No attribute, material, uniform array, draw call, program variant, per-window light, timer, listener or frame work was added.

The shader uses lighter lower two floors and wall/glass separation; upper windows use `litP=.65` with unchanged seed/hash/cell formula. Contrasting coping follows the existing flat parapet, within the same footprint and height. Source-derived added coping triangles are 20 for 1019670903 and 16 for 1019670905, below 600 each; final emitted geometry remains **unverified**. Roof data, footprint, FLOORS_OWNER and heights were not edited. Helipad is omitted.

`window-counts.json` ports the actual highp float arithmetic (`Math.fround` at GLSL operations), seed8/255 and `cellKey=bay*7+floor*13`. U_CIVIC has two windows per bay. From the source-data candidates, aggregate upper-floor eligibility is 1,856 windows, 568 lit = **0.30603448**. Individual counts are 392/1,344 = 0.29166667 for 1019670903 and 176/512 = 0.34375 for 1019670905. No seed was rerolled. The aggregate meets .30–.40; the first target individually is below .30. These are data-derived counts, not a final emitted-window or night-crop certificate. The initial double-precision JS estimate was replaced with explicit highp rounding, with no production shader change.

## Strips and baseline states

All five baseline cases measured **100** authored plinth/cap objects, **six** already removed by the existing sink and **zero** surviving intersections with live RB footprints. Each wall retains strip spans. Therefore the mandated regression-only branch applies: **zero changes to `js/world.js`**, no strip queue/flush lifecycle added. Gate-gap code remains byte-identical and existing E3b gate tests pass. The pure exact `cbStripSpans` helper covers corner/tangent/overlap/concave/enclosure/empty/sliver/reversed/rotated fixtures. Dead footprints are excluded by runtime grid queries in the probe. Final strip/gate runtime invariance is not certified without final evidence.

One intermediate pillar group touches RB #651. It is recorded as a residual and is unchanged. No parcels or collider-loop edit was made. Since no production strip flush was introduced, the requested strip-only flush collider test uses the unchanged-world regression branch; final stand-in collider/FEATURED_CLEAR removal is still an open runtime gate.

Baseline T1 and T3, gfx2 absent, at both noon and 21:00:

| OSM way | Floors | dead | Centroid lookup | Verified interior lookup | Edge clearance |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1019670903 | 16 | 0 | hit | hit | 15.3838 m |
| 1019670902 | 7 | 0 | hit | hit | 6.3782 m |
| 1019670905 | 10 | 1 | miss | miss | 7.8350 m |
| 1019670904 | 4 | 0 | hit | hit | 6.6550 m |

The verified interior points are the measured area centroids in this dispatch; each is >=2 m from edges. Final dead/floors/lookups for all four remain **not measured**. The intended delta is 1019670905 1→0 and only causally explained nearby revivals; this report does not claim the intended delta occurred.

All 44,056 RB rows were exported for every baseline case, with area-centroid geometry key, polygon-byte digest, floors/flags/dead, every recomputed far/zone/pano/claimAt/union overlap/water/W3-B cause and per-claim identity/fraction. Baseline `deadPre` resolves to W3-B in the red verifier. Cell census and collider/FC arrays are also retained. **No final census exists**, so no allowed delta list, zero 0→1 proof, residual 905 overlap, kept-cell-only delta, or appearance-only byte invariance is certified.

## Runtime attempt, images and errors

One Chromium 156.0.8078.73 process, SwiftShader, launched at 18:12:13 UTC. Only one world/context was resident at a time. Service workers were blocked. The same supervisor owned static servers and bounded control files. It retained BASE while candidate source was edited. Served runtime instrumentation is logged with original/served hashes and exact needles; no QA overlay fixes a production GLSL error.

| Baseline case | Actual tier/profile | Noon + 21:00 images | Page errors |
| --- | --- | --- | ---: |
| gfx2 absent T0 | 0 / T0 legacy tier | noon image; night state/counters, no PNG requested | 0 |
| gfx2 absent T1 | 1 / T1 legacy tier | yes; plus pano_025 h090/h135 and gate | 0 |
| gfx2 absent T3 | 3 / T3 legacy tier | yes | 0 |
| street,veg T1 | 1 / T1 qaProfile | yes | 0 |
| street,veg T3 | 3 / T3 qaProfile | **no: screenshot timeout** | 0 before failure |

Inherited signatures are preserved unsuppressed: street material `totalEmissiveRadiance *= vColor` cannot convert vec4 to vec3 (T1 and T3); two T3 leaf `getShadow` calls have no matching overload. These belong to FIX1. T3 also has supplied-lite asset gaps, including `/assets/lechan.glb` and horizon/audio resources. Only existing exact lite twins were served as logged fallbacks. No claim of absolute zero JS/GLSL/resource errors is made; no final comparison can establish zero *new* signatures.

I inspected the actual baseline hospital PNGs. T3 noon shows the tall dark repetitive facade and surrounding low blocks/trees. Early raw T1 includes onboarding text and camera drift; it is preserved and excluded from exact-pose acceptance. A later QA-only static camera/CSS correction was logged; no baseline source changed. Noon/21:00 source hashes, camera matrices, weather states, and main/full pipeline counter samples are saved with each completed shot. There are no final pairs, podium surface masks/crops or night-window crops. `e3c1_art.mjs` is delivered for a fresh authorized session but was **not executed**.

The first `--capture-base` client exceeded its 1,190-second wait while the supervisor continued. Its failed output is retained; a resumed client reattached to the existing request, without a new browser. At 18:57 UTC, baseline T3 street/veg `page.screenshot` exceeded 120,000 ms. The supervisor closed browser and servers on error as required; `session.json` records `closed=true`, and process inspection found no remaining Chromium. The queued `--capture-final` failed because the baseline phase did not complete. No second browser was launched. The CLI now treats already-closed cleanup idempotently and the deliverable screenshot ceiling matches the installed 300-second launcher ceiling; that change was not used to relabel the failed run.

This is the task's explicit stop condition: missing required runtime/visual evidence ⇒ stop the approach and report PARTIAL. The baseline and thresholds were never altered to obtain green.

## Checks and merge scope

| Command/check | Result |
| --- | --- |
| Attached input verification/stage audit | exit 0, 6,054 local files verified |
| REQUIRES against saved BASE | 14/14, exit 0 |
| Red verifier | exit 0; real failures preserved |
| BASE E3b/wave7 tests | 58/58, exit 0 |
| Candidate E3c1 + E3b/wave7 tests | 74/74, exit 0 |
| `tools/check_herokit.mjs` | 721/721, exit 0 |
| `tools/waterbfs.mjs` | 5/5, exit 0 |
| `tools/diag.mjs --software --quality lite`, BASE | exit 0, unchanged assertions/fixtures through launch-only CDP adapter |
| Same diag, final | NOT RUN: session closed |
| Provides + shapesContain | pass, exit 0 |
| Final evidence verifier | exit 1; required final gates fail closed with missing evidence paths |
| Close | exit 0, already closed, no child Chromium remains |
| Full brand scan | exit 1 on BASE and final: identical inherited hit outside this patch |
| Changed-addition brand scan | exit 0, no hits |
| Frozen generated data/audit/pin diff | exit 0, unchanged |
| Diff whitespace, allowlist, line caps | pass; details in self-review |

The first candidate test attempt had one test initialization error (72/73); it was corrected without weakening an assertion. Later focused tests execute the actual sink step. The final 74-test command uses the requested serial Node loader and unchanged stock tests. Evidence logs retain both failed and successful attempts.

There is no final perf gate result. Main and full pipeline baseline counters are available, but no delta is claimed. Removed stand-in/strips, revived geometry and look increments cannot be separated from a missing final capture. Build times are informational only. SwiftShader is not FPS, GPU timing or colour certification. Flag-on fabric rendering and per-row/mesh appearance invariance remain open.

Only allowed runtime files changed: ownerpins (new), claims (additive helpers), cellsink (imports/step/report), citygen (look flag/shader/parapet), anchorwalls (additive helper). No world, gfx, daynight, parcels, landuse, generated data, existing tests, server, assets, frozen pin or forbidden configuration path changed. KNOWLEDGE has one E3c1 section at EOF in the same implementation commit. Trần Phú hotel block / OSM 737465374 data and keep counts are protected by unchanged E3b tests; no hotel behavior was edited.

Final runtime hunk coordinates relative to BASE (full counts in `hunks.json`):

- `js/world.js`: none, +0/−0.
- `js/cellsink.js`: BASE 19 → final 19–20; insertion after BASE 603 → final 605–617; report insert after BASE 999 → final 1014; report BASE 1001 → final 1016. **17 added / 2 removed**, below 30 added.
- `js/citygen.js`: final starts 34, 614, 683, 811, 1497, 1608, 1741, 1744, 1749, 1754, 1779, 2019. No veto or kit guard edit; guard area remains separated.
- `js/claims.js`: additive final 74–93. `js/anchorwalls.js`: additive final 103–133. `js/ownerpins.js`: new 31 lines.

## Host handoff

Owner FYI: fresh measurements support yielding the stale stand-in to OSM 1019670905. The candidate gives OSM 1019670903/1019670905 hospital look and omits the helipad. Actual final recovery, surface contrast and emitted window counts remain unverified; do not infer acceptance from Node checks.

First rerun the **entire** baseline/red/final protocol in a fresh authorized single session, retain the original failure, and verify all final census/cell/collider/byte/strip/error/perf gates. The first target's individual JS lit share is below .30 despite the aggregate passing; this is disclosed for review, without seed reroll or threshold relaxation.

After merge, host-only RTX gpulock hospital T1/T3 noon/21:00 plus pano_025 h090/h135 are still required. Run bounded `tools/diag.mjs --quality lite`, then full and bounded tour images under gpulock. After E3c1/E3c2 merge run `j10_hlod_shots.mjs --mode identity --record --variant after --tiers 2,3`; validate both run-report geometry tables and publish generated `{meshes,sha256,table}` in the existing expected-pin schema in a separate host commit with source SHA. `--record` alone does not record identity. No pin write was made in this box.

STATUS: PARTIAL: baseline T3 street/veg screenshot timeout closed the sole Chromium session; final runtime, census, visual, invariance and perf gates are unverified.
