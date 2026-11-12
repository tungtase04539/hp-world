# SC02 schools2011 planner and level styles

Delivered the pure campus planner, deeply frozen level styles and anonymous regression fixtures. The owned tests pass 15/15 in plain and preloaded Node, with zero failures/skips and a 2.268 s median. Selected coverage is complete for 354 files with full=false; all 24 failed assertions reproduce on the pinned base under their documented environment conditions.

Base and starting HEAD: `9127d1fd4f30acc86b6e74d61dd87b2f6567c3fe`. Branch: `mac/SC02`. Evidence E: `/Users/macstudio/hp-world-work/jobs-out/SC02`. The delivery commit is recorded in `E/commit.json` after committing this report. Source blob and SHA-256 identities appear below.

## API and schema

`styles.js` exports `LEVELS`, `STYLES`, and `styleFor(lv)`. All six rows and nested objects/arrays are frozen. LC shares the THPT row. Unknown or coerced level values throw TypeError with the level field path. The binding design describes hue families; its exact hexadecimal pair is the THCS sign pair. These integer colors implement that table:

| Level | Wall | Trim | Roof kind / color / pitch | Gate kind | Fence kind / color | Sign bg / fg |
|---|---|---|---|---|---|---|
| mn | 0xf3d9d3 | 0x68b6b6 | mono / 0xc86b4b / 0.12 | arch | rail / 0x6da6a0 | 0x33734f / 0xffffff |
| th | 0xe6ca85 | 0xf6efdc | hip / 0xad4f3c / 0.2 | piersRoof | iron / 0x3f6f62 | 0x28457d / 0xffffff |
| thcs | 0xe9e3ca | 0xf6efdc | gable / 0x4f7b73 / 0.22 | piersLintel | pierRail / 0x52636b | 0x28457d / 0xfff0cf |
| thpt | 0xf0e9db | 0x955449 | hip / 0x843f38 / 0.2 | tallPiers | pierRail / 0x52636b | 0x7f252b / 0xf3d477 |
| lc | 0xf0e9db | 0x955449 | hip / 0x843f38 / 0.2 | tallPiers | pierRail / 0x52636b | 0x7f252b / 0xf3d477 |
| voc | 0xc5d1d5 | 0xf7f7f2 | mono / 0x838f92 / 0.12 | tallPiers | pierRail / 0x52636b | 0x405c6b / 0xffffff |

Storey height is 3.3 m for MN and 3.6 m otherwise. Floors are MN 1–2, TH 2–3, THCS 3, and THPT/LC/VOC 3–4. Depths are 7/8/9 m; gate widths are 4/5/6/7 m as required. Gate and fence heights follow the level table.

`plan.js` imports only `./styles.js` and exports `checkSchool(s)`, `checkTier(t)`, and `plan(school,tier)`. Validators throw TypeError with field paths, including sparse/nonfinite arrays and non-simple/CW rings. Tier must be an explicit integer 0..3. Inputs remain unchanged.

`plan` returns:

`{id,lv,synth,blocks:[{ring,fl,h,roof,src}],fence:[{a,b,h,kind,post}],gate:{x,z,th,w,h,kind},yard:{ring,holes,area,frac}|null,flag:{x,z,h,moved},trees:[{x,z,r}],colliders:[{t:'c',x,z,r,k}|{t:'s',ring,h,k}]}`

Rings are flat CCW; output numbers are rounded to 0.01. Roof is the style descriptor. Structures and all non-tree colliders are tier invariant. The only variations are the tree prefixes/tree colliders (caps 0/3/6/8) and fence post spacing (0/0/3/2.5 m).

## Planning behavior

