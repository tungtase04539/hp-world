# LTSTADEXTG2 — Lạch Tray exterior remaining photo-match and test items

**NO-GO for A5 photo acceptance.** The visible V1 sign gate and scoped physical corridor pass. Modelling improvements and the permitted T1 contact waiver are committed. All 20 photo totals remain below 16/20, and only 2/20 view/tier pairs have four visible ties within 5% diagonal.

Pinned BASE: `cbf39e900582c63458ea491374e6159381e5a371`. Branch: `mac/LTSTADEXTG2`. Worktree: `/Users/macstudio/hp-world-work/macq/wt/LTSTADEXTG2`. Evidence **E**: `/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2`. The stale local noibo ref was not used. All four file-content preconditions held at dispatch. CLAUDE.md, relevant KNOWLEDGE entries and the supplied PHOTOREF README were read. The ten owner-supplied aiclean photos were private MAC_ATTACH references; the README notes that small edited details can differ from originals, so dimensions/colours remain estimates.

## Required items

| Item | Result | Delivered result and remaining limitation |
|---|---|---|
| 1. A5 photo match and four visible ties in every view | **FAIL** | Facade/soffit, upper fascia, dugout seats, lobby door and portal detail improved; final A5 totals are 6–12/20. Only V1 meets the four-visible-tie gate at each tier. |
| 2. Walkability | **PASS for the permitted route-clear corridor alternative; absolute entry FAIL** | Both tiers have a physically clear portico, continuous authored floor and 0.673432 m minimum extra clearance. Retained parked-car entry obstructions reproduce on BASE. Suppression census and 3/10 fixtures are unchanged. |
| 3. T1 contact | **PASS for the expressly permitted documented waiver; absolute contact FAIL** | Independent BASE/final sweeps retain exactly 2,352 T1 misses, signature a106aa14. T3 has zero misses. Raw tris stay exactly 3,577/14,899 and all protected descriptors remain identical. |
| 4. Visible V1 sign test | **PASS** | Frozen V1 visible ink: T1 375/430 (87.21%); T3 333/396 (84.09%); four strict visible ties per tier. Real foreground-blocker and erased-glyph-mask controls fail. |
| 5. Protected KNOWLEDGE lesson | **PASS** | KNOWLEDGE.md is byte-identical to pinned BASE. No out-of-scope oracle, registry, index, world, NX142 or kit change. |

## Commits and scope

The ordered checkpoints were committed as requested: `44b38a96d` V1 visibility/cameras; `521e255c3` photo modelling; `5ec3188e9` corridor; `4199c2401` T1 waiver. Follow-up checks are `c070333ce` strict tie visibility, `3bcfdf5c7` grounded guard posts and `2d3e33855` minimum visible-ink pixels; `0dd6bddca` fixes witnesses through transparent draws.

Production changes are confined to `js/lm/lachtray_exterior.js` and `js/lm/lachtray_materials.js`. The remaining owned changes are the existing LTSTADEXT survey, geometry/integration tests, QA audit/runner, new QA visibility helper and this report. No GLB or photo texture is committed. No push, deploy, release, restart, install, fetch, sudo, credentials or child agents were used.

## Cameras, native frames and visible correspondences

All ten G2 poses were frozen at **2026-11-14T22:46:02.476Z**, before this job's production edits. At freeze, all three production source hashes equal pinned BASE. The immutable camera JSON SHA-256 is `16318594c9f082cc4aef9b648b7d8d6d4f6dbc6cb10a90286adf584f3ea947e9`. Historical predecessor calibration remains in the fixture. V6 now stands on an actual W aisle tread at deck +1.65 m. This establishes this job's chronology; it does not rewrite the predecessor's post-render V6 change.

V1 uses the explicitly allowed re-derived curb pose, without a vegetation/suppression change. It is oblique and remains a poor photo composition. On the inherited BASE camera, the new visibility regression fails on actual sign occlusion (119/566 T1 ink pixels, 21.02%). The same new G2 camera also passes on BASE geometry: this is a camera correction, not a claimed geometry-only sign fix. The separate corridor regression fails on actual BASE geometry at both tiers.

