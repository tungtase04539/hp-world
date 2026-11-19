# NQFENCE1 — Boundary repair and verification

Base: `32ef7417e4f04e4e05337fb98557b674cb937056`. Branch: `mac/NQFENCE1`.
Final runtime: `e0fd089e2` (later commits contain verification/report material only).

## Cause and change

At the reconstructed N1 yard viewpoint, the previous `rear_boundary` had only an outward face. Back-face culling removed that face when viewed from inside. Its midpoint-z rule emitted only the southern rear stretch, leaving the west and other unclaimed boundary stretches without an independent enclosure. Two city footprints also intruded into the lot despite their centres and more than 80% of their area being outside it.

The boundary builder now derives infill, gate/panel returns and corner closures from the complete surveyed lot. Masonry is 2.6 m high and 0.24 m thick, with actual front-sided inward and outward geometry, private inward stucco, coping and plinth. Existing W1–W3 treatments and gate leaves remain; the existing coplanar finisher retriangulates coping junctions where returns meet them. No building shell, roof, stair, window or door source was changed.

The west profile follows the existing `publicSurfaceExclusions` curb footprint. A uniform maximum setback isolated the D6/J2 service lane; the final profile preserves that lane and the unchanged all-surface reachability/recovery assertions. Continuous player solids close the new masonry and retain W1–W3. Camera-only wall volumes include the existing 0.6 m head-target margin; physical masonry/player collision height stays 2.6 m. Baked rescue points newly occupied by walls or pots are filtered from the runtime table; the baked constants are unchanged.

Four pots occupy identical positions at every tier; only radial detail varies. Three small wall-lamp housings/diffusers use existing materials and add no point lights or textures. Pots and lamp faces are outside the inward masonry. New pot colliders are appended after existing colliders, preserving the flagpole index.

## Perimeter audit

The lot is **379.699207 m**, split into **383 one-metre records** including six partial final bins. Its logical north side has three polygon segments. Every record is audited from inside and from the street. Intentional gate openings are recorded separately and are never counted as sealed masonry.

The Node regression rasterises emitted triangles with clipping, winding/back-face culling and a depth buffer; it does not substitute ray intersections for rendering. Native Metal verification independently draws the packaged campus meshes with their original materials, side settings and alpha tests into offscreen framebuffers. An exterior background colour exposes an unclosed pixel. It uses an eye height of 1.6 m, 32 horizontal pixels/m and 96 vertical samples spanning 0.09–2.595 m above grade (above the 0.08 m paving and below the 2.6 m coping). Day and night are rendered independently. Full-game perspective images retain the normal game renderer/post-processing.

The native audit is calibrated by the positive baseline: **250 inside bins and 129 street bins leak** at both tiers, by day and night. The final boundary has **0 leaking bins in either direction in all four tier/time combinations**. Finite raster resolution is recorded; collider continuity is independently sampled every 0.2 m.

| Closure at eye-height column | Before inside (m) | After inside (m) | Before street (m) | After street (m) |
|---|---:|---:|---:|---:|
| Unclosed below wall top | 243.847 | 0 | 117.970 | 0 |
| Boundary masonry | 0 | 244.597 | 1.468 | 205.944 |
| Retained W1–W3 fence | 107.109 | 107.577 | 107.078 | 106.172 |
| Gate piers | 14.653 | 14.278 | 14.653 | 14.622 |
| Intentional gate openings | 13.091 | 13.091 | 13.091 | 13.091 |
| Building wall | 1.000 | 0.156 | 125.439 | 39.870 |
| Total | 379.699 | 379.699 | 379.699 | 379.699 |

Lengths are pixel-column measurements, not independently additive physical construction quantities; the first visible closure can differ between the two directions. Nominal combined gate opening width is 13.1 m; the raster projection measures 13.091 m.

