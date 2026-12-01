# SC03 schools2011 geometry, tier LOD and facade atlas

Delivered typed campus geometry, one procedural facade atlas, tier budgets and merged materials. The owned suite passes 24/24 in both plain and preloaded Node, with zero failures/skips. CPU SwiftShader WebGL2 compiles and renders T3 and T0 without shader or console errors. Selected regression coverage is complete for 366 files with full=false; all 32 failed assertions match the pinned base.

Pinned base and starting HEAD: `bcfc73bb71fc83e4126dd3aafa8943546865122d`. Branch: `mac/SC03`. SC02 merge ancestry: `150e598894936dfb347c547a1791e80a8e523d62`. E: `/Users/macstudio/hp-world-work/jobs-out/SC03`. The delivery SHA is recorded in E/commit.json after committing this report. No comparison uses the local noibo ref.

## API and ownership

- `texBudget(tier)` validates an integer 0..3 and returns the single facade canvas descriptor, RGBA bytes including the specified 4/3 mip allowance, and MiB. `createSchoolAtlas({tier,createCanvas,createTexture})` allocates exactly that canvas and texture, exposes normalized cell origins and cellPx, and disposes the texture once. T3/T2 use 1024x1024 with 256 px cells; T1 uses 512x512 with 128 px cells; T0 uses a day-only 512x256 atlas with 128 px cells. Five level pairs, LC's shared THPT cells, yard and white fit the layouts. Night corridor panes are deterministic, exactly 3/10 lit in each level cell. Every wall, trim, fence and roof color is available in SC02 styles; no missing-field color fallback was used. Yard/window shades derive from those integers.
- `STREAM` and `SCHOOL_BUDGET` freeze the table and each row. Budget row fields are massingTris, massingCalls, detailTris, detailCalls and atlasMiB. Geometry APIs default to device TIER and accept explicit validated tiers and an injected planFn.
- `buildMassing(schools,{tier,planFn})` returns typed facade and optional roof geometry, actual tris/calls and perSchool rows with world-coordinate min/max bbox. Facades also carry color so T0 can route vertex-colored roofs through the white atlas cell in one call. Walls use 3.8 m bays and SC02's 3.3/3.6 m storeys. T2/T3 hip/gable roofs require near rectangles; other roofs are flat, with parapets from T1.
- `buildDetail(school,{tier,planFn})` returns far/near dictionaries. T3/T2 expose solid, ground and foliage; T1/T0 expose solid. Empty geometry remains a typed empty packet. tris counts far plus near; trisNear is the included near subset. Synth 2 contains the gate alone. Plan fence.post controls posts; zero produces a solid strip. An additional geometric cut protects the gate opening even for an injected unsplit fence.
- `mergeDetail(details,{tier,includeNear=true})` preallocates typed arrays, rebases indices and omits empty material classes; indices promote to Uint32 beyond 65535 vertices. `toMeshes` accepts a massing packet or the merged class dictionary. Each mesh uses one material with no groups and a first-match landmarks name: lmp_school_massing, lmp_school_roof or lmp_school_detail_&lt;class&gt;.
- `createSchoolMaterials({tier,atlas})` returns the Lambert facade, optional vertex-color roof, and detail materials. Ground uses the yard cell and polygon offset; low tiers share one solid material. The facade patch uses tile origins, pre-wrap gradients, fract, an inset clamped by footprint and textureGrad. Gradient limiting prevents coarse cross-cell mip reads. Its program cache key is constant. `setSchoolNight(materials,on)` changes the existing uniform value alone; T0 stays day-only. Callers own mesh/material disposal and the atlas exposes its own idempotent dispose.

No world hook, worker import, LM registry row, sign, cloth, decor, streaming or collider implementation was added.

## Planner fields and degradation

Used plan fields: blocks.ring/h/roof(kind,color,pitch), gate.x/z/th/w/h/kind, fence.a/b/h/post, yard.ring/holes and trees.x/z/r. School id/lv/synth/seed and style storeyH/wall/trim/roof/fence colors supply metadata and appearance. SC02 validates floor heights and the school schema before geometry. No additional planner/style field was needed; SC02 files remain byte-identical to base.