The canonical `colour-base-T1/T3` and `colour-final-T1/T3` captures contain 40 real-GPU screenshots. [review-integrity.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/review-integrity.json) proves exact BASE/final camera matrices, poses, FOV, source hashes at capture start/end and current source equality. Every renderer is `ANGLE Metal Renderer: Apple M5 Ultra` through the shared gpulock. Earlier exploratory capture folders are superseded.

Exactly four comparison sheets are supplied. Each shows the private owner reference, pinned BASE at the frozen G2 camera, and final at that same camera. Markers show the surveyed tie positions; green means the strict visibility/error gate passes. The V1 BASE cell includes the inherited-camera inset. Headless Chrome only composed existing PNGs into sheets; it did not render the 3D evidence.

- [T1, V1–V5](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/comparison-T1-V1-5.png)
- [T1, V6–V10](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/comparison-T1-V6-10.png)
- [T3, V1–V5](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/comparison-T3-V1-5.png)
- [T3, V6–V10](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/comparison-T3-V6-10.png)

Tie visibility uses a 0.12 m witness at the surveyed feature surface, rendered in two colours through the actual opaque and transparent draw passes. Counted pixels must show ≥128 red/green contribution in both colour directions, and at least 50% of the projected witness plus four pixels must survive at 1600×1200. Materials keep their production depth-write and alpha state. Only visible witnesses with error ≤5% diagonal count. The final rows below report each tier separately; the full coordinates, photo coordinates, projections, errors and pixel counts are retained in `cameras.json` and [visible-ties.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/visible-ties.json).

| View | T1 BASE→final visible / surveyed | T3 BASE→final visible / surveyed | Largest counted final error T1 /T3 | Four-tie result T1 /T3 |
|---|---|---|---|---|
| V1 | 4→4/13 | 4→4/13 | 4.5210% / 4.5210% | PASS / PASS |
| V2 | 2→2/5 | 2→2/5 | 3.9967% / 3.9967% | FAIL / FAIL |
| V3 | 1→1/5 | 1→1/5 | 3.4541% / 3.4541% | FAIL / FAIL |
| V4 | 1→1/4 | 1→1/4 | 2.4463% / 2.4463% | FAIL / FAIL |
| V5 | 0→0/4 | 0→0/4 | — / — | FAIL / FAIL |
| V6 | 0→0/5 | 0→0/5 | — / — | FAIL / FAIL |
| V7 | 3→3/4 | 3→3/4 | 0.5437% / 0.5437% | FAIL / FAIL |
| V8 | 0→0/5 | 0→0/5 | — / — | FAIL / FAIL |
| V9 | 2→3/4 | 2→2/4 | 4.0894% / 4.0894% | FAIL / FAIL |
| V10 | 0→0/4 | 0→0/4 | — / — | FAIL / FAIL |

The earlier freeze document contains the original looser witness evaluation. The camera bytes remain immutable; final counts above were recomputed with the stricter 50%/four-pixel rule and actual colour contribution through transparent surfaces. The old depth-only count incorrectly admitted V7/V9 witnesses hidden by non-depth-writing materials; those passes are withdrawn. The non-depth-writing opaque blocker leaves four false-positive ties with the prior helper and zero with the final helper (`colour-vs-depth-negative.json`). No hidden projection is counted as a successful correspondence.

## A5 scores and remaining geometry gaps

Scores are candid internal visual review, not owner acceptance. Layout/scale/colour/silhouette are each /5; acceptance requires ≥16/20 and every axis ≥3. BASE is rescored at the same G2 poses as final, so these are not directly comparable with the predecessor's differently framed scores. [photo-scores.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/photo-scores.json) retains all values.

