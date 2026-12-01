# SC04 — atlas biển tên trường

Base/initial HEAD: `9127d1fd4f30acc86b6e74d61dd87b2f6567c3fe`. Branch: `mac/SC04`.
Source blob: `149bc809ac95042ca57f58686c101288e41113b9`; test blob: `5cd34e656bf8beace7d994346f1b282f8be9e0f4`.
The final delivery commit is recorded in `commit.json` beside this evidence report.
Evidence: `/Users/macstudio/hp-world-work/jobs-out/SC04`. No attachments were supplied.

The component and its regressions pass. SC04FU resolves the school-sign content-audit blocker through the shared UiText API; the original SC04 evidence below is retained as history. The binding design inputs became available during the original acceptance and their required sections were reviewed.

## API and ownership

- `SIGN_SLOTS = 8`; `signProfile(tier)` accepts integer 0–3 and reports the page, row size, and RGBA MiB without mipmaps.
- `validateSchoolSign(id, names, {brandCheck})` reads only an own table row's `vi`: nonempty NFC, at most 80 Unicode characters, restricted lettering/punctuation, and runtime brand checks. No free-text acquisition or runtime name catalogue is embedded in the module.
- `layoutSignText(text, {width,height,measure})` keeps every character: 6% horizontal/12% vertical margins; one line at 0.62h; otherwise a minimum-widest word split, two lines from 0.40h, 0.95 shrinking down to 0.24h, then horizontal condensation down to 0.72. Overflow throws. The pure width plan and actual painted font sizes are both recorded in `layout.json`.
- `schoolSignFontReady(fontSet)` loads the specified code-point probe and base-letter subset through existing CSS faces. It requires an actual loaded Be Vietnam Pro 700 face in the set whose parsed unicode range covers U+1EA0–1EF9; fallback `check()` does not admit a face.
- `createSchoolSignAtlas({tier,names,createCanvas,createTexture,fontSet,brandCheck})` returns `acquire/release/touch/paintPending/stats/texture/uvRect/dispose`. SC06 must pass the registered `content/schools/names.json` table by reference, from `contentTable` at JSON import or `loadContentTable` at fetch; clones/spreads are unregistered and rejected. Canvas factory arguments are page width and height; the texture factory receives that canvas. Exactly one canvas/texture is allocated. CanvasTexture is sRGB, flipY, linear, without mipmaps. Each row gets a half-texel UV inset; row 0 is at the top, v≈0.875–1.
- Ref counts pin live rows. The ninth ID evicts the least recently used unpinned entry, comparing use tick then serial. Eight pinned rows return null and increase overflow. Pending work for an evicted owner is removed; the new owner clears/repaints the row. Optional palettes accept packed RGB integers or six-digit hex colors, defaulting to #28457d/#fff0cf.
- Painting starts after font admission, observes the injected clock/budget between atomic rows, and marks one texture update per batch. Actual accent ink is fitted vertically by the same 0.95 step and 0.24h floor, with a 2% row-height interline gap. This avoids overlapping Vietnamese accents while preserving the complete two-line text. Raster sizes may therefore be smaller than the pure width plan.
- `createSchoolSignMesh(atlas,{maxInstances=8})` creates one unit-plane InstancedMesh named `lmp_school_signs`, one Lambert material, and a scalar instanced `uvSlot`. `mesh.set(i,{x,y,z,yaw,w,h,slot})` hides unpainted/−1 rows. The r186 Lambert vertex patch remaps map UVs immediately after `uv_vertex`, using a constant program key. Slot ownership serials prevent a recycled row from revealing a stale instance. Atlas disposal hides instances and releases its texture/canvas; mesh disposal separately releases its geometry/material.

## Layout and ledger

| Tier | Page | Slot | Sign MiB | Task ledger MiB | Width-fit px | Raster px | Lines | scaleX |
|---|---|---|---|---|---|---|---|---|
| T3 | 1024² | 1024×128 | 4 | 12 | 51.200 | 35.755 | 2 | 1 |
| T2 | 1024² | 1024×128 | 4 | 12 | 51.200 | 35.755 | 2 | 1 |
| T1 | 512² | 512×64 | 1 | 3 | 25.600 | 17.877 | 2 | 1 |
| T0 | 512² | 512×64 | 1 | 2 | 25.600 | 17.877 | 2 | 1 |