Massing first simplifies with at most 0.2 m error against every original vertex in a removed span. When needed it removes pitched roofs/parapets, then caps ring vertices by removing convex ears inside the previous footprint. If even minimum triangle prisms exceed the city cap, blocks are admitted in school rounds and omitted rows retain tris=0/bbox=null. This finite-cap fallback is exercised with 5000 schools; all 60 translated campuses retain their normal massing. A single school's minimum block cost exceeding the city cap throws RangeError. A separate 1300-school curved-ring case exercises flat-roof and vertex-count degradation while retaining every school.

Detail retries remove pickets, widen post spacing, reduce trees/benches, and finally use far strips and omit pieces that cannot fit. The gate is reserved first. Each retry stops allocating when its triangle budget is exhausted. Holes remain cut from the yard. Near-only features disappear through includeNear=false without changing far geometry.

## Budgets and data

Data source: `tests/schools/fixtures/sc02/schools.json:schools`, N=9; the broken fixture rows are never used. SC01 data and SC01/SC04 tests are absent on the pinned base, so the specified SC02 fallback is used. The stress input has 60 translated copies on a 400 m grid. E/budget.json includes exact per-level max/p50, every school, recorded canvas dimensions, G2 vertices and three T3 merge samples.

| Tier | City tris/cap; calls | City N=60 tris | Detail max/cap | G2 tris; calls | Atlas MiB/cap | Ledger calls/cap; MiB/cap |
|---|---|---|---|---|---|---|
| T3 | 342/30000; 2 | 2324 | 4488/4500 | 23699; 3 | 5.333/5.5 | 10/10; 10.083/12 |
| T2 | 342/24000; 2 | 2324 | 2528/3000 | 11441; 3 | 5.333/5.5 | 10/10; 10.083/12 |
| T1 | 390/15000; 2 | 2640 | 202/1000 | 737; 1 | 1.333/1.4 | 8/8; 2.533/3 |
| T0 | 218/8000; 1 | 1476 | 102/400 | 281; 1 | 0.667/0.7 | 6/6; 1.867/2 |

G2 uses the K densest schools at each tier. Ledger reservations include sign 1 call, flags 2/2/2/1 and decor 2; texture reservations are 4.75 MiB at T3/T2 and 1.2 MiB at T1/T0. T3 merged K=8 vertexCount=48005; three merge times 2.584 / 2.281 / 0.496 ms are informational CPU samples, without a GPU/frame-time claim.

## Acceptance and evidence

| Gate | Result / exit | Evidence in E |
|---|---|---|
| A0 contracts and inputs | 0; 12/12 base checks; SC02 merge ancestry verified and normalized to the required log marker | requires.json, merged.log, input-identity.json, start.json |
| A1 census before owned edits | 0; only two existing SC02 test references; no outside edit needed | census.txt |
| A2 final failing-first replay | 1 expected in both Node modes; 0 pass/24 fail/0 skip; first message SC03 T3 massing tris NaN; no SyntaxError/timeout | base-red-final.tap, base-red-final_reg.tap; original base-red.tap and base-red_reg.tap retained |
| A2 final plain / preload | 0 / 0; 24 pass, 0 fail, 0 skip each | final.tap, final_reg.tap |
| A3 city/detail/G2/atlas | 0; all four tiers and the 60-campus city stay inside the table and ledger | budget.json |
| A4 compile smoke | 0; PASS T3+T0, 3 schools each, zero shader/console errors, non-uniform pixels 54992/55347 | sc03_compile.mjs, compile.json, compile-T3.png, compile-T0.png |
| A5 fixed eight-file group | 1; 74 pass, 1 identical base/env i18n inventory failure, 0 skip | regression-fixed.tap, base-nx131.tap |
| A5 JS/content i18n | 1 / 0; zero owned JS findings; all 9149 strict findings match base, owner count alone grows 935 to 937 | i18n-js.log, base-i18n-js.log, i18n-content.log, policy-base-comparison.json |
| A5 brand / pre-C2C | 0 / 1; pre-C2C's 1950 errors match base exactly; only read-file count grows 1265 to 1267 | brand.log, pre_c2c.json, base-pre_c2c.json, policy-base-comparison.json |
| A5 selector | 124 / 1; 366 selected files completed, full=false; 32 failed assertions in 18 files are base/env | selection.json, selection-runs.json, selected-run.log, failure-parity.json, regression-summary.json |
| A6 scope / Provides | 0; exactly four authorized files; 10/10 Provides matched and exercised; diff whitespace clean | scope.json, provides.json, diff-stat.txt, source-identity.json |