| View | Tier | BASE L/S/C/H | Final L/S/C/H | Total B→F | Visible ties B→F | A5 |
|---|---|---|---|---|---|---|
| V1 | T1 | 1/2/2/1 | 1/2/2/1 | 6→6 | 4→4/13 | FAIL |
| V2 | T1 | 1/2/3/1 | 1/2/3/1 | 7→7 | 2→2/5 | FAIL |
| V3 | T1 | 2/2/3/2 | 2/2/3/3 | 9→10 | 1→1/5 | FAIL |
| V4 | T1 | 3/2/3/2 | 3/2/3/2 | 10→10 | 1→1/4 | FAIL |
| V5 | T1 | 3/2/3/3 | 3/3/3/3 | 11→12 | 0→0/4 | FAIL |
| V6 | T1 | 2/3/3/2 | 2/3/3/2 | 10→10 | 0→0/5 | FAIL |
| V7 | T1 | 3/3/3/2 | 3/3/3/3 | 11→12 | 3→3/4 | FAIL |
| V8 | T1 | 2/2/2/1 | 2/2/2/1 | 7→7 | 0→0/5 | FAIL |
| V9 | T1 | 2/2/3/1 | 3/2/3/2 | 8→10 | 2→3/4 | FAIL |
| V10 | T1 | 2/2/3/2 | 2/2/3/2 | 9→9 | 0→0/4 | FAIL |
| V1 | T3 | 1/2/2/1 | 1/2/2/1 | 6→6 | 4→4/13 | FAIL |
| V2 | T3 | 1/2/3/1 | 1/2/3/1 | 7→7 | 2→2/5 | FAIL |
| V3 | T3 | 2/2/4/3 | 2/2/4/3 | 11→11 | 1→1/5 | FAIL |
| V4 | T3 | 3/2/3/3 | 3/2/3/3 | 11→11 | 1→1/4 | FAIL |
| V5 | T3 | 3/2/3/3 | 3/3/3/3 | 11→12 | 0→0/4 | FAIL |
| V6 | T3 | 2/3/3/2 | 2/3/3/2 | 10→10 | 0→0/5 | FAIL |
| V7 | T3 | 3/3/3/2 | 3/3/3/3 | 11→12 | 3→3/4 | FAIL |
| V8 | T3 | 2/2/2/1 | 2/2/2/1 | 7→7 | 0→0/5 | FAIL |
| V9 | T3 | 2/2/3/1 | 3/2/3/2 | 8→10 | 2→2/4 | FAIL |
| V10 | T3 | 2/2/3/2 | 2/2/3/2 | 9→9 | 0→0/4 | FAIL |

- **V1:** sign visibility and four visible ties pass, but the oblique street view does not match the frontal owner photo.
- **V2:** retained neighbouring frontage dominates the foreground; plaza width, billboard/lamp composition and facade scale remain wrong.
- **V3:** the facade/portico assembly moves 2.4 m outward, clear of the frozen W solid-below footprint. Hidden V-leg faces fund a six-point T3 curved return and two-segment T1 soffit; upper fascia gains mass. Broad curved soffit, upper bays, spacing and the retained foreground building still prevent a match.
- **V4:** the net is in the foreground after pre-model calibration and remains the last transparent draw. Court/foreground width, soffit shape and neighbouring mass still differ.
- **V5:** the shifted assembly improves portico depth and floor placement, but opening proportions and foreground frame still differ; no tie meets the complete visibility/error gate.
- **V6:** current-job camera chronology and real tread eye height pass. The thin side guard has posts touching actual treads and causes zero seat-body clips. The photographed concrete landing/parapet is still absent; the full landing remains FAIL.
- **V7:** both shelters now have ten individual bucket-seat backs with original procedural headrest cutouts; T3 also has individual pans. Only three visible ties pass the point gate, so the four-tie view gate fails. Roof/rib, shelter and stand silhouettes remain simplified.
- **V8:** the re-frozen pose places the gate on the intended screen side, but retained trees/cars still hide it; zero visible ties. Composition remains FAIL.
- **V9:** a pale framed lobby door is visible at both tiers and the corridor-crossing T3 return wall is removed from the route. Door scale, framing, opening and stair composition still differ and the visible ties remain only three at T1 /two at T3.
- **V10:** a shallow portal ceiling/side/end recess is present. Roof, support and central portal silhouette remain unlike the reference; zero visible ties.

No post-model camera adjustment was used to improve these scores. No absolute all-view photo pass is inferred from the geometry or numeric projection tests.

## Scoped walkability and retained route failures

The new Node regression slices actual exterior triangles throughout a 1.65 m standing envelope, samples the route every 0.25 m, requires a 0.35 m body radius plus 0.45 m clearance, and checks actual authored floor coverage. It found an old T3 lobby side wall crossing the route even though the polygon-only query was clear; that wall now starts at inward 85.9, behind the inner portico edge.

At local `(188,84.7) → (176,84.7)`, both tiers cover all 50 samples with the authored 2.02 m floor and have **0.673432355 m minimum extra clearance**. Deleting real floor indices or inserting a real mesh wall with no collider both fail the new gate. The current regression run against actual pinned BASE fails both tiers, with 37 missing authored-floor samples and the old T3 wall; see `colour-corridor-base.tap`.