- Usable placements clear the 0.5 m parcel inset and every road segment's facade line plus 0.3 m. Conservative capsule subtraction handles boundary-crossing streets; the component containing the entrance supplies the yard. Fence runs follow the original inset boundary, removing street portions.
- OSM footprints are kept or scaled about their area centroid from 1 through 0.6 in 0.025 steps, then dropped if none fit. Rounded candidates must preserve separation, the gate passage and the yard reserve. Floors are clamped to the level range. Existing blocks across the flag axis remain OSM blocks; the flag relocates around them.
- With no surviving OSM footprint, the independent fitted-wing scan checks 0.4 m stations and sampled cross-sections, followed by exact segment clearance. Back edges precede long sides. Wings are at least 8 m for MN and 10 m otherwise, have level depths, and stop at three. Admission preserves at least 15% yard, 3 m flag clearance and the full width+2 m approach corridor.
- A valid flag keeps its data position. Relocation tries axis distances 6..12 m, then lateral 2/-2/4/-4 m. A deterministic interior fallback handles a completely obstructed candidate set; the supplied fixtures do not require it. Heights are 6 m for MN and 9 m otherwise.
- Trees use the 5 m world grid, clearance tests and seeded integer-hash order. The tree approach exclusion uses the final flag position. Fence cells are at most 0.5 m and cut a conservative gap of at least gate width+0.4 m.
- Gate circles have radius 0.45, fence/flag circles 0.3, and tree circles 0.4. Fence circles target 1.18 m spacing before rounding and 0.15 m endpoint offsets; the independent oracle checks the required 1.2/0.3 m bounds. Blocks carry full solid rings and heights. Collider counts scale with fence length.

## Fixture evidence

Nine valid fixtures cover the concave L, all three requested real parcels, the four original OSM blocks, a 12 m strip, derived/gate-only campuses, far gate and street overlap. Eight broken JSON rows cover the required schema failures; additional cases cover sparse arrays and strict level types. Fixtures use committed features/mapdata geometry and hand-made inputs. The legacy school kit and SC01 data module are never imported.

| id | tier | blocks | wings | yard.frac | fence_m | colliders | trees | flag_moved | osm_scaled | osm_dropped |
|---|---|---|---|---|---|---|---|---|---|---|
| fixture_l | 0 | 3 | 3 | 0.59 | 249.00 | 225 | 0 | false | 0 | 0 |
| fixture_l | 1 | 3 | 3 | 0.59 | 249.00 | 228 | 3 | false | 0 | 0 |
| fixture_l | 2 | 3 | 3 | 0.59 | 249.00 | 231 | 6 | false | 0 | 0 |
| fixture_l | 3 | 3 | 3 | 0.59 | 249.00 | 233 | 8 | false | 0 | 0 |
| w242055607 | 0 | 3 | 3 | 0.66 | 203.33 | 192 | 0 | false | 0 | 0 |
| w242055607 | 1 | 3 | 3 | 0.66 | 203.33 | 195 | 3 | false | 0 | 0 |
| w242055607 | 2 | 3 | 3 | 0.66 | 203.33 | 198 | 6 | false | 0 | 0 |
| w242055607 | 3 | 3 | 3 | 0.66 | 203.33 | 200 | 8 | false | 0 | 0 |
| w241211253 | 0 | 4 | 0 | 0.53 | 286.79 | 262 | 0 | false | 2 | 0 |
| w241211253 | 1 | 4 | 0 | 0.53 | 286.79 | 265 | 3 | false | 2 | 0 |
| w241211253 | 2 | 4 | 0 | 0.53 | 286.79 | 268 | 6 | false | 2 | 0 |
| w241211253 | 3 | 4 | 0 | 0.53 | 286.79 | 270 | 8 | false | 2 | 0 |
| w240463782 | 0 | 3 | 3 | 0.52 | 137.40 | 129 | 0 | false | 0 | 0 |
| w240463782 | 1 | 3 | 3 | 0.52 | 137.40 | 132 | 3 | false | 0 | 0 |
| w240463782 | 2 | 3 | 3 | 0.52 | 137.40 | 135 | 6 | false | 0 | 0 |
| w240463782 | 3 | 3 | 3 | 0.52 | 137.40 | 137 | 8 | false | 0 | 0 |
| fixture_strip | 0 | 1 | 1 | 0.3 | 172.00 | 157 | 0 | false | 0 | 0 |
| fixture_strip | 1 | 1 | 1 | 0.3 | 172.00 | 157 | 0 | false | 0 | 0 |
| fixture_strip | 2 | 1 | 1 | 0.3 | 172.00 | 157 | 0 | false | 0 | 0 |
| fixture_strip | 3 | 1 | 1 | 0.3 | 172.00 | 157 | 0 | false | 0 | 0 |
| fixture_derived | 0 | 1 | 0 | 0.66 | 212.00 | 191 | 0 | false | 0 | 0 |
| fixture_derived | 1 | 1 | 0 | 0.66 | 212.00 | 194 | 3 | false | 0 | 0 |
| fixture_derived | 2 | 1 | 0 | 0.66 | 212.00 | 197 | 6 | false | 0 | 0 |
| fixture_derived | 3 | 1 | 0 | 0.66 | 212.00 | 199 | 8 | false | 0 | 0 |
| fixture_point | 0 | 0 | 0 | - | 0.00 | 3 | 0 | false | 0 | 0 |
| fixture_point | 1 | 0 | 0 | - | 0.00 | 3 | 0 | false | 0 | 0 |
| fixture_point | 2 | 0 | 0 | - | 0.00 | 3 | 0 | false | 0 | 0 |
| fixture_point | 3 | 0 | 0 | - | 0.00 | 3 | 0 | false | 0 | 0 |
| fixture_far | 0 | 3 | 3 | 0.58 | 208.00 | 189 | 0 | false | 0 | 0 |
| fixture_far | 1 | 3 | 3 | 0.58 | 208.00 | 192 | 3 | false | 0 | 0 |
| fixture_far | 2 | 3 | 3 | 0.58 | 208.00 | 195 | 6 | false | 0 | 0 |
| fixture_far | 3 | 3 | 3 | 0.58 | 208.00 | 197 | 8 | false | 0 | 0 |
| fixture_street | 0 | 2 | 2 | 0.63 | 115.00 | 105 | 0 | false | 0 | 0 |
| fixture_street | 1 | 2 | 2 | 0.63 | 115.00 | 108 | 3 | false | 0 | 0 |
| fixture_street | 2 | 2 | 2 | 0.63 | 115.00 | 111 | 6 | false | 0 | 0 |
| fixture_street | 3 | 2 | 2 | 0.63 | 115.00 | 113 | 8 | false | 0 | 0 |

