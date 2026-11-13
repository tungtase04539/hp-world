LM_BEN_NGHIENG: PASS

# M2L5 — Bến Nghiêng

Base: `b7366279fc067076f41cdee6c7567629ae7ad28f`. Branch: `mac/M2L5`. Native macOS arm64, Node v24.22.2. Evidence: `/Users/macstudio/hp-world-work/jobs-out/M2L5`.

The landing is implemented in two new, unregistered `js/lm` files. No LM_MODULES, LM_OPT_IN, TARGETS or LM_BUDGETS row was added. Production entrypoints, world, registry, worker and service worker do not import it. The release selection adds only those two JS files (1499 → 1501), with no removed paths. This is the inert WAVE2 deliverable, before the M2 hook.

## Site and provenance

`node tools/lm/m2l5_site.mjs > js/lm/ds_ben_nghieng_site.js` regenerates the complete import-free frozen site file; `--check` verifies exact bytes. D9's position [11831,18925] is the Khu 2 beach-centre hint. The nearest coastline sample clearing every groyne centreline by at least 30 m is [11845,18964]. Its normalized seaward axis is [0.9734040465363727,-0.22909509420023574]. Clearances are 231.1373 / 39.2253 / 160.9162 m. Back line = [11806.063838138545,18973.16380376801], 40 m landward. The nearest groyne is on positive local X, so the stele uses side -1.

The design footprint envelope is s=[-10,70], l=[-10,10] (80 × 20 m), enclosing the ramp, jetty, stele and lamps for later dressing suppression. The raw D9 profile crosses +1 m at s=52. Its landward band is fitted to 40 m with scale 40/52; seaward slopes are preserved. Thus profileY(0)=4, profileY(40)=1, profileY(65)=0.19. The builder explicitly uses sea datum y=0 and never samples legacy ground/baseAt. `SOURCES` separates osm_geometry, d9 and design values. Placement is a rule-based proposal, not an owner-surveyed ramp location.

| Part | D9 / task contract | Measured real buffers, every TIER |
|---|---|---|
| Ramp | 6 × 40 m; first part 1:8 | 6.0000 × 40.0000; slope 0.1250 |
| Ramp slab / kerbs | design: .25 slab; .25 × .30 kerbs | end levels 3.75/4.00/4.30 and .90/1.15/1.45 |
| Jetty | 25 × 4 m | 25.0000 × 4.0000 |
| Jetty deck | design: +1.6, slab .35 | +1.6000; underside +1.2500; piles to -1.5000 |
| Plinth | 3 × 3 m; design .45 in two treads | 3.0000 × 3.0000 × .4500 |
| Stele | 1.2 × .3 × 2 m | 1.2000 × .3000 × 2.0000 |
| Walk to parapet | design: at least 2.5 m | 4.5000 m |

Other design choices: side webs close the wall cut against profileY; the slab stays .15 above the fitted beach after the slope meets it. High tiers have ribs every .6 m, chamfered piles/stele, a cap and ladder; low tiers use the painted rib rhythm. The jetty has twelve piles in two rows every 5 m, three steps and four bollards. Two 6 m lamp poles stand at s=-1.5, l=±4. A kit flat-derived night material is registered in facadeMats and reuses the atlas for lamp diffusers and the stele/plinth wash; no Light or animation is created by the builder.

The one original canvas atlas has concrete #A39C8C, algae #4E4A3E selected below world y +.6, granite #4A4A48 and a title region. Vietnamese Be Vietnam Pro 700 is loaded before QA painting. Only the paired game-drawn title BẾN NGHIÊNG and date 13/5/1955 are painted. The literal uppercase pair is verified against NAME.vi.toUpperCase(); it keeps release sign-flow analysis constant. No real inscription, flag, emblem, logo, photo or external texture is used.

## Geometry and gates completed