The independent live-world collision resolver reports 0 body /0 clearance pushes for the portico segment at both tiers. It also reports 0/0 on BASE, showing why collider-only parity missed the authored-floor/wall defects. The retained entry `(188,6) → plaza → portico` still has 3 body /6 clearance pushes at both tiers, equal to BASE, with maximum pushes 0.214336/0.664416 m at retained parked-car circles. An alternate attempted entry also fails (7/12) and is retained as a failed attempt. These obstacles are outside the allowed exterior-only repair.

The predecessor's absolute 39 body /55 clearance aggregate is historical: its full original route manifest was not present, so this report does not claim that whole aggregate was rerun. The permitted route-clear corridor alternative is demonstrated, while absolute retained entry remains FAIL. Raw evidence: `corridor-geometry-T1.json`, `corridor-geometry-T3.json`, `corridor-world.json` and `corridor-world.log`.

## T1 contact waiver and frozen contracts

The task expressly allows a justified waiver. Independent BASE/final sweeps each visit all **14,244 slots, 28,488 foot points and 28,488 standing/seated envelopes per tier**. Both give exactly **2,352 T1 triangle-coverage misses, signature a106aa14**, zero descriptor/deck height error and zero exterior body clips. T3 has zero misses, signature 811c9dc5. Raw T1 evidence retains `pass:false`.

The misses are inherited NW/SE curved terrace chord coverage, away from this exterior work. A proper repair belongs to coordinated terrace tessellation: adding floor patches would consume the locked triangle ledger and change the bowl surface; moving seat/deck descriptors would violate the frozen contract. This job records the permitted waiver and preserves the raw failure. It does not certify absolute T1 foot contact.

[preservation.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/preservation.json) verifies byte equality of kit, registry, index, world, stadium source, stand zones, lm checker, both NX142 tests, KNOWLEDGE and the existing 3/10 fixtures. Actual terrace/seat/zone/camera-slab descriptors and suppression are identical to BASE. The task terrace pin remains `210745fd2d03ddf66e0649936ba91be5a87a1dd042168c7c6608f68f150bc03b`; the combined rounded descriptor pin remains `cac37d24e4554c3651de1ac60df20d586a94b37a75c6c10c308cb8a7b45c9f99`.

The raw ledger is exactly **3,577 T1 /14,899 T3 triangles**, five material/mesh buckets, 12 polygon solids and independently measured margin **81**. No invalid vertex/normal, degenerate triangle, out-of-footprint addition, new circular collider or exterior body intersection is accepted. Raw contact evidence is `base-contact/foot-seats-T*.json` and `foot-seats-T*.json`.

## Verification

- `LTSTADEXT_EVIDENCE=E timeout 900 node --test tests/ltstadext*.test.mjs`: **27/27 pass**; `colour-owned-plain.tap`.
- Same command with `--import ./tests/net/register.mjs`: **27/27 pass**; `colour-owned-preload.tap`. Both test files self-load register first and dynamically import repo modules afterward.
- Final owned runs above include the colour-witness implementation and the non-depth-writing blocker assertion. Earlier minimum-ink gate checks and the depth-only witness captures are superseded for visibility counts.
- The selector's root-test phase preceded the final QA-only colour-witness correction. Both complete owned test files were rerun plain and preloaded after that correction (27/27 each); no production source or dependency changed after the selector's root phase.
- Native final `--raster --gpu` and `--worker --gpu` pass on Apple Metal: `delivery-raster-native.json` and `delivery-worker-native.json`. Both tiers have five actual draws and the exact raw ledger. Net draws last; cold/warm real worker and IndexedDB publication match, with the original three objects/ten colliders removed. The default functional audit uses SwiftShader and is not cited as GPU evidence.
- Stadium T1/T3 and all-landmark BASE/final `lm_check` runs pass: `lm-T1.json`, `lm-T3.json`, `lm-all-base.json`, `lm-all-final.json`. The checker and `svd_lachtray:81` stay unchanged.
- V1 controls use an actual foreground plane and an erased glyph mask; the checker restores material maps, renderer state and its temporary texture resources. The live worker atlas digest is unchanged. A blank/covered nameplate cannot pass on panel ratio alone.
- `review-integrity.json`, `delivery-validation.json` and `preservation.json` pass. No performance/FPS acceptance claim is made in this job.