| Polygon edge | Logical side | Length (m) | Before inside leaking bins | After |
|---|---|---:|---:|---:|
| 0 | North | 19.600 | 1 | 0 |
| 1 | North | 48.088 | 40 | 0 |
| 2 | North | 20.634 | 21 | 0 |
| 3 | West | 102.557 | 103 | 0 |
| 4 | South | 80.442 | 81 | 0 |
| 5 | East | 108.378 | 4 | 0 |

The metre CSV and SVGs include all corners, both gates, stretches behind D1–D4/D6–D8, J1/J2, the N1 shed, D9 ramp, H1–H4 and G1a/G1b. `plan-boundary-projections.json` cross-references each feature to its nearest boundary edge/span; this is an index into the audit, not an assertion that the building itself closes that span.

## Neighbours

`lot_clearance.js` reserves the lot through existing clearance/gate consumers and tests whole footprint intersections, including thin slivers and long outside edges. Its 0.04 m support margin plus the narrowest 0.26 m inner-face setback preserves 0.30 m clearance. Surveyed campus trees and `lmproc=off` behaviour are retained.

The generic fabric claimant needed a two-line `citygen.js` hook because its previous centre/20%-overlap rule admitted these two footprints. Native inventories at T1 and T3 confirm their removal:

| Fabric ID | Footprint area (m²) | Inside lot (m²) | Inside fraction |
|---|---:|---:|---:|
| 5404 | 399.105 | 32.243 | 8.079% |
| 25983 | 199.423 | 0.0606 | 0.0304% |

The remaining six nearby live city footprints remain. Baseline/final inventories contain no generic tree/prop support inside the reserved lot; no additional tree/prop removal was necessary. All fifteen authored campus tree placements remain. The existing clearance system also drops the retained-cell entry `v6_ndc_tower13` (237 → 236 retained entries). That entry was already tagged `removedByLM` on the base, so it is not a third newly visible building removal. Removing its stale facade input changes the existing canopy fit of five north-edge street trees; one N1 tree also refits after the fabric removal. No tree is added, removed or moved. A separate T1/T3 provenance test restores only those six canopy-fit fields and recovers the complete base tree hash, proving every other 8,480 record unchanged. These instance-parameter changes add no geometry or draw calls. Exact records are in `boundary-neighbour-provenance.json` and `tree-record-diff.json`. Neighbours above the wall top remain visible in the perspective images.

## Geometry and shared totals

| Tier | Base triangles | Final triangles | Delta | Draw calls before → after | Dressing triangles |
|---|---:|---:|---:|---|---:|
| 0 | 8,793 | 9,342 | +549 | 6 → 7 | 106 |
| 1 | 8,847 | 9,396 | +549 | 6 → 7 | 106 |
| 2 | 20,097 | 20,710 | +613 | 6 → 7 | 170 |
| 3 | 23,585 | 24,198 | +613 | 6 → 7 | 170 |

All tiers have zero invalid vertices, bad normals, degenerate triangles, duplicate triangles and vertices outside the lot. The unchanged public street triangles have zero overlap hits. Dressing is below the 300/1,200-triangle limits. The independent preservation fixture proves byte-identical existing building/gate/flag vertex positions, normals, colours and UVs, plus existing colliders and plants, at all four tiers. Perimeter features are the explicit exclusion from that preservation fixture.

The five protected shared-total test files were not edited. Exact deltas are published in `/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED/FENCE_NOTE.txt`. Whole-campus geometry/collision hashes in FLAGGAME necessarily include the changed boundary and need the integrator's combined update as well; the unrelated feature data is independently preserved. Older NQFLAGFIX/NQGATE1FUFU total pins already precede RIDGE1 by 4 triangles on low tiers and 36 on high tiers. Do not use those stale pins as the dispatch base.

## Packaged native GPU and input proof