| TIER | Triangles | LM calls | Atlas | Solids / colliders |
|---|---:|---:|---|---|
| 0 | 908 | 2 | 512 square | 1 / 6 |
| 1 | 908 | 2 | 512 square | 1 / 6 |
| 2 | 1756 | 2 | 1024 square | 1 / 6 |
| 3 | 1844 | 2 | 1024 square | 1 / 6 |

T0/T1 cap 3000; T2/T3 cap 8000; calls cap 3. Every TIER has identical collision, finite data, unit normals, nondegenerate correctly wound triangles, byte-identical repeated buffers, and accepted legacy/converted geometry packets. Importing the module creates zero canvases/geometries. The only solid is the plinth/stele (h=2.45); lamp radii .15, bollard radii .2. Ramp and jetty are not solids.

- A0: all 13 contract checks pass on the pinned base (`requires.json`). CLAUDE.md and relevant KNOWLEDGE coordinate/LMPROC guidance were read.
- A1: seven initial census hits, no landmark registry/count row needed (`census.txt`).
- A2: first regression was red before implementation and again on detached base: `M2L5 ramp NaN,NaN`. Final plain and preload commands each pass 6/6, zero failure/cancellation/skip. The test self-registers first and uses frozen dispatch oracles without requiring Git history. Staged E10/NX225 pass 8/8.
- A3: generator check and own lm_check pass. Every registered module has identical {tris,calls,geometryTris} on base/candidate; totals T3 281874, T1 125141 (`a3_registered_parity.json`).
- A4: 8/8 headless captures, T1/T3 × promenade/beach/stele/night, Apple M5 Ultra via ANGLE Metal and gpulock; all errors=[], all fontReady=true. Luma standard deviation 13.222–56.599. LM calls are 2; the independent profile/sea context adds 2. All final PNGs were inspected: intact diacritics/readable title, olive water, closed ramp sides, no floating parts or z-fighting. This is self-review, not owner approval. Initial reviewed PNGs are retained in initial_review/.
- A5: selector completed all 418/1674 selected files, full=false. Exact output: `TEST_SELECT pass=4186 fail=30 files=418 ms=3042094 skip=16`. Raw exit is 1: 29 failures reproduce on pinned BASE (base/env); one unrelated temporary Git-copy ENOENT in tests/ai/ds_safety.test.mjs passes 9/9 on both candidate and BASE isolated reruns without changes. All 30 are evidenced in a5_base_validation.json; no unresolved deliverable failure. Existing selected browser tests ran headless. The prescribed nine-file regression has 98 passes and 3 identical BASE failures. check_i18n_js --ci exits 0 with 0 new findings (9071 inherited); brand grep has 0 hits. Two 2400-second selector attempts timed out; the same unchanged selector/set completed under a 3600-second deadline. No full suite was run. Existing skips belong to selected tests; the new test has zero skips.
- A6: 10 changed paths are exactly WRITE_SET plus the three documented Incidental files. All Provides match, Pages selection differs only by the two new js/lm files, and source hashes remain equal to feature_freeze.json. The detached BASE worktree is removed after comparison. Final commit identity is recorded separately in COMMIT.txt because a report cannot include its own commit hash.

Source hashes:

- `docs/v2/design/D9/SPEC.md`: `89e90d4ec1512001148f4b5af83e3d2be9e6150d67266ae66371762828bf3d9a`
- `docs/v2/design/D9/data/landmarks.json`: `223eb3aaffc2a22166348af7a6de7948b0bf2ae0cefa7d89e38ed26f590f65a0`
- `docs/v2/design/D9/data/coast.json`: `23dbd2df71d7bc00d552d1cb19204ffe93f78a151a874a57d6e8eedce8a10ced`
- `js/lm/ds_ben_nghieng.js`: `f5619d267c8f8f97bf26685798836b38c5d4ae3808c80e7c118adb334d4bf405`
- `js/lm/ds_ben_nghieng_site.js`: `825735978c547b2112fb712071e5a316299e124beeb7f74e09a8ddc0e568fd75`