Full-world captures return exit 1 because local assets are missing. All console errors are 404 resource/retry errors; all HTTP errors are 404s, and every failed requested path is absent in both source trees. There are zero non-resource page errors. Counts vary with asynchronous retries; this is recorded as base/env, not an error-free world gate.

| Capture | Tier | Console resource errors | HTTP 404s |
|---|---|---:|---:|
| base | T1 | 13 | 18 |
| final | T1 | 15 | 20 |
| base | T3 | 15 | 20 |
| final | T3 | 15 | 20 |

## Required regression selector

The pinned-base JSON plan requested FULL because the LTSTADEXT survey fixture has 68 readers. The task forbids a full suite. The supplied selector's exported graph/reach/name rules were applied per changed file, then unioned with the named landmark/release regressions. 471 explicit files form the fallback manifest; selector expansion chooses 504/1837 files (full=no). The manifest covers all nine changed paths. See `selection.mjs`, `per-file-test-selection.json` and `selector-files.txt`.

After the selected run exited and cleaned its reporters, fresh pinned-base and fallback JSON plans confirmed all nine final changed paths, the same FULL reason, a byte-identical 471-file explicit manifest and exactly the same 504-file expansion. These were plan-only commands. [selector-coverage-final.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/selector-coverage-final.json) records the comparison; `test-select-final-plan.json` and `test-select-final-fallback-plan.json` retain both plans.

`SELECTOR_FULL_SKIPPED`: shared survey fixture exceeds reader threshold; full suite forbidden by task. Ran per-file selections plus named regressions instead. Laptop noibo CI owns the full merge suite.

The actual run is:

`timeout 9000 node /Users/macstudio/hp-world-work/box-attach/primer/test_select.mjs --base cbf39e900582c63458ea491374e6159381e5a371 --files-from E/selector-files.txt --run --test-timeout 1200000`

It reported `TEST_SELECT_WAIT 1 slot=1/6` and then ran selected tests, including existing headless browser tests. No full suite was executed.

`TEST_SELECT pass=4918 fail=29 files=504 ms=5299472 skip=27`

The run exited 1. Its 29 failures are classified below; the 27 skips are retained in the selector summary. No `TEST_SELECT_DARWIN_SKIP` line was emitted by this run. [selector-outcome.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/selector-outcome.json) maps every final failed file to its controls and verifies 26 unchanged test/helper/checker files against pinned BASE.

Final selector failed files:

- `server/test/i1a_economy.test.js`
- `server/test/i1e_internal.test.js`
- `server/test/nx140_gateway_seq_fuzz.test.js`
- `tests/a10_lm_night.test.mjs`
- `tests/lm/nhaken2g_caps.test.mjs`
- `tests/net/nx77_traffic_fixture_isolation.test.mjs`
- `tests/nx20_hermetic_inputs.test.mjs`
- `tests/nx86_mackit_negative_fixture.test.mjs`
- `tests/pages/build_pages.test.mjs`
- `tests/pages/glb_parts.test.mjs`
- `tests/pages/rgclean3c_slice.test.mjs`
- `tests/pages/rgclean3d_slice.test.mjs`
- `tests/pages/rgclean3g_slice.test.mjs`
- `tests/v2/i1e_activation.test.mjs`
- `tests/v2/nx07_migration_scope.test.mjs`
- `tests/v2/nx75_migration_fixture_lifetime.test.mjs`

BASE controls (no unrelated assertion repair; unchanged test/helper bytes are also verified in `selector-base-parity.json`):