The supplied selector copy and the dispatch-path copy have the same SHA-256; the MAC_ATTACH copy is used as the binding runner. The selector runs the selected files in their ordinary modes, including plain Node for tests/schools. Its browser-capable existing files retain their selected gates; no browser restriction was imposed on the selector. A4 explicitly launches headless CPU SwiftShader WebGL2 with use-angle=swiftshader and enable-unsafe-swiftshader, on a private 127.0.0.1 ephemeral port. It checks compilation and pixels only, without a native GPU claim.

The mandatory 2700 s selector command exited 124 in server/test/nx144_gift.test.js; Node reported that exact interrupted file. The completed original prefix contains 263 files. The same supplied runner completed the remaining 103 files at concurrency 1, including a full replay of the interrupted file. The disjoint completed-file union is 263+103=366, with no file outside selection.json. All five failed assertions in the interrupted original server group (I1a, I1e and NX140) were replayed in candidate/base server-prefix and server-failures TAP files for full-message comparison. Existing cases remain in their selected modes; the full suite was never requested. The following footer is the literal continuation footer, not a fabricated aggregate:

`TEST_SELECT pass=1112 fail=4 files=103 ms=896654 skip=3`

| Classification | Selected file | Failed assertions | Base evidence in E |
|---|---|---|---|
| base/env | server/test/i1a_economy.test.js | 1 | base-server-prefix.tap |
| base/env | server/test/i1e_internal.test.js | 1 | base-server-prefix.tap |
| base/env | server/test/nx140_gateway_seq_fuzz.test.js | 3 | base-server-failures.tap |
| base/env | server/test/nx170_actor_gate.test.js | 1 | base-server-census.tap |
| base/env | server/test/nx196_platform_gate.test.js | 1 | base-server-census.tap |
| base/env | server/test/nx197_social_gate.test.js | 1 | base-server-census.tap |
| base/env | server/test/nx203_safety_routes.test.js | 1 | base-server-census.tap |
| base/env | tests/e3b_buildings.test.mjs | 1 | base-root-failures.tap |
| base/env | tests/fix2fu_watchdog.test.mjs | 3 | base-fix2fu.tap |
| base/env | tests/i18n/nx131_js_scan.test.mjs | 1 | base-nx131.tap |
| base/env | tests/nx86_mackit_negative_fixture.test.mjs | 4 | base-root-failures.tap |
| base/env | tests/pages/build_pages.test.mjs | 2 | base-pages.tap |
| base/env | tests/pages/glb_parts.test.mjs | 1 | base-pages.tap |
| base/env | tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base-pages.tap |
| base/env | tests/v2/i1e_activation.test.mjs | 1 | base-v2-i1e.tap |
| base/env | tests/v2/nx07_migration_scope.test.mjs | 2 | base-v2-migration-git.tap |
| base/env | tests/v2/nx48_asset_manifest.test.mjs | 1 | base-v2-migration-git.tap |
| base/env | tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base-v2-nx75.tap |

Base/env comparison uses a detached pinned-base worktree with the same runtime dependencies. failure-parity.json compares all failed assertion messages after normalizing checkout paths. NX83's nested lifecycle JSON additionally excludes its per-run PID/duration/TAP hash and consistently maps temporary-directory suffixes. NX140 normalizes only its evidence-directory suffix, retaining the full failure/fault/child-runtime payload. I1e normalizes only the PID in the missing /proc/self/task/PID/children path. All other payload fields match. The policy-census assertions are already stale on base (8 versus 25, 22 versus 50, 14 versus 44, and the same NX203 row diff); they were left unchanged.