T2 uses the T3 profile; T0 uses the T1 profile. Raster values above use the complete long-name fixture and the real CSS font. The sign allocation is 4/4/1/1 MiB against DESIGN_1311 §1.4 totals 12/12/3/2 MiB. The final design and explicit SC04 task take precedence over the older scout proposals; the reviewed document hashes are in design_review.json.

## Acceptance evidence

| Gate | Result | Evidence |
|---|---|---|
| A0 required symbols | Exit 0, 13/13 predicates match the pinned base | requires.json, contracts.mjs |
| A0 binding design review | Required sections reviewed late, after the files became available; SC04 API and ledger conform | design_review.json; initial unavailability retained in requires.json |
| A1 pre-edit census | Exit 0, zero matching existing test/tool rows; no census edits | census.txt |
| A2 fails-on-base, plain and preload | Both exit 1; 0 pass / 14 fail / 0 skip; first failure is exactly “SC04 long sign wraps into 0 lines” | base-red.tap, base-red_reg.tap |
| A2 final, plain and preload | Both exit 0; 14 pass / 0 fail / 0 skip | final.tap, final_reg.tap |
| A3 CPU Chrome sample | Exit 0; all 9 gates pass, zero console/page/request errors; no non-2D contexts | sample.json, sample.log, sc04_atlas_t3.png, sc04_atlas_t1.png |
| A4 seven required regression files | Exit 1; 59 pass / 1 fail / 0 skip; the nx131 inventory failure also occurs on the base (12 pass / 1 fail) | regression.tap, base-nx131.tap |
| A4 check_i18n_js | Exit 1 on both trees; 9149 findings on each, zero added; new module has zero findings | check_i18n_js.tap, base-i18n.json, candidate-i18n.json, base-comparison.json |
| A4 check_i18n_content | Exit 0 | check_i18n_content.tap |
| A4 ci_brand_grep | Exit 0; zero hits, zero stale allowances | ci_brand_grep.tap |
| A4 pre_c2c_content | FAIL, exit 1: base 1950, final 1953, three added findings | pre_c2c.json, base-pre_c2c.json, base-comparison.json |
| A4 selector plan | Exit 0; full=false, selected 353/1579 files | selection.json, selection.stderr.log |
| A4 exact requested selected execution | Exit 124 at the 2700-second bound, during the server group | selected.tap, selected-exits.json |
| A4 supplemental selected execution | Exit 1; complete same 353-file selected set under a 3600-second bound; exact line below | selected_complete.tap, selected_complete-exit.json, TEST_SELECT.txt |
| A5 write set and Provides | Only the three allowed files; all eight Provides patterns match and are exercised | a5.json, provides.json, diff-stat.txt |

Loaded face: family Be Vietnam Pro, weight 700, status loaded; unicode range includes U+1EA0–1EF9. Probe advance differs from serif by 1.5716% and monospace by 25.1463%. Per-slot ink coverage is 8.163–21.286%. Both long-name samples retain two complete lines, scaleX=1, and fit the measured vertical margins/gap.

The sample imports the index import map and existing font stylesheet. A virtual device module prevents the production device detector from requesting a graphics context. Chrome runs with --headless=new --disable-gpu. These are CPU canvas/font and shader-source checks; SC06 placement and rendered GPU behavior remain integration work.

```text
TEST_SELECT pass=3295 fail=27 files=353 ms=3161394 skip=16
```

Selected failed files: `server/test/i1a_economy.test.js`, `server/test/i1e_internal.test.js`, `server/test/nx140_gateway_seq_fuzz.test.js`, `server/test/playtime.test.js`, `tests/i18n/nx131_js_scan.test.mjs`, `tests/nx86_mackit_negative_fixture.test.mjs`, `tests/pages/build_pages.test.mjs`, `tests/pages/glb_parts.test.mjs`, `tests/pages/nx83_release_fixture_lifetime.test.mjs`, `tests/v2/g16a_ingestion.test.mjs`, `tests/v2/i1e_activation.test.mjs`, `tests/v2/nx07_migration_scope.test.mjs`, `tests/v2/nx46_so_release_metadata.test.mjs`, `tests/v2/nx75_migration_fixture_lifetime.test.mjs`.

The complete run has 26 reproduced base/env failures and one unresolved native-runtime failure. Matching evidence is listed below; volatile temporary paths differ between runs.