| Selected failure | Pinned-BASE control and classification |
|---|---|
| a10_lm_night exact spire/roseWindow hashes | Identical unrounded arm64 geometry hashes fail on BASE; `base-a10.tap`; **base/env**. |
| nx20_hermetic_inputs / g5b | Identical transform last-bit differences (e.g. −0.7253087079993067 vs −0.7253087079993069) on BASE; **base/env**. The final Git-aware BASE run has 24 pass /2 fail out of 26 (the g5b child and its parent only), `base-nx20-git-aware.tap`. The retained initial archive-only control additionally failed a Git-census assertion; local object alternates and pinned HEAD remove that control artefact, with a clean tracked-file diff. No fetch or code change was made. |
| nx86_mackit_negative_fixture, four cases | Identical missing Linux prctl symbol on BASE; same BASE control log; **base/env**. |
| NX188 native process evidence | Candidate selected run sampled only one owned process despite IPC reporting three. BASE isolated repeats pass four times then fail identically on repeat five; final isolated repeat passes. Retain all outcomes in `nx188-controls.json`, `base-nx188-1..5.tap`, `final-nx188-1.tap` and earlier full-file controls. Existing KNOWLEDGE documents this Darwin ps-sampling flake; **base/env**. |
| I1e detached-grandchild timeout | BASE reproduces ENOENT scandir /proc and the held-open file runner; `base-i1e.tap`; **base/env**. The bounded BASE control reaches its 120 s outer timeout. The candidate file stayed open beyond its stated 1,200 s limit; only its verified owned subtree was bounded, allowing the remaining selection to continue. `selector-owned-bound.json` records every PID, parent chain and worktree cwd, and `selector-owned-bound-cleanup.json` verifies all four stopped processes are gone. No unrelated process was signalled. |
| NX07 migration scope, two cases | Both selected target cases fail identically on BASE with NX75 supervisor requires Linux /proc + prctl; `base-nx07-nx75.tap`; **base/env**. |
| NX75 lifetime, four cases | The same startup-hold, G7 startup, acquisition/fault and detached-owner assertions fail on BASE. The final paired BASE control has 3 pass /6 fail across NX07/NX75, with identical preinstalled server dependencies; `base-nx07-nx75.tap`; **base/env**. |
| Pages build/deploy guard and GLB-parts, three cases | The same current-source UiText diagnostics fail the two build/deploy-guard cases and the GLB-parts build case on BASE. The deploy-guard case uses stubbed dry-run/auth refusal, with no real authentication or deployment. `base-pages-controls.tap` reproduces all three; **base/oracle**. No protected text checker or unrelated source was edited. |
| RGCLEAN3c/d/g, four cases | BASE reproduces the same residual-multiset assertions (28 versus 36) and stale historical CIFIX93 baseline-path assertion. Combined with the three pages cases, the BASE control has 60 pass /7 fail out of 67; `base-pages-controls.tap`; **base/oracle**. |
| NHAKEN2G caps, two cases | BASE reproduces the exact ledger values 296,978 versus 298,930 at T3 and 128,834 versus 129,970 at T1; `base-nhaken2g.tap`; **base/oracle**. SVD raw triangle counts remain unchanged. |
| Server I1a durable reopen | BASE reproduces ENOENT mkdtemp `/work/i1a-restart-XXXXXX`; `base-i1a.tap`; **base/env**. No host `/work` directory was created. |
| Server I1e startup-timeout cleanup | BASE reproduces ENOENT opening Linux `/proc/self/task/<pid>/children` before startup; `base-i1e-server.tap`; **base/env**. |
| Server NX140 gateway sequence fuzz, three cases | BASE reproduces both failed minimized-replay verifications and the clean-run `child-rss-ceiling` / `resource-baseline` failure. `base-nx140.tap` and the repeat with raw evidence confined to E, `base-nx140-evidence.tap`; **base/env**. No gateway/test/memory-cap source was changed. |

All 29 failures across 16 failed files have matching pinned-BASE controls; [selector-control-map.json](/Users/macstudio/hp-world-work/jobs-out/LTSTADEXTG2/selector-control-map.json). The delivery NO-GO is caused by A5/visible-photo correspondences, not an inherited Mac environment failure.

## Test oracles updated

None outside WRITE_SET. Existing owned LTSTADEXT tests gain visibility and physical-corridor assertions; protected 3/10 fixtures and the KNOWLEDGE test-oracle lesson remain unchanged.

## Incidental

None. No census/registry/count/snapshot fixture outside WRITE_SET was edited.

## Handoff

V1 visibility, scoped corridor, exact budgets/descriptors, native publication and the documented T1 waiver are delivered. A5 still needs all-view visible feature correspondences and major facade/foreground/landing/roof silhouette work. Absolute retained street entry and T1 contact remain disclosed failures. Those results are not overridden by passing technical tests.

STATUS: NO-GO: A5 photo match and four visible ties in every view remain unmet