All accepted captures use local packaged files, ephemeral loopback ports, blocked external requests, `server=off`, fixed seed 73041, native ANGLE Metal, PC qaTier=3 and phone qaTier=1 at 390×844. The reported renderer is `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. GPU commands run through `node tools/qa/gpulock.mjs run -- ...`.

The reconstructed owner views look along both directions of the N1 boundary; no exact owner camera pose was supplied. Each lot corner is also photographed from inside and from the street, by day/night on both tiers. Top views colour the boundary by closure type. The first genuine before/after pair was written at **2026-11-19 14:53:30 UTC**, within 12 minutes of starting; its FENCE_NOTE line and `FIRST_PAIR.jpg` are preserved.

The real-input route is 714.492 m, reaches 388 checkpoints derived from 380 metre-centre targets and follows the nearest accessible inner path around building shells. A 0.1 m grid locates the narrow west lane; straight segments are continuously collision-checked at 0.05 m. Maximum offset behind a building is 16.426 m. There is one initial placement; subsequent positions come only from production joystick input and the unmodified movement loop. Both tiers finish with zero frames outside the lot. Node camera tests add 2,928 perimeter poses with zero obscured-player failures.

Accepted evidence has zero page errors and zero console errors. Earlier multi-tier browser runs which closed before finishing were discarded; completed one-tier runs provide the accepted receipts.

Package command (with per-command worktree selection on this shared host):

```sh
HPW_NO_DEPLOY=1 HPW_WRANGLER=/usr/bin/false node tools/deploy_pages.mjs --project phocang --commit HEAD --dry-run --out E/dist
```

The false Wrangler sentinel returns exit 2 after successful packaging; the log confirms 4,642 files / 1,374.2 MB and prints a non-executed deploy command. No authentication or deployment was performed.

## Evidence

All images/maps are under `/Users/macstudio/hp-world-work/jobs-out/FENCE_SHARED/`:

- `FIRST_PAIR.jpg`; `sheet-T{1,3}-{day,night}-{0..4}.jpg`; `sheet-T{1,3}-top.jpg` (22 final sheets, largest 222,321 bytes; each ≤2 MB).
- `before/after-{inside,street}.svg` and `before/after-{inside,street}-closures.svg`.
- `perimeter-metres.csv`, `perimeter-counts.json`, per-view CPU JSON and per-tier/day/night native `*-pixels.json`.
- `after-T{1,3}-walk.json`, view receipts, top images, `neighbours-removed.json`, `boundary-neighbour-provenance.json`, `native-counts.json`, `plan-boundary-projections.json`.

Source/validation logs, `budgets.json`, test matrices and syntax results are under `/Users/macstudio/hp-world-work/jobs-out/NQFENCE1/`. Private reference photos were only viewed as references; no photo pixels were copied into the game or evidence. Reports are identical at `docs/NQFENCE1_REPORT.md`, `E/NQFENCE1_REPORT.md` and the external job-results path.

## Tests

Final individual-file matrix: **75 files × two modes = 150 runs**. **121 pass**, **16 expected shared-total reds**, **13 base/env reds**, **zero unclassified failures**. All **30/30 required/new runs pass**, and all **10/10 negative base controls fail as intended.**

All five new regression files pass plain and with `--import ./tests/net/register.mjs`, and all five fail against the pinned base in both modes: boundary raster/collision continuity, whole-lot clearance, live neighbour exclusion, exact citygen provenance, and six-tree canopy-fit provenance. The tests self-load the register before repo imports.

The required `hff_nq_camera`, `nqcampus_geometry`, `nqcollide2_proof`, `nqcollide3_certificate`, `nqcollide3_runtime`, `nqcollide6_stairs`, `nqcollide7_natural_stairs`, `nqcollide7_package`, `nqcollide8_edge_slide` and `nqcollide8_paired_proof` all pass both modes on the completed runtime. The camera sweep reports 2,928 probes and zero failures.

Expected shared-total reds are confined to `nqcampus4c_detail`, `nx142_lm_budget`, `lm/nhaken2g_caps`, `nq/flaggame`, `nq/nqflagfix`, `nq/nqgate1fufu`, and the dependent `lm/cifix108_nhaken2g_ledger` / `lm/cifix93_profile_budget` checks. These are the documented geometry/material/collision aggregates; their shared pins and budgets were left for integration. The old NQFLAGFIX/NQGATE1FUFU pins were already stale on base as described above.

The following final-matrix failures reproduce the same assertion/error on pinned base and are classified **base/env**, not deliverable failures:

| Files | Modes | Identical base failure |
|---|---|---|
| `cityx_details` | plain only; preload passes | `window is not defined` |
| `gfx_xb10ardy_street`, `gfx_xb2c_runtime`, `gfx_xb5b8ffu`, `gfx_xb5bpln_injection` | plain only; preload passes | missing `three` loader (runtime kits consequently stay off) |
| `pages/rgclean3b_slice` | both | reviewed sign include count 0 versus 1 |
| `park1_world` | both | unchanged `kit.js` historical pin a19ca5ea… versus b3384002…; NQFENCE1 citygen and canopy provenance now pass |
| `trong1_drum` | both | unchanged atlas paint hash ff94d5b9… versus 12099b24…; drum geometry/stair assertions pass |
| `centralstrip_integration` | both | unchanged updater count 19 versus 18; tree/count/scene-budget assertions pass |

Additional selector-only reds were also replayed on base in both modes: `nx86_mackit_negative_fixture` lacks Linux `prctl`; `v2/nx07_migration_scope` and `v2/nx75_migration_fixture_lifetime` require the Linux `/proc`/subreaper supervisor (NX07 also lacks `@electric-sql/pglite`); `nqo/nqoc_build` references missing `remoteSoleMatrices`; `pages/build_pages` pins a portrait asset at 42,648 bytes while both checkouts have 10,650; `pages/cifix112_registered_school_oracles` inherits the same reviewed-sign-include failure. These base conditions were not edited.

`final-validation.json` contains every final mode/result and the base log used for classification. `final-tests.json`, `rechecks.json`, `extra-base.json`, `supplement.json` and individual logs retain the raw runs, including superseded failures. All 32 changed JavaScript/ESM files pass `node --input-type=module --check < file`; whitespace checks pass with existing CRLF endings preserved.

Task-scoped selector command:

```sh
node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base 32ef7417e4f04e4e05337fb98557b674cb937056 --files-from /Users/macstudio/hp-world-work/jobs-out/NQFENCE1/regression-files.txt --run --concurrency 1
```

```text
TEST_SELECT_INFO base=files changed=39 selected=118/2206 full=no
TEST_SELECT pass=1176 fail=49 files=117 ms=1833164 skip=18
```

The runner enforced a 5,400,000 ms (90 minute) selector timeout, inside a 10,800 second outer command. The selector was scoped to task-named tests and direct references to honour the prohibition on the long default transitive/full suite. The individual-file matrix covers 75 unique files in plain and preloaded modes: 64 initial direct references, eight additional reference/budget files, and the new tree-fit proof plus its two census references. Targeted rechecks use the completed runtime. Its earlier failures superseded by final rechecks remain in the raw logs. `TEST_SELECT_WAIT 3 slot=5/6` was accepted. The selector skipped `tests/fix2fu_watchdog.test.mjs` on Darwin because its Linux /proc watchdog is unsafe on this host; laptop CI owns that rerun. Identical base failures are recorded separately. No selected test was rejected because it exercises browser code. The new regression tests are Node-only; packaged visual/input checks ran headless through gpulock. No full suite ran.

## Test oracles updated

The user's “TEST ORACLES OUTSIDE WRITE_SET” exception permits minimal assertions that pin behaviour explicitly changed by task items 2/3/4. The following preserve each original unrelated assertion and original budget headroom. No protected shared-total file was edited.

| File:line | Before → after | Mandated decision |
|---|---|---|
| tests/nqcampus4b_depth.test.mjs:83 | material buffers 6 → 7 | Item 2: separate inward-face material |
| tests/nqcampus4m_integration.test.mjs:58 | material buffers 6 → 7 | Item 2; paving still reuses its original material |
| tests/nqcampus_fufu.test.mjs:56,59 | label/calls six/6 → seven/7 | Item 2: separate inward-face material |
| tests/nqcampus_geometry.test.mjs:46 | low-tier cap 8,900 → 9,449 | Items 2/4/5: exact +549; original 53-triangle T1 headroom retained |
| tools/qa/nqcampus/probe.mjs:223,245 | low-tier cap 8,900 → 9,449 | Same exact delta; high-tier cap and geometry assertions unchanged |
| tests/nqcampus_access.test.mjs:47 | colliders 23 → 27 | Item 4: four boundary pots, same collision positions on every tier |
| tests/nq/nqgate1.test.mjs:153 | low-tier cap 9,000 → 9,549; calls 6 → 7 | Items 2/4: exact delta; all gate-route assertions unchanged |
| tests/trong1_drum.test.mjs:59 | calls 6 → 7; material set adds nq_boundary_inner | Item 2: separate inward-face material |
| tests/trong1_drum.test.mjs:60,61 | low-tier cap 8,900 → 9,449; T1 increment cap 350 → 899 | Items 2/4: exact +549; drum/rail caps, stair hashes and atlas assertion unchanged |
| tests/centralstrip_integration.test.mjs:18 | outside-strip hashes bda070ad… / 2b691d55… → 91e75675… / a7c22261… | Item 3: the N1 canopy refit; exact six-record base restoration is checked independently, with all count/vegetation/scene caps retained |
| tests/park1_world.test.mjs:11,73 | original citygen hash checked after undoing exactly the two NQFENCE1 lines | Item 3 and hash-pin provenance exception; original immutable hash and all park assertions retained |
| tests/fixtures/SENS1_preservation.json:47 | citygen SHA 744eecfb… → 995d6aa9… | Item 3 and explicit WRITE_SET provenance exception |
| tests/hf1811_repin_provenance.test.mjs:20–24 | add two exact NQFENCE1 undo strings ahead of existing undo | Same provenance exception; approved ancestral hash is unchanged |

`js/citygen.js` was the only newly re-pinned shared source. SHA-256 changed from `744eecfbcb569b1afc3352d43399d5060c1c9aefd382ee66e566e2e9bf4f094c` to `995d6aa9a92bdad72f6738fe3d3e61ace190beb08045fd1ea33195bc7a3cc2b1`. Removing exactly the import and footprint-claim line restores the pinned base bytes. Both `nqfence1_provenance` and the existing `hf1811_repin_provenance` check that provenance; SENS1 passes. This narrow exception follows task item 3 and the explicit hash-pin exception in the WRITE_SET rules.

## Incidental

One registry line at `js/gfx/street_qa/plans.js:116` registers `js/lot_clearance.js` as a static bake input. It is required because the new module exists; no assertion logic or bake implementation was changed. KNOWLEDGE.md was append-only. js/main.js remains exactly 1,798 lines; js/nq/**, CSS, building shells and server/protocol files are unchanged. E evidence is ignored and untracked.

## Commits and remaining work

Eleven runtime/QA commits from a4343c23f through e0fd089e2 contain the completed implementation. e0fd089e2 is the exact runtime used for accepted full GPU walks and screenshots. Commit `07e443202` adds the minimal oracle updates and tree-fit preservation proof; the final documentation commit contains this report. Neither changes the accepted runtime. Full commit subjects and hashes are recorded in /Users/macstudio/hp-world-work/jobs-out/NQFENCE1/commits.txt; final HEAD is recorded alongside the packaged HEAD smoke receipt.

No requested boundary item is left half implemented. Shared aggregate pins/budgets remain for the integrator, as explicitly requested. This job does not ship or deploy; release coordination belongs to the orchestrator. The GPU proof uses native Metal Chrome, not Safari; the task permits either. The owner camera is reconstructed from the N1 context because no exact gameplay pose was attached. Raster validation is finite-resolution, supplemented by collider samples, the full real-input route and camera-pose checks.

STATUS: GO