Street fence removals and OSM fitting: w242055607: 19.89 m removed along streets, 0 OSM scaled, 0 dropped; w241211253: 8.25 m removed along streets, 2 OSM scaled, 0 dropped; fixture_street: 125 m removed along streets, 0 OSM scaled, 0 dropped. The four real OSM blocks are retained, two scaled. An oversized negative control drops one footprint and creates three wings; a scaling control reduces 1188 m2 to 909.5625 m2 and clamps floors to four. The additional OSM-preservation regression fails before its correction (3 replacement wings instead of 1 original block), then passes. See osm-preservation-red.tap and final.tap.

The street-side openings remain intentional placement gaps. All-catalog coverage is unavailable because SC01 data.js is absent on the pinned base; this is the specified A4 report gap. Renderer, atlas, streaming and world integration follow the consuming packages; this job validates the Node/CPU planner and style contract.

## Acceptance and evidence

| Gate | Result / exit | Evidence |
|---|---|---|
| A0 source REQUIRES | 0; 10/10 match on pinned base before edits | requires.json |
| A0 design inputs | initially unavailable; later accessible/read and applied before final validation; both hashes recorded | input-gaps.json |
| A1 base census | 0; no references requiring outside edits | census.txt |
| A2 failing first | 1 expected; first assertion SC02 L wings 0 margin Infinity; no SyntaxError/timeout/skip | base-red.tap |
| A2 final plain / preload | 0 / 0; 15 pass, 0 fail, 0 skip each | final.tap, final-preload.tap |
| A3 three wall-clock runs | 0; 2.043 / 2.374 / 2.268 s; median 2.268 s < 10 s | timings.json |
| A4 fixtures | 0; all 36 rows; SC01 catalog sweep N/A | plan_table.txt, all-schools.json |
| A5 brand CLI | 0; zero hits | ci-brand.log |
| A5 JS i18n | 1 candidate / 1 base; identical ratchet; 9149 existing findings; zero owned additions | candidate-i18n.json, base-i18n.json, base-env-cli.json |
| A5 content i18n | 0 candidate / 0 base | i18n-content.log, base-i18n-content.log |
| A5 pre-C2C | 1 candidate / 1 base; identical 1950 errors | pre-c2c.log, base-pre-c2c.log |
| A5 five-file group | 0; 29 pass, 0 fail, 0 skip | regression-fixed.tap |
| A5 i18n/sensitive group | 1 candidate / 1 base; 21 pass, 1 identical inherited failure, 0 skip | regression-i18n-sensitive.tap, base-regression-i18n-sensitive.tap |
| A5 selector | original bound 124, then continuation 1; all 354 selected files completed, full=false; all 24 failures base/env | selection.json, server-selection.json, coverage.json, selected-run.log, selected-continuation.log |
| A6 scope / Provides | 0; five authorized files; all seven Provides match | scope.json, provides.json, diff-stat.txt |