## Selected failure comparison

| Selected file | Result | Evidence |
|---|---|---|
| `server/test/i1a_economy.test.js` | 1 base/env | a5_i1a_economy_base.tap |
| `server/test/i1e_internal.test.js` | 1 base/env | a5_server_early_base.tap |
| `server/test/nx140_gateway_seq_fuzz.test.js` | 3 base/env | a5_nx140_base.tap |
| `tests/ai/ds_safety.test.mjs` | 1 transient-resolved | a5_ds_safety_final.tap + a5_ds_safety_base.tap (9/9 each) |
| `tests/cityx_traffic_data.test.mjs` | 2 base/env | a5_root_failures_base.tap |
| `tests/fix2fu_watchdog.test.mjs` | 3 base/env | a5_fix2fu_base.tap |
| `tests/nx78_cityx_fixture_isolation.test.mjs` | 1 base/env | a5_root_failures_base.tap |
| `tests/nx86_mackit_negative_fixture.test.mjs` | 4 base/env | a5_root_failures_base.tap |
| `tests/pages/build_pages.test.mjs` | 2 base/env | a5_regression_base.tap |
| `tests/pages/glb_parts.test.mjs` | 1 base/env | a5_pages_failures_base.tap |
| `tests/pages/nx83_release_fixture_lifetime.test.mjs` | 3 base/env | a5_pages_failures_base.tap |
| `tests/ui3_fonts.test.mjs` | 1 base/env | a5_regression_base.tap |
| `tests/v2/i1e_activation.test.mjs` | 1 base/env | a5_i1e_base.tap |
| `tests/v2/nx07_migration_scope.test.mjs` | 2 base/env | a5_v2_failures_base_plain.tap |
| `tests/v2/nx75_migration_fixture_lifetime.test.mjs` | 4 base/env | a5_v2_failures_base_plain.tap |

Path/PID/timing normalization is recorded per case in a5_base_validation.json; assertion semantics and failure payloads are compared. The AI fixture transient is explicitly not counted as base/env. Preserved selector logs retain the original failure and all 16 selected skips.

## Incidental

`tools/lm_check.mjs`: exactly two changed lines accept a module-owned target object and fallback budget. Registered module outputs match BASE (A3). `tools/pages_manifest.json`: one global signTextAllowed string, BẾN NGHIÊNG, added only after the release gate failed solely on that OQ7 title (`a2_title_gate.tap`). No scoped allowance, sign baseline, text checker or builder infrastructure was changed. `tests/pages/rel2_release_blockers.test.mjs`: two snapshot literals only (restored count 389→390 and SHA-256), because the one approved title extends the global sign list. All legacy bytes/order are independently verified as the unchanged prefix (`a5_rel2_incidental.json`); assertion logic is unchanged. Its targeted rerun passes 18/18 (`a5_rel2_final.tap`). These two incidental fixture lines are within the host census/snapshot allowance.

## M2 registration note

1. Add TARGETS/LM_MODULES registration only under ?doson=1; preserve default-off behavior and update the pre-hook inertness oracles with that integration.
2. Suppress the legacy findShore pier, umbrellas and world.dosonSign; move the game sign to returned signAt.
3. M2d lamps/parapet must skip the footprint and parapetGap, and reuse lampAt to avoid duplicate dressing.
4. M2a must fit the ground to profileY at sea datum, including the seawall opening. Use the returned ramp/jetty polygons, stele yaw and boatSpot (6 m beyond the head); never use the legacy MASK here.

## M2L5 (2026-11-13)

Normalize the sampled seaward normal before applying the measured width, and fit only the landward profile band. A ramp through the parapet needs both the returned gap and a side closure to the beach. Keep the night surface compatible with worker material serialization. Freeze base source/list oracles in the Node test so shallow clones do not become a test dependency; self-load register.mjs as the first statement.

STATUS: GO