| File | Cases | Classification | Evidence / reason |
|---|---|---|---|
| tests/nx86_mackit_negative_fixture.test.mjs | 4 | base/env | base-tests_nx86_mackit_negative_fixture.test.mjs.tap; Missing Linux prctl; same four test failures |
| tests/v2/g16a_ingestion.test.mjs | 1 | base/env | base-tests_v2_g16a_ingestion.test.mjs.tap; Missing generated content/v2/so16/art.json |
| tests/v2/i1e_activation.test.mjs | 1 | base/env | base-tests_v2_i1e_activation.test.mjs.tap; Same missing /proc exception; baseline file later hits its outer timeout |
| tests/v2/nx07_migration_scope.test.mjs | 2 | base/env | base-tests_v2_nx07_migration_scope.test.mjs.tap; Same unsupported darwin Linux-supervisor guard; final replay has 1 pass / 2 fail |
| tests/v2/nx46_so_release_metadata.test.mjs | 1 | base/env | base-tests_v2_nx46_so_release_metadata.test.mjs.tap; Same missing generated art.json output |
| tests/v2/nx75_migration_fixture_lifetime.test.mjs | 4 | base/env | base-tests_v2_nx75_migration_fixture_lifetime.test.mjs.tap; Same startup-hold and unsupported Linux-supervisor assertions |
| tests/pages/build_pages.test.mjs | 3 | base/env | base-pages.tap; Same release-refusal and catalog-scratch assertions |
| tests/pages/glb_parts.test.mjs | 1 | base/env | base-pages.tap; Same existing HEAD release-plan refusals |
| tests/pages/nx83_release_fixture_lifetime.test.mjs | 3 | base/env | base-pages.tap; Same three original consumer/lifetime failures |
| tests/i18n/nx131_js_scan.test.mjs | 1 | base/env | base-nx131.tap; Same reviewed-baseline inventory ratchet failure; new module has zero findings |
| server/test/i1a_economy.test.js | 1 | base/env | base-server.tap; Same Linux-only durable reopen fixture failure |
| server/test/i1e_internal.test.js | 1 | base/env | base-server.tap; Same Linux-only startup-cleanup fixture failure |
| server/test/nx140_gateway_seq_fuzz.test.js | 3 | base/env | base-extra-server.tap; Same three cases, including child-rss-ceiling/resource-baseline with no captured fault markers |
| server/test/playtime.test.js | 1 | unresolved/runtime | selected_complete.tap; base-extra-server.tap; base-playtime-1.tap through base-playtime-5.tap; base-playtime-exits.json; Selected run aborted inside V8 with Check failed: end > addr. The grouped base replay and five separate plain base replays all passed (8 tests each); this is not claimed as a confirmed base/env exemption. |


The playtime process abort is not counted as a confirmed base/env exemption: its grouped base replay and five separate plain base runs each passed all eight tests. The selected run's native V8 diagnostic is `Check failed: end > addr.`. No source in that server test's runtime path was changed by SC04; treating it as a host-runtime candidate is an inference, and the failure remains unresolved in this report.

## SC04FU acceptance (2026-11-13)

Follow-up evidence: `/Users/macstudio/hp-world-work/jobs-out/SC04FU`. Base: `6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a`; branch: `mac/SC04FU`. No GPU, Docker, deployment or push is part of this lane. The original SC04 acceptance results above are historical.

| Gate | Follow-up result | Evidence |
|---|---|---|
| Fails-on-base regression, plain and preload | Both fail at the two unresolved source-context members, 0 pass / 1 fail / 0 skip | base-red.tap, base-red-register.tap |
| School tests, plain and preload | Both 15/15, 0 fail/skip: original 14 plus one regression | final.tap, final-register.tap |
| Registered content behavior | All 40 production rows paint losslessly at T3/T1; unregistered JSON/copies reject before slot allocation; cache hits and doubled spaces are preserved | final.tap |
| UiText runtime dependency | 14/14, 0 fail/skip | ui-text.tap |
| Content audit | 801→799 inherited errors; no added error and no school-sign error | base-pre_c2c.json, final-pre_c2c.json, gate-comparison.json |
| JS i18n | Exit 0 on both; identical 9,071-finding inventory; school signs 0 | base-i18n.json, final-i18n.json, gate-comparison.json |
| Brand audit | Exit 0; 0 hits, 0 stale allowances | brand.log |
| Public declarations | All seven export declarations and `mesh.set` match the pinned base byte for byte | gate-comparison.json |
| Selected regressions | 366/1,630 files, full=false; 3,496 pass / 33 base/env failures / 16 existing skips | selected.log, TEST_SELECT.txt, regression-base-comparison.json |