Existing /proc watchdog and I1e fixtures left children running on this Mac. After reproducing the same failures on base, only verified descendant PIDs were stopped, leaf first, after fresh shell ancestry, start identity and cwd checks. owned-cleanup.jsonl records these checks and signals; deadline-signals.jsonl records the mandatory selector-bound group signal. The detached base worktree was removed after comparison.

Cleanup gap: Node PID 34825 had cwd in the temporary base checkout and current parent PID 1. Its timestamp matches the inherited base watchdog run, but no pre-orphan ancestry record contains it. The host ancestry rule therefore prevents signaling it. No signal was sent; orphan-gap.json records the observation and the successful removal of this job's base checkout. This is an inherited fixture/runtime gap, separate from the passing new tests.

## Scope, gaps and source identity

Changed files are exactly build.js, tex.js, the owned test and this report. Incidental: none. No census fixture, baseline, manifest, SC02 source, KNOWLEDGE.md or do-not-touch file changed. Required gates ran before committing on mac/SC03. No push, release, deployment, install, asset download, paid API or owner/visual approval is claimed. Existing deployment tests use their hermetic stub and dry-run fixtures.

Catalog-wide production data coverage remains for SC01/SC08 because data.js is absent here. Native GPU performance, real-world terrain integration, streaming, signs/flags/decor and owner visual approval remain with their assigned jobs. The CPU compile smoke is not a substitute for those gates.

| File | Git blob SHA | SHA-256 |
|---|---|---|
| js/schools/build.js | d011af7127f7a262d521551e9c09896d8d58eade | 3df4b4dc2e3c003bc8a1f74cc2514eae2a9f0d40879ec1685c3d50f54c50b1b4 |
| js/schools/tex.js | 0fb495b0a9dec80eeaeb4a51cf96c3b8125e2ccc | 53a67bab2b50f7e18285700dd342a60ae3d014b43e9c6b71150738b8b22d06c8 |
| tests/schools/sc03_build.test.mjs | 3340abf51dc13aa869f393eff496eb3b03f436a7 | 077e206a221df9d990fcbfdbb6c02f0ea54113e3f03010e7163e3dd0256fe89b |

E/self_review.md records the final TASK 1-3 and A0-A6 review with commands and evidence. This report and E/SC03_REPORT.md are byte-identical; E/commit.json supplies the committed HEAD without a self-referential report hash.

## SC03 (2026-11-13)

Self-register tests before dynamic repo imports, and guard only their own missing implementation modules on base. Treat atlas origins, mip allocation and shader derivative ordering as one contract. Stop a geometry retry at its cap before constructing an oversized temporary candidate. Preserve gate openings and yard holes independently of planner injection. Compare inherited failures on the pinned base, and distinguish volatile lifecycle metadata from changed assertions. Keep this lesson in the owned report while KNOWLEDGE.md remains read-only.

STATUS: GO

## SC03FU (2026-11-13)

The data source on the pinned noibo base `d14ea1d2ebaad51e6d3f616858b11dcbfe00bd0f` is `js/schools/data.js`, N=40. Tests must not index real data by position: select a polygon campus for fence/detail checks and a campus with a planned yard for hole checks, with the SC02 polygon fixture as fallback. City and 60-copy budget checks continue to use the complete selected data source.

Night panes use fixed warm `0xffd98a` and luminance-masked warm emissive radiance; T0 stays day-only. Trees use two/three overlapping, vertically squashed detail-0 icosahedra, hashed green variation within 8%, 0.14 m trunk radius and at most six trees per campus. Low-tier fence strips use a separate lightened cream `fence.stripColor` and a 0.9 m height; metal rails and gate piers retain their palette. The build/tex exports, tier caps and atlas layouts are unchanged.

Both real data and the guarded-import fixture fallback pass 24/24 in plain and preloaded Node, with zero failures/skips. Real-data massing is T3/T2/T1/T0 1119/1119/1275/713 triangles; detail maxima are 4138/2834/307/102. All city, 60-copy, detail and atlas budgets pass. CPU WebGL2 compiles all four tiers without shader errors and confirms warm night emission only on T1–T3. Full follow-up evidence and the selected regression result are recorded in `/Users/macstudio/hp-world-work/jobs-out/SC03FU/SC03FU_REPORT.md`.

STATUS: GO