The required selector command used the pinned base, --run and --no-cache under the 2700 s deadline. An unchanged Linux /proc smoke fixture stalled on both trees, then the command reached its bound in the serial NX112 file. Node identified that interrupted file. The same provided runner completed that file and the remaining selected files at concurrency 1. The disjoint coverage is 250 initial + 104 resumed = 354. No unselected test files were added. The following literal tool footer covers the 104 resumed files; coverage.json records the whole selection:

`TEST_SELECT pass=1070 fail=3 files=104 ms=1142775 skip=4`

All failed assertions are classified base/env with detached pinned-base evidence in base-env-selected.json. Failed files: `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/v2/g16a_ingestion.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx46_so_release_metadata.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs`, `tests/i18n/nx131_js_scan.test.mjs`, `server/test/nx140_gateway_seq_fuzz.test.js`.

The catalog scratch assertion passes on serial base and candidate. A controlled concurrent scratch entry in private TMPDIRs reproduces the identical failure message on the unchanged base and candidate test (same Git blob). This isolates the shared-temp census condition without affecting other jobs; see catalog-race.json. The three NX140 failures also match on base, including their child exit and fault observations. Existing JS i18n/content debt matches by structured comparison. These inherited observations do not indicate an owned regression.

Only the four helper PIDs spawned by the two stalled smoke runs were signaled, leaf first, after fresh ancestry/cwd checks; owned-cleanup.jsonl preserves the checks. The failing logs remain intact. The detached base checkout is removed after comparison. No dependencies were installed.

## Source identity and scope

| File | Git blob SHA | SHA-256 |
|---|---|---|
| js/schools/plan.js | bafbe4528dfa339e57a0556a6b29f176f5714a6d | 0a1418368561b162c9ec429e51b034f538f16491c1040c8017a2644f00f8df83 |
| js/schools/styles.js | f837c31dc03a32caef81f2484caf563326805a1f | 787ff0148dcaac8d6f55ee255a3708c144117ea433b99e9124e6b3b97dfe15de |
| tests/schools/sc02_plan.test.mjs | a5ab642bea0c37a9426b4447f940c5e919bf8290 | 681083a340caf0f28aac65cfe00f9dbb8ff87d13e40f144db4ed60c1fd0119d7 |
| tests/schools/fixtures/sc02/schools.json | 9fe128f6b57a822f4159e244f734a7a4bbaadcc1 | 124655cbe3a1c3d38d64aa46ae4e782cfc5d358a20ea7f750e14ad4802d155ad |

Only the two modules, SC02 test, anonymous fixture and this report are committed. Existing runtime, LM rows, census allowlists, i18n baseline and KNOWLEDGE.md retain their base bytes. Runtime metadata is in runtime.json. E also contains deadline.mjs, make_fixtures.mjs, fixture-summary.json, styles.json, planning-gaps.json, osm-fit.json, regression-exits.json, TEST_SELECT.txt, base TAP logs, self_review.md and commit.json. The report copies in E and docs/SC02_REPORT.md are byte-identical.

## SC02 (2026-11-13)

Check rounded geometry with independent segment-distance and containment oracles. Reserve the gate passage while retaining fitting OSM blocks; relocate the flag and update tree exclusions from its final position. Dense-array validation must inspect missing indexes, and level validation must reject object coercion. Tests outside preloaded groups need their own first-statement register import. For an interrupted serial run, preserve the actual interrupted filename and prove the completed/resumed union against the original selection. Shared-temp census tests need isolated counterexamples before classifying a concurrent failure. KNOWLEDGE.md remains read-only; this lesson is recorded here.

STATUS: GO