The required selector completed with exit 1; every failed case across its 17 failed files has a matching witness from the pinned base on this Mac. There are no unmatched failures. Existing selected browser paths retain their headless configuration and existing optional skips; the full suite was never run. FIX2FU/I1e failures leave Linux `/proc` cleanup timers active on this host: only verified descendants with a task-local cwd were signaled, with fresh ancestry/cwd evidence recorded before every signal. The bounded base watchdog/I1e replays preserve the same failures and exit 124; the other base replays complete with exit 1. SC04FU's own tests have no skips or failures.

```text
TEST_SELECT pass=3496 fail=33 files=366 ms=3441537 skip=16
```

## Gaps and scope

The supplied shared paths were absent at setup. A clarification request was sent and independent implementation continued from the detailed task. They became visible before final acceptance: DESIGN_1311 §1–§2 and SCOUT_perf §2–§3 were read on 2026-11-13 (local time). They confirm a separate main-thread atlas, eight LRU rows, canvas text, one instanced batch, no registry addition, and the final §1.4 ledger. This late input review is disclosed rather than represented as a successful pre-edit read.

SC04FU routes registered names through `contentText(names, id, 'vi')`, uses `uiPlain` for the unchanged pure layout, slices each complete line with `uiSlice`, and paints with `drawUiText`. The public `validateSchoolSign` declaration is unchanged and delegates to a private `checkSchoolName`; shipped code calls that helper directly, preserving NFC/length/character/brand checks without introducing a sign-name sink. Comparing the minted text by its plain value preserves cache hits. Scanners, baselines and content files remain unchanged.

The pinned SC04FU base is `6ea6a01d971e0ec7f85681a73e44b265fe9f9e3a`, rather than the stale local noibo ref. Its current audit has 801 errors, including two school-sign findings; the historical 1950→1953 count above predates the current scanner. SC04FU removes both remaining findings, leaving 799 inherited errors, zero errors for `js/schools/signs.js`, and zero added errors in the complete base comparison. The new regression fails on the pinned base at those unresolved members.

SC06 placement/readability note: long two-line names rasterise at about 35.8 px in a T3 128 px row and 17.9 px in a T1 64 px row. The supplied real-GPU observation at 20 m found an 8:1 world sign unreadable. Keep the eight-row atlas layout, but use a sign aspect ratio ≤6:1 or a larger world height (h ≥0.6 m per 4 m width) for long names. Accent leading remains tight at 2% of row height: TIỂU/HỌC and PHƯỢNG touch the margin. This follow-up preserves the gap and bounded fit within 0.76·slotH; it makes no new GPU or distance-readability claim.

Original SC04 host-cleanup history follows. The Linux-only I1e supervisor leaves live timer fixtures on this host. The requested selector run resumed after cleanup of only its verified descendants; proof of ancestry and task-local cwd precedes every cleanup signal in `fixture-cleanup.json`. A duplicate bounded rerun was stopped after the requested run resumed (`duplicate-stop.json`); it is diagnostic and is not the acceptance result. Base I1e replay records the same missing /proc failure and times out at the outer bound. The Linux supervisor tests and missing generated-table failures are tracked as base/env only after matching base evidence.

The 3600-second supplemental run uses the identical selected set and finishes in 3,161,394 ms; its known I1e fixture descendants were also verified before cleanup (`finish-fixture-cleanup.json`). The separate timed baseline I1e replay left timer processes 82401 and 82434 reparented outside the live launch ancestry. They were not signaled because the binding Mac rule requires verified descendant ancestry before every signal; see `cleanup_notes.md`.

No new school table, gate/banner, registry/worker entry, feature-flag wiring, shared CSS, shared baselines or protected school code was changed. The shared KNOWLEDGE file remains read-only; the requested lesson follows here.

## SC04 (2026-11-13)

A successful FontFaceSet.check may be a fallback: inspect a loaded set face, its weight and parsed coverage. Vietnamese accent ink can exceed one em, so width-only fitting needs a second bounded raster fit with real glyph measurements. Keep atlas refs separate from LRU recency and bind mesh visibility to an ownership serial when rows are reused. A schools test that imports browser modules must register the local loader as its first statement and dynamically import dependencies so both plain and preloaded Node lanes work.

STATUS: GO
